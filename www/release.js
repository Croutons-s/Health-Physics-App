// Patient release calculations under 10 CFR 35.75 and Regulatory Guide 8.39, Rev. 1 (April 2020).
// No DOM access, so it can be tested in Node. Uses RG 8.39 constants (34.6 and 0.693) so worked examples match the guide.

// Table 1 (p. 8), Table 2 (p. 10), and Table A-1 (p. 23).
// t1/t2: [GBq, mCi, mSv/h at 1 m, mrem/h at 1 m]. tp: days. gamma: R/(mCi*h) at 1 cm.
export const RG_NUCLIDES = [
  { id: 'Ag-111', label: 'Ag-111', nuc: 'Ag-111', tp: 7.45, gamma: 0.150, t1: [19, 520, 0.08, 8], t2: [3.8, 100, 0.02, 2] },
  { id: 'Au-198', label: 'Au-198', nuc: 'Au-198', tp: 2.696, gamma: 2.3, t1: [3.5, 93, 0.21, 21], t2: [0.69, 19, 0.04, 4] },
  { id: 'Cr-51', label: 'Cr-51', nuc: 'Cr-51', tp: 27.704, gamma: 0.16, t1: [4.8, 130, 0.02, 2], t2: [0.96, 26, 0.004, 0.4] },
  { id: 'Cu-64', label: 'Cu-64', nuc: 'Cu-64', tp: 0.529, gamma: 1.2, t1: [8.4, 230, 0.27, 27], t2: [1.7, 45, 0.05, 5] },
  { id: 'Cu-67', label: 'Cu-67', nuc: 'Cu-67', tp: 2.578, gamma: 0.58, t1: [14, 390, 0.22, 22], t2: [2.9, 77, 0.04, 4] },
  { id: 'Ga-67', label: 'Ga-67', nuc: 'Ga-67', tp: 3.261, gamma: 0.753, t1: [8.7, 240, 0.18, 18], t2: [1.7, 47, 0.04, 4] },
  { id: 'I-123', label: 'I-123', nuc: 'I-123', tp: 0.55, gamma: 1.61, t1: [6.0, 160, 0.26, 26], t2: [1.2, 33, 0.05, 5] },
  { id: 'I-125', label: 'I-125', nuc: 'I-125', tp: 60.14, gamma: 1.42, t1: [0.25, 7, 0.01, 1], t2: [0.05, 1, 0.002, 0.2] },
  { id: 'I-125 implant', label: 'I-125 implant', nuc: 'I-125', implant: true, tp: 60.14, gamma: 1.11, t1: [0.33, 9, 0.01, 1], t2: [0.074, 2, 0.002, 0.2] },
  { id: 'I-131', label: 'I-131', nuc: 'I-131', tp: 8.04, gamma: 2.2, t1: [1.2, 33, 0.07, 7], t2: [0.24, 7, 0.02, 2] },
  { id: 'In-111', label: 'In-111', nuc: 'In-111', tp: 2.83, gamma: 3.21, t1: [2.4, 64, 0.2, 20], t2: [0.47, 13, 0.04, 4] },
  { id: 'Ir-192 implant', label: 'Ir-192 implant', nuc: 'Ir-192', implant: true, tp: 74.02, gamma: 4.594, t1: [0.074, 2, 0.008, 0.8], t2: [0.011, 0.3, 0.002, 0.2] },
  { id: 'P-32', label: 'P-32', nuc: 'P-32', tp: 14.29, gamma: null, t1: null, t2: null, pureBeta: true },
  { id: 'Pd-103 implant', label: 'Pd-103 implant', nuc: 'Pd-103', implant: true, tp: 16.96, gamma: 0.86, t1: [1.5, 40, 0.03, 3], t2: [0.3, 8, 0.007, 0.7] },
  { id: 'Re-186', label: 'Re-186', nuc: 'Re-186', tp: 3.777, gamma: 0.2, t1: [28, 770, 0.15, 15], t2: [5.7, 150, 0.03, 3] },
  { id: 'Re-188', label: 'Re-188', nuc: 'Re-188', tp: 0.708, gamma: 0.26, t1: [29, 790, 0.20, 20], t2: [5.8, 160, 0.04, 4] },
  { id: 'Sc-47', label: 'Sc-47', nuc: 'Sc-47', tp: 3.351, gamma: 0.56, t1: [11, 310, 0.17, 17], t2: [2.3, 62, 0.03, 3] },
  { id: 'Se-75', label: 'Se-75', nuc: 'Se-75', tp: 119.8, gamma: 2.0, t1: [0.089, 2, 0.005, 0.5], t2: [0.018, 0.5, 0.001, 0.1] },
  { id: 'Sm-153', label: 'Sm-153', nuc: 'Sm-153', tp: 1.946, gamma: 0.425, t1: [26, 700, 0.3, 30], t2: [5.2, 140, 0.06, 6] },
  { id: 'Sn-117m', label: 'Sn-117m', nuc: 'Sn-117m', tp: 13.61, gamma: 1.48, t1: [1.1, 29, 0.04, 4], t2: [0.21, 6, 0.009, 0.9] },
  { id: 'Sr-89', label: 'Sr-89', nuc: 'Sr-89', tp: 50.5, gamma: null, t1: null, t2: null, pureBeta: true },
  { id: 'Tc-99m', label: 'Tc-99m', nuc: 'Tc-99m', tp: 0.251, gamma: 0.756, t1: [28, 760, 0.58, 58], t2: [5.6, 150, 0.12, 12] },
  { id: 'Tl-201', label: 'Tl-201', nuc: 'Tl-201', tp: 3.044, gamma: 0.447, t1: [16, 430, 0.19, 19], t2: [3.1, 85, 0.04, 4] },
  { id: 'Y-90', label: 'Y-90', nuc: 'Y-90', tp: 2.67, gamma: null, t1: null, t2: null, pureBeta: true, inTable1: false },
  { id: 'Yb-169', label: 'Yb-169', nuc: 'Yb-169', tp: 32.01, gamma: 1.83, t1: [0.37, 10, 0.02, 2], t2: [0.073, 2, 0.004, 0.4] },
];

