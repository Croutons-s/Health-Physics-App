// Nuclear medicine dose: dose = administered activity x published dose per unit activity. No DOM access, so it can be tested in Node.
export const DOSE_COMMON = ['F-18 FDG','F-18 sodium fluoride','Tc-99m phosphates and phosphonates (MDP, HMDP, PYP)','Tc-99m sestamibi (MIBI)','Tc-99m tetrofosmin','Tc-99m MAA','Tc-99m MAG3','Tc-99m DTPA','Tc-99m DMSA','Tc-99m pertechnetate','Tc-99m IDA derivatives (disofenin, mebrofenin)','Tc-99m large colloids (such as sulfur colloid)','Tc-99m red blood cells','Tc-99m exametazime (HMPAO)','Ga-67 citrate','I-123 sodium iodide','I-123 mIBG','I-131 sodium iodide','In-111 pentetreotide (octreotide)','In-111 white blood cells','N-13 ammonia','Rb-82 rubidium chloride','Tl-201 thallous chloride','Xe-133 xenon gas'];
const ORGAN = { 'LLI Wall':'Lower large intestine wall', 'ULI Wall':'Upper large intestine wall', 'ET region':'Nose and throat (extrathoracic region)' };
// Ages offered for a condition. A few conditions have published values by age (k); the rest are for an adult.
export const doseAges = (g, c) => { const r = g?.c.find(x => x.c === c) || g?.c[0], k = (r?.k || []).map(x => x.y); return k.includes('Adult') ? k : ['Adult', ...k]; };
// g: an agent from dose.json. c: its condition. mbq: administered activity. age: from doseAges. Gives mSv and mGy, organs highest first. byAge: [organ, male, female].
export function doseFor(g, c, mbq, age = 'Adult') {
  const r = g.c.find(x => x.c === c) || g.c[0], x = v => v * mbq, k = r.k?.find(x => x.y === age);
  if (k) return { e: k.e.map(x), tables: [], byAge: Object.entries(k.o).map(([o, v]) => [ORGAN[o] || o, ...v.map(d => d === null ? null : x(d))]).sort((a, b) => Math.max(b[1], b[2]) - Math.max(a[1], a[2])) };
  if (age !== 'Adult') return { tables: [] };
  return { e: r.e?.map(x), x: r.x, tables: (g.t || []).filter(t => t.c === '*' || !t.c || t.c === r.c).map(t => ({ n: t.n, p: t.p, ede: t.ede && x(t.ede), u: t.o.Uterus && x(t.o.Uterus),
    rows: Object.entries(t.o).sort((a, b) => b[1] - a[1]).map(([o, v]) => [ORGAN[o] || o[0] + o.slice(1).toLowerCase(), x(v)]) })) };
}
// Other names people type for an agent. Checked as well as the name shown.
const ALSO = { 'FDG':'fludeoxyglucose glucose', 'phosphates and phosphonates (MDP, HMDP, PYP)':'medronate oxidronate pyrophosphate hedp bone scan', 'sestamibi (MIBI)':'cardiolite', 'tetrofosmin':'myoview', 'MAA':'macroaggregated albumin lung', 'MAG3':'mertiatide', 'DTPA':'pentetate', 'aerosol':'dtpa pentetate lung ventilation', 'DMSA':'succimer', 'IDA derivatives (disofenin, mebrofenin)':'hida choletec hepatobiliary lidofenin', 'bicisate (ECD)':'neurolite', 'exametazime (HMPAO)':'ceretec', 'pentetreotide (octreotide)':'octreoscan', 'mIBG':'iobenguane', 'water':'h2o', 'red blood cells':'rbc erythrocytes', 'denatured red blood cells':'rbc erythrocytes', 'white blood cells':'wbc leukocytes', 'platelets':'thrombocytes', 'glucoheptonate':'gluceptate', 'albumin (HSA)':'human serum', 'sodium iodide':'nai', 'thallous chloride':'thallium', 'non-absorbable markers':'gastric emptying', 'vitamin B-12':'b12 cyanocobalamin', 'hippuran':'iodohippurate', 'fluorodopa (L-dopa)':'fdopa' };
const parts = s => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const norm = q => q.replace(/\b(\d+m?)[\s-]?([A-Za-z]{1,2})\b/g, (m, a, s, i) => /[a-z]-?$/i.test(q.slice(0, i)) ? m : s + a).replace(/\b([A-Za-z]{1,2})[\s-]?(\d+m?)\b/g, '$1$2');   // "99mTc", "Tc 99m" and "Tc-99m" become Tc99m
// Every typed word must start a word of the name.
export function doseSearch(L, q) {
  const w = parts(norm(q)); if (!w.length) return [];
  return L.filter(g => { const t = [...parts(norm(`${g.n} ${g.a}`)), ...parts(g.a), ...parts(ALSO[g.a] || ''), ...parts(g.l?.s || '')]; return w.every(x => t.some(y => y.startsWith(x))); });
}
