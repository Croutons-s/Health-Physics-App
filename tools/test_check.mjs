// usage: node test_check.mjs DATA_DIR   (needs network: compares against the live sites, then against simulated changes)
import fs from 'fs'; import { check } from '../www/check.js';
const W = JSON.parse(fs.readFileSync(process.argv[2] + '/docs/watch.json')), C = new Map();
const live = async u => { if (!C.has(u)) { const r = await fetch(u); if (!r.ok) throw Error(r.status); C.set(u, await r.text()); } return C.get(u); };
let bad = 0; const ok = (n, x, d = '') => { if (!x) bad++; console.log(x ? 'ok' : 'FAIL', n, d); };
let r = await check(live, W); ok('today: nothing new, nothing failed', !r.docs.length && !r.cfr.length && !r.failed.length, JSON.stringify(r));
r = await check(async u => (await live(u)).replace('ML24128A234', 'ML27001A001').replace(/ML19256C219/g, 'ML27002A002').replace('ML19232A081', 'ML27003A003').replace(/(1556)\/v22"/, '$1/v22"><a href="/x/consolidated-guidance-about-materials-licenses-nureg-1556/v23"'), W);
ok('finds new IP, NUREG, Reg Guide and a new volume', ['ip-87121', 'v9', 'rg-8.39'].every(i => r.docs.some(d => d.id === i)) && r.docs.some(d => d.note === 'Volume 23 is listed') && r.docs.length === 4, r.docs.map(d => d.name + ' ' + (d.ml || d.note)).join('; '));
r = await check(live, { ...W, cfr: { ...W.cfr, date: '2026-11-10' } }); ok('finds amended sections in bundled parts only', r.cfr.some(c => c.id === '70.11') && r.cfr.every(c => W.cfr.parts.includes(c.part)), r.cfr.length + ' sections');
r = await check(async () => { throw Error('offline'); }, W); ok('offline is reported as failed, never as up to date', r.failed.length === W.sources.length + 1);
r = await check(async () => '<html>redesigned</html>', W); ok('a page it cannot read is reported as failed', r.failed.length >= W.sources.length);
process.exit(bad ? 1 : 0);
