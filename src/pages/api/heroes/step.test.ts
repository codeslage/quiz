import type { APIContext } from 'astro';
import { expect, it, vi } from 'vitest';
import { POST } from './step.ts';

const post = (body: ReadableStream<Uint8Array>) => {
  const request = new Request('https://example.org/api/heroes/step', {
    method: 'POST',
    body,
    duplex: 'half',
  } as RequestInit);
  return POST({ request } as APIContext);
};

it('bricht beim ersten Byte über 16 KiB ohne Längenangabe ab', async () => {
  const cancel = vi.fn();
  const stream = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        controller.enqueue(new Uint8Array(16384));
        controller.enqueue(new Uint8Array(1));
      },
      pull() {
        throw new Error('Zu weit gelesen');
      },
      cancel,
    },
    { highWaterMark: 0 },
  );
  expect((await post(stream)).status).toBe(413);
  expect(cancel).toHaveBeenCalledOnce();
});

it.each([
  [8192, 400],
  [9000, 413],
])('misst %i Umlaute in Bytes vor der JSON-Prüfung', async (count, status) => {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('ä'.repeat(count)));
      controller.close();
    },
  });
  expect((await post(stream)).status).toBe(status);
});
