#!/usr/bin/env node
// Generates or checks <WWW_DIR>/data/pwa-files.json and stamps APP_VERSION in <WWW_DIR>/sw.js.
// Usage:
//   node tools/pwa_manifest.mjs [--version <v>] <WWW_DIR>
//   node tools/pwa_manifest.mjs --check [--version <v>] <WWW_DIR>
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PACK_NAMES = ['core', 'cfr', 'search', 'pdfjs', 'pdfs'];
const EXCLUDED = new Set(['sw.js', 'data/pwa-files.json', 'data/docs/watch.json', 'lib/LICENSE']);

export function sha256_8(input) {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 8);
}

export function isExcluded(rel) {
  if (EXCLUDED.has(rel)) return true;
  return rel.split('/').some(seg => seg.startsWith('.'));
}

export function categorize(rel) {
  if (
    rel === 'index.html' ||
    rel === 'app.css' ||
    rel === 'manifest.webmanifest' ||
    /^[^/]+\.js$/.test(rel) ||
    /^icons\/[^/]+$/.test(rel) ||
    /^data\/[^/]+\.(json|txt)$/.test(rel) ||
    rel === 'data/cfr/index.json' ||
    rel === 'data/cfr/appb.json' ||
    rel === 'data/cfr49/index.json' ||
    rel === 'data/docs/index.json'
  ) {
    return 'core';
  }
  if (
    /^data\/cfr\/part-[^/]+\.json$/.test(rel) ||
    /^data\/cfr\/img\/[^/]+$/.test(rel) ||
    /^data\/cfr49\/part-[^/]+\.json$/.test(rel) ||
    /^data\/cfr49\/img\/[^/]+$/.test(rel)
  ) {
    return 'cfr';
  }
  if (/^data\/docs\/[^/]+\.json$/.test(rel)) {
    return 'search';
  }
  if (
    rel === 'lib/pdf.min.mjs' ||
    rel === 'lib/pdf.worker.min.mjs' ||
    /^lib\/cmaps\/[^/]+$/.test(rel) ||
    /^lib\/standard_fonts\/[^/]+$/.test(rel)
  ) {
    return 'pdfjs';
  }
  if (/^data\/docs\/[^/]+\.pdf$/.test(rel)) {
    return 'pdfs';
  }
  return null;
}

function walkFiles(rootDir, curDir = rootDir, out = []) {
  for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
    const full = path.join(curDir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(rootDir, full, out);
    } else if (entry.isFile()) {
      out.push(path.relative(rootDir, full).split(path.sep).join('/'));
    }
  }
  return out;
}

export function readAppVersion(override) {
  if (override) return override;
  const manifestPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../android/AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    const xml = fs.readFileSync(manifestPath, 'utf8');
    const m = xml.match(/android:versionName="([^"]+)"/);
    if (m) return m[1];
  }
  return '1.4';
}

export function buildManifest(wwwDir, appVersion = readAppVersion()) {
  const dir = path.resolve(wwwDir);
  const files = walkFiles(dir).sort();
  const packs = Object.fromEntries(PACK_NAMES.map(k => [k, []]));
  const unknown = [];

  for (const rel of files) {
    if (isExcluded(rel)) continue;
    const cat = categorize(rel);
    if (!cat) {
      unknown.push(rel);
      continue;
    }
    const buf = fs.readFileSync(path.join(dir, rel));
    packs[cat].push([rel, buf.byteLength, sha256_8(buf)]);
  }

  if (unknown.length) {
    throw new Error(`Uncategorized file(s) in ${wwwDir}: ${unknown.join(', ')}`);
  }

  const coreHash = sha256_8(JSON.stringify(packs.core));
  const allHash = sha256_8(JSON.stringify(packs));
  return {
    version: `${appVersion}-${allHash}`,
    coreHash,
    packs,
  };
}

export function readSwVersion(swPath) {
  const src = fs.readFileSync(swPath, 'utf8');
  const m = src.match(/^const APP_VERSION = '([^']+)';/m);
  return m ? m[1] : null;
}

