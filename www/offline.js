// Pure offline pack manager and environment helpers. No DOM access, so it can be tested in Node.
export const DATA_CACHE = 'hpfield-data-v1';
export const HASH_KEY = 'pwa-hashes';

export const PACKS = [
  {
    id: 'cfr',
    name: '10 CFR & 49 CFR regulations',
    desc: 'All 21 parts of 10 CFR, 10 parts of 49 CFR, Part 20 Appendix B table scans and DOT graphics',
    keys: ['cfr'],
  },
  {
    id: 'search',
    name: 'Document search & PDF viewer',
    desc: 'Full-text search across all 151 NRC documents, plus the offline PDF viewer engine and fonts',
    keys: ['search', 'pdfjs'],
  },
  {
    id: 'pdfs',
    name: 'All 151 NRC PDF documents',
    desc: 'NUREG-1556, NUREG-1757, NUREG-2155, Enforcement & Allegation manuals, IPs, IMCs, MDs, RG 8.39 and RISs',
    keys: ['pdfs'],
  },
];

export function formatBytes(n) {
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1048576) return `${Math.round(n / 1024)} KB`;
  const mb = n / 1048576;
  return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export function packFiles(manifest, packId) {
  const packs = manifest?.packs || {};
  if (packId === 'core') return (packs.core || []).slice();
  if (packId === 'all') return PACKS.flatMap(p => p.keys.flatMap(k => packs[k] || []));
  const def = PACKS.find(p => p.id === packId);
  if (!def) return (packs[packId] || []).slice();
  return def.keys.flatMap(k => packs[k] || []);
}

const cleanUrl = raw => {
  const s = typeof raw === 'string' ? raw : raw?.url || '';
  const i = s.indexOf('#');
  return i >= 0 ? s.slice(0, i) : s;
};

function summarize(entries, cachedUrlSet, savedHashes, baseUrl) {
  let cached = 0, current = 0, outdated = 0, missing = 0;
  let totalBytes = 0, cachedBytes = 0, remainingBytes = 0;
  for (const [rel, size, hash] of entries) {
    const url = new URL(rel, baseUrl).href;
    totalBytes += size;
    if (cachedUrlSet.has(url)) {
      cached++;
      cachedBytes += size;
      if (savedHashes?.[rel] && savedHashes[rel] !== hash) {
        outdated++;
        remainingBytes += size;
      } else {
        current++;
      }
    } else {
      missing++;
      remainingBytes += size;
    }
  }
  return { total: entries.length, cached, current, outdated, missing, totalBytes, cachedBytes, remainingBytes };
}

export function inspectOffline(manifest, cachedUrlSet, savedHashes, baseUrl) {
  const cached = cachedUrlSet instanceof Set ? cachedUrlSet : new Set([...(cachedUrlSet || [])].map(cleanUrl));
  const hashes = savedHashes || {};
  const core = summarize(packFiles(manifest, 'core'), cached, hashes, baseUrl);
  const packs = {};
  for (const p of PACKS) {
    packs[p.id] = summarize(packFiles(manifest, p.id), cached, hashes, baseUrl);
  }
  const all = summarize(packFiles(manifest, 'all'), cached, hashes, baseUrl);
  return { core, packs, all };
}

export function filesToDownload(manifest, packId, cachedUrlSet, savedHashes, baseUrl) {
  const cached = cachedUrlSet instanceof Set ? cachedUrlSet : new Set([...(cachedUrlSet || [])].map(cleanUrl));
  const hashes = savedHashes || {};
  return packFiles(manifest, packId).filter(([rel, , hash]) => {
    const url = new URL(rel, baseUrl).href;
    if (!cached.has(url)) return true;
    return Boolean(hashes[rel] && hashes[rel] !== hash);
  });
}

function isQuotaError(err) {
  return err?.name === 'QuotaExceededError' || /quota/i.test(String(err?.message || ''));
}

export async function downloadPack({
  manifest,
  packId,
  baseUrl,
  fetchFn = globalThis.fetch,
  cache,
  hashes = {},
  saveHashes = () => {},
  concurrency = 4,
  signal,
  onProgress = () => {},
}) {
  const keys = await cache.keys();
  const cachedSet = new Set(keys.map(cleanUrl));
  const nextHashes = { ...(hashes || {}) };
  const queue = filesToDownload(manifest, packId, cachedSet, nextHashes, baseUrl);
  const totalFiles = queue.length;
  const totalBytes = queue.reduce((s, x) => s + x[1], 0);
  const failed = [];
  let doneFiles = 0, doneBytes = 0, unsaved = 0, idx = 0, quotaExceeded = false, aborted = Boolean(signal?.aborted);

  if (!totalFiles || aborted) {
    return { doneFiles, totalFiles, doneBytes, totalBytes, failed, aborted, quotaExceeded };
  }

  const worker = async () => {
    while (idx < queue.length) {
      if (signal?.aborted) { aborted = true; break; }
      if (quotaExceeded) break;
      const [rel, size, hash] = queue[idx++];
      const url = new URL(rel, baseUrl).href;
      try {
        const res = await fetchFn(url, {
          signal,
          cache: 'no-cache',
          headers: { 'X-HP-Refresh': '1' },
        });
        if (!res || !res.ok || res.status !== 200) {
          failed.push({ path: rel, status: res?.status || 0 });
        } else {
          await cache.put(url, res);
          nextHashes[rel] = hash;
          doneFiles++;
          doneBytes += size;
          unsaved++;
          if (unsaved >= 8) {
            saveHashes(nextHashes);
            unsaved = 0;
          }
        }
      } catch (err) {
        if (err?.name === 'AbortError' || signal?.aborted) {
          aborted = true;
          break;
        }
        if (isQuotaError(err)) {
          quotaExceeded = true;
          break;
        }
        failed.push({ path: rel, error: err?.message || String(err) });
      }
      onProgress({ doneFiles, totalFiles, doneBytes, totalBytes, failedCount: failed.length });
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(Math.max(1, concurrency), queue.length) }, worker));
  } finally {
    if (unsaved > 0) saveHashes(nextHashes);
  }

  if (signal?.aborted) aborted = true;
  return { doneFiles, totalFiles, doneBytes, totalBytes, failed, aborted, quotaExceeded };
}

export async function clearOfflineData({ cacheStorage, cacheName = DATA_CACHE, saveHashes = () => {} }) {
  const deleted = await cacheStorage.delete(cacheName);
  saveHashes({});
  return deleted;
}

export function isIosDevice(ua = '', maxTouchPoints = 0) {
  return /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
}

export function isStandaloneMode(win) {
  return Boolean(win?.navigator?.standalone) || Boolean(win?.matchMedia?.('(display-mode: standalone)')?.matches);
}

export function envInfo(loc, nav, win) {
  const host = loc?.hostname || '';
  const isAndroid = host === 'app.local';
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const isWeb = !isAndroid;
  const hasNet = isAndroid || isLocal;
  const isIos = isIosDevice(nav?.userAgent || '', nav?.maxTouchPoints || 0);
  const isStandalone = isStandaloneMode(win);
  return { isAndroid, isLocal, isWeb, hasNet, isIos, isStandalone };
}
