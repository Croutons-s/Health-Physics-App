// Unit tests for www/offline.js and consistency checks for PWA assets.
// Usage: node tools/test_offline.mjs [www/data]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DATA_CACHE,
  PACKS,
  formatBytes,
  packFiles,
  inspectOffline,
  filesToDownload,
  downloadPack,
  clearOfflineData,
  isIosDevice,
  isStandaloneMode,
  envInfo,
} from '../www/offline.js';
import { checkManifest, readSwVersion } from './pwa_manifest.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(ROOT, 'www');
const BASE = 'https://croutons-s.github.io/Health-Physics-App/';

let fails = 0;
async function test(name, fn) {
  try {
    await fn();
    console.log('ok', name);
  } catch (e) {
    fails++;
    console.log('FAIL', name, e.message);
  }
}

await test('formatBytes formats units cleanly', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(-5), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(450 * 1024), '450 KB');
  assert.equal(formatBytes(10.6 * 1048576), '10.6 MB');
  assert.equal(formatBytes(145.2 * 1048576), '145 MB');
});

const SAMPLE = {
  version: '1.4-test1234',
  coreHash: 'core1234',
  packs: {
    core: [['index.html', 1000, 'h_idx'], ['app.js', 2000, 'h_app']],
    cfr: [['data/cfr/part-20.json', 3000, 'h_p20'], ['data/cfr/img/a.png', 4000, 'h_img']],
    search: [['data/docs/v1.json', 5000, 'h_v1j']],
    pdfjs: [['lib/pdf.min.mjs', 6000, 'h_pdf']],
    pdfs: [['data/docs/v1.pdf', 7000, 'h_v1p'], ['data/docs/v2.pdf', 8000, 'h_v2p']],
  },
};

await test('packFiles combines search and pdfjs and aggregates all', () => {
  assert.deepEqual(PACKS.map(p => p.id), ['cfr', 'search', 'pdfs']);
  assert.equal(packFiles(SAMPLE, 'core').length, 2);
  assert.equal(packFiles(SAMPLE, 'cfr').length, 2);
  assert.deepEqual(
    packFiles(SAMPLE, 'search').map(x => x[0]),
    ['data/docs/v1.json', 'lib/pdf.min.mjs']
  );
  assert.equal(packFiles(SAMPLE, 'pdfs').length, 2);
  assert.equal(packFiles(SAMPLE, 'all').length, 6);
});

await test('inspectOffline handles empty, partial, full, runtime-cached, evicted, and outdated files', () => {
  // Empty cache (even with stale hashes simulating iOS eviction!)
  const evicted = inspectOffline(
    SAMPLE,
    new Set(),
    { 'data/cfr/part-20.json': 'h_p20', 'data/docs/v1.pdf': 'h_v1p' },
    BASE
  );
  assert.equal(evicted.core.missing, 2);
  assert.equal(evicted.all.cached, 0);
  assert.equal(evicted.all.missing, 6);
  assert.equal(evicted.all.remainingBytes, 33000);

  // Runtime-cached (in cache without hash) + outdated (in cache with old hash)
  const urls = new Set([
    BASE + 'index.html',
    BASE + 'app.js',
    BASE + 'data/cfr/part-20.json',
    BASE + 'data/docs/v1.pdf',
  ]);
  const hashes = {
    'data/cfr/part-20.json': 'OLD_HASH',
    // v1.pdf has no hash -> treated as current (runtime cached)
  };
  const part = inspectOffline(SAMPLE, urls, hashes, BASE);
  assert.equal(part.core.missing, 0);
  assert.equal(part.core.cached, 2);
  assert.equal(part.packs.cfr.cached, 1);
  assert.equal(part.packs.cfr.outdated, 1);
  assert.equal(part.packs.cfr.missing, 1);
  assert.equal(part.packs.cfr.remainingBytes, 7000);
  assert.equal(part.packs.pdfs.cached, 1);
  assert.equal(part.packs.pdfs.current, 1);
  assert.equal(part.packs.pdfs.outdated, 0);
  assert.equal(part.packs.pdfs.missing, 1);

  const todo = filesToDownload(SAMPLE, 'cfr', urls, hashes, BASE).map(x => x[0]);
  assert.deepEqual(todo, ['data/cfr/part-20.json', 'data/cfr/img/a.png']);

  // Full cache with matching hashes
  const fullUrls = new Set([
    ...packFiles(SAMPLE, 'core').map(x => BASE + x[0]),
    ...packFiles(SAMPLE, 'all').map(x => BASE + x[0]),
  ]);
  const fullHashes = Object.fromEntries(packFiles(SAMPLE, 'all').map(x => [x[0], x[2]]));
  const full = inspectOffline(SAMPLE, fullUrls, fullHashes, BASE);
  assert.equal(full.all.missing, 0);
  assert.equal(full.all.outdated, 0);
  assert.equal(full.all.remainingBytes, 0);
  assert.equal(full.all.cachedBytes, full.all.totalBytes);
});

