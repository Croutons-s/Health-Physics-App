// usage: node tools/test_release.mjs [DATA_DIR]
import fs from 'fs';
import * as R from '../www/release.js';

const DATA = process.argv[2] || 'www/data';
const rg = JSON.parse(fs.readFileSync(DATA + '/docs/rg-8.39.json', 'utf8'));
const pages = rg.pages;
const norm = s => s.replace(/,/g, '').replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').toLowerCase();
const t1Text = norm(pages[7]); // Table 1, p. 8
const t2Text = norm(pages[9]); // Table 2, p. 10
const t3Text = norm(pages[10] + ' ' + pages[11]); // Table 3, pp. 11-12
const a1Text = norm(pages[22]).replace(/ti-201/g, 'tl-201'); // Table A-1, p. 23 (PDF extracts Tl-201 as TI-201)

let bad = 0;
const ok = (name, cond, detail = '') => {
  if (!cond) bad++;
  console.log(cond ? 'ok' : 'FAIL', name, detail);
};

ok('25 RG_NUCLIDES entries', R.RG_NUCLIDES.length === 25, String(R.RG_NUCLIDES.length));
ok('33 unique RG_BREASTFEEDING entries', R.RG_BREASTFEEDING.length === 33 && new Set(R.RG_BREASTFEEDING.map(x => x.name)).size === 33);

// Cross-check RG_NUCLIDES against RG 8.39 Tables 1, 2, A-1 and Equations 2/3
const photon = R.RG_NUCLIDES.filter(x => !x.pureBeta);
ok('22 photon nuclides + 3 pure beta', photon.length === 22 && R.RG_NUCLIDES.filter(x => x.pureBeta).length === 3);
const matchesRounded = (calc, printed) => Math.abs(calc - printed) / printed < 0.25 || (printed <= 2 && Math.abs(calc - printed) <= 0.6);
for (const x of R.RG_NUCLIDES) {
  const key = x.id.replace(' implant', '').toLowerCase();
  if (x.inTable1 !== false) {
    ok(`Table 1 lists ${x.id}`, t1Text.includes(key));
    ok(`Table 2 lists ${x.id}`, t2Text.includes(key));
  }
  if (!x.pureBeta) {
    ok(`Table A-1 lists ${x.id}`, a1Text.includes(key));
    const d = R.defaultThresholds(x.tp, x.gamma);
    // Allow RG 8.39 rounding (Table 2 prints 1 sig fig, e.g. I-125 Q1 1.4->1, I-131 R1 1.44->2)
    ok(`Eq. 2/3 match Table 1/2 for ${x.id}`,
      matchesRounded(d.q5MCi, x.t1[1]) && matchesRounded(d.r5MremH, x.t1[3]) && matchesRounded(d.q1MCi, x.t2[1]) && matchesRounded(d.r1MremH, x.t2[3]),
      `Q5 ${d.q5MCi.toFixed(1)} vs ${x.t1[1]}, R5 ${d.r5MremH.toFixed(2)} vs ${x.t1[3]}, Q1 ${d.q1MCi.toFixed(1)} vs ${x.t2[1]}, R1 ${d.r1MremH.toFixed(2)} vs ${x.t2[3]}`);
    ok(`Table 1/2 mCi appear in PDF text for ${x.id}`, t1Text.includes(String(x.t1[1])) && t2Text.includes(String(x.t2[1])));
  } else {
    ok(`pure beta ${x.id} has null gamma/t1/t2`, x.gamma === null && x.t1 === null && x.t2 === null);
  }
}
const y90 = R.RG_NUCLIDES.find(x => x.id === 'Y-90');
ok('Y-90 marked inTable1: false & pureBeta', y90 && y90.inTable1 === false && y90.pureBeta === true);
ok('P-32 and Sr-89 marked pureBeta', ['P-32', 'Sr-89'].every(id => R.RG_NUCLIDES.find(x => x.id === id)?.pureBeta === true));

// Cross-check RG_BREASTFEEDING agent names & thresholds appear in Table 3 text (pp. 11-12)
for (const b of R.RG_BREASTFEEDING) {
  const token = b.name.split(/[ ,]/)[0].toLowerCase();
  ok(`Table 3 mentions ${b.name}`, t3Text.includes(token), token);
  if (!b.noThresh) {
    ok(`Table 3 values present for ${b.name}`, t3Text.includes(String(b.inst[0])) && t3Text.includes(String(b.rec[0])));
  }
}

// Appendix B worked examples using RG 8.39 constants (34.6 and 0.693)
const ex1 = R.doseSingle({ gamma: 2.2, qMCi: 60, tDays: 8.04, E: 0.125 });
ok('Example 1 (I-131, 60 mCi, E=0.125) = 4.59 mSv', Math.abs(ex1.mSv - 4.59) < 0.02, `${ex1.mSv.toFixed(3)} mSv`);

const mC = R.I131_MODELS.cancer;
const ex2 = R.doseI131TwoComp({ qMCi: 200, f1: mC.f1, t1eff: mC.t1, f2: mC.f2, t2eff: mC.t2, e1: mC.e1, e2: mC.e2 });
ok('Example 2 (I-131 cancer, 200 mCi) = 4.53 mSv', Math.abs(ex2.mSv - 4.53) < 0.02, `${ex2.mSv.toFixed(3)} mSv`);

