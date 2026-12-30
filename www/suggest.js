// What autocomplete offers, best first. No DOM access, so it can be tested in Node.
import { findNuclides, exactNuclide } from './decay.js';
import { BOXES, boxDocs } from './toolbox.js';
import { forms } from './match.js';
export const COMMON = 'H-3 C-14 F-18 P-32 S-35 Cr-51 Co-57 Co-60 Ni-63 Ga-67 Ge-68 Se-75 Kr-85 Sr-90 Y-90 Mo-99 Tc-99m Pd-103 Cd-109 In-111 I-123 I-125 I-131 Cs-137 Pm-147 Gd-153 Yb-169 Lu-177 Ir-192 Tl-201 Tl-204 Ra-223 Ra-226 Ac-225 Am-241 Cf-252'.split(' ');
const often = new Set(COMMON), SCOPE = { cfr:1, NUREG:2, IP:4, IMC:8, RG:16, MD:32, OTH:64, ENF:128, ALG:256, RIS:512, EGM:1024, dot:2048 };

// Isotopes for what has been typed: an exact name first, then the ones used most in byproduct materials work.
export function isotopesFor(list, q) {
  const x = exactNuclide(list, q), L = findNuclides(list, q).filter(n => n !== x);
  return [...(x ? [x] : []), ...L.filter(n => often.has(n.n)), ...L.filter(n => !often.has(n.n))];
}
const parts = s => s.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
// Every typed word must start a word of the title.
const starts = (w, t) => { const L = parts(t); return w.every(x => L.some(y => y.startsWith(x))); };

// S: suggest.json, E: events, N: nuclides, C: cfr/index.json, I: docs/index.json. Items: { t: text, k: kind, u: page to open } or { t, k } to search for.
export function searchFor({ S, N, C, C49 = { parts: [] }, I, E = [], P = [], F = [] }, text, scope = 'all', cased = x => x) {
  const q = text.toLowerCase().replace(/\s+/g, ' ').replace(/^[\s§"']+/, ''), w = parts(q); if (q.trim().length < 2 || !w.length) return [];
  const num = /^\d/.test(q) || /^part \d/.test(q), all = scope === 'all', cfr = all || scope === 'cfr', bits = all ? 4095 : SCOPE[scope];
  const terms = []; const take = (a, max, lead = '') => { for (const [t, m] of S.terms) { if (terms.length >= max) return; if (!(m & bits) || !t.startsWith(a)) continue;
    const i = t.lastIndexOf(' ') + 1; if (forms(t.slice(i)).some(f => terms.includes(lead + t.slice(0, i) + f))) continue; terms.push(lead + t); } };   // not both "leak test" and "leak tests"
  take(q, 5); const last = q.match(/^(.* )([a-z]{3,})$/); if (!terms.length && last) take(last[2], 3, last[1]);   // finish the last word of a longer query
  const iso = all && !/ \d*$|\d\./.test(q) ? isotopesFor(N, q).slice(0, 3) : [];
  const secs = []; for (const [on, B, L, url, name, tag] of [[cfr, C, S.sections, 'cfr', '10 CFR', 'Part '], [all || scope === 'dot', C49, S.sections49 || [], 'dot', '49 CFR', '49 CFR ']]) if (on) {
    const p = q.match(/^(?:part )?(\d+)$/); if (p) for (const x of B.parts) if (x.n.startsWith(p[1])) secs.push([x.n === p[1] ? 0 : 1, { t: `Part ${x.n}, ${cased(x.title)}`, k: name, u: `#/${url}/` + x.n }]);
    for (const [n, id, head] of L) { const r = id.startsWith(q) || p && n === p[1] ? 2 : /\[reserved\]/i.test(head) || !starts(w, head) ? 0 : head.toLowerCase().replace(/^§\s*\S+\s*/, '').startsWith(q) ? 3 : 4; if (r) secs.push([r, { t: head, k: tag + n, u: `#/${url}/${n}/${encodeURIComponent(id)}` }]); } }
  const S1 = secs.sort((a, b) => a[0] - b[0]).slice(0, num ? 8 : 4).map(x => x[1]);
  const box = boxDocs(scope), B1 = all && !num ? BOXES.filter(b => starts(w, b.name)).map(b => ({ t: b.name, k: 'Toolbox', u: '#/toolbox/' + b.id })) : [];
  const D1 = cfr && !all || scope === 'dot' ? [] : I.docs.filter(d => (all || d.type === scope || box.has(d.id)) && starts(w, d.label + ' ' + d.title)).slice(0, all ? 3 : 8).map(d => ({ t: `${d.label} ${d.title}`, k: 'Document', u: '#/doc/' + d.id }));
  const E1 = all && !num ? E.filter(e => starts(w, e.t)).slice(0, 2).map(e => ({ t: e.t, k: 'Event', u: '#/event/' + e.id })) : [];
  if (all && !num) E1.push(...F.filter(x => starts(w, x.t)).slice(0, 2).map(x => ({ t: x.t, u: x.u, k: 'Calculator' })));
  if (all && !num) E1.push(...[{ t: 'Transportation', u: '#/transport' }, { t: 'Shipment check', u: '#/ship' }, ...P.map(p => ({ t: p.t, u: '#/transport/' + p.id }))].filter(x => starts(w, x.t)).slice(0, 2).map(x => ({ ...x, k: 'Transportation' })));
  const T1 = terms.map(t => ({ t, k: 'Search' })), N1 = iso.map(n => ({ t: `${n.n} ${n.e}`, k: 'Isotope', u: '#/isotope/' + n.n }));
  return iso.length && /\d/.test(q) && exactNuclide(N, q) || /^[a-z]+[ -]?\d/.test(q) && !num ? [...N1, ...D1, ...S1, ...T1] : num ? [...S1, ...D1, ...N1, ...T1] : w.length > 1 ? [...B1, ...E1, ...T1, ...N1, ...S1, ...D1] : [...T1.slice(0, 3), ...B1, ...T1.slice(3), ...E1, ...N1, ...S1, ...D1];
}
