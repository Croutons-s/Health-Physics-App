// usage: node test_dose.mjs. Checks the dose tables, the calculation and the search.
import fs from 'fs'; import { doseFor, doseSearch, DOSE_COMMON } from '../www/dose.js';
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
process.exit(bad ? 1 : 0);