const mH = R.I131_MODELS.hyper;
const ex3 = R.doseI131TwoComp({ qMCi: 55, f1: mH.f1, t1eff: mH.t1, f2: mH.f2, t2eff: mH.t2, e1: mH.e1, e2: mH.e2 });
ok('Example 3 (I-131 hyperthyroidism, 55 mCi) = 4.86 mSv', Math.abs(ex3.mSv - 4.86) < 0.02, `${ex3.mSv.toFixed(3)} mSv`);

const ex4 = R.internalDoseI131(33, 53);
ok('Example 4 (I-131 internal, 33 mCi) = 0.175 mSv (~0.17 mSv)', Math.abs(ex4.mSv - 0.175) < 0.005, `${ex4.mSv.toFixed(4)} mSv`);

// evaluateRelease record triggers and edge cases
const rAdminOk = R.evaluateRelease({ nuclideId: 'I-131', basis: 'admin', adminMCi: 33 });
ok('I-131 33 mCi admin: release, instructions, no record', rAdminOk.canRelease && rAdminOk.instructionsRequired && !rAdminOk.recordRequired);
const rAdminLow = R.evaluateRelease({ nuclideId: 'I-131', basis: 'admin', adminMCi: 7 });
ok('I-131 7 mCi admin: no instructions', rAdminLow.canRelease && !rAdminLow.instructionsRequired);
const rAdminHigh = R.evaluateRelease({ nuclideId: 'I-131', basis: 'admin', adminMCi: 66 });
ok('I-131 66 mCi admin: hold 1 half-life (8.04 d)', !rAdminHigh.canRelease && Math.abs(rAdminHigh.holdDays - 8.04) < 0.01, String(rAdminHigh.holdDays));
const rRet = R.evaluateRelease({ nuclideId: 'I-131', basis: 'retained', retainedMCi: 20 });
ok('retained basis triggers § 35.2075(a)(1)', rRet.recordRequired && rRet.recordReasons.some(s => s.includes('35.2075(a)(1)')));
const rRate = R.evaluateRelease({ nuclideId: 'I-131', basis: 'rate', rateMremH: 5 });
ok('rate basis triggers § 35.2075(a)(4)', rRate.canRelease && rRate.recordRequired && rRate.recordReasons.some(s => s.includes('35.2075(a)(4)')));
const rLowOcc = R.evaluateRelease({ nuclideId: 'I-131', basis: 'specific', adminMCi: 60, model: 'single', occ: 0.125 });
ok('E < 0.25 triggers § 35.2075(a)(2)', rLowOcc.canRelease && Math.abs(rLowOcc.doseMSv - 4.59) < 0.02 && rLowOcc.recordReasons.some(s => s.includes('35.2075(a)(2)')));
const rEff = R.evaluateRelease({ nuclideId: 'I-131', basis: 'specific', adminMCi: 100, model: 'single', halfLifeMode: 'bio', tbDays: 2, occ: 0.25 });
ok('bio half-life triggers § 35.2075(a)(3)', rEff.recordReasons.some(s => s.includes('35.2075(a)(3)')));
const rTissue = R.evaluateRelease({ nuclideId: 'I-131', basis: 'specific', adminMCi: 40, model: 'single', tissueFactor: 0.8, occ: 0.25 });
ok('tissueFactor < 1 triggers § 35.2075(a)(4)', rTissue.recordReasons.some(s => s.includes('35.2075(a)(4)')));
const rBf = R.evaluateRelease({ nuclideId: 'I-131', basis: 'admin', adminMCi: 10, breastfeeding: true, bfAgent: 'I-131 NaI' });
ok('breastfeeding > 5 mSv triggers § 35.2075(b)', rBf.recordRequired && rBf.recordReasons.some(s => s.includes('35.2075(b)')));
const rBfNo = R.evaluateRelease({ nuclideId: 'F-18', customTp: 0.0762, customGamma: 5.665, basis: 'admin', adminMCi: 10, breastfeeding: true, bfAgent: 'F-18 FDG' });
ok('F-18 unlisted uses custom Tp/Γ and noThresh breastfeeding', rBfNo.isCustom && rBfNo.breastfeeding?.noThresh === true && rBfNo.recordRequired);
const rLu = R.evaluateRelease({ nuclideId: '', customTp: 6.6443, customGamma: 0.172, basis: 'admin', adminMCi: 200 });
ok('Lu-177 unlisted evaluation works', rLu.isCustom && rLu.canRelease && rLu.recordRequired && rLu.maxQ5MCi > 200, `maxQ5 ${rLu.maxQ5MCi.toFixed(1)}`);
const rPure = R.evaluateRelease({ nuclideId: 'Y-90', basis: 'admin', adminMCi: 50 });
ok('Y-90 pure beta may release with no dose', rPure.pureBeta && rPure.canRelease && rPure.doseMSv === null);
ok('holdTimeDays 0 when within limit', R.holdTimeDays(10, 33, 8.04) === 0);

console.log(bad ? `FAILURES ${bad}` : 'ALL PASS');
process.exit(bad ? 1 : 0);
