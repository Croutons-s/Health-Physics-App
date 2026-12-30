// usage: node tools/test_field.mjs [DATA_DIR]
import fs from 'fs';
import * as F from '../www/field.js';

const DATA = process.argv[2] || 'www/data';
const nuclides = JSON.parse(fs.readFileSync(DATA + '/nuclides.json', 'utf8'));
const emissions = JSON.parse(fs.readFileSync(DATA + '/emissions.json', 'utf8'));
const byName = new Map(nuclides.nuclides.map(n => [n.n, n]));

let bad = 0;
const ok = (name, cond, detail = '') => {
  if (!cond) bad++;
  console.log(cond ? 'ok' : 'FAIL', name, detail);
};
const near = (a, b, rel = 0.01) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * rel);

// Inverse square, unit conversions, and posting boundaries
ok('invSqRate doubles distance -> 1/4 rate', near(F.invSqRate(100, 1, 2), 25, 1e-12));
ok('invSqDist 1/4 rate -> double distance', near(F.invSqDist(100, 1, 25), 2, 1e-12));
ok('DIST_UNITS ft->cm', near(F.DIST_UNITS.ft, 30.48, 1e-12));
ok('THICK_UNITS in->cm', near(F.THICK_UNITS.in, 2.54, 1e-12));
ok('RATE_UNITS mSv/h->mrem/h', near(F.RATE_UNITS['mSv/h'], 100, 1e-12));
ok('RATE_UNITS µSv/h->mrem/h', near(F.RATE_UNITS['µSv/h'], 0.1, 1e-12));
const bds = F.boundaryDistances(100, 100);
ok('boundaryDistances returns 2, 5, 100 mrem/h', bds.length === 3 && bds[0].limit === 2 && bds[1].limit === 5 && bds[2].limit === 100);
ok('boundaryDistances 100 mrem/h at 100 cm', near(bds[2].distCm, 100, 1e-12));
ok('boundaryDistances 2 mrem/h distance', near(bds[0].distCm, 100 * Math.sqrt(50), 1e-12));
ok('boundaryDistances links to CFR tuples', bds[0].sec[0] === '20' && bds[0].sec[1] === '20.1301' && bds[1].sec[1] === '20.1003');
ok('pointRateMremH round-trips pointDistCm', near(F.pointDistCm(3.25, 3.7e7, F.pointRateMremH(3.25, 3.7e7, 150)), 150, 1e-12));

// Gamma constants (>= 20 keV, equilibrium daughters) vs published reference constants (R*cm^2/(mCi*h))
const refs = [
  ['Co-60', 13.07],
  ['Cs-137', 3.28],
  ['Ir-192', 4.69],
  ['I-131', 2.20],
  ['F-18', 5.73],
  ['Na-22', 11.90],
  ['Se-75', 2.03],
  ['Co-57', 0.56],
  ['Lu-177', 0.18],
  ['Ga-68', 5.43],
  ['In-111', 3.21],
  ['Au-198', 2.32],
  ['Yb-169', 1.83],
];
for (const [id, ref] of refs) {
  const g = F.gammaConstant(byName, emissions.n, id, { withEq: true, minKeV: 20 });
  const diff = (g.gammaRcm2 - ref) / ref;
  ok(`gammaConstant ${id} within 5% of ${ref}`, Math.abs(diff) <= 0.05, `${g.gammaRcm2.toFixed(3)} (${(diff * 100).toFixed(1)}%)`);
}
for (const id of ['H-3', 'C-14', 'P-32', 'Y-90']) {
  const g = F.gammaConstant(byName, emissions.n, id, { withEq: true, minKeV: 20 });
  ok(`gammaConstant ${id} pure beta = 0`, g.gammaRcm2 === 0, String(g.gammaRcm2));
}
{
  const gSelf = F.gammaConstant(byName, emissions.n, 'Sr-89', { withEq: false, minKeV: 20 });
  const gEq = F.gammaConstant(byName, emissions.n, 'Sr-89', { withEq: true, minKeV: 20 });
  ok('gammaConstant Sr-89 self = 0, eq daughter (Y-89m) < 0.001', gSelf.gammaRcm2 === 0 && gEq.gammaRcm2 < 0.001, `self ${gSelf.gammaRcm2}, eq ${gEq.gammaRcm2}`);
}

