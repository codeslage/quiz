// Liest einen JSON-Body höchstens bis zur Grenze in Bytes; alles darüber wird nicht gelesen (Review T-06). Eine zu
// große Längenangabe wird schon vor dem Lesen abgelehnt, ohne Längenangabe bricht das Lesen beim ersten Byte zu viel ab.
type JsonBody = { ok: true; body: unknown } | { ok: false; reason: 'too large' | 'invalid json' };

async function readText(request: Request, maxBytes: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const buffer = new Uint8Array(maxBytes);
  let length = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) return new TextDecoder().decode(buffer.subarray(0, length));
      if (length + chunk.value.byteLength > maxBytes) {
        await reader.cancel();
        return null;
      }
      buffer.set(chunk.value, length);
      length += chunk.value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
}

export async function readJsonBody(request: Request, maxBytes: number): Promise<JsonBody> {
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return { ok: false, reason: 'too large' };
  const text = await readText(request, maxBytes);
  if (text === null) return { ok: false, reason: 'too large' };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, reason: 'invalid json' };
  }
}