export function stampSwVersion(swPath, version) {
  const src = fs.readFileSync(swPath, 'utf8');
  const re = /^const APP_VERSION = '[^']*';/m;
  if (!re.test(src)) {
    throw new Error(`Could not find APP_VERSION constant in ${swPath}`);
  }
  const next = src.replace(re, `const APP_VERSION = '${version}';`);
  if (next !== src) fs.writeFileSync(swPath, next, 'utf8');
}

export function checkManifest(wwwDir, appVersion = readAppVersion()) {
  const dir = path.resolve(wwwDir);
  const manifestPath = path.join(dir, 'data', 'pwa-files.json');
  const swPath = path.join(dir, 'sw.js');
  const errors = [];

  if (!fs.existsSync(manifestPath)) {
    return [`Missing ${manifestPath}. Run: node tools/pwa_manifest.mjs ${wwwDir}`];
  }

  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (e) {
    return [`Invalid JSON in ${manifestPath}: ${e.message}`];
  }

  let expected;
  try {
    expected = buildManifest(dir, appVersion);
  } catch (e) {
    return [e.message];
  }

  if (saved.version !== expected.version) {
    errors.push(`Manifest version mismatch: saved ${saved.version}, expected ${expected.version}`);
  }
  if (saved.coreHash !== expected.coreHash) {
    errors.push(`Manifest coreHash mismatch: saved ${saved.coreHash}, expected ${expected.coreHash}`);
  }

  for (const name of PACK_NAMES) {
    const a = new Map((saved.packs?.[name] || []).map(x => [x[0], x]));
    const b = new Map(expected.packs[name].map(x => [x[0], x]));
    for (const [p, entry] of b) {
      const cur = a.get(p);
      if (!cur) errors.push(`Missing from ${name}: ${p}`);
      else if (cur[1] !== entry[1] || cur[2] !== entry[2]) {
        errors.push(`Changed in ${name}: ${p} (saved ${cur[1]}/${cur[2]}, actual ${entry[1]}/${entry[2]})`);
      }
    }
    for (const p of a.keys()) {
      if (!b.has(p)) errors.push(`Extra entry in ${name}: ${p}`);
    }
  }

  if (fs.existsSync(swPath)) {
    const swVer = readSwVersion(swPath);
    if (swVer !== expected.version) {
      errors.push(`sw.js APP_VERSION mismatch: found ${swVer}, expected ${expected.version}`);
    }
  }

  return errors;
}

function main(argv) {
  let check = false;
  let versionOverride = null;
  let wwwDir = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') check = true;
    else if (arg === '--version') versionOverride = argv[++i];
    else if (!wwwDir) wwwDir = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }

  if (!wwwDir) {
    console.error('Usage: node tools/pwa_manifest.mjs [--check] [--version <v>] <WWW_DIR>');
    process.exit(2);
  }

  const appVersion = readAppVersion(versionOverride);
  if (check) {
    const errors = checkManifest(wwwDir, appVersion);
    if (errors.length) {
      for (const e of errors.slice(0, 40)) console.error(`ERROR: ${e}`);
      if (errors.length > 40) console.error(`...and ${errors.length - 40} more error(s)`);
      process.exit(1);
    }
    const saved = JSON.parse(fs.readFileSync(path.join(wwwDir, 'data', 'pwa-files.json'), 'utf8'));
    console.log(`ok pwa-files.json ${saved.version}`);
    return;
  }

  const manifest = buildManifest(wwwDir, appVersion);
  const outPath = path.join(wwwDir, 'data', 'pwa-files.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(manifest) + '\n', 'utf8');

  const swPath = path.join(wwwDir, 'sw.js');
  if (fs.existsSync(swPath)) {
    stampSwVersion(swPath, manifest.version);
  }

  for (const name of PACK_NAMES) {
    const bytes = manifest.packs[name].reduce((s, x) => s + x[1], 0);
    console.log(`${name.padEnd(7)} ${String(manifest.packs[name].length).padStart(4)} files  ${(bytes / 1048576).toFixed(2).padStart(6)} MiB`);
  }
  console.log(`Wrote ${outPath} (${manifest.version})`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
