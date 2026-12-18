declare namespace App {
  interface Locals {
    // Angemeldetes Admin-Konto, gesetzt von src/middleware.ts (AK-13).
    admin?: { email: string; name: string };
    // Angemeldetes Konto des Beratungsteams von AI Heroes, gesetzt von src/middleware.ts (AK-26).
    heroesTeam?: { email: string; name: string };
  }
}
