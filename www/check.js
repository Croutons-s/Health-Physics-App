// Looks for newer versions of the bundled documents. No DOM access, so it can be tested in Node.
// The NRC gives every issued PDF its own accession number (ML...), so a new number means a new version.
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const mls = h => [...h.matchAll(/href="[^"]*\/docs\/ML\w+\/(ML\w+)\.(?:pdf|html?)"/g)].map(m => m[1]);
export const pdfUrl = ml => `https://www.nrc.gov/docs/${ml.slice(0, 6)}/${ml}.pdf`;

// Reads one page into { key: [accession numbers or labels] }
export function parse(src, html) {
  if (src.kind === 'page') return { [src.id]: [...new Set(mls(html))] };
  if (src.kind === 'first') return { [src.id]: mls(html).slice(0, 1) };
  if (src.kind === 'after') { const i = html.replace(/&nbsp;/g, '\u00a0').indexOf(src.text); return { [src.id]: i < 0 ? [] : mls(html.replace(/&nbsp;/g, '\u00a0').slice(i)).slice(0, 1) }; }   // the first PDF linked after some words
  if (src.kind === 'index') return { index: [...new Set([...html.matchAll(new RegExp(src.pattern, 'g'))].map(m => m[1]))] };
  const out = {};
  for (const [r] of html.matchAll(/<tr[\s>][\s\S]*?<\/tr>/g)) {
    const c = [...r.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(m => strip(m[1])), id = src.rows[c[0] + '|' + c[1]] || src.rows['=' + c[0]] || src.rows['#' + (r.match(/^<tr[^>]*\sid="([^"]+)"/) || [])[1]];
    if (id && mls(r).length) out[id] = [mls(r)[0]];
  }
  return out;
}

// fetchText(url) must resolve to the page text or throw. watch is data/docs/watch.json.
export async function check(fetchText, watch, onStep = () => {}) {
  const docs = [], cfr = [], failed = []; let done = 0; const total = watch.sources.length + 2;
  const step = () => onStep(++done, total);
  for (const [title, w] of [[10, watch.cfr], [49, watch.cfr49]]) {   // the regulations first: every amended section since the bundled text. w.ids, if given, are the only sections stored.
    try {
      const j = JSON.parse(await fetchText(`https://www.ecfr.gov/api/versioner/v1/versions/title-${title}.json?issue_date%5Bgte%5D=${w.date}`));
      if (!Array.isArray(j.content_versions)) throw Error('unexpected answer');
      const seen = new Map();
      for (const v of j.content_versions) if (w.parts.includes(String(v.part)) && v.issue_date > w.date && (!w.ids || w.ids.includes(v.identifier))) { const k = v.part + '|' + v.identifier, o = seen.get(k); if (!o || o.date < v.issue_date) seen.set(k, { title, part: String(v.part), id: v.identifier, name: strip(v.name || v.identifier), date: v.issue_date, removed: !!v.removed }); }
      cfr.push(...seen.values());
    } catch (e) { failed.push(title + ' CFR'); }
    step();
  }
  const queue = watch.sources.slice(), worker = async () => { for (let s; (s = queue.shift());) {
    try {
      const got = parse(s, await fetchText(s.url));
      for (const [k, known] of Object.entries(s.known)) {
        if (!got[k] || !got[k].length) { failed.push(s.names?.[k] || s.name); continue; }
        const fresh = got[k].filter(x => !known.includes(x));
        for (const f of fresh) docs.push(s.kind === 'index' ? { id: null, name: s.name, note: s.what.replace('#', f.replace(/^[a-z]/, '')), url: s.url } : { id: k, name: s.names?.[k] || s.name, ml: f, url: pdfUrl(f), page: s.url });
      }
    } catch (e) { failed.push(s.name); }
    step();
  } };
  await Promise.all([worker(), worker(), worker()]);
  return { docs, cfr, failed };
}
