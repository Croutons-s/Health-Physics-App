// Field calculators: exposure rate/distance, shielding thickness, wipe tests and MDA. No DOM access, so it can be tested in Node.
// Photon attenuation and dry-air energy-absorption coefficients are from NIST SRD 126 (Hubbell & Seltzer, public domain).
import { inEquilibrium } from './decay.js';

export const DIST_UNITS = { cm: 1, m: 100, in: 2.54, ft: 30.48 }; // cm per unit
export const THICK_UNITS = { mm: 0.1, cm: 1, in: 2.54 }; // cm per unit
// Exposure/dose-rate units expressed as mrem/h equivalent (using 1 R ≈ 1 rem = 10 mSv)
export const RATE_UNITS = { 'mrem/h': 1, 'rem/h': 1000, 'mR/h': 1, 'R/h': 1000, 'mSv/h': 100, 'µSv/h': 0.1 };
export const BOUNDARIES = [
  ['Unrestricted area (2 mrem/h)', 2, ['20', '20.1301']],
  ['Radiation area (5 mrem/h)', 5, ['20', '20.1003']],
  ['High radiation area (100 mrem/h)', 100, ['20', '20.1003']],
];

export const FIELD_TOOLS = [
  { id: 'exposure', t: 'Exposure rate and distance', w: 'Inverse square law, gamma constants and posting distances' },
  { id: 'shielding', t: 'Shielding thickness', w: 'HVL, TVL and NIST narrow-beam attenuation' },
  { id: 'wipe', t: 'Wipe test (cpm to dpm)', w: 'Leak tests, 100 cm² smears and DOT 300 cm² wipes' },
  { id: 'mda', t: 'Minimum detectable activity (MDA)', w: 'Currie (NUREG-1556), MARSSIM and MDC' },
];

// NIST SRD 126 dry air mu_en/rho (MeV, cm^2/g)
export const AIR_EN = [
  [0.01, 4.742], [0.015, 1.334], [0.02, 0.5389], [0.03, 0.1537], [0.04, 0.06833], [0.05, 0.04098],
  [0.06, 0.03041], [0.08, 0.02407], [0.10, 0.02325], [0.15, 0.02496], [0.20, 0.02672], [0.30, 0.02872],
  [0.40, 0.02949], [0.50, 0.02966], [0.60, 0.02953], [0.80, 0.02882], [1.00, 0.02789], [1.25, 0.02666],
  [1.50, 0.02547], [2.00, 0.02345], [3.00, 0.02057], [4.00, 0.01870], [5.00, 0.01740], [6.00, 0.01647],
  [8.00, 0.01525], [10.0, 0.01450],
];