// Shielding HVL/TVL math and NIST narrow-beam attenuation
ok('hvlFromTvl / tvlFromHvl round-trip', near(F.hvlFromTvl(F.tvlFromHvl(1.23)), 1.23, 1e-12));
ok('shieldRate 1 HVL -> 0.5', near(F.shieldRate(100, 1.5, 1.5).rate, 50, 1e-12));
ok('shieldRate 1 TVL -> 0.1', near(F.shieldRate(100, F.tvlFromHvl(1.5), 1.5).rate, 10, 1e-12));
ok('shieldThickness round-trips shieldRate', near(F.shieldThickness(100, F.shieldRate(100, 2.7, 0.54).rate, 0.54).thickCm, 2.7, 1e-12));

// NIST K-edge jumps (duplicate-energy rows must not smooth away the discontinuity)
const pbLow = F.interpLog(F.SHIELD_MATS.lead.tbl, 0.0879);
const pbHigh = F.interpLog(F.SHIELD_MATS.lead.tbl, 0.0881);
ok('Lead K-edge jump around 88 keV', pbHigh > pbLow * 3, `${pbLow.toFixed(3)} -> ${pbHigh.toFixed(3)}`);
const wLow = F.interpLog(F.SHIELD_MATS.tungsten.tbl, 0.0694);
const wHigh = F.interpLog(F.SHIELD_MATS.tungsten.tbl, 0.0696);
ok('Tungsten K-edge jump around 69.5 keV', wHigh > wLow * 3, `${wLow.toFixed(3)} -> ${wHigh.toFixed(3)}`);

// Spectrum attenuation monotonicity, inverse, and realistic lead HVL/TVL bounds (cm)
const leadBounds = [
  ['Tc-99m', [0.015, 0.04], [0.05, 0.12]],
  ['I-131', [0.18, 0.32], [0.7, 1.2]],
  ['Ir-192', [0.18, 0.30], [0.7, 1.2]],
  ['F-18', [0.33, 0.45], [1.1, 1.5]],
  ['Cs-137', [0.48, 0.62], [1.6, 2.1]],
  ['Co-60', [0.95, 1.15], [3.1, 3.8]],
];
for (const [id, [hMin, hMax], [tMin, tMax]] of leadBounds) {
  const { lines } = F.photonLines(byName, emissions.n, id, { withEq: true, minKeV: 20 });
  const t0 = F.spectrumTransmission(lines, 'lead', 0);
  const t1 = F.spectrumTransmission(lines, 'lead', 0.5);
  const t2 = F.spectrumTransmission(lines, 'lead', 1.5);
  ok(`spectrumTransmission monotonic ${id}`, near(t0, 1, 1e-12) && t1 < t0 && t2 < t1);
  const thInv = F.spectrumThickness(lines, 'lead', t2);
  ok(`spectrumThickness inverse ${id}`, near(thInv, 1.5, 1e-6), String(thInv));
  const ht = F.spectrumHvlTvl(lines, 'lead');
  ok(`lead HVL/TVL bounds ${id}`, ht.hvl1 >= hMin && ht.hvl1 <= hMax && ht.tvl1 >= tMin && ht.tvl1 <= tMax, `HVL ${ht.hvl1.toFixed(3)} TVL ${ht.tvl1.toFixed(3)}`);
}

