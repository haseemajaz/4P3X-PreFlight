// 4P3X PreFlight™ · 4P3X AI™ · Kyzel Kreates™ · MIT
let pendingInstall;
const button = document.getElementById('install');
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  pendingInstall = event;
  button.hidden = false;
});
button.addEventListener('click', async () => {
  if (!pendingInstall) return;
  const event = pendingInstall;
  pendingInstall = null;
  button.hidden = true;
  try {
    await event.prompt();
    await event.userChoice;
  } catch {}
});
window.addEventListener('appinstalled', () => {
  pendingInstall = null;
  button.hidden = true;
});
if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* core app remains usable */
  });
}
