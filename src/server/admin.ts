// Wer darf in die Admin-Oberfläche (AK-13, ADR 0002): nur Konten aus ADMIN_EMAILS mit bestätigter
// Adresse (Google oder lokal nach ADR 0009). Geprüft beim Anlegen des Kontos und bei jeder Admin-Anfrage.
interface Account {
  email: string;
  emailVerified: boolean;
}

export function isAllowedAdmin(account: Account | null | undefined, adminEmails: string[]): boolean {
  if (!account?.emailVerified) return false;
  return adminEmails.includes(account.email.toLowerCase());
}
