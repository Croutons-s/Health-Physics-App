// Builds the autocomplete list from the bundled text: terms of one to three words used on many pages, and every 10 CFR section title.
// usage: node suggest.mjs WWW_DATA_DIR   Run after any refresh of the regulations or documents.
import fs from 'fs';
import { BOXES, boxDocs } from '../www/toolbox.js';
const [,, D] = process.argv, J = p => JSON.parse(fs.readFileSync(`${D}/${p}`, 'utf8')), SCOPE = { cfr:1, NUREG:2, IP:4, IMC:8, RG:16, MD:32, OTH:64, ENF:128, ALG:256, RIS:512, EGM:1024, dot:2048 };
const STOP = new Set('a about above according after all also although among an and another any appropriate are as at based be because been before being below between both but by can could did do does due during each either etc following for from had has have having he her his how however i if in into is it its made make may me might more must my no nor not of on one only or other otherwise our per please see shall she should since so some such than that the their them then there therefore these they this those three through to two under unless until up upon use used using via was we were what when where whether which while who why will with within without would yes you your'.split(' '));
const seen = new Map(), src = new Map(), sections = [], sections49 = [];
function add(text, scope, doc) {
  const page = new Set();
  for (const part of text.toLowerCase().replace(/[’]/g, "'").split(/[^a-z\s'-]+|\s-+\s|'s\b/)) { const w = part.split(/\s+/).filter(Boolean);
    for (let i = 0; i < w.length; i++) for (let n = 1; n <= 3 && i + n <= w.length; n++) { const g = w.slice(i, i + n);
      if (STOP.has(g[0]) || STOP.has(g[n - 1]) || !g.every(x => /^[a-z]+(-[a-z]+)*$/.test(x)) || g[0].length < 3 || g[n - 1].length < 3) continue; page.add(g.join(' ')); } }
  for (const g of page) { const e = seen.get(g) || [0, 0]; e[0]++; e[1] |= scope; seen.set(g, e); if (!src.has(g)) src.set(g, new Set()); src.get(g).add(doc); }
}
for (const [dir, list, bit, key] of [['cfr', sections, SCOPE.cfr, 'p'], ['cfr49', sections49, SCOPE.dot, 'd']]) for (const p of J(dir + '/index.json').parts) for (const s of J(`${dir}/part-${p.n}.json`).sections) { list.push([p.n, s.id, s.head]); add((s.head + ' . ' + s.html.replace(/<\/?(i|em|b|strong|sup|sub|a|span)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' . ')).replace(/&[a-z#0-9]+;/g, ' '), bit, key + p.n); }
const tags = BOXES.map(b => [SCOPE[b.id], boxDocs(b.id)]);
for (const d of J('docs/index.json').docs) for (const t of J(`docs/${d.id}.json`).pages) add(t, tags.reduce((m, [bit, L]) => L.has(d.id) ? m | bit : m, SCOPE[d.type]), d.id);
// A term must be common, and spread over several documents, so one document's page headers do not fill the list.
let L = [...seen].filter(([g, [c]]) => { const n = g.split(' ').length; return g.length > 3 && src.get(g).size >= 5 && c >= [0, 15, 14, 14][n]; });
// Drop "radiation safety" cut out of "radiation safety officer" when it hardly ever stands alone.
const inside = new Map(); for (const [g, [c]] of L) { const w = g.split(' '); for (let n = 1; n < w.length; n++) for (let i = 0; i + n <= w.length; i++) { const k = w.slice(i, i + n).join(' '); inside.set(k, Math.max(inside.get(k) || 0, c)); } }
L = L.filter(([g, [c]]) => (inside.get(g) || 0) < c * .85).sort((a, b) => b[1][0] - a[1][0]);
fs.writeFileSync(`${D}/suggest.json`, JSON.stringify({ terms: L.map(([g, [, m]]) => [g, m]), sections, sections49 }));
console.log(L.length, 'terms,', sections.length + sections49.length, 'sections,', fs.statSync(`${D}/suggest.json`).size, 'bytes');
