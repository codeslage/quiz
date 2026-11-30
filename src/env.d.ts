declare namespace App {
  interface Locals {
    // Angemeldetes Admin-Konto, gesetzt von src/middleware.ts (AK-13).
    admin?: { email: string; name: string };
  }
}