function makeMemCache(initial = []) {
  const map = new Map(initial.map(u => [u, { status: 200 }]));
  return {
    map,
    async keys() { return [...map.keys()].map(url => ({ url })); },
    async put(url, res) { map.set(url, res); },
  };
}

await test('downloadPack enforces bounded concurrency, resumes, updates outdated, and tracks non-200 errors', async () => {
  const cache = makeMemCache([
    BASE + 'data/cfr/part-20.json', // outdated
    BASE + 'data/docs/v1.pdf',       // current (already cached)
  ]);
  let saved = { 'data/cfr/part-20.json': 'OLD', 'data/docs/v1.pdf': 'h_v1p' };
  const requested = [];
  let inFlight = 0, maxInFlight = 0;

  const res = await downloadPack({
    manifest: SAMPLE,
    packId: 'all',
    baseUrl: BASE,
    cache,
    hashes: saved,
    saveHashes: h => { saved = { ...h }; },
    concurrency: 2,
    fetchFn: async (url, opts) => {
      assert.equal(opts.headers['X-HP-Refresh'], '1');
      requested.push(url);
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise(r => setTimeout(r, 10));
      inFlight--;
      if (url.endsWith('v2.pdf')) return { ok: false, status: 404 };
      return { ok: true, status: 200 };
    },
  });

  assert.ok(maxInFlight <= 2, `Expected max concurrency <= 2, got ${maxInFlight}`);
  assert.ok(!requested.includes(BASE + 'data/docs/v1.pdf'), 'Should skip already-current file');
  assert.ok(requested.includes(BASE + 'data/cfr/part-20.json'), 'Should re-fetch outdated file');
  assert.equal(res.totalFiles, 5);
  assert.equal(res.doneFiles, 4);
  assert.equal(res.failed.length, 1);
  assert.equal(res.failed[0].path, 'data/docs/v2.pdf');
  assert.equal(res.aborted, false);
  assert.equal(res.quotaExceeded, false);
  assert.equal(saved['data/cfr/part-20.json'], 'h_p20');
  assert.equal(saved['data/docs/v2.pdf'], undefined);
});

await test('downloadPack stops cleanly on abort and QuotaExceededError while keeping prior saves', async () => {
  // Abort test
  const ac = new AbortController();
  const c1 = makeMemCache();
  let saved1 = {};
  const r1 = await downloadPack({
    manifest: SAMPLE,
    packId: 'all',
    baseUrl: BASE,
    cache: c1,
    hashes: {},
    saveHashes: h => { saved1 = { ...h }; },
    concurrency: 1,
    signal: ac.signal,
    fetchFn: async url => {
      if (c1.map.size >= 1) ac.abort();
      if (ac.signal.aborted) {
        const e = new Error('aborted');
        e.name = 'AbortError';
        throw e;
      }
      return { ok: true, status: 200 };
    },
  });
  assert.equal(r1.aborted, true);
  assert.equal(r1.doneFiles, 1);
  assert.equal(Object.keys(saved1).length, 1);

  // Quota test
  let saved2 = {};
  let puts = 0;
  const c2 = {
    map: new Map(),
    async keys() { return [...this.map.keys()].map(url => ({ url })); },
    async put(url, res) {
      puts++;
      if (puts >= 2) {
        const e = new Error('Quota exceeded');
        e.name = 'QuotaExceededError';
        throw e;
      }
      this.map.set(url, res);
    },
  };
  const r2 = await downloadPack({
    manifest: SAMPLE,
    packId: 'all',
    baseUrl: BASE,
    cache: c2,
    hashes: {},
    saveHashes: h => { saved2 = { ...h }; },
    concurrency: 1,
    fetchFn: async () => ({ ok: true, status: 200 }),
  });
  assert.equal(r2.quotaExceeded, true);
  assert.equal(r2.doneFiles, 1);
  assert.equal(c2.map.size, 1);
  assert.equal(Object.keys(saved2).length, 1);
});

