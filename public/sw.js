const CACHE_VERSION = 'v2';
const STATIC_CACHE = `bukutoko-static-${CACHE_VERSION}`;
const PAGES_CACHE = `bukutoko-pages-${CACHE_VERSION}`;

const PRECACHE_STATIC = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/icon.png',
  '/background.webp',
];

const PRECACHE_PAGES = ['/offline'];

function isStaticAsset(pathname) {
  if (
    pathname.includes('webpack-hmr') ||
    pathname.includes('turbopack-hmr') ||
    pathname.includes('hot-update')
  ) {
    return false;
  }
  if (pathname.startsWith('/_next/static/')) return true;
  if (pathname.startsWith('/_next/image')) return true;
  return /\.(?:js|css|woff|woff2|ttf|otf|png|webp|jpg|jpeg|svg|ico)$/i.test(
    pathname
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await Promise.allSettled(
        PRECACHE_STATIC.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res.ok) return staticCache.put(url, res);
          })
        )
      );

      const pagesCache = await caches.open(PAGES_CACHE);
      await Promise.allSettled(
        PRECACHE_PAGES.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res.ok && !res.redirected) return pagesCache.put(url, res);
          })
        )
      );
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== STATIC_CACHE && key !== PAGES_CACHE) {
            return caches.delete(key);
          }
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Network Only mutlak untuk seluruh API transaksi, autentikasi, dan health
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Cache First untuk aset statis (JS, CSS, font lokal, logo, gambar)
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request, { cacheName: STATIC_CACHE });
        if (cached) return cached;

        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, networkRes.clone());
          }
          return networkRes;
        } catch {
          return new Response('', { status: 504, statusText: 'Offline' });
        }
      })()
    );
    return;
  }

  // Network First dengan fallback offline untuk navigasi halaman
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (
            networkRes.ok &&
            !networkRes.redirected &&
            (url.pathname === '/' || url.pathname === '/offline')
          ) {
            const cache = await caches.open(PAGES_CACHE);
            cache.put(url.pathname, networkRes.clone());
          }
          return networkRes;
        } catch {
          if (url.pathname === '/') {
            const cachedRoot = await caches.match('/', {
              cacheName: PAGES_CACHE,
            });
            if (cachedRoot) return cachedRoot;
          }

          const cachedOfflinePage = await caches.match('/offline', {
            cacheName: PAGES_CACHE,
          });
          if (cachedOfflinePage) return cachedOfflinePage;

          const cachedFallbackHtml = await caches.match('/offline.html', {
            cacheName: STATIC_CACHE,
          });
          if (cachedFallbackHtml) return cachedFallbackHtml;

          return new Response(
            'Perangkat sedang offline. Silakan buka kembali saat terhubung ke internet.',
            { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
          );
        }
      })()
    );
  }
});

// Background Sync fallback (jika browser mendukung SyncManager)
self.addEventListener('sync', (event) => {
  if (event.tag !== 'bukutoko-sync-transactions') return;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      if (windowClients.length > 0) {
        for (const client of windowClients) {
          client.postMessage({ type: 'BACKGROUND_SYNC_TRIGGER' });
        }
        return;
      }

      // Jika tidak ada tab terbuka, baca antrean PENDING langsung dari IndexedDB
      await syncQueueDirectlyFromSw();
    })()
  );
});

function openOfflineIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('bukutoko-offline', 1);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function syncQueueDirectlyFromSw() {
  let db;
  try {
    db = await openOfflineIdb();
  } catch {
    return;
  }

  try {
    const queueItems = await new Promise((resolve, reject) => {
      const tx = db.transaction('syncQueue', 'readonly');
      const req = tx.objectStore('syncQueue').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });

    const pending = queueItems.filter((item) => item.status === 'PENDING');
    if (pending.length === 0) return;

    const res = await fetch('/api/transactions/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        operations: pending.slice(0, 20).map((item) => ({
          operationId: item.operationId,
          type: item.type,
          transactionId: item.transactionId,
          payload: item.payload,
          baseUpdatedAt: item.baseUpdatedAt,
        })),
      }),
    });

    if (!res.ok) return;
    const json = await res.json();
    const outcomes = new Map(
      (json.results || []).map((r) => [r.operationId, r])
    );

    await new Promise((resolve, reject) => {
      const tx = db.transaction(['syncQueue', 'transactions'], 'readwrite');
      const qStore = tx.objectStore('syncQueue');
      const tStore = tx.objectStore('transactions');

      for (const item of pending.slice(0, 20)) {
        const out = outcomes.get(item.operationId);
        if (!out) continue;
        if (out.status === 'SYNCED') {
          qStore.delete(item.id);
          if (item.type === 'DELETE') {
            tStore.delete(item.transactionId);
          } else if (out.transaction) {
            tStore.put({
              ...out.transaction,
              syncStatus: 'SYNCED',
              localDeleted: false,
            });
          }
        }
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Akan dicoba kembali saat foreground sync berjalan
  } finally {
    db.close();
  }
}

