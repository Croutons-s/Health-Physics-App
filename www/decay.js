// Pure calculation code. No DOM access, so it can be tested in Node.
export const YEAR_S = 365.2422 * 86400;            // tropical year, as ENSDF and ENDF processing use
export const TIME_UNITS = { s:1, min:60, h:3600, d:86400, y:YEAR_S };
export const ACT_UNITS = { // becquerels per unit
  'Ci':3.7e10,'mCi':3.7e7,'µCi':3.7e4,'nCi':37,'pCi':0.037,
  'TBq':1e12,'GBq':1e9,'MBq':1e6,'kBq':1e3,'Bq':1,'dpm':1/60 };
export const NA = 6.02214076e23;
export const lambda = n => Math.LN2 / n.s;
export const decayed = (a0, hl, t) => a0 * Math.pow(2, -t / hl);
export const timeTo = (a0, a, hl) => hl * Math.log2(a0 / a);
export const specificActivity = n => lambda(n) * NA / n.m; // Bq per g

// Activities of parent and every radioactive descendant after t seconds,
// starting from pure parent of activity a0. Returns [{n, a}], parent first.
// Uses scaling and squaring on a shifted, non-negative, triangular matrix with
// exact diagonals, which avoids the cancellation error of the Bateman formula.
export function ingrowth(byName, parent, a0, t) {
  const order = [], seen = new Set();
  (function visit(name) {
    if (seen.has(name) || !byName.has(name)) return;
    seen.add(name);
    for (const [p] of byName.get(name).d) visit(p);
    order.push(name);
  })(parent);
  order.reverse();                                 // parents always precede daughters
  const N = order.length, ix = new Map(order.map((n, i) => [n, i]));
  const lam = order.map(n => lambda(byName.get(n)));
  if (!(t > 0)) return order.map((n, i) => ({ n, a: i ? 0 : a0 }));
  const max = Math.max(...lam);
  const k = Math.max(0, Math.ceil(Math.log2(max * t)) + 2);
  const h = t / Math.pow(2, k);
  const zero = () => Array.from({ length: N }, () => new Float64Array(N));
  const mul = (A, B) => { const C = zero();        // lower triangular product
    for (let i = 0; i < N; i++) for (let m = 0; m <= i; m++) { const x = A[i][m]; if (x) for (let j = 0; j <= m; j++) C[i][j] += x * B[m][j]; }
    return C; };
  const S = zero();
  order.forEach((n, j) => { S[j][j] = (max - lam[j]) * h;
    for (const [p, b] of byName.get(n).d) if (ix.has(p)) S[ix.get(p)][j] += b * lam[j] * h; });
  let E = zero(), T = zero();
  for (let i = 0; i < N; i++) E[i][i] = T[i][i] = 1;
  for (let q = 1; q <= 16; q++) { T = mul(S, T);
    for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) { T[i][j] /= q; E[i][j] += T[i][j]; } }
  const f = Math.exp(-max * h);
  for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) E[i][j] *= f;
  let step = h;
  for (let i = 0; i < N; i++) E[i][i] = Math.exp(-lam[i] * step);
  for (let q = 0; q < k; q++) { E = mul(E, E); step *= 2;
    for (let i = 0; i < N; i++) E[i][i] = Math.exp(-lam[i] * step); }
  return order.map((n, i) => ({ n, a: a0 / lam[0] * E[i][0] * lam[i] }));
}

// Decay products that keep pace with the parent: each has a half-life under 30 days and under a tenth of the parent's.
// Returns [{n, r}], r being the product's activity over the parent's once it has grown in.
export function inEquilibrium(byName, parent) {
  const lp = lambda(byName.get(parent)), out = new Map();
  (function visit(name, r) {
    for (const [p, b] of byName.get(name).d) { const x = byName.get(p); if (!x || x.s > 30 * 86400 || lambda(x) < 10 * lp) continue;
      const q = r * b * lambda(x) / (lambda(x) - lp); out.set(p, (out.get(p) || 0) + q); visit(p, q); }
  })(parent, 1);
  return [...out].map(([n, r]) => ({ n, r }));
}

const plain = s => s.trim().toLowerCase().replace(/[\s\-_]+/g, '');
// The one nuclide this names in full ("co60", "60Co", "cobalt-60"), or undefined for a partial name such as "co".
export function exactNuclide(list, q) {
  q = plain(q); return q ? list.find(n => { const id = plain(n.n), [, sym, a] = id.match(/^([a-z]+)(.+)$/), e = n.e.toLowerCase(); return q === id || q === e + a || q === a + sym || q === a + e; }) : undefined;
}

// "co60", "60Co", "Co-60", "cobalt 60", "tc99m" -> matching nuclides, best first
export function findNuclides(list, q) {
  q = plain(q);
  if (!q) return [];
  let m = q.match(/^(\d+)(m|n)?([a-z]+)$/);        // mass first: 60co, 99mtc, 99mo
  const forms = new Set([q]);
  if (m) { forms.add(m[3] + m[1] + (m[2] || '')); if (m[2]) forms.add(m[2] + m[3] + m[1]); }
  const score = n => { const id = n.n.toLowerCase().replace('-', ''), full = n.e.toLowerCase() + id.replace(/^[a-z]+/, '');
    const sym = id.match(/^[a-z]+/)[0]; let best = 9;
    for (const f of forms) {
      if (id === f || full === f) best = Math.min(best, 0);
      else if (sym === f || n.e.toLowerCase() === f) best = Math.min(best, 1);
      else if (id.startsWith(f) && /\d/.test(f)) best = Math.min(best, 2);
      else if (full.startsWith(f)) best = Math.min(best, 3);
      else if (/^\d+m?$/.test(f) && id.replace(/^[a-z]+/, '') === f) best = Math.min(best, 4);
      else if (id.startsWith(f)) best = Math.min(best, 5);
    }
    return best; };
  return list.map(n => [score(n), n]).filter(x => x[0] < 9)
    .sort((a, b) => a[0] - b[0] || a[1].z - b[1].z || parseInt(a[1].n.split('-')[1]) - parseInt(b[1].n.split('-')[1])).map(x => x[1]);
}