// NIST SRD 126 mass attenuation coefficients mu/rho (MeV, cm^2/g).
// Absorption edges appear as duplicate-energy pairs so log-log interpolation never crosses an edge.
export const SHIELD_MATS = {
  lead: { name: 'Lead (Pb)', rho: 11.35, tbl: [
    [0.01, 130.6], [0.0130352, 67.01], [0.0130352, 162.1], [0.015, 111.6], [0.0152, 107.8], [0.0152, 148.5],
    [0.0158608, 134.4], [0.0158608, 154.8], [0.02, 86.36], [0.03, 30.32], [0.04, 14.36], [0.05, 8.041],
    [0.06, 5.021], [0.08, 2.419], [0.0880045, 1.910], [0.0880045, 7.683], [0.10, 5.549], [0.15, 2.014],
    [0.20, 0.9985], [0.30, 0.4031], [0.40, 0.2323], [0.50, 0.1614], [0.60, 0.1248], [0.80, 0.08870],
    [1.00, 0.07102], [1.25, 0.05876], [1.50, 0.05222], [2.00, 0.04606], [3.00, 0.04234], [4.00, 0.04197],
    [5.00, 0.04272], [6.00, 0.04391], [8.00, 0.04675], [10.0, 0.04972],
  ] },
  steel: { name: 'Steel / iron (Fe)', rho: 7.874, tbl: [
    [0.01, 170.6], [0.015, 57.08], [0.02, 25.68], [0.03, 8.176], [0.04, 3.629], [0.05, 1.958],
    [0.06, 1.205], [0.08, 0.5952], [0.10, 0.3717], [0.15, 0.1964], [0.20, 0.1460], [0.30, 0.1099],
    [0.40, 0.09400], [0.50, 0.08414], [0.60, 0.07704], [0.80, 0.06699], [1.00, 0.05995], [1.25, 0.05350],
    [1.50, 0.04883], [2.00, 0.04265], [3.00, 0.03621], [4.00, 0.03312], [5.00, 0.03146], [6.00, 0.03057],
    [8.00, 0.02991], [10.0, 0.02994],
  ] },
  concrete: { name: 'Concrete (ordinary)', rho: 2.30, tbl: [
    [0.01, 20.45], [0.015, 6.351], [0.02, 2.806], [0.03, 0.9601], [0.04, 0.5058], [0.05, 0.3412],
    [0.06, 0.2660], [0.08, 0.2014], [0.10, 0.1738], [0.15, 0.1436], [0.20, 0.1282], [0.30, 0.1097],
    [0.40, 0.09783], [0.50, 0.08915], [0.60, 0.08236], [0.80, 0.07227], [1.00, 0.06495], [1.25, 0.05807],
    [1.50, 0.05288], [2.00, 0.04557], [3.00, 0.03701], [4.00, 0.03217], [5.00, 0.02908], [6.00, 0.02697],
    [8.00, 0.02432], [10.0, 0.02278],
  ] },
  tungsten: { name: 'Tungsten (W)', rho: 19.30, tbl: [
    [0.01, 96.91], [0.0102068, 92.01], [0.0102068, 233.4], [0.011544, 168.9], [0.011544, 231.2],
    [0.0120998, 206.5], [0.0120998, 238.2], [0.015, 138.9], [0.02, 65.73], [0.03, 22.73], [0.04, 10.67],
    [0.05, 5.949], [0.06, 3.713], [0.069525, 2.552], [0.069525, 11.23], [0.08, 7.810], [0.10, 4.438],
    [0.15, 1.581], [0.20, 0.7844], [0.30, 0.3238], [0.40, 0.1925], [0.50, 0.1378], [0.60, 0.1093],
    [0.80, 0.08066], [1.00, 0.06618], [1.25, 0.05577], [1.50, 0.05000], [2.00, 0.04433], [3.00, 0.04075],
    [4.00, 0.04038], [5.00, 0.04103], [6.00, 0.04210], [8.00, 0.04472], [10.0, 0.04747],
  ] },
  water: { name: 'Water', rho: 1.00, tbl: [
    [0.01, 5.329], [0.015, 1.673], [0.02, 0.8096], [0.03, 0.3756], [0.04, 0.2683], [0.05, 0.2269],
    [0.06, 0.2059], [0.08, 0.1837], [0.10, 0.1707], [0.15, 0.1505], [0.20, 0.1370], [0.30, 0.1186],
    [0.40, 0.1061], [0.50, 0.09687], [0.60, 0.08956], [0.80, 0.07865], [1.00, 0.07072], [1.25, 0.06323],
    [1.50, 0.05754], [2.00, 0.04942], [3.00, 0.03969], [4.00, 0.03403], [5.00, 0.03031], [6.00, 0.02770],
    [8.00, 0.02429], [10.0, 0.02219],
  ] },
};

export function interpLog(tbl, meV) {
  if (meV <= tbl[0][0]) return tbl[0][1];
  const last = tbl[tbl.length - 1];
  if (meV >= last[0]) return last[1];
  for (let i = 0; i < tbl.length - 1; i++) {
    const [e0, v0] = tbl[i], [e1, v1] = tbl[i + 1];
    if (e0 === e1) continue; // skip absorption-edge discontinuity
    if (meV >= e0 && meV <= e1) {
      if (meV === e0) return v0;
      if (meV === e1) return v1;
      const t = Math.log(meV / e0) / Math.log(e1 / e0);
      return Math.exp(Math.log(v0) + t * (Math.log(v1) - Math.log(v0)));
    }
  }
  return last[1];
}

