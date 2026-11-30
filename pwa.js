let installEvent = null;
const standalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
window.rallyPWA = {
  installed: standalone(),
  ready: false,
  canPrompt: false,
  async install() {
    if (!installEvent) return false;
    const event = installEvent;
    installEvent = null;
    this.canPrompt = false;
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === 'accepted') this.installed = true;
    window.dispatchEvent(new Event('rally-pwa-change'));
    return choice.outcome === 'accepted';
  }
};
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installEvent = event;
  window.rallyPWA.canPrompt = true;
  window.dispatchEvent(new Event('rally-pwa-change'));
});
window.addEventListener('appinstalled', () => {
  window.rallyPWA.installed = true;
  installEvent = null;
  window.dispatchEvent(new Event('rally-pwa-change'));
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
      await navigator.serviceWorker.ready;
      window.rallyPWA.ready = true;
    } catch {
      window.rallyPWA.ready = false;
    }
    window.dispatchEvent(new Event('rally-pwa-change'));
  });
}
