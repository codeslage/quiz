import { el } from './dom.ts';

// Anmelden und Abmelden für die Quiz-Admin-Oberfläche und die Redaktion von AI Heroes über die Endpunkte von
// Better Auth (ADR 0002, ADR 0005). Wohin es danach geht, steht am Knopf: `data-sign-in` nennt die Startseite des
// Bereichs, `data-sign-out` seine Anmeldeseite. Fehler werden angezeigt, nicht verschluckt: Wer glaubt, abgemeldet
// zu sein, darf nicht noch eine gültige Sitzung haben (XVI).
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

const signIn = document.querySelector<HTMLElement>('[data-sign-in]');
signIn?.addEventListener('click', async () => {
  const result = await post('/api/auth/sign-in/social', {
    provider: 'google',
    callbackURL: signIn.dataset.signIn,
    errorCallbackURL: window.location.pathname,
  });
  if (result.ok && result.url) window.location.assign(result.url);
  else showError('Die Anmeldung konnte nicht gestartet werden. Bitte später noch einmal versuchen.');
});

const signOut = document.querySelector<HTMLElement>('[data-sign-out]');
signOut?.addEventListener('click', async () => {
  const result = await post('/api/auth/sign-out', {});
  if (result.ok) window.location.assign(signOut.dataset.signOut ?? '/');
  else showError('Abmelden ist fehlgeschlagen. Du bist noch angemeldet; bitte noch einmal versuchen.');
});
