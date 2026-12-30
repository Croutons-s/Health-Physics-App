// Search rules, shared by the results and the highlighting so both always agree. No DOM access, so it can be tested in Node.
// Modes: all = every word, in any order, in its ordinary forms; exact = the words as typed, together; part = every word, also inside longer words.
export const MATCH = { all:'All words', exact:'Exact phrase', part:'Partial' };
const STOP = new Set('a an and are as at be been being by can could did do does for from had has have how i if in into is it its me my of on or our should so than that the their them then there these they this those to was we were what when where which who why will with would you your'.split(' '));
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const START = '(?<![a-z0-9])', END = '(?![a-z0-9])';
const clean = q => q.toLowerCase().split(/\s+/).map(w => w.replace(/^["'“”‘’(\[§,;:]+(?=.)|["'“”‘’,;:.?!]+$/g, '')).filter(w => /[a-z0-9]/.test(w));

// The words of a query that carry meaning. "a" and "the" only count when there is nothing else to look for.
export function words(q) {
  const all = clean(q), main = all.filter(w => !STOP.has(w)); return [...new Set(main.length ? main : all)];
}
// Ordinary forms of an English word: "adding" gives add, adds, added; "licenses" gives license, licensed, licensing.
export function forms(w) {
  if (!/^[a-z]{3,}$/.test(w)) return [w];
  const base = new Set([w]), short = /^[^aeiou]*[aeiou][^aeiouwxy]$/, m = !/(ss|us|is)$/.test(w) && w.match(/^(.{3,}?)(ies|ied|ing|ed|es|s)$/);
  if (m) { const [, s, e] = m;
    if (e[0] === 'i' && e !== 'ing') base.add(s + 'y');
    else if (e === 's') base.add(s);
    else { base.add(s + 'e'); if (e === 'es' ? /(s|x|z|ch|sh)$/.test(s) : !short.test(s)) base.add(s); if (e !== 'es' && /([^aeiouls])\1$/.test(s) && s.length > 3) base.add(s.slice(0, -1)); } }   // "noted" comes from note, not from "not"
  const out = new Set();
  for (const b of base) { for (const e of ['', 's', 'es', 'ed', 'ing']) out.add(b + e);
    if (/e$/.test(b)) { out.add(b + 'd'); out.add(b.slice(0, -1) + 'ing'); }
    if (/[^aeiou]y$/.test(b)) { out.add(b.slice(0, -1) + 'ies'); out.add(b.slice(0, -1) + 'ied'); }
    if (short.test(b)) for (const e of ['ed', 'ing']) out.add(b + b.slice(-1) + e); }
  return [...out];
}
// Words of one or two letters always match whole, or "a" and "Ci" would match on every page.
const pattern = (w, mode) => mode === 'part' && w.length > 2 ? esc(w) : START + (mode === 'all' ? '(?:' + forms(w).map(esc).join('|') + ')' : esc(w)) + END;
// The whole query, together and in order. Null where that adds nothing to matching word by word.
function phrase(q, mode) {
  const L = clean(q); if (!L.length || L.length < 2 && mode !== 'exact') return null;
  return L.map((w, i) => i === L.length - 1 && mode !== 'exact' ? pattern(w, mode) : (i ? '' : START) + esc(w) + (i === L.length - 1 ? END : '')).join('\\s+');
}
const wordRe = (q, mode) => { const w = words(q); return w.length ? new RegExp('(' + w.map(x => pattern(x, mode)).join('|') + ')', 'ig') : null; };
// What to highlight, best first: use the first one that is found.
export const marks = (q, mode) => { const p = phrase(q, mode); return [p && new RegExp('(' + p + ')', 'ig'), mode !== 'exact' && wordRe(q, mode)].filter(Boolean); };

// Returns a function giving null, or [position to show, score, matched alt]. alts are other names for the same thing, matched whole.
export function matcher(q, mode, alts) {
  const P = (alts ? alts.map(a => START + esc(a) + (mode === 'part' ? '' : END)) : [phrase(q, mode)]).filter(Boolean).map(p => new RegExp(p, 'i')), W = alts || mode === 'exact' ? [] : words(q).map(w => new RegExp(pattern(w, mode), 'ig'));
  return t => {
    for (const [k, p] of P.entries()) { const i = t.search(p); if (i >= 0) return [i, 3, alts?.[k]]; }
    if (!W.length) return null;
    const at = []; for (const re of W) { re.lastIndex = 0; const L = []; let m; while (L.length < 200 && (m = re.exec(t))) L.push(m.index); if (!L.length) return null; at.push(L); }
    if (W.length === 1) return [at[0][0], 1];
    // Closest group of all the words: the page where they sit in one sentence beats one where they are far apart.
    const all = at.flatMap((L, k) => L.map(i => [i, k])).sort((a, b) => a[0] - b[0]), n = Array(W.length).fill(0); let lo = 0, have = 0, best = 1e9, pos = all[0][0];
    for (const [i, k] of all) { if (!n[k]++) have++; while (have === W.length) { const [j, l] = all[lo]; if (i - j < best) { best = i - j; pos = j; } if (!--n[l]) have--; lo++; } }
    return [pos, 1 + 1 / (1 + best / 60)];
  };
}

// The text of a stored 10 CFR section, with a space where a paragraph, cell or line ends.
const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', nbsp:'\u00a0' };
export const sectionText = html => html.replace(/<(?:\/p|\/td|\/h\d|br)[^>]*>/g, ' ').replace(/<[^>]*>/g, '').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, x, n) => d ? String.fromCodePoint(+d) : x ? String.fromCodePoint(parseInt(x, 16)) : ENT[n] ?? m);