// Wipe tests and MDA
ok('DPM_PER_UCI = 2.22e6', F.DPM_PER_UCI === 2.22e6);
ok('0.005 µCi leak limit = 11100 dpm = 185 Bq', F.LEAK_LIMIT_UCI === 0.005 && F.LEAK_LIMIT_DPM === 11100 && F.LEAK_LIMIT_BQ === 185);
const dotBG = F.wipeCalc({ grossCpm: 720, bkgCpm: 0, effPct: 10, areaCm2: 300, wipeEffPct: 10 });
ok('DOT 300 cm² @ 10% -> 7200 dpm = 240 dpm/cm²', near(dotBG.dpm, 7200, 1e-9) && near(dotBG.perCm2.dpmCm2, 240, 1e-9) && near(dotBG.perCm2.bqCm2, 4, 1e-9));
const dotA = F.wipeCalc({ grossCpm: 72, bkgCpm: 0, effPct: 10, areaCm2: 300, wipeEffPct: 10 });
ok('DOT 300 cm² @ 10% -> 720 dpm = 24 dpm/cm²', near(dotA.dpm, 720, 1e-9) && near(dotA.perCm2.dpmCm2, 24, 1e-9) && near(dotA.perCm2.bqCm2, 0.4, 1e-9));
const subBkg = F.wipeCalc({ grossCpm: 15, bkgCpm: 40, effPct: 20, tsMin: 2, tbMin: 2 });
ok('sub-background clamped to 0, rawDpm preserved', subBkg.dpm === 0 && subBkg.netCpm === -25 && subBkg.rawDpm === -125 && subBkg.stats !== null && subBkg.stats.belowLc);
ok('95% uncertainty populated when times > 0', subBkg.stats.err95Dpm > 0 && subBkg.stats.mda.mdaDpm > 0);
const noTimes = F.wipeCalc({ grossCpm: 100, bkgCpm: 20, effPct: 20 });
ok('stats null when times omitted', noTimes.stats === null);

// NUREG-1556 Vol. 9 p. 318 worked example: 200 cpm, 2 min, 10% -> 478.55 dpm, 7.976 Bq
const v9 = F.mdaCalc({ bkgCpm: 200, tsMin: 2, tbMin: 2, effPct: 10, formula: 'currie' });
ok('NUREG-1556 Vol. 9 p. 318 MDA', near(v9.mdaDpm, 478.55, 0.002) && near(v9.mdaBq, 7.976, 0.002), `${v9.mdaDpm.toFixed(2)} dpm, ${v9.mdaBq.toFixed(3)} Bq`);
// NUREG-1556 Vol. 11 p. 157: 300 cpm, 1 min, 15%, 15 cm² -> 555.0 dpm, 37.0 dpm/cm²
const v11 = F.mdaCalc({ bkgCpm: 300, tsMin: 1, tbMin: 1, effPct: 15, areaCm2: 15, wipeEffPct: 100, formula: 'currie' });
ok('NUREG-1556 Vol. 11 p. 157 MDA & MDC', near(v11.mdaDpm, 555.0, 0.002) && near(v11.mdc.dpmCm2, 37.0, 0.002), `${v11.mdaDpm.toFixed(2)} dpm, ${v11.mdc.dpmCm2.toFixed(2)} dpm/cm²`);
// MARSSIM C = 3 > Currie C = 2.71, and longer background time lowers MDA
const mar = F.mdaCalc({ bkgCpm: 200, tsMin: 2, tbMin: 2, effPct: 10, formula: 'marssim' });
ok('MARSSIM C=3 > Currie C=2.71', mar.C === 3 && v9.C === 2.71 && mar.mdaDpm > v9.mdaDpm);
const longBkg = F.mdaCalc({ bkgCpm: 200, tsMin: 2, tbMin: 10, effPct: 10, formula: 'currie' });
ok('tb > ts lowers MDA', longBkg.mdaDpm < v9.mdaDpm, `${longBkg.mdaDpm.toFixed(2)} < ${v9.mdaDpm.toFixed(2)}`);

console.log(bad ? `FAILURES ${bad}` : 'ALL PASS');
process.exit(bad ? 1 : 0);
