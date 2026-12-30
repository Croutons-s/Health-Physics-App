// usage: node test_dose.mjs. Checks the dose tables, the calculation and the search.
import fs from 'fs'; import { doseFor, doseAges, doseSearch, DOSE_COMMON } from '../www/dose.js';
const R = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8'), rows = f => R(f).split('\n').filter(l => l && l[0] !== '#').map(l => l.split('\t'));
let bad = 0; const ok = (n, x, d = '') => { if (!x) bad++; console.log(x ? 'ok' : 'FAIL', n, d); }, near = (a, b, t = 1e-9) => Math.abs(a / b - 1) < t;
const L = JSON.parse(R('../www/data/dose.json')), O = rows('dose_organs.tsv'), E = rows('dose_effective.tsv'), N = new Set(JSON.parse(R('../www/data/nuclides.json')).nuclides.map(n => n.n));
const get = n => L.find(g => `${g.n} ${g.a}` === n);
// The report prints every value in two units. A misread digit breaks the 3.7 ratio, within rounding of two figures.
const half = v => .05 * 10 ** Number(v.split('E')[1]), pair = O.filter(r => r[7]);
const off = pair.filter(r => Math.max((r[6] - half(r[6])) * 3.7, r[7] - half(r[7])) > Math.min((+r[6] + half(r[6])) * 3.7, +r[7] + half(r[7])) * 1.004);
ok('organ doses agree in both units', !off.length, `${pair.length} values ${off.map(r => r.join(' '))}`);
ok('effective dose is the mean of male and female', E.every(r => Math.abs((+r[5] + +r[6]) / 2 / r[4] - 1) < .016), E.length + ' rows');
ok('nuclides are in the isotope list', L.every(g => N.has(g.n))); ok('common agents exist', DOSE_COMMON.every(get), DOSE_COMMON.filter(n => !get(n)).join());
ok('names unique', new Set(L.map(g => g.n + g.a)).size === L.length, L.length);
ok('every organ table is reachable', L.every(g => (g.t || []).every((t, i) => g.c.some(c => doseFor(g, c.c, 1).tables.some(x => x.p === t.p)))));
ok('left-out rows are not in the app', E.filter(r => r[7]).every(r => !get(`${r[0]} ${r[1]}`)?.c.some(c => c.c === r[2] && c.e)), E.filter(r => r[7]).length + ' rows');
// More iodine in the thyroid, or longer rebreathing, must give more dose.
for (const n of ['I-123', 'I-124', 'I-125', 'I-131']) { const g = get(n + ' sodium iodide'), v = [5, 15, 25, 35, 45, 55].map(p => g.c.find(c => c.c === p + '% thyroid uptake').e[0]); ok(n + ' dose rises with uptake', v.every((x, i) => !i || x > v[i - 1])); }
// Worked by hand from the printed tables.
let r = doseFor(get('F-18 FDG'), '', 370); ok('10 mCi FDG', near(r.e[0], 6.327) && r.tables[0].rows[0][0] === 'Urinary bladder wall', `${r.e[0]} mSv, ${r.tables[0].rows[0]}`);
r = doseFor(get('Tc-99m phosphates and phosphonates (MDP, HMDP, PYP)'), 'normal uptake and excretion', 740); const m = r.tables.find(t => t.n === 'MDP'); ok('20 mCi MDP', near(r.e[0], 2.9526) && m.rows[0][0] === 'Bone surfaces' && near(m.rows[0][1], 25.9) && near(m.u, 3.774), `${r.e[0]} mSv, ${m.rows[0]}`);
r = doseFor(get('I-131 sodium iodide'), '25% thyroid uptake', 3.7); ok('0.1 mCi I-131', near(r.e[0], 56.98) && r.tables[0].rows[0][0] === 'Thyroid' && near(r.tables[0].rows[0][1], 1258), `${r.e[0]} mSv, ${r.tables[0].rows[0]}`);
r = doseFor(get('Tc-99m sestamibi (MIBI)'), 'exercise', 1110); ok('30 mCi sestamibi, exercise', near(r.e[0], 6.9819) && r.tables.length === 1 && r.tables[0].rows[0][0] === 'Upper large intestine wall' && near(r.tables[0].rows[0][1], 44.4), `${r.e[0]} mSv`);
ok('no organ table is shown for another uptake', !doseFor(get('I-131 sodium iodide'), '55% thyroid uptake', 1).tables.length);
for (const [q, n] of [['tc99m mdp','Tc-99m phosphates and phosphonates (MDP, HMDP, PYP)'],['99mTc mibi','Tc-99m sestamibi (MIBI)'],['fdg','F-18 FDG'],['F-18 FDG','F-18 FDG'],['18f fdg','F-18 FDG'],['i 131 iodide','I-131 sodium iodide'],['cardiolite','Tc-99m sestamibi (MIBI)'],['hida','Tc-99m IDA derivatives (disofenin, mebrofenin)'],['thallium','Tl-201 thallous chloride']]) ok('search ' + q, doseSearch(L, q)[0] === get(n), doseSearch(L, q).slice(0, 2).map(g => g.n + ' ' + g.a).join(' / '));
ok('every agent finds itself', L.every(g => doseSearch(L, `${g.n} ${g.a}`).includes(g)), L.filter(g => !doseSearch(L, `${g.n} ${g.a}`).includes(g)).map(g => g.n + g.a).join());
// By age: the paper's effective dose must follow from its own organ doses and the ICRP 103 weights.
const Y = rows('dose_ages.tsv'), W = { Red:.12, Colon:.12, Lungs:.12, Stomach:.12, Breast:.12, Testes:.08, Ovaries:.08, Urinary:.04, Oesoph:.04, Liver:.04, Thyroid:.04, Endost:.01, Brain:.01, Salivary:.01, Skin:.01 }, REST = /^(Adrenals|ET |Gallb|Heart|Kidneys|Lymph|Muscle|Oral|Pancreas|Prostate|Uterus|Small|Spleen|Thymus)/;
const sets = {}; for (const r of Y) (sets[r.slice(0, 4).join(' ')] ||= []).push(r);
const wrong = Object.entries(sets).filter(([, R]) => { const p = R.find(r => r[4] === 'Effective dose')[5].split(' ').map(Number), sum = i => R.reduce((t, r) => r[4] === 'Effective dose' || !r[i] ? t : t + r[i] * (REST.test(r[4]) ? .12 / 13 : W[Object.keys(W).find(k => r[4].startsWith(k))]), 0), m = sum(5), f = sum(6); return Math.abs(m / p[1] - 1) > .05 || Math.abs(f / p[2] - 1) > .05 || Math.abs((m + f) / 2 / p[0] - 1) > .05; });
ok('doses by age add up to the effective dose', Object.keys(sets).length === 21 && !wrong.length, Object.keys(sets).length + ' sets ' + wrong.map(w => w[0]));
const fdg = get('F-18 FDG'), pt = get('Tc-99m pertechnetate'), io = get('I-131 sodium iodide'), ORAL = 'oral, no blocking agent given', MED = 'medium thyroid uptake, oral';
ok('ages offered', doseAges(fdg, '').join() === 'Adult,15 years,10 years,5 years,1 year,Newborn' && doseAges(pt, ORAL).length === 6 && doseAges(io, MED).length === 6 && doseAges(pt, pt.c[0].c).join() === 'Adult' && doseAges(io, '25% thyroid uptake').join() === 'Adult');
for (const [g, c] of [[fdg, ''], [pt, ORAL], [io, MED]]) { const v = doseAges(g, c).map(y => doseFor(g, c, 1, y).e[0]); ok(`${g.n} ${g.a} dose rises as age falls`, v.every((x, i) => !i || x > v[i - 1]), v.join(' ')); }
r = doseFor(fdg, '', 100, '5 years'); ok('100 MBq FDG at 5 years', near(r.e[0], 4.4) && r.byAge[0][0] === 'Heart wall' && near(r.byAge[0][1], 22) && !r.byAge.some(x => /Uterus/.test(x[0])), `${r.e[0]} mSv, ${r.byAge[0]}`);
r = doseFor(io, MED, 1, '1 year'); ok('1 MBq I-131 at 1 year', near(r.e[0], 120) && r.byAge[0][0] === 'Thyroid' && near(r.byAge[0][1], 3000), `${r.e[0]} mSv, ${r.byAge[0]}`);
ok('adult I-131 agrees with the 2014 paper', near(doseFor(io, MED, 1).e[0], doseFor(io, '25% thyroid uptake', 1).e[0], .06)); ok('no child value where none is published', !doseFor(pt, pt.c[0].c, 1, '5 years').e);
const B = L.filter(g => g.l); ok('labels', B.length === rows('dose_labels.tsv').length && B.every(g => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(g.l.i)), B.length + ' links'); for (const [q, n] of [['pluvicto','Lu-177 PSMA-617 (vipivotide tetraxetan)'],['lu-177 dotatate','Lu-177 DOTATATE'],['netspot','Ga-68 DOTATATE'],['psma','Ga-68 PSMA-11 (gozetotide)']]) ok('search ' + q, doseSearch(L, q).includes(get(n)));
process.exit(bad ? 1 : 0);
