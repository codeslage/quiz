// Meldeschwelle für Abschlüsse je Gruppe (AK-24): Wird sie in einem Fenster erreicht, soll die Gruppe nicht
// freigegeben werden. Der Zähler liegt nur im Speicher, je Gruppe und nur bis zum Ende ihres Fensters (wie rate-limit.ts).
interface Options {
  limit: number;
  windowMs: number;
  now: () => number;
}

export function createBurstCounter({ limit, windowMs, now }: Options) {
  const windows = new Map<string, { start: number; count: number }>();

  function forgetExpired(time: number): void {
    for (const [groupId, entry] of windows) if (time - entry.start >= windowMs) windows.delete(groupId);
  }

  return {
    // Wahr, sobald in einem Fenster `limit` Abschlüsse erreicht sind, und für jeden weiteren im selben Fenster.
    record(groupId: string): boolean {
      const time = now();
      forgetExpired(time);
      const entry = windows.get(groupId) ?? { start: time, count: 0 };
      entry.count += 1;
      windows.set(groupId, entry);
      return entry.count >= limit;
    },
  };
}
