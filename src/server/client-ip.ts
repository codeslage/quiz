// Quelle einer Anfrage für das Rate-Limit. Hinter einem Proxy (ab Phase S) hängt der Proxy die echte Adresse als
// letzten Eintrag an X-Forwarded-For an; frühere Einträge kann der Client selbst setzen. Dem Header wird nur
// vertraut, wenn TRUST_PROXY gesetzt ist (Plan 01, Review PR-4).
export function clientIp(request: Request, connectionAddress: string, trustProxy: boolean): string {
  if (!trustProxy) return connectionAddress;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return forwarded || connectionAddress;
}
