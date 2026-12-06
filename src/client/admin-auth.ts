import { el } from './dom.ts';

// Anmelden und Abmelden für die Admin-Oberfläche über die Endpunkte von Better Auth (ADR 0002). Fehler werden
// angezeigt, nicht verschluckt: Wer glaubt, abgemeldet zu sein, darf nicht noch eine gültige Sitzung haben (XVI).
async function post(path: string, body: object): Promise<{ ok: boolean; url?: string }> {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as { url?: string };
    return { ok: response.ok, ...data };
  } catch (error) {
    console.error('admin auth request failed', error);
    return { ok: false };
  }
}

function showError(text: string): void {
  document.querySelector('[data-auth-error]')?.remove();
  document
    .querySelector('main')
    ?.append(el('p', { class: 'card notice warn', attrs: { role: 'alert', 'data-auth-error': '' } }, [text]));
}

document.querySelector('[data-sign-in]')?.addEventListener('click', async () => {
  const result = await post('/api/auth/sign-in/social', {
    provider: 'google',
    callbackURL: '/admin',
    errorCallbackURL: '/admin/login',
  });
  if (result.ok && result.url) window.location.assign(result.url);
  else showError('Die Anmeldung konnte nicht gestartet werden. Bitte später noch einmal versuchen.');
});

document.querySelector('[data-sign-out]')?.addEventListener('click', async () => {
  const result = await post('/api/auth/sign-out', {});
  if (result.ok) window.location.assign('/admin/login');
  else showError('Abmelden ist fehlgeschlagen. Du bist noch angemeldet; bitte noch einmal versuchen.');
});
