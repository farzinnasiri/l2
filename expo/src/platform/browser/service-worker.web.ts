import { useEffect } from 'react';

export function installWebApp() {
  if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Service workers are unavailable'));
  return navigator.serviceWorker.register('/sw.js');
}

export function useInstallableWebApp() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'development' &&
      /^(?:localhost|.+\.localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) {
      async function cleanup() {
        if ('serviceWorker' in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.map(registration => registration.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map(key => caches.delete(key)));
        }
      }
      void cleanup().catch(error => console.warn('Dev SW cleanup failed', error));
      return;
    }
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext || !('serviceWorker' in navigator)) return;
    void installWebApp().catch(() => { /* L2 remains available as a normal website. */ });
  }, []);
}
