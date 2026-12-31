// Service worker for HP Field Reference offline PWA.
// APP_VERSION is stamped by tools/pwa_manifest.mjs whenever app or data files change.
const APP_VERSION = '1.5-3e774ea9';
const APP_CACHE = 'hpfield-app-' + APP_VERSION;
const DATA_CACHE = 'hpfield-data-v1';

const abs = p => new URL(p, self.registration.scope).href;
const cleanKey = raw => {
  const u = new URL(raw);
  u.hash = '';
  return u.href;
};

async function mapLimit(items, limit, fn) {
  let idx = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await fn(items[i]);
    }
  });
  await Promise.all(workers);
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const manifestUrl = abs('data/pwa-files.json');
    const res = await fetch(manifestUrl, { cache: 'no-cache' });
    if (!res.ok || res.status !== 200) throw new Error('Failed to load pwa-files.json');
    const manifestText = await res.text();
    const manifest = JSON.parse(manifestText);
    const cache = await caches.open(APP_CACHE);
    await cache.put(
      manifestUrl,
      new Response(manifestText, {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      })
    );

    const core = (manifest.packs && manifest.packs.core) || [];
    const indexUrl = abs('index.html');
    const rootUrl = abs('./');
    await mapLimit(core, 6, async entry => {
      const rel = entry[0];
      const url = abs(rel);
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok || r.status !== 200) {
        throw new Error('Failed to precache ' + rel + ' (' + r.status + ')');
      }
      if (url === indexUrl) {
        await cache.put(rootUrl, r.clone());
      }
      await cache.put(url, r);
    });
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter(n => n.startsWith('hpfield-app-') && n !== APP_CACHE)
        .map(n => caches.delete(n))
    );

    // Preserve DATA_CACHE so users keep offline PDFs/regulations across updates;
    // prune only paths that were completely removed from the manifest.
    try {
      const appCache = await caches.open(APP_CACHE);
      const mRes = await appCache.match(abs('data/pwa-files.json'));
      if (mRes) {
        const manifest = await mRes.json();
        const keep = new Set();
        const packs = manifest.packs || {};
        for (const name of Object.keys(packs)) {
          for (const entry of packs[name]) {
            keep.add(abs(entry[0]));
          }
        }
        const dataCache = await caches.open(DATA_CACHE);
        const keys = await dataCache.keys();
        await Promise.all(
          keys
            .filter(req => !keep.has(cleanKey(req.url)))
            .map(req => dataCache.delete(req))
        );
      }
    } catch (_) {
      // Never fail activation or wipe offline data if pruning hits an error.
    }
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.href.startsWith(self.registration.scope)) return;
  if (url.pathname.endsWith('/net')) return;
  if (req.headers.get('x-hp-refresh') === '1') return;

  const key = cleanKey(url.href);
  const manifestUrl = abs('data/pwa-files.json');

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const appCache = await caches.open(APP_CACHE);
      const hit = await appCache.match(abs('index.html'));
      if (hit) return hit;
      return fetch(req);
    })());
    return;
  }

  if (key === manifestUrl) {
    event.respondWith((async () => {
      const appCache = await caches.open(APP_CACHE);
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok && res.status === 200) {
          await appCache.put(manifestUrl, res.clone());
        }
        return res;
      } catch (err) {
        const hit = await appCache.match(manifestUrl);
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const appCache = await caches.open(APP_CACHE);
    const appHit = await appCache.match(key);
    if (appHit) return appHit;

    const dataCache = await caches.open(DATA_CACHE);
    const dataHit = await dataCache.match(key);
    if (dataHit) return dataHit;

    const res = await fetch(req);
    if (res.ok && res.status === 200) {
      const copy = res.clone();
      event.waitUntil(
        dataCache.put(key, copy).catch(() => {})
      );
    }
    return res;
  })());
});