// Exposure rate constant factor: (3.7e7 Bq/mCi * 3600 s/h * 1.602176634e-13 J/MeV * 1000 g/kg) / (4*pi * 2.58e-4 C/(kg*R) * 33.97 J/C)
export const GAMMA_K = (3.7e7 * 3600 * 1.602176634e-13 * 1000) / (4 * Math.PI * (2.58e-4 * 33.97));

export function photonLines(byName, emissions, id, { withEq = true, minKeV = 20 } = {}) {
  const lines = [], eqNames = [];
  const add = (n, mult) => {
    const em = emissions[n];
    if (!em) return;
    for (const k of ['g', 'x']) {
      for (const [e, y] of em[k] || []) {
        if (e >= minKeV) {
          const meV = e / 1000, w = mult * (y / 100) * meV * interpLog(AIR_EN, meV);
          if (w > 0) lines.push([meV, w]);
        }
      }
    }
  };
  if (byName.has(id)) {
    add(id, 1);
    if (withEq) {
      for (const { n, r } of inEquilibrium(byName, id)) {
        eqNames.push(n);
        add(n, r);
      }
    }
  }
  return { lines, eqNames };
}

export function gammaConstant(byName, emissions, id, opts = {}) {
  const { lines, eqNames } = photonLines(byName, emissions, id, opts);
  const sum = lines.reduce((a, [, w]) => a + w, 0);
  const gammaRcm2 = GAMMA_K * sum; // R*cm^2 / (mCi*h)
  return { gammaRcm2, gammaSvM2: gammaRcm2 / 37, count: lines.length, eqNames }; // mSv*m^2 / (GBq*h) using 1 R = 10 mSv
}

export const invSqRate = (r1, d1, d2) => r1 * Math.pow(d1 / d2, 2);
export const invSqDist = (r1, d1, r2) => d1 * Math.sqrt(r1 / r2);
export const pointRateMremH = (gammaRcm2, bq, distCm) => (gammaRcm2 * (bq / 3.7e7) / (distCm * distCm)) * 1000;
export const pointDistCm = (gammaRcm2, bq, targetMremH) => Math.sqrt((gammaRcm2 * (bq / 3.7e7) * 1000) / targetMremH);
export const boundaryDistances = (rateMremH, distCm) => BOUNDARIES.map(([label, limit, sec]) => ({
  label, limit, sec, distCm: invSqDist(rateMremH, distCm, limit),
}));

// Shielding
export const LOG2_10 = Math.log2(10);
export const hvlFromTvl = tvl => tvl / LOG2_10;
export const tvlFromHvl = hvl => hvl * LOG2_10;

export function shieldRate(r0, thickCm, hvlCm) {
  const hvls = thickCm / hvlCm, transmission = Math.pow(2, -hvls);
  return { hvls, tvls: hvls / LOG2_10, transmission, rate: r0 * transmission, factor: transmission > 0 ? 1 / transmission : Infinity };
}

export function shieldThickness(r0, target, hvlCm) {
  const hvls = Math.log2(r0 / target);
  return { hvls, tvls: hvls / LOG2_10, thickCm: hvls * hvlCm, factor: r0 / target };
}

export function spectrumTransmission(lines, matKey, thickCm) {
  const m = SHIELD_MATS[matKey];
  if (!m || !lines.length) return 0;
  let num = 0, den = 0;
  for (const [meV, w] of lines) {
    num += w * Math.exp(-interpLog(m.tbl, meV) * m.rho * thickCm);
    den += w;
  }
  return den ? num / den : 0;
}

