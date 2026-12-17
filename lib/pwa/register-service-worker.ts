'use client';

export interface ServiceWorkerRegistrationCallbacks {
  onUpdateAvailable: (registration: ServiceWorkerRegistration) => void;
  onBackgroundSyncTrigger: () => void;
}

export function registerBukuTokoServiceWorker(
  callbacks: ServiceWorkerRegistrationCallbacks
): () => void {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return () => {};
  }

  let activeRegistration: ServiceWorkerRegistration | null = null;
  let unmounted = false;

  function handleMessage(event: MessageEvent) {
    if (event.data?.type === 'BACKGROUND_SYNC_TRIGGER') {
      callbacks.onBackgroundSyncTrigger();
    }
  }

  navigator.serviceWorker.addEventListener('message', handleMessage);

  navigator.serviceWorker
    .register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    })
    .then((registration) => {
      if (unmounted) return;
      activeRegistration = registration;

      if (registration.waiting) {
        callbacks.onUpdateAvailable(registration);
      }

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;

        installing.addEventListener('statechange', () => {
          if (
            installing.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            callbacks.onUpdateAvailable(registration);
          }
        });
      });
    })
    .catch((err) => {
      console.warn('Registrasi Service Worker gagal:', err);
    });

  function checkForUpdateOnFocus() {
    if (document.visibilityState === 'visible' && activeRegistration) {
      activeRegistration.update().catch(() => {});
    }
  }

  document.addEventListener('visibilitychange', checkForUpdateOnFocus);

  return () => {
    unmounted = true;
    navigator.serviceWorker.removeEventListener('message', handleMessage);
    document.removeEventListener('visibilitychange', checkForUpdateOnFocus);
  };
}

export function activateWaitingServiceWorker(
  registration: ServiceWorkerRegistration
): void {
  const waiting = registration.waiting;
  if (!waiting) return;

  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  waiting.postMessage({ type: 'SKIP_WAITING' });
}

