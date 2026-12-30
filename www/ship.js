// Works out how a package of radioactive material is classed and labeled under 49 CFR. No DOM access, so it can be tested in Node.
// Section numbers are 49 CFR. Activities are in becquerels, dose rates in mrem per hour. A1 and A2 are taken in TBq, the legal value.
export const T = 1e12, HRCQ_TBQ = 1000;
// What is in the package. lim: share of A1 or A2 allowed in an excepted package (Table 4 of 173.425), as [one instrument, instruments in a package, limited quantity].
export const FORMS = {
  ss: { t: 'Special form, solid', a: 'a1', lim: [1e-2, 1, 1e-3] },
  sg: { t: 'Special form, gas', a: 'a1', lim: [1e-3, 1e-2, 1e-3] },
  ns: { t: 'Normal form, solid', a: 'a2', lim: [1e-2, 1, 1e-3] },
  nl: { t: 'Normal form, liquid', a: 'a2', lim: [1e-3, 1e-1, 1e-4] },
  ng: { t: 'Normal form, gas', a: 'a2', lim: [1e-3, 1e-2, 1e-3] },
  // tritium only
  tg: { t: 'Tritium gas, or in luminous paint or on a solid carrier', a: 'a2', lim: [2e-2, 2e-1, 2e-2], h3: 1 },
  w1: { t: 'Tritiated water, under 0.1 Ci/L', a: 'a2', fixed: 37, h3: 1 },
  w2: { t: 'Tritiated water, 0.1 to 1 Ci/L', a: 'a2', fixed: 3.7, h3: 1 },
  w3: { t: 'Tritiated water, over 1 Ci/L', a: 'a2', fixed: 0.037, h3: 1 } };
export const isH3 = e => e.n === 'H-3';
const TRITIUM = FORMS.tg.lim, OK = 1 + 1e-9;   // the small margin absorbs rounding when an activity in curies is exactly at a limit

export const aValue = (e, form, domestic) => { const v = e[FORMS[form].a]; return v && (e.k === 'Mo-99' && domestic && FORMS[form].a === 'a2' ? 0.74 : v[0]); };   // null means unlimited. 173.435 note i
// Largest activity in TBq for one radionuclide by itself: kind 0 one instrument, 1 a package of instruments, 2 limited quantity. null means no numerical limit.
export function exceptedLimit(e, form, kind, domestic) {
  const f = FORMS[form], a = aValue(e, form, domestic); if (f.fixed) return kind === 2 ? f.fixed : 0; if (!a) return null;
  return a * (isH3(e) && form === 'ng' ? TRITIUM : f.lim)[kind];
}
const share = (items, lim) => items.reduce((s, x) => { const l = lim(x.e); return s + (l === null ? 0 : l === 0 ? Infinity : x.bq / T / l); }, 0);

// items: [{ e: entry of transport.json, bq }]. Mixtures use the sum of fractions, 173.433(d).
export function classify({ items, form, article = false, count = 1, grams = 0, domestic = true }) {
  const total = items.reduce((s, x) => s + x.bq, 0), A = e => aValue(e, form, domestic), typeA = share(items, A), ex = k => share(items, e => exceptedLimit(e, form, k, domestic)), r = { total, typeA };
  r.exemptActivity = items.reduce((s, x) => s + x.bq / x.e.eb, 0); r.exemptConc = grams > 0 ? items.reduce((s, x) => s + x.bq / grams / x.e.ec, 0) : null;
  r.exempt = r.exemptActivity <= OK || r.exemptConc !== null && r.exemptConc <= OK;   // Class 7 only if both are exceeded, 173.403
  r.limited = ex(2); r.item = article ? ex(0) / Math.max(1, count) : null; r.items = article ? ex(1) : null;
  r.excepted = article ? r.item <= OK && r.items <= OK : r.limited <= OK;
  r.hrcq = typeA / 3000 > OK || total / T > HRCQ_TBQ * OK;
  r.type = r.exempt ? 'exempt' : r.excepted ? 'excepted' : typeA <= OK ? 'A' : 'B';
  r.rqKnown = items.every(x => x.e.rq); r.rq = items.reduce((s, x) => s + (x.e.rq ? x.bq / 3.7e10 / x.e.rq : 0), 0); r.isRq = r.rq >= 1 - 1e-9;   // at or over 1, 171.8
  r.fissile = items.some(x => x.e.f);
  // 173.433(g): the radionuclides to name are the largest contributors that add up to 95% of the total
  const by = items.map(x => ({ x, f: A(x.e) ? x.bq / T / A(x.e) : 0 })).sort((a, b) => b.f - a.f); let run = 0; r.name = [];
  for (const { x, f } of by) { if (r.name.length && run >= 0.95 * typeA) break; r.name.push(x); run += f; }
  return r;
}

// Transport index: the highest mrem/h at 1 m, rounded up to the next tenth (173.403). 0.05 or less may be taken as zero (172.403(c)).
export const transportIndex = at1m => at1m <= 0.05 ? 0 : Math.ceil(at1m * 10 - 1e-9) / 10;
export const LABELS = ['RADIOACTIVE WHITE-I', 'RADIOACTIVE YELLOW-II', 'RADIOACTIVE YELLOW-III'];
// surface and at1m may be null when not measured. Returns { ti, cat (0, 1, 2 or null), exclusive, over, sure }. sure is false when a missing reading could raise the category.
export function label(surface, at1m, hrcq = false) {
  const ti = at1m === null ? null : transportIndex(at1m), c = [];
  if (surface !== null) c.push(surface <= 0.5 ? 0 : surface <= 50 ? 1 : 2); if (ti !== null) c.push(ti === 0 ? 0 : ti <= 1 ? 1 : 2); if (hrcq) c.push(2);
  const cat = c.length ? Math.max(...c) : null;
  return { ti, cat, exclusive: surface > 200 || ti > 10, over: surface > 1000, sure: cat === 2 || surface !== null && ti !== null };
}

// SI first, customary units in parentheses, as 172.203(d)(3) asks
const sig = x => Number(x.toPrecision(3)).toString();
export function activityText(bq) {
  const si = [['TBq', 1e12], ['GBq', 1e9], ['MBq', 1e6], ['kBq', 1e3], ['Bq', 1]], ci = [['Ci', 3.7e10], ['mCi', 3.7e7], ['µCi', 3.7e4]], p = L => { const u = L.find(x => bq >= x[1] * .99999) || L[L.length - 1]; return `${sig(bq / u[1])} ${u[0]}`; };
  return `${p(si)} (${p(ci)})`;
}
