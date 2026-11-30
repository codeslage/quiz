// Rate-Limit im Speicher (ADR 0004): feste Fenster je Quelle. Die Quelle (IP-Adresse) liegt nur in dieser Map und
// nur bis zum Ende ihres Fensters; sie wird nie gespeichert oder protokolliert (AK-6, AK-20).
interface Options {
  limit: number;
  windowMs: number;
  now?: () => number;
}

export function createRateLimiter({ limit, windowMs, now = Date.now }: Options) {
  const windows = new Map<string, { start: number; count: number }>();

  function forgetExpired(time: number): void {
    for (const [key, entry] of windows) if (time - entry.start >= windowMs) windows.delete(key);
  }

  return {
    allow(source: string): boolean {
      const time = now();
      forgetExpired(time);
      const entry = windows.get(source) ?? { start: time, count: 0 };
      entry.count += 1;
      windows.set(source, entry);
      return entry.count <= limit;
    },
    size: () => windows.size,
  };
}
