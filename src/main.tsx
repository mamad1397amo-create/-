import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { applyTheme, loadTheme } from './lib/theme.ts';
import App from './App.tsx';
import './index.css';

applyTheme(loadTheme());

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Check for newly published app updates immediately and when returning to the app
    const checkUpdate = () => {
      if (navigator.onLine) {
        void registration.update().catch(() => {});
      }
    };
    setInterval(checkUpdate, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkUpdate();
    });
  },
});

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(<App />);