export function spectrumThickness(lines, matKey, targetT) {
  if (!lines.length || !SHIELD_MATS[matKey]) return null;
  if (targetT >= 1) return 0;
  let lo = 0, hi = 1;
  while (spectrumTransmission(lines, matKey, hi) > targetT && hi < 1e4) hi *= 2;
  for (let i = 0; i < 64; i++) {
    const mid = (lo + hi) / 2;
    if (spectrumTransmission(lines, matKey, mid) > targetT) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

export function spectrumHvlTvl(lines, matKey) {
  const hvl1 = spectrumThickness(lines, matKey, 0.5);
  const tvl1 = spectrumThickness(lines, matKey, 0.1);
  const tvl2 = spectrumThickness(lines, matKey, 0.01);
  const hvlEq = hvl1 === null ? null : (tvl2 - tvl1) / LOG2_10;
  return { hvl1, tvl1, hvlEq };
}

// Wipe tests and minimum detectable activity
export const DPM_PER_UCI = 2.22e6;
export const LEAK_LIMIT_UCI = 0.005;
export const LEAK_LIMIT_DPM = 11100;
export const LEAK_LIMIT_BQ = 185;

export const WIPE_MODES = {
  leak: { name: 'Sealed source leak test', area: 0, wipeEff: 100 },
  area: { name: 'Area smear (100 cm²)', area: 100, wipeEff: 100 },
  dot: { name: 'DOT package wipe (300 cm²)', area: 300, wipeEff: 10 },
};

export function mdaCalc({ bkgCpm, tsMin, tbMin = tsMin, effPct, areaCm2 = 0, wipeEffPct = 100, formula = 'currie' }) {
  const eff = effPct / 100, C = formula === 'marssim' ? 3 : 2.71, pair = (1 + tsMin / tbMin) / 2;
  const root = Math.sqrt(bkgCpm * tsMin * pair);
  const ldCounts = C + 4.65 * root;
  const lcCounts = 2.326 * root;
  const mdaCpm = ldCounts / tsMin;
  const mdaDpm = ldCounts / (tsMin * eff);
  const mdaBq = mdaDpm / 60;
  const mdaUCi = mdaDpm / DPM_PER_UCI;
  const lcCpm = lcCounts / tsMin;
  const lcDpm = lcCounts / (tsMin * eff);
  const mdc = areaCm2 > 0 && wipeEffPct > 0
    ? { dpmCm2: mdaDpm / (areaCm2 * (wipeEffPct / 100)), dpm100: mdaDpm * 100 / (areaCm2 * (wipeEffPct / 100)), bqCm2: mdaBq / (areaCm2 * (wipeEffPct / 100)), uCiCm2: mdaUCi / (areaCm2 * (wipeEffPct / 100)) }
    : null;
  return { C, ldCounts, lcCounts, mdaCpm, mdaDpm, mdaBq, mdaUCi, lcCpm, lcDpm, mdc };
}

export function wipeCalc({ grossCpm, bkgCpm, effPct, tsMin = 0, tbMin = 0, areaCm2 = 0, wipeEffPct = 100, formula = 'currie' }) {
  const eff = effPct / 100, netCpm = grossCpm - bkgCpm, rawDpm = netCpm / eff;
  const dpm = Math.max(0, rawDpm), bq = dpm / 60, uCi = dpm / DPM_PER_UCI;
  const perCm2 = areaCm2 > 0 && wipeEffPct > 0
    ? { dpmCm2: dpm / (areaCm2 * (wipeEffPct / 100)), dpm100: dpm * 100 / (areaCm2 * (wipeEffPct / 100)), bqCm2: bq / (areaCm2 * (wipeEffPct / 100)), uCiCm2: uCi / (areaCm2 * (wipeEffPct / 100)) }
    : null;
  let stats = null;
  if (tsMin > 0 && tbMin > 0) {
    const sigmaCpm = Math.sqrt(grossCpm / tsMin + bkgCpm / tbMin);
    const sigmaDpm = sigmaCpm / eff;
    const err95Dpm = 1.96 * sigmaDpm;
    const mda = mdaCalc({ bkgCpm, tsMin, tbMin, effPct, areaCm2, wipeEffPct, formula });
    stats = { sigmaCpm, sigmaDpm, err95Dpm, mda, belowLc: netCpm <= mda.lcCpm, belowMda: dpm < mda.mdaDpm };
  }
  return { netCpm, rawDpm, dpm, bq, uCi, perCm2, stats };
}
