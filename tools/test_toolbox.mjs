// Checks that every toolbox link opens what it says. usage: node test_toolbox.mjs WWW_DATA_DIR
import fs from 'fs';
import { BOXES } from '../www/toolbox.js';
const J = p => JSON.parse(fs.readFileSync(`${process.argv[2]}/${p}`, 'utf8')), I = J('docs/index.json').docs, flat = s => s.toLowerCase().replace(/[^a-z0-9.]+/g, ' ');
let bad = 0, n = 0; const ok = (what, c) => { n++; if (!c) { bad++; console.log('FAIL', what); } };
for (const b of BOXES) {
  for (const [, L] of b.groups) for (const [id, , jumps = []] of L) { ok(id, I.some(d => d.id === id)); const P = J(`docs/${id}.json`).pages;
    for (const [p, t] of jumps) { const x = flat((P[p - 1] || '') + (I.find(d => d.id === id).toc.filter(e => e[2] === p).map(e => ' ' + e[1]).join(''))), w = flat(t).trim().split(' '); ok(`${id} p.${p} ${t}`, w.slice(1).every(y => x.includes(y)) && (/^[\d.]+$/.test(w[0]) ? new RegExp(`(^| )${w[0].replace(/\./g, '\\.')}\\.? ${w[1]}`).test(x) : true)); } }
  for (const [p, s, t] of b.cfr) { const x = J(`cfr/part-${p}.json`).sections.find(y => y.id === s); ok(`${s} ${t} | ${x?.head}`, x && flat(x.head).includes(flat(t).trim())); }
}
console.log(bad ? `${bad} of ${n} FAILED` : `ALL PASS, ${n} checks`); process.exit(bad ? 1 : 0);