await test('clearOfflineData deletes DATA_CACHE and resets hashes', async () => {
  const deleted = [];
  let saved = { a: '1' };
  const ok = await clearOfflineData({
    cacheStorage: { async delete(name) { deleted.push(name); return true; } },
    saveHashes: h => { saved = h; },
  });
  assert.equal(ok, true);
  assert.deepEqual(deleted, [DATA_CACHE]);
  assert.deepEqual(saved, {});
});

await test('isIosDevice, isStandaloneMode, and envInfo detect platforms accurately', () => {
  assert.equal(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true);
  assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), false);
  assert.equal(isIosDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8)', 5), false);

  assert.equal(isStandaloneMode({ navigator: { standalone: true } }), true);
  assert.equal(isStandaloneMode({ navigator: {}, matchMedia: q => ({ matches: q.includes('standalone') }) }), true);
  assert.equal(isStandaloneMode({ navigator: {}, matchMedia: () => ({ matches: false }) }), false);

  const andEnv = envInfo({ hostname: 'app.local' }, { userAgent: 'Android', maxTouchPoints: 5 }, {});
  assert.equal(andEnv.isAndroid, true);
  assert.equal(andEnv.isWeb, false);
  assert.equal(andEnv.hasNet, true);

  const locEnv = envInfo({ hostname: 'localhost' }, { userAgent: 'Chrome', maxTouchPoints: 0 }, {});
  assert.equal(locEnv.isWeb, true);
  assert.equal(locEnv.isLocal, true);
  assert.equal(locEnv.hasNet, true);

  const ghEnv = envInfo({ hostname: 'croutons-s.github.io' }, { userAgent: 'iPhone', maxTouchPoints: 5 }, { navigator: { standalone: true } });
  assert.equal(ghEnv.isWeb, true);
  assert.equal(ghEnv.hasNet, false);
  assert.equal(ghEnv.isIos, true);
  assert.equal(ghEnv.isStandalone, true);

  const customEnv = envInfo({ hostname: 'hp.example.org' }, { userAgent: 'Safari', maxTouchPoints: 0 }, {});
  assert.equal(customEnv.isWeb, true);
  assert.equal(customEnv.hasNet, false);
});

await test('www/data/pwa-files.json, manifest.webmanifest, icons, and sw.js are consistent', () => {
  const errors = checkManifest(WWW);
  assert.deepEqual(errors, [], errors.join('; '));

  const wm = JSON.parse(fs.readFileSync(path.join(WWW, 'manifest.webmanifest'), 'utf8'));
  assert.equal(wm.display, 'standalone');
  assert.equal(wm.start_url, './');
  assert.equal(wm.scope, './');
  for (const icon of wm.icons) {
    assert.ok(fs.existsSync(path.join(WWW, icon.src)), `Missing manifest icon: ${icon.src}`);
  }
  assert.ok(fs.existsSync(path.join(WWW, 'icons/apple-touch-icon.png')));
  assert.ok(fs.existsSync(path.join(WWW, 'icons/icon.svg')));

  const pf = JSON.parse(fs.readFileSync(path.join(WWW, 'data/pwa-files.json'), 'utf8'));
  assert.equal(readSwVersion(path.join(WWW, 'sw.js')), pf.version);
});

console.log(fails ? `FAILURES ${fails}` : 'ALL PASS');
process.exit(fails ? 1 : 0);
