'use client';

export interface ServiceWorkerRegistrationCallbacks {
  onUpdateAvailable: (registration: ServiceWorkerRegistration) => void;
  onBackgroundSyncTrigger: () => void;
}

export async function cleanupDevServiceWorker(): Promise<void> {
  if (
    process.env.NODE_ENV !== 'development' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }

  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    const registrations = await navigator.serviceWorker.getRegistrations();
    const hadRegistrations = registrations.length > 0;

    await Promise.all(registrations.map((reg) => reg.unregister()));

    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('bukutoko-'))
          .map((key) => caches.delete(key))
      );
    }

    // Jika sebelumnya halaman dikontrol SW lama di mode dev, muat ulang sekali
    // agar chunk JS terbaru diambil langsung dari dev server tanpa cache basi.
    if (hadController && hadRegistrations) {
      const reloadKey = 'bukutoko_dev_sw_cleaned';
      if (!sessionStorage.getItem(reloadKey)) {
        sessionStorage.setItem(reloadKey, '1');
        window.location.reload();
      }
    }
  } catch {
    // Abaikan kegagalan pembersihan SW dev
  }
}

export function registerBukuTokoServiceWorker(
  callbacks: ServiceWorkerRegistrationCallbacks
): () => void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return () => {};
  }

  // Di next dev (Turbopack), URL chunk JS tidak memakai content-hash permanen
  // sehingga Cache-First SW dapat menyajikan bundle lama dan memicu hydration mismatch.
  if (process.env.NODE_ENV !== 'production') {
    void cleanupDevServiceWorker();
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

