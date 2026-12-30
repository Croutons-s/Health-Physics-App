// usage: node test_ship.mjs   Checks the shipment check against values worked out by hand from 49 CFR 172.403, 173.403, 173.425, 173.433 and 173.435.
import fs from 'fs'; import { classify, label, transportIndex, exceptedLimit, activityText, FORMS } from '../www/ship.js';
const J = JSON.parse(fs.readFileSync(new URL('../www/data/transport.json', import.meta.url))), E = k => J.n.find(x => x.k === k) || (() => { throw Error(k); })();
let fail = 0; const ok = (n, x, d = '') => { if (!x) fail++; console.log(x ? 'ok' : 'FAIL', n, d); }, Ci = 3.7e10, near = (a, b) => Math.abs(a / b - 1) < 1e-6;
const c = (L, form, o = {}) => classify({ items: L.map(([k, ci]) => ({ e: E(k), bq: ci * Ci })), form, ...o });
// one radionuclide
let r = c([['Ir-192', 100]], 'ss'); ok('Ir-192 100 Ci special form is Type B (A1 is 1 TBq, 27 Ci)', r.type === 'B' && near(r.typeA, 3.7) && r.isRq && !r.hrcq, r.typeA);
r = c([['Ir-192', 27.02]], 'ss'); ok('27.02 Ci is still Type A', r.type === 'A'); r = c([['Ir-192', 27.03]], 'ss'); ok('27.03 Ci is Type B', r.type === 'B');
r = classify({ items: [{ e: E('Ir-192'), bq: 1e12 }], form: 'ss' }); ok('exactly A1 is Type A', r.type === 'A');
r = c([['Cs-137', 0.008]], 'ss'); ok('8 mCi Cs-137 gauge source is under the 0.001 A1 limited quantity', r.type === 'excepted' && near(r.limited, 0.008 * 0.037 / 0.002) && !r.isRq); r = c([['Cs-137', 0.008], ['Am-241', 0.04]], 'ss'); ok('with 40 mCi Am-241 too', r.type === 'excepted' && near(r.limited, .148 + .04 * .037 / .01) && r.isRq, r.rq);   // RQ of Am-241 is 0.01 Ci
r = c([['Tc-99m', 0.03]], 'nl'); ok('30 mCi Tc-99m liquid is over the 1E-4 A2 limit', r.type === 'A' && near(r.limited, 0.03 * .037 / 4e-4), r.limited); r = c([['Tc-99m', 0.0108]], 'nl'); ok('10.8 mCi is under it', r.type === 'excepted');
r = c([['F-18', 0.5]], 'nl'); ok('500 mCi F-18 is Type A, no RQ', r.type === 'A' && !r.isRq); r = c([['I-131', 0.01]], 'nl'); ok('10 mCi I-131 is exactly an RQ', r.isRq); r = c([['I-131', 0.00999]], 'nl'); ok('9.99 mCi is not', !r.isRq);
// exempt
r = c([['Cs-137', 0.25e-6]], 'ns'); ok('0.25 µCi Cs-137 is under 10,000 Bq', r.type === 'exempt'); r = c([['Cs-137', 1e-6]], 'ns'); ok('1 µCi is not', r.type === 'excepted'); r = c([['Cs-137', 1e-6]], 'ns', { grams: 3700 }); ok('1 µCi in 3.7 kg is exactly 10 Bq/g, so exempt', r.type === 'exempt'); r = c([['Cs-137', 1e-6]], 'ns', { grams: 3000 }); ok('in 3 kg it is not', r.type === 'excepted');
// mixtures
r = c([['Co-60', 5.4], ['Cs-137', 8]], 'ns'); ok('mixture under 1 is Type A', r.type === 'A' && near(r.typeA, 5.4 * .037 / .4 + 8 * .037 / .6), r.typeA); r = c([['Co-60', 5.5], ['Cs-137', 8.2]], 'ns'); ok('mixture over 1 is Type B though each is under its A2', r.type === 'B', r.typeA);
r = c([['Co-60', 5], ['Cs-137', .1], ['H-3 (tritium)', .1]], 'ns'); ok('95% rule names Co-60 only', r.name.length === 1 && r.name[0].e.k === 'Co-60'); r = c([['Co-60', 5], ['Cs-137', 2]], 'ns'); ok('names both', r.name.length === 2);
// Mo-99 domestic value
r = c([['Mo-99', 18]], 'nl'); ok('18 Ci Mo-99 is Type A in domestic use', r.type === 'A'); r = c([['Mo-99', 18]], 'nl', { domestic: false }); ok('and Type B otherwise', r.type === 'B');
// unlimited, HRCQ
r = c([['U (dep)', 5]], 'ns'); ok('unlimited A2', r.typeA === 0 && r.type === 'excepted' && !r.rqKnown); r = c([['Co-60', 30000]], 'ss'); ok('30,000 Ci Co-60 is HRCQ by the 1,000 TBq limit', r.hrcq); r = c([['Co-60', 27000]], 'ss'); ok('27,000 Ci (999 TBq) is not', !r.hrcq && r.type === 'B');
r = c([['Am-241', 82]], 'ns'); ok('82 Ci Am-241 normal form is over 3,000 A2', r.hrcq); r = c([['Am-241', 80]], 'ns'); ok('80 Ci is not', !r.hrcq);
// instruments and tritium
r = c([['H-3 (tritium)', 20]], 'tg', { article: true }); ok('20 Ci exit sign is under 0.02 A2 (0.8 TBq)', r.type === 'excepted' && near(r.item, .74 / .8)); r = c([['H-3 (tritium)', 220]], 'tg', { article: true, count: 11 }); ok('11 signs, 220 Ci, over the package limit of 8 TBq', r.type === 'A' && r.item < 1 && r.items > 1, r.items);
r = c([['H-3 (tritium)', 90]], 'w2'); ok('tritiated water, middle row', r.type === 'excepted'); r = c([['H-3 (tritium)', 90]], 'w3'); ok('tritiated water, over 1 Ci/L', r.type === 'A'); r = c([['H-3 (tritium)', 90]], 'w1', { article: true }); ok('no instrument limits for tritiated water', r.type === 'A');
ok('limits', near(exceptedLimit(E('Co-60'), 'ns', 2, true), 4e-4) && near(exceptedLimit(E('Kr-85'), 'ng', 0, true), .01) && near(exceptedLimit(E('H-3 (tritium)'), 'ng', 2, true), .8) && exceptedLimit(E('U (nat)'), 'ns', 2, true) === null);
// labels: the example printed in 172.403(b), and every edge of the table in 172.403(c)
let l = label(60, .8); ok('172.403(b) example', l.cat === 2 && l.ti === .8 && !l.exclusive);
for (const [s, m, cat, ti, ex] of [[.5, .05, 0, 0, false], [.51, 0, 1, 0, false], [.4, .06, 1, .1, false], [50, 1, 1, 1, false], [50.1, 1, 2, 1, false], [50, 1.01, 2, 1.1, false], [200, 10, 2, 10, false], [200, 10.01, 2, 10.1, true], [201, 1, 2, 1, true], [1000, 12, 2, 12, true]]) { l = label(s, m); ok(`surface ${s}, 1 m ${m}`, l.cat === cat && l.ti === ti && l.exclusive === ex && !l.over, JSON.stringify(l)); }
ok('over 1,000 mrem/h', label(1001, 1).over); ok('HRCQ is always Yellow-III', label(.1, 0, true).cat === 2); ok('one reading is not enough', !label(.3, null).sure && !label(null, .5).sure && label(null, 3).sure && label(null, null).cat === null);
ok('TI rounds up, exact tenths stay', [1.2, 1.21, .3, .7, 2.9, 0.050001].map(transportIndex).join() === '1.2,1.3,0.3,0.7,2.9,0.1');
ok('activity text', activityText(1e12) === '1 TBq (27 Ci)' && activityText(3.7e8) === '370 MBq (10 mCi)' && activityText(3.7e10) === '37 GBq (1 Ci)', activityText(3.7e10));
// Table 4 of 173.425, read from the stored regulation
const S = JSON.parse(fs.readFileSync(new URL('../www/data/cfr49/part-173.json', import.meta.url))).sections, t4 = S.find(s => s.id === '173.425').html, rows = [...t4.matchAll(/<tr.*?<\/tr>/gs)].map(m => [...m[0].matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(x => x[1].replace(/<sup>(.*?)<\/sup>/g, '^$1').replace(/<[^>]+>/g, '').replace(/−/g, '-').replace(/\s+/g, ' ').trim()));
const num = s => { const m = /^(?:([\d.]+) × )?(?:10\^(-?\d+) )?A/.exec(s); return m ? +`${m[1] || 1}e${m[2] || 0}` : null; }, at = [['ss', 'Special form', 0], ['ns', 'Normal form', 0], ['nl', 'Other Liquids', 0], ['tg', 'Tritium', 0], ['sg', 'Special form', 1], ['ng', 'Normal form', 1]];
for (const [f, name, i] of at) { const row = rows.filter(r => r[0]?.startsWith(name))[i]; ok('Table 4 ' + FORMS[f].t, row && row.slice(1).map(num).join() === FORMS[f].lim.join(), row?.join(' | ')); }
const w = rows.filter(r => /TBq\/L/.test(r[0] || '')).map(r => parseFloat(r[3])); ok('Table 4 tritiated water', w.join() === [FORMS.w1, FORMS.w2, FORMS.w3].map(f => f.fixed).join(), w.join());
ok('Mo-99 domestic value', S.find(s => s.id === '173.435').html.replace(/<[^>]+>/g, '').includes('A2 = 0.74 TBq (20 Ci) for Mo-99 for domestic use'));
process.exit(fail ? 1 : 0);