// Table 3 (pp. 11-12), deduplicated (Tc-99m DTPA appears twice in the printed PDF).
// inst/rec: [MBq, mCi]. noThresh: true for ACMUI rows where RG 8.39 cites Stabin (1995) instead of listing thresholds.
export const RG_BREASTFEEDING = [
  { name: 'I-131 NaI', nuc: 'I-131', inst: [0.01, 0.0004], rec: [0.07, 0.002], dur: 'Complete cessation (for this infant or child)' },
  { name: 'I-123 NaI', nuc: 'I-123', inst: [20, 0.5], rec: [100, 3], dur: '3 days' },
  { name: 'I-123 OIH', nuc: 'I-123', inst: [100, 4], rec: [700, 20], dur: '' },
  { name: 'I-123 MIBG', nuc: 'I-123', inst: [70, 2], rec: [400, 10], dur: '24 hours for 370 MBq (10 mCi)' },
  { name: 'I-125 OIH', nuc: 'I-125', inst: [3, 0.08], rec: [15, 0.4], dur: '' },
  { name: 'I-131 OIH', nuc: 'I-131', inst: [10, 0.30], rec: [60, 1.5], dur: '' },
  { name: 'Tc-99m DTPA', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m MAA', nuc: 'Tc-99m', inst: [50, 1.3], rec: [200, 6], dur: '24 hours' },
  { name: 'Tc-99m Pertechnetate', nuc: 'Tc-99m', inst: [100, 3], rec: [600, 15], dur: '24 hours' },
  { name: 'Tc-99m DISIDA', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m Glucoheptonate', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m HAM', nuc: 'Tc-99m', inst: [400, 10], rec: [2000, 50], dur: '24 hours' },
  { name: 'Tc-99m MIBI', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m MDP', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m PYP', nuc: 'Tc-99m', inst: [900, 25], rec: [4000, 120], dur: '24 hours' },
  { name: 'Tc-99m Red Blood Cell In Vivo Labeling', nuc: 'Tc-99m', inst: [400, 10], rec: [2000, 50], dur: '24 hours' },
  { name: 'Tc-99m Red Blood Cell In Vitro Labeling', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m Sulphur Colloid', nuc: 'Tc-99m', inst: [300, 7], rec: [1000, 30], dur: '24 hours' },
  { name: 'Tc-99m DTPA Aerosol', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m MAG3', nuc: 'Tc-99m', inst: [1000, 30], rec: [6000, 150], dur: '24 hours' },
  { name: 'Tc-99m White Blood Cells', nuc: 'Tc-99m', inst: [100, 3], rec: [600, 15], dur: '24 hours' },
  { name: 'Ga-67', nuc: 'Ga-67', inst: [1, 0.04], rec: [7, 0.2], dur: '28 days' },
  { name: 'Cr-51 EDTA', nuc: 'Cr-51', inst: [60, 1.6], rec: [300, 8], dur: '' },
  { name: 'In-111 White Blood Cells', nuc: 'In-111', inst: [10, 0.2], rec: [40, 1], dur: '6 days' },
  { name: 'Tl-201 Chloride', nuc: 'Tl-201', inst: [40, 1], rec: [200, 5], dur: '4 days' },
  { name: 'C-11, N-13, O-15, Rb-82', nuc: '', noThresh: true, dur: 'No interruption' },
  { name: 'F-18 FDG', nuc: 'F-18', noThresh: true, dur: '4 hours' },
  { name: 'Lu-177 Octreotate, diagnostic or therapeutic', nuc: 'Lu-177', noThresh: true, dur: 'Complete cessation (for this infant or child)' },
  { name: 'Ra-223 and all alpha emitters', nuc: 'Ra-223', noThresh: true, dur: 'Complete cessation (for this infant or child)' },
  { name: 'Zr-89', nuc: 'Zr-89', noThresh: true, dur: '28 days' },
  { name: 'Ga-68 Octreotate', nuc: 'Ga-68', noThresh: true, dur: '4 hours' },
  { name: 'In-111 Octreotate', nuc: 'In-111', noThresh: true, dur: '6 days' },
  { name: 'I-124 NaI', nuc: 'I-124', noThresh: true, dur: 'Complete cessation (for this infant or child)' },
];

// Table B-1 (p. 29)
export const I131_MODELS = {
  cancer: { name: 'Post-thyroidectomy for thyroid cancer', f1: 0.95, t1: 0.32, f2: 0.05, t2: 7.3, e1: 0.75, e2: 0.25 },
  hyper: { name: 'Hyperthyroidism (thyroid ablation)', f1: 0.20, t1: 0.32, f2: 0.80, t2: 5.2, e1: 0.75, e2: 0.25 },
};

// Section B-1.2 (p. 26)
export const OCC_25 = [
  'Maintain a prudent distance from others for at least the first 2 days.',
  'Sleep alone in a room for at least the first night.',
  'Do not travel by airplane or public transportation for at least the first day.',
  'Do not travel on a prolonged automobile trip with others for at least the first 2 days.',
  'Have sole use of a bathroom for at least the first 2 days.',
  'Drink plenty of fluids for at least the first 2 days.',
];
export const OCC_125 = [
  'Follow all six instructions for E = 0.25 above.',
  'Live alone for at least the first 2 days.',
  'Have few visits by family or friends for at least the first 2 days.',
];

export const effectiveHalfLife = (tpDays, tbDays) => (tpDays * tbDays) / (tpDays + tbDays);

export function defaultThresholds(tpDays, gamma) {
  const E = tpDays > 1 ? 0.25 : 1.0;
  const q5MCi = 0.5 * 10000 / (34.6 * gamma * tpDays * E);
  const r5MremH = 500 / (34.6 * tpDays * E);
  const q1MCi = q5MCi / 5, r1MremH = r5MremH / 5;
  return {
    E,
    q5MCi, q5GBq: q5MCi * 0.037, r5MremH, r5MSvH: r5MremH / 100,
    q1MCi, q1GBq: q1MCi * 0.037, r1MremH, r1MSvH: r1MremH / 100,
  };
}

export function doseSingle({ gamma, qMCi, tDays, E, rCm = 100, tExpDays = Infinity, tissueFactor = 1 }) {
  const factor = isFinite(tExpDays) ? 1 - Math.exp(-0.693 * tExpDays / tDays) : 1;
  const perMCi = 34.6 * gamma * tDays * E * factor * tissueFactor / (rCm * rCm);
  const rem = perMCi * qMCi;
  return { rem, mSv: rem * 10, maxQ5MCi: 0.5 / perMCi, maxQ1MCi: 0.1 / perMCi, perMCi };
}

export function doseI131TwoComp({ qMCi, f1, t1eff, f2, t2eff, e1 = 0.75, e2 = 0.25, tp = 8.04, gamma = 2.2, rCm = 100, t8 = 0.33, tissueFactor = 1 }) {
  const ep = Math.exp(-0.693 * t8 / tp);
  const k = 34.6 * gamma * tissueFactor / (rCm * rCm);
  const c1 = k * e1 * tp * 0.8 * (1 - ep);
  const c2 = k * ep * e2 * f1 * t1eff;
  const c3 = k * ep * e2 * f2 * t2eff;
  const perMCi = c1 + c2 + c3;
  const rem = perMCi * qMCi;
  return { rem, mSv: rem * 10, maxQ5MCi: 0.5 / perMCi, maxQ1MCi: 0.1 / perMCi, perMCi, components: [c1 * qMCi * 10, c2 * qMCi * 10, c3 * qMCi * 10] };
}

export function internalDoseI131(qMCi, dcfRemPerMCi = 53) {
  const rem = qMCi * 1e-5 * dcfRemPerMCi;
  return { rem, mSv: rem * 10 };
}

export const holdTimeDays = (currentVal, limitVal, tDays) => (currentVal > limitVal ? tDays * Math.log2(currentVal / limitVal) : 0);

export function evaluateBreastfeeding(agentName, adminMCi) {
  const agent = RG_BREASTFEEDING.find(x => x.name === agentName);
  if (!agent) return null;
  if (agent.noThresh) return { agent, instructions: null, record: null, dur: agent.dur, noThresh: true };
  return {
    agent,
    instructions: adminMCi > agent.inst[1],
    record: adminMCi > agent.rec[1],
    dur: agent.dur,
    noThresh: false,
  };
}

export function evaluateRelease(input) {
  const {
    nuclideId, customTp, customGamma, basis = 'admin',
    adminMCi = 0, retainedMCi = 0, rateMremH = 0,
    model = 'single', halfLifeMode = 'physical', tbDays = 0, teffDays = 0,
    occ = 0.25, rCm = 100, tissueFactor = 1, tExpDays = Infinity,
    f2 = 0.05, t1eff = 0.32, t2eff = 7.3, e1 = 0.75, e2 = 0.25,
    breastfeeding = false, bfAgent = '',
  } = input;

  const entry = RG_NUCLIDES.find(x => x.id === nuclideId) || null;
  const isCustom = !entry;
  const tp = entry ? entry.tp : customTp;
  const gamma = entry ? entry.gamma : customGamma;
  const bf = breastfeeding ? evaluateBreastfeeding(bfAgent, adminMCi) : null;
  const pureBeta = Boolean(entry?.pureBeta);

  const reasons = [];
  if (bf?.record) reasons.push('§ 35.2075(b): breastfeeding instructions record required (continued breastfeeding could exceed 5 mSv / 0.5 rem)');

  if (pureBeta) {
    return {
      entry, isCustom, pureBeta: true, basis, tp, gamma: null,
      canRelease: true, instructionsRequired: false,
      recordRequired: reasons.length > 0, recordReasons: reasons,
      doseMSv: null, doseRem: null, holdDays: 0,
      maxQ5MCi: null, maxQ1MCi: null, maxR5: null, maxR1: null,
      internalDose: null, breastfeeding: bf, components: null,
      usedEff: false, usedLowOcc: false, usedTissue: false,
    };
  }

  const calc = defaultThresholds(tp, gamma);
  const t1Lim = entry?.t1 ? { q5MCi: entry.t1[1], q5GBq: entry.t1[0], r5MremH: entry.t1[3], r5MSvH: entry.t1[2] } : calc;
  const t2Lim = entry?.t2 ? { q1MCi: entry.t2[1], q1GBq: entry.t2[0], r1MremH: entry.t2[3], r1MSvH: entry.t2[2] } : calc;
  const q5 = t1Lim.q5MCi, q1 = t2Lim.q1MCi, r5 = t1Lim.r5MremH, r1 = t2Lim.r1MremH;
  const TOL = 1 + 1e-9;

  let canRelease = false, instructionsRequired = false;
  let doseMSv = null, doseRem = null, holdDays = 0;
  let maxQ5MCi = q5, maxQ1MCi = q1, maxR5 = r5, maxR1 = r1;
  let components = null, internalDose = null;
  let usedEff = false, usedLowOcc = false, usedTissue = false;

  if (basis === 'admin') {
    canRelease = adminMCi <= q5 * TOL;
    instructionsRequired = adminMCi > q1 * TOL;
    holdDays = holdTimeDays(adminMCi, q5, tp);
    if (isCustom) reasons.push('§ 35.2075(a): radionuclide is not in RG 8.39 Table 1 (keep calculation basis)');
  } else if (basis === 'retained') {
    canRelease = retainedMCi <= q5 * TOL;
    instructionsRequired = retainedMCi > q1 * TOL;
    holdDays = holdTimeDays(retainedMCi, q5, tp);
    reasons.push('§ 35.2075(a)(1): release based on retained activity rather than administered activity');
  } else if (basis === 'rate') {
    canRelease = rateMremH <= r5 * TOL;
    instructionsRequired = rateMremH > r1 * TOL;
    holdDays = holdTimeDays(rateMremH, r5, tp);
    usedTissue = true;
    reasons.push('§ 35.2075(a)(4): measured dose rate includes shielding by tissue');
  } else {
    const q = adminMCi;
    usedTissue = tissueFactor < 1;
    if (entry?.id === 'I-131' && (model === 'cancer' || model === 'hyper')) {
      const f1 = Math.max(0, 1 - f2);
      const res = doseI131TwoComp({ qMCi: q, f1, t1eff, f2, t2eff, e1, e2, tp, gamma, rCm, tissueFactor });
      doseMSv = res.mSv; doseRem = res.rem;
      maxQ5MCi = res.maxQ5MCi; maxQ1MCi = res.maxQ1MCi;
      components = res.components;
      usedEff = true;
      usedLowOcc = e2 < 0.25 || e1 < 0.25;
      internalDose = internalDoseI131(q);
      const domT = f2 >= f1 ? t2eff : t1eff;
      holdDays = holdTimeDays(q, maxQ5MCi, domT);
    } else {
      let tUse = tp;
      if (halfLifeMode === 'bio' && tbDays > 0) { tUse = effectiveHalfLife(tp, tbDays); usedEff = true; }
      else if (halfLifeMode === 'eff' && teffDays > 0) { tUse = teffDays; usedEff = true; }
      const res = doseSingle({ gamma, qMCi: q, tDays: tUse, E: occ, rCm, tExpDays, tissueFactor });
      doseMSv = res.mSv; doseRem = res.rem;
      maxQ5MCi = res.maxQ5MCi; maxQ1MCi = res.maxQ1MCi;
      usedLowOcc = occ < 0.25;
      if (entry?.id === 'I-131') internalDose = internalDoseI131(q);
      holdDays = holdTimeDays(q, maxQ5MCi, tUse);
    }
    canRelease = doseMSv <= 5 * TOL;
    instructionsRequired = doseMSv > 1 * TOL;
    if (usedLowOcc) reasons.push('§ 35.2075(a)(2): occupancy factor less than 0.25 at 1 m');
    if (usedEff) reasons.push('§ 35.2075(a)(3): biological or effective half-life used');
    if (usedTissue) reasons.push('§ 35.2075(a)(4): shielding by tissue considered');
    if (!reasons.some(x => x.startsWith('§ 35.2075(a)'))) reasons.push('§ 35.2075(a): patient-specific dose calculation (see RG 8.39 Table 4)');
  }

  return {
    entry, isCustom, pureBeta: false, basis, tp, gamma,
    canRelease, instructionsRequired,
    recordRequired: reasons.length > 0, recordReasons: reasons,
    doseMSv, doseRem, holdDays,
    maxQ5MCi, maxQ1MCi, maxR5, maxR1,
    defaultE: calc.E,
    internalDose, breastfeeding: bf, components,
    usedEff, usedLowOcc, usedTissue,
  };
}
