// Anmelden und Abmelden für die Admin-Oberfläche über die Endpunkte von Better Auth (ADR 0002).
async function post(path: string, body: object): Promise<{ url?: string }> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await response.json().catch(() => ({}))) as { url?: string };
}

document.querySelector('[data-sign-in]')?.addEventListener('click', async () => {
  const { url } = await post('/api/auth/sign-in/social', {
    provider: 'google',
    callbackURL: '/admin',
    errorCallbackURL: '/admin/login',
  });
  if (url) window.location.assign(url);
});

document.querySelector('[data-sign-out]')?.addEventListener('click', async () => {
  await post('/api/auth/sign-out', {});
  window.location.assign('/admin/login');
});
