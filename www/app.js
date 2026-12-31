import * as D from './decay.js';
import { check } from './check.js';
import { MATCH, matcher, marks, sectionText } from './match.js';
import { COMMON, isotopesFor, searchFor } from './suggest.js';
import { BOXES, HOTLINE, boxDocs } from './toolbox.js';
import { doseFor, doseAges, doseSearch, DOSE_COMMON } from './dose.js';
import { classify, label as shipLabel, exceptedLimit, activityText, FORMS, LABELS, isH3 } from './ship.js';
import { PAGES, TGROUPS, secOf, pageText } from './transport.js';
import { HOC, NRESP, REGIONS, GROUPS, TIERS, HAVE, EVENTS, eventText } from './events.js';
import * as F from './field.js';
import * as R from './release.js';
import { createSavedStore, canonicalUrl } from './saved.js';
import { DATA_CACHE, HASH_KEY, PACKS, formatBytes, inspectOffline, downloadPack, clearOfflineData, envInfo } from './offline.js';
const ENV = envInfo(location, navigator, window);
const BASE_URL = new URL('./', location.href).href;
const $ = (s, r = document) => r.querySelector(s), main = $('#main');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
const cache = new Map();
const json = p => { if (!cache.has(p)) cache.set(p, fetch(p).then(r => { if (!r.ok) throw Error('Missing file ' + p); return r.json(); }).catch(e => { cache.delete(p); throw e; })); return cache.get(p); };
const nuc = async () => { const j = await json('data/nuclides.json'); j.map ||= new Map(j.nuclides.map(n => [n.n, n])); return j; };
const store = { get(k, d) { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, set(k, v) { try { localStorage[k] = JSON.stringify(v); } catch {} } };
const saved = createSavedStore(store);
const starBtn = $('#star'), savedBtn = $('#savedbtn'); let currentPage = null;
const STAR_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6-4.4-4.3 6.1-.9z"/></svg>';
const syncStar = () => { const on = !!(currentPage && saved.isBookmarked(currentPage.u)); starBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); starBtn.setAttribute('aria-label', on ? 'Remove bookmark' : 'Bookmark this page'); };
const setPage = (meta, showSaved = false) => { currentPage = meta ? { ...meta, u: canonicalUrl(meta.u) } : null; starBtn.hidden = !currentPage; savedBtn.hidden = !!currentPage || !showSaved; if (currentPage) { saved.recordRecent(currentPage); syncStar(); } };
starBtn.onclick = () => { if (!currentPage) return; saved.toggleBookmark(currentPage); syncStar(); };
const pinnedStrip = kinds => { const L = saved.bookmarksFor(kinds); return L.length ? `<div class="saved-strip links" aria-label="Pinned bookmarks">${L.slice(0, 8).map(x => `<a href="${esc(x.u)}">${STAR_SVG}<span>${esc(x.t)}</span></a>`).join('')}</div>` : ''; };
const fmt = (x, n = 4) => x === 0 ? '0' : !isFinite(x) ? '—' : (Math.abs(x) >= 1e-3 && Math.abs(x) < 1e6) ? Number(x.toPrecision(n)).toLocaleString('en-US', { maximumSignificantDigits: n }) : x.toExponential(n - 1).replace('e+', 'e').replace(/e(-?\d+)/, ' × 10^$1').replace(/\^(-?\d+)/, (_, e) => [...e].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join(''));
const dur = s => { for (const [u, l] of [['y','years'],['d','days'],['h','hours'],['min','minutes']]) if (Math.abs(s) >= D.TIME_UNITS[u]) { const v = fmt(s / D.TIME_UNITS[u]); return v + ' ' + (v === '1' ? l.slice(0, -1) : l); } return fmt(s) + ' seconds'; };
const UL = { s:'seconds', m:'minutes', min:'minutes', h:'hours', d:'days', y:'years', ky:'thousand years', My:'million years', By:'billion years', Gy:'billion years', Ty:'trillion years', Py:'quadrillion years', ns:'nanoseconds', ms:'milliseconds', 'μs':'microseconds', us:'microseconds' };
const hlText = t => { const [v, u] = t.split(' '); return v + ' ' + (UL[u] || u); };
const hl = n => hlText(n.hl);
const MODES = { 'β-':'beta minus', 'β+ & EC':'positron or electron capture', EC:'electron capture', 'α':'alpha', IT:'isomeric transition', SF:'spontaneous fission' };
const local = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
const title = (t, back) => { $('#title').textContent = t; $('#back').hidden = !back; };
const opts = (o, sel) => o.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(l)}</option>`; }).join('');

/* Autocomplete: a list under a text field. source(text) gives rows { h: html, k: note at the right, ... }, pick(row) acts on the chosen one. */
function complete(inp, source, pick) {
  const w = document.createElement('div'), box = document.createElement('ul'); let L = [], cur = -1, n = 0;
  w.className = 'ac'; box.className = 'sug'; box.id = inp.id + '-s'; box.hidden = true; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', 'Suggestions');
  inp.replaceWith(w); w.append(inp, box); for (const [k, v] of [['role','combobox'],['aria-autocomplete','list'],['aria-expanded','false'],['aria-controls',box.id]]) inp.setAttribute(k, v);
  const hide = () => { n++; cur = -1; box.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const show = async () => { const my = ++n, R = await source(inp.value); if (my !== n || document.activeElement !== inp) return; if (!R.length) return hide(); L = R; cur = -1; inp.removeAttribute('aria-activedescendant');
    box.innerHTML = L.map((x, i) => `<li role="option" id="${box.id}${i}" data-i="${i}" aria-selected="false"><span>${x.h}</span><span>${esc(x.k)}</span></li>`).join(''); box.hidden = false; box.scrollTop = 0; inp.setAttribute('aria-expanded', 'true'); };
  const choose = i => { hide(); inp.blur(); pick(L[i]); };
  inp.addEventListener('input', show); inp.addEventListener('focus', show); inp.addEventListener('blur', hide);
  inp.addEventListener('keydown', e => { if (box.hidden) return; if (e.key === 'Escape') { e.preventDefault(); return hide(); } if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); return choose(cur); }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); box.children[cur]?.setAttribute('aria-selected', 'false'); cur = (cur + (e.key === 'ArrowDown' ? 1 : cur < 0 ? 0 : -1) + L.length) % L.length;
    const o = box.children[cur]; o.setAttribute('aria-selected', 'true'); o.scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', o.id); });
  box.addEventListener('mousedown', e => e.preventDefault());   // keeps the field focused until the tap lands
  box.addEventListener('click', e => { const o = e.target.closest('li'); if (o) choose(+o.dataset.i); });
  return hide;
}

// Pages check tk before drawing, so a slow page cannot draw over one opened after it.

/* Decay calculator */
async function decay(preset) {
  const tk = route.tok; title('Decay calculator', 1); const N = await nuc(), s = { mode:'now', n:'Co-60', a:'', u:'mCi', u2:'mCi', t0:'', t1:'', target:'', el:'', eu:'d', how:'dates', ...store.get('decay', {}) };
  if (preset && N.map.has(preset)) s.n = preset;
  if (tk !== route.tok) return; setPage({ u: preset ? '#/decay/' + encodeURIComponent(preset) : '#/decay', t: preset ? `Decay (${preset})` : 'Decay calculator', k: 'Calculator', s: 'Activity decay and ingrowth' }); main.innerHTML = `<section class="card"><label for="mode">Find</label><select id="mode">${opts([['now','Activity on a later date'],['orig','Original activity on an earlier date'],['when','Time to reach a target activity']], s.mode)}</select>
  <label for="n">Isotope</label><input id="n" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.n)}"><div id="ni" class="mute"></div>
  <label for="a" id="al"></label><div class="row"><input id="a" inputmode="decimal" value="${esc(s.a)}"><select id="u" class="u" aria-label="Activity unit">${opts(Object.keys(D.ACT_UNITS), s.u)}</select></div>
  <div id="tg"><label for="target">Target activity</label><div class="row"><input id="target" inputmode="decimal" value="${esc(s.target)}"><select id="u2" class="u" aria-label="Target unit">${opts(Object.keys(D.ACT_UNITS), s.u2)}</select></div></div></section>
  <section class="card"><div id="hw"><label for="how">Decay time from</label><select id="how">${opts([['dates','Two dates'],['el','Elapsed time']], s.how)}</select></div>
  <div id="dt"><label for="t0" id="t0l">Reference date and time</label><input id="t0" type="datetime-local" value="${esc(s.t0)}">
  <div id="t1w"><label for="t1" id="t1l"></label><div class="row"><input id="t1" type="datetime-local" value="${esc(s.t1 || local(new Date))}"><button class="b u" id="nowb">Now</button></div></div></div>
  <div id="ew"><label for="el">Elapsed time</label><div class="row"><input id="el" inputmode="decimal" value="${esc(s.el)}"><select id="eu" class="u" aria-label="Time unit">${opts(Object.keys(D.TIME_UNITS), s.eu)}</select></div></div></section>
  <div id="out" aria-live="polite"></div>`;
  const ids = ['mode','n','a','u','target','u2','how','t0','t1','el','eu'];
  const num = id => { const v = $('#' + id).value.replace(/,/g, '').trim(); return v === '' ? NaN : Number(v); };
  const calc = () => {
    for (const i of ids) s[i] = $('#' + i).value;
    store.set('decay', { ...s, t1: '' });
    const when = s.mode === 'when';
    $('#tg').hidden = !when; $('#hw').hidden = when; $('#dt').hidden = !when && s.how !== 'dates'; $('#t1w').hidden = when; $('#ew').hidden = when || s.how !== 'el';
    $('#al').textContent = s.mode === 'orig' ? 'Activity on the later date' : 'Starting activity';
    $('#t1l').textContent = s.mode === 'orig' ? 'Date and time of that activity' : 'Calculate for';
    $('#t0l').textContent = s.mode === 'orig' ? 'Earlier date and time' : when ? 'Reference date and time (optional)' : 'Reference date and time';
    const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
    const some = D.findNuclides(N.nuclides, s.n), n = D.exactNuclide(N.nuclides, s.n) || (some.length === 1 ? some[0] : null);   // never guess between isotopes
    $('#ni').innerHTML = n ? `Using <a href="#/isotope/${n.n}">${n.n} (${n.e})</a>, half-life ${hl(n)}` : '';
    if (!n && some.length) return say('Choose an isotope from the list, or type its mass number.'); if (!n) return say(s.n.trim() ? 'No radionuclide matches that name.' : '', 1);
    const a = num('a'); if (s.a.trim() === '') return say('');
    if (!(a > 0) || !isFinite(a)) return say('Enter an activity greater than zero.', 1);
    const bq = a * D.ACT_UNITS[s.u];
    if (when) {
      if (s.target.trim() === '') return say('');
      const b = num('target') * D.ACT_UNITS[s.u2]; if (!(b > 0)) return say('Enter a target greater than zero.', 1);
      if (b > bq) return say('The target is higher than the starting activity.', 1);
      const t = D.timeTo(bq, b, n.s), t0 = s.t0 ? new Date(s.t0).getTime() : NaN, dd = new Date(t0 + t * 1000);
      return say(`Time to reach ${fmt(num('target'))} ${s.u2}<b>${dur(t)}</b>${fmt(t / n.s)} × half-life${isNaN(t0) ? '' : isNaN(dd) || dd.getFullYear() > 9999 ? '' : `<br>Reached ${dd.toLocaleString([], { dateStyle:'long', timeStyle:'short' })}`}`);
    }
    let t;
    if (s.how === 'el') { if (s.el.trim() === '') return say(''); t = num('el') * D.TIME_UNITS[s.eu]; }
    else { if (!s.t0 || !s.t1) return say('Enter both dates.'); t = (new Date(s.t1) - new Date(s.t0)) / 1000; }
    if (!(t >= 0)) return say(s.how === 'el' ? 'Enter an elapsed time of zero or more.' : 'The later date is before the earlier date. Check the dates, or switch what you want to find.', 1);
    const r = s.mode === 'orig' ? bq * Math.pow(2, t / n.s) : D.decayed(bq, n.s, t);
    if (!isFinite(r)) return say('Too many half-lives have passed to work back to an original activity.', 1);
    const si = s.u.includes('Bq');
    const alt = si ? (r >= 3.7e10 ? 'Ci' : r >= 3.7e7 ? 'mCi' : 'µCi') : (r >= 1e12 ? 'TBq' : r >= 1e9 ? 'GBq' : r >= 1e6 ? 'MBq' : r >= 1e3 ? 'kBq' : 'Bq');
    say(`${n.n} ${s.mode === 'orig' ? 'original activity' : 'activity'}<b>${fmt(r / D.ACT_UNITS[s.u])} ${s.u}</b>${fmt(r / D.ACT_UNITS[alt])} ${alt}<br>${dur(t)} elapsed, ${fmt(t / n.s)} × half-life`);
    if (s.mode === 'now' && n.d.some(x => N.map.has(x[0]))) {
      const ch = D.ingrowth(N.map, n.n, bq, t).slice(1).filter(x => x.a > 0);
      out.insertAdjacentHTML('beforeend', `<details><summary><strong>Decay products grown in</strong></summary><p class="mute">Assumes a pure ${n.n} source at the reference time and that no decay product escapes.</p><div class="scroll"><table class="kv">${ch.map(x => `<tr><th>${x.n}</th><td>${fmt(x.a / D.ACT_UNITS[s.u])} ${s.u}</td></tr>`).join('')}</table></div></details>`);
    }
  };
  for (const i of ids) $('#' + i).addEventListener('input', calc);
  const f = $('#n'), row = n => ({ h: `<strong>${n.n}</strong> ${n.e}`, k: hl(n), n: n.n });
  complete(f, q => (!q.trim() || D.exactNuclide(N.nuclides, q) && q === picked ? COMMON.map(x => N.map.get(x)) : isotopesFor(N.nuclides, q).slice(0, 30)).map(row), x => { f.value = picked = x.n; calc(); });
  let picked = f.value; f.addEventListener('focus', () => { picked = f.value; setTimeout(() => { if (document.activeElement === f) f.select(); }); });   // the next key replaces the old isotope
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) f.blur(); });
  $('#nowb').onclick = () => { $('#t1').value = local(new Date); calc(); };
  calc();
}

/* Nuclear medicine dose: effective dose and organ doses for a reference adult, and by age where a free source has them. See doseFor in dose.js. */
async function dose(preset) {
  const tk = route.tok; title('Nuclear medicine dose', 1); const L = await json('data/dose.json'), name = g => `${g.n} ${g.a}`, s = { g:'F-18 FDG', c:'', y:'Adult', a:'', u:'mCi', ...store.get('dose', {}) };
  if (preset && L.some(g => name(g) === preset)) { if (s.g !== preset) s.c = ''; s.g = preset; }
  if (tk !== route.tok) return; setPage({ u: preset ? '#/dose/' + encodeURIComponent(preset) : '#/dose', t: preset ? preset : 'Nuclear medicine dose', k: 'Calculator', s: preset ? 'Nuclear medicine dose' : 'Effective and organ doses' }); main.innerHTML = `<section class="card"><label for="dg">Radiopharmaceutical</label><input id="dg" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.g)}">
  <div id="cw"><label for="dc">Condition</label><select id="dc"></select></div>
  <div id="yw"><label for="dy">Age</label><select id="dy"></select></div>
  <label for="a">Administered activity</label><div class="row"><input id="a" inputmode="decimal" value="${esc(s.a)}"><select id="u" class="u" aria-label="Activity unit">${opts(Object.keys(D.ACT_UNITS).filter(u => u !== 'dpm' && u !== 'pCi' && u !== 'TBq'), s.u)}</select></div>
  <p class="mute" id="dn"></p></section><div id="out" aria-live="polite"></div>
  <p class="mute">Estimates for standard models of the body, not the dose to a particular patient. Do not use them for treatment planning. <a href="#/about">Sources and limits</a></p>`;
  const plain = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ''), find = t => L.find(g => plain(name(g)) === plain(t)); let picked = s.g, cur = null;
  const conds = () => { const g = find($('#dg').value); if (g === cur) return; cur = g; $('#cw').hidden = !g || g.c.length < 2; if (g?.c.length) $('#dc').innerHTML = opts(g.c.map(c => [c.c, c.c ? c.c[0].toUpperCase() + c.c.slice(1) : 'Any']), g.c.some(c => c.c === s.c) ? s.c : g.c[0].c); };
  const ages = g => {
    s.c = g.c.length ? $('#dc').value : ''; const Y = doseAges(g, s.c), y = $('#dy').value || s.y, k = g.c.find(c => c.k); s.y = Y.includes(y) ? y : 'Adult';
    $('#dy').innerHTML = opts(Y, s.y); $('#yw').hidden = Y.length < 2; store.set('dose', s);
    $('#dn').textContent = !g.c.length || Y.length > 1 ? '' : `Reference adult. ${k ? `Values for children are only under the condition “${k.c}”.` : 'There are no values for children here.'}`;
  };
  const label = g => g.l ? `<p class="mute">The FDA label for ${esc(g.l.n)} has ${esc(g.l.h)}.</p><div class="links jump"><a href="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${g.l.i}">FDA label (needs a connection)</a></div>` : '';
  const byAge = (b, kid) => `<details open><summary><strong>Organ doses</strong></summary><div class="scroll"><table class="kv organs"><tr class="hd"><td>Organ, mGy</td><td>Male</td><td>Female</td></tr>${b.map(([o, ...v]) => `<tr><th>${o}</th>${v.map(d => `<td>${d === null ? '–' : fmt(d, 2)}</td>`).join('')}</tr>`).join('')}</table></div>
    <p class="mute">10 mGy is 1 rad.${kid ? ' The uterus is left out because its published value did not pass this app\'s check.' : ''}${s.y === 'Newborn' ? ' The paper prints the same values for a newborn and a 100-day-old infant, so treat these with extra caution.' : ''}</p><div class="links jump"><a href="https://doi.org/10.1186/s40658-025-00774-z">Source paper (needs a connection)</a></div></details>`;
  const calc = () => {
    conds(); const g = cur; s.g = $('#dg').value; s.a = $('#a').value; s.u = $('#u').value; if (g) ages(g); else { $('#yw').hidden = true; $('#dn').textContent = ''; }
    const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
    if (!g) return say(s.g.trim() ? doseSearch(L, s.g).length ? 'Choose a radiopharmaceutical from the list.' : 'No radiopharmaceutical matches that name.' : ''); 
    if (!g.c.length) return out.innerHTML = `<div class="result"><strong>No dose values are stored for this agent.</strong><br>Its FDA label has them.</div>${label(g)}`;
    if (!s.a.trim()) return out.innerHTML = label(g);
    const a = Number(s.a.replace(/,/g, '')), tenth = x => fmt(Number(x.toPrecision(2)) / 10, 2); if (!(a > 0) || !isFinite(a)) return say('Enter an activity greater than zero.', 1);
    const r = doseFor(g, s.c, a * D.ACT_UNITS[s.u] / 1e6, s.y), b = r.byAge, kid = s.y !== 'Adult', top = b ? [b[0][0], Math.max(b[0][1], b[0][2])] : r.tables[0]?.rows[0];
    out.innerHTML = `<div class="result">${r.e ? `Effective dose${kid ? `, ${s.y === 'Newborn' ? 'newborn' : s.y + ' old'}` : ''}<b>${fmt(r.e[0], 2)} mSv</b>${tenth(r.e[0])} rem<br>${kid ? 'Male' : 'Adult male'} ${fmt(r.e[1], 2)} mSv, ${kid ? '' : 'adult '}female ${fmt(r.e[2], 2)} mSv` : `Effective dose<br><strong>${r.x ? 'Not shown. The published value did not pass this app\'s check.' : 'No current value in the sources used here.'}</strong>`}${top ? `<br>Highest organ dose: ${top[0].toLowerCase()}, ${fmt(top[1], 2)} mGy${r.tables.length > 1 && r.tables[0].n ? ` (${esc(r.tables[0].n)})` : ''}` : ''}</div>`
      + (b ? byAge(b, kid) : '') + r.tables.map((t, i) => `<details${i ? '' : ' open'}><summary><strong>Organ doses${t.n ? ', ' + esc(t.n) : ''}</strong></summary><div class="scroll"><table class="kv organs"><tr class="hd"><td>Organ</td><td>mGy</td><td>rad</td></tr>${t.rows.map(([o, d]) => `<tr><th>${o}</th><td>${fmt(d, 2)}</td><td>${tenth(d)}</td></tr>`).join('')}</table></div>
      ${t.ede ? `<p class="mute">Effective dose equivalent: ${fmt(t.ede, 2)} mSv. This is the older quantity printed with the table, not the effective dose above.</p>` : ''}${t.u ? `<p class="mute">Early pregnancy: the report says the uterus dose may be used to estimate the dose to an embryo or fetus up to about 6 weeks. That is ${fmt(t.u, 2)} mGy here.</p>` : ''}<div class="links jump"><a href="#/doc/nureg-cr-6345/${t.p}">Source table and assumptions</a></div></details>`).join('')
      + (b || r.tables.length ? '' : '<p class="mute">The sources have no organ doses for this choice.</p>') + label(g);
  };
  const f = $('#dg'); for (const i of ['dg','dc','dy','a','u']) $('#' + i).addEventListener('input', calc);
  complete(f, q => (!q.trim() || q === picked && find(q) ? DOSE_COMMON.map(find) : doseSearch(L, q)).slice(0, 40).map(g => ({ h: `<strong>${g.n}</strong> ${esc(g.a)}`, k: '', n: name(g) })), x => { f.value = picked = x.n; s.c = ''; calc(); });
  f.addEventListener('focus', () => { picked = f.value; setTimeout(() => { if (document.activeElement === f) f.select(); }); });
  f.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) f.blur(); });
  calc();
}

/* Isotopes */
async function isotopes() {
  const tk = route.tok; title('Isotopes'); const [N, L] = await Promise.all([nuc(), json('data/limits.json')]);
  if (tk !== route.tok) return; main.innerHTML = `${pinnedStrip(['Isotope'])}<input id="q" type="search" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Co-60, 99mTc, cesium" aria-label="Search isotopes" value="${esc(store.get('iso', ''))}"><div id="r"></div><p class="mute">${N.nuclides.length} radionuclides. <a href="#/about">Data source</a></p><p class="mute" id="nodata">Limits only, no decay data: ${L.extra.map(x => `<a href="#/isotope/${x}">${x}</a>`).join(', ')}, <a href="#/isotope/unlisted">unlisted radionuclides</a></p>`;
  const go = () => { const q = $('#q').value; store.set('iso', q); const F = q.trim() ? D.findNuclides(N.nuclides, q) : COMMON.map(n => N.map.get(n));
    $('#r').innerHTML = F.length ? `<ul class="list">${F.slice(0, 80).map(n => `<li><a href="#/isotope/${n.n}"><span><strong>${n.n}</strong> ${n.e}</span><span>${hl(n)}</span></a></li>`).join('')}</ul>` : '<p>No radionuclide matches. Stable isotopes are not listed.</p>'; };
  $('#q').oninput = go; go();
}
/* Regulation values are typed as printed, such as 2E+2, and shown as 200 or 7 × 10⁻⁸ */
const SUPS = n => [...String(n)].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('');
const reg = v => { const [m, e] = v.split('E'); return e === undefined ? v : +e >= -2 ? (+v).toLocaleString('en-US', { maximumSignificantDigits: 3 }) : `${m}\u00a0×\u00a010${SUPS(+e)}`; };
const CLASS = { D:'days', W:'weeks', Y:'years' };
const LIMIT = [['Ingestion ALI','µCi'],['Inhalation ALI','µCi'],['DAC','µCi/ml'],['Effluent, air','µCi/ml'],['Effluent, water','µCi/ml'],['Sewer, monthly average','µCi/ml']];
function limitTable({ c, v, o = [], wl }) {
  const m = /^([DWY]), (.*)$/s.exec(c), organ = x => x ? `<small>Set by dose to the ${{ 'LLI wall':'lower large intestine wall', 'St. wall':'stomach wall', 'Bone surf':'bone surfaces' }[x[0]] || x[0].toLowerCase()}. The whole-body (stochastic) ALI is ${reg(x[1])} µCi.</small>` : '';
  return `<div class="lim"><p>${m ? `<strong>Class ${m[1]} (${CLASS[m[1]]})</strong> ${esc(m[2][0].toUpperCase() + m[2].slice(1))}` : `<strong>${esc(c)}</strong>`}</p><table class="kv">${LIMIT.map(([l, u], i) => v[i] ? `<tr><th>${l}</th><td>${reg(v[i])} ${u}${organ(o[i])}${wl && (i === 1 || i === 2) ? `<small>or ${wl[i - 1]}</small>` : ''}</td></tr>` : '').join('')}</table></div>`;
}
const cfrLink = (part, id, t) => `<a href="#/cfr/${part}/${encodeURIComponent(id)}">${t}</a>`;
function limitsHtml(L, id, n, bp, B) {
  const x = L.n[id] || {}, none = t => `<span class="mute">Not listed.${t ? ' ' + t : ''}</span>`, sub = (a, t) => `<small>${cfrLink(a[0], a[1], t)}</small>`;
  const rows = [
    ['Labeling', x.c ? x.c + ' µCi' : none(`The table gives ${L.cdef.other} µCi for unlisted radionuclides, or ${L.cdef.alpha} µCi for unlisted alpha emitters.`), sub([20, 'Appendix C to Part 20'], 'Part 20 App. C')],
    ['Exempt quantity', x.q ? x.q + ' µCi' : none(`The table gives ${L.qdef} µCi for unlisted byproduct material that does not emit alpha particles.`), sub([30, '30.71'], '§ 30.71 Schedule B')],
    ['Exempt concentration', x.a ? [x.a[0] && `Gas: ${reg(x.a[0])} µCi/ml`, x.a[1] && `Liquid or solid: ${reg(x.a[1])} µCi/ml (µCi/g for solids)`].filter(Boolean).join('<br>') : none(n && n.s < 3 * D.YEAR_S ? `The table gives ${reg(L.adef[0])} µCi/ml for gas and ${reg(L.adef[1])} µCi/ml for liquid or solid for unlisted byproduct material that emits beta or gamma radiation and has a half-life under 3 years.` : ''), sub([30, '30.70'], '§ 30.70 Schedule A')],
    ['Security thresholds', x.s ? `Category 1: ${x.s[0]} TBq (${x.s[1]}\u00a0Ci)<br>Category 2: ${x.s[2]} TBq (${x.s[3]}\u00a0Ci)<small>${x.s[4] ? `Listed as ${x.s[4]}. ` : ''}TBq is the legal value.</small>` : none(), sub([37, 'Appendix A to Part 37'], 'Part 37 App. A')]];
  return `<h2>Quantity limits</h2><table class="kv">${rows.map(([h, v, s]) => `<tr><th>${h}${s}</th><td>${v}</td></tr>`).join('')}</table>
  <h2>10 CFR 20 Appendix B limits</h2>${x.n ? `<div class="result warn">${esc(x.n)}</div>` : ''}${x.b ? x.b.map(limitTable).join('') : `<p>No limits are listed for ${esc(id)} by name. <a href="#/isotope/unlisted">See the limits for unlisted radionuclides</a></p>`}
  <p class="mute">Typed from the CFR and checked against its table pages, which remain the official text.</p>${bp ? `<div class="links">${bp.map((f, i) => `<a href="#/cfr/20/${encodeURIComponent(B.id)}/${f}">CFR table page ${i + 1}</a>`).join('')}</div>` : ''}`;
}
const KINDS = [['g','Gamma rays'],['x','X-rays'],['a','Alpha particles'],['b','Beta particles'],['p','Positrons'],['e','Electrons']];
const keV = e => e >= 1000 ? `${fmt(e / 1000, 5)} MeV` : `${fmt(e, 5)} keV`;
const pct = i => `${fmt(i, 3)}%`;
function emissionsHtml(em, eq, N) {
  const have = KINDS.filter(([k]) => em[k]), notes = { b: em.bm && `Energies are the maximum of each branch. The average beta energy is ${keV(em.bm[0])}.`, p: em.pm && `Energies are the maximum of each branch. The average positron energy is ${keV(em.pm[0])}.`, e: 'Conversion and Auger electrons above 10 keV.' };
  const block = have.map(([k, l], i) => `<details${i === 0 ? ' open' : ''}><summary>${l}<span>${keV(em[k][0][0])}, ${pct(em[k][0][1])}</span></summary><div class="scroll"><table class="kv tight">${em[k].map(([e, y]) => `<tr><th>${keV(e)}${k === 'g' && e === 511 ? ' (annihilation)' : ''}</th><td>${pct(y)}</td></tr>`).join('')}</table></div>${notes[k] || em.t?.[k] ? `<p class="mute">${[notes[k], em.t?.[k] && `The strongest ${em[k].length} of ${em.t[k]} lines.`].filter(Boolean).join(' ')}</p>` : ''}</details>`).join('');
  const T = { g:'gamma', a:'alpha', b:'beta, maximum', p:'positron, maximum' }, mix = [];
  for (const { n, r } of eq) for (const k in T) for (const [e, y] of N.em[n]?.[k] || []) if (y * r >= 1) mix.push([e, T[k], n, y * r]);
  mix.sort((a, b) => b[3] - a[3]);
  return `<h2>Emissions</h2>${have.length ? `<p class="mute">Percent is the number emitted per 100 decays of the isotope itself.</p>${block}` : '<p>The data source lists no emissions above 0.01% for this isotope. That can mean its spectrum has not been measured well enough to list.</p>'}
  ${eq.length ? `<details${have.some(([k]) => k === 'g') ? '' : ' open'}><summary>From short-lived decay products</summary><p class="mute">Per 100 decays of the parent, once ${eq.slice(0, 6).map(x => x.n).join(', ')}${eq.length > 6 ? ' and others' : ''} ${eq.length > 1 ? 'have' : 'has'} grown in. Half-lives under 30 days only.</p>${mix.length ? `<div class="scroll"><table class="kv tight"><tr class="hd"><td>Energy</td><td>Product</td><td>Percent</td></tr>${mix.slice(0, 16).map(([e, t, p, y]) => `<tr><td>${keV(e)}<small>${t}</small></td><td><a href="#/isotope/${p}">${p}</a></td><td>${pct(y)}</td></tr>`).join('')}</table></div>` : '<p>Nothing above 1%.</p>'}</details>` : ''}`;
}
async function isotope(id) {
  const tk = route.tok; const [N, L, B, S] = await Promise.all([nuc(), json('data/limits.json'), json('data/cfr/appb.json'), json('data/transport.json')]), n = N.map.get(id);
  if (tk !== route.tok) return;
  if (id === 'unlisted') { title('Unlisted radionuclides', 1); setPage({ u: '#/isotope/unlisted', t: 'Unlisted radionuclides', k: 'Isotope', s: 'Appendix B limits' }); main.innerHTML = `<h2>10 CFR 20 Appendix B limits</h2><p>For a single radionuclide that Appendix B does not list by name, or a mixture that is not fully known.</p>${L.unlisted.map(([c, v]) => limitTable({ c, v })).join('')}<p class="mute">Read the notes at the end of Appendix B before using these for a mixture.</p><div class="links">${cfrLink(20, B.id, 'Appendix B notes')}</div>`; return; }
  if (!n && L.extra.includes(id)) { title(id, 1); setPage({ u: '#/isotope/' + encodeURIComponent(id), t: id, k: 'Isotope', s: 'Limits only' }); main.innerHTML = `<p>The app has no decay data for ${esc(id)}, only the regulatory limits.</p>${limitsHtml(L, id, null, null, B)}`; return; }
  if (!n) return isotopes(); title(`${n.n} ${n.e}`, 1);
  const E = await json('data/emissions.json'), sa = D.specificActivity(n), parents = N.nuclides.filter(p => p.d.some(x => x[0] === id)), bp = B.z[n.z]; N.em = E.n;
  const link = x => N.map.has(x) ? `<a href="#/isotope/${x}">${x}</a>` : x;
  const rgHit = R.RG_NUCLIDES.find(x => x.nuc === n.n);
  if (tk !== route.tok) return; setPage({ u: '#/isotope/' + encodeURIComponent(n.n), t: `${n.n} ${n.e}`, k: 'Isotope', s: hl(n) });
  main.innerHTML = `<div class="result">Half-life<b>${hl(n)}</b>${dur(n.s) === hl(n) ? '' : dur(n.s)}</div><a class="b on full" href="#/decay/${n.n}">Calculate decay for ${n.n}</a>
  <div class="links">${`<a href="#/field/exposure/${encodeURIComponent(n.n)}">Exposure rate</a><a href="#/field/shielding/${encodeURIComponent(n.n)}">Shielding</a>${rgHit ? `<a href="#/release/${encodeURIComponent(rgHit.id)}">Patient release (35.75)</a>` : ''}`}</div>
  <div class="links" id="jump">${[['em','Emissions'],['ql','Quantity limits'],['ab','ALI, DAC, effluent'],['tr','Transportation'],['dk','Decay data']].map(([k, l]) => `<button data-to="${k}">${l}</button>`).join('')}</div>
  <section id="em">${emissionsHtml(E.n[id] || {}, D.inEquilibrium(N.map, id), N)}</section>
  <section id="lm">${limitsHtml(L, id, n, bp, B)}</section>
  <section id="tr">${transportHtml(S, id)}</section>
  <section id="dk"><h2>Decay data</h2><table class="kv">
  <tr><th>Decay constant</th><td>${fmt(D.lambda(n))} per second</td></tr><tr><th>Ten half-lives</th><td>${dur(n.s * 10)}</td></tr>
  <tr><th>Specific activity</th><td>${fmt(sa / 3.7e10)} Ci/g<br>${fmt(sa / 1e9)} GBq/g</td></tr><tr><th>Atomic mass</th><td>${n.m.toFixed(4)} u</td></tr></table>
  <h2>Decays to</h2><div class="scroll"><table class="kv"><tr class="hd"><td>Product</td><td>Mode</td><td>Fraction</td></tr>${n.d.map(([p, b, m]) => `<tr><td>${m === 'SF' ? 'Fission products' : link(p)}</td><td>${MODES[m] || esc(m)}</td><td>${fmt(b * 100, 5)}%</td></tr>`).join('')}</table></div>
  ${parents.length ? `<h2>Produced by decay of</h2><div class="links">${parents.map(p => link(p.n)).join('')}</div>` : ''}</section><p class="mute">Half-life, masses and decay modes: ${esc(N.source)}. All calculations use this half-life. Emissions: ${esc(E.source)}.</p>`;
  const [q, ab] = main.querySelectorAll('#lm h2'); q.id = 'ql'; ab.id = 'ab';
  $('#jump').onclick = e => { const k = e.target.dataset.to; if (k) document.getElementById(k).scrollIntoView(); };
}

/* 10 CFR */
// Part titles arrive in capitals, which are slow to read in a list.
const SMALL = new Set('a an and as at by for from in of on or the to under with'.split(' '));
const cased = t => /[a-z]/.test(t) ? t : t.toLowerCase().replace(/[a-z]+/g, (w, i) => /^(nrc|us)$/.test(w) ? w.toUpperCase() : i && SMALL.has(w) && !/[:.] $/.test(t.slice(0, i)) ? w : w[0].toUpperCase() + w.slice(1));
const CFR = { 10: { dir: 'cfr', url: 'cfr', name: '10 CFR' }, 49: { dir: 'cfr49', url: 'dot', name: '49 CFR' } };   // t is the CFR title. Part 171 exists in both.
const changes = (u, t) => (u?.cfr || []).filter(c => (c.title || 10) === t);
async function cfr(t = 10) {
  const B = CFR[t], tk = route.tok; title('Regulations'); const I = await json(`data/${B.dir}/index.json`), u = await updates(), ch = new Set(changes(u, t).map(c => c.part)), ban = await uBanner();
  const isWarn = ban.includes('class="result warn"');
  const metaLine = isWarn ? `<p class="meta-row">eCFR text current as of ${esc(I.date)}</p>${ban}` : `<p class="meta-row">eCFR text current as of ${esc(I.date)} · ${ban.replace(/^<p class="mute">|<\/p>$/g, '')}</p>`;
  const toggle = `<div class="seg" role="group" aria-label="CFR title"><a class="b${t === 10 ? ' on' : ''}" href="#/cfr"${t === 10 ? ' aria-current="page"' : ''}>10 CFR (NRC)</a><a class="b${t === 49 ? ' on' : ''}" href="#/dot"${t === 49 ? ' aria-current="page"' : ''}>49 CFR (DOT)</a></div>`;
  if (tk !== route.tok) return; main.innerHTML = `${toggle}${pinnedStrip([B.name])}${metaLine}${t === 10 ? '' : '<p class="meta-row">DOT rules for radioactive material only. <a href="#/transport">Transportation quick reference</a></p>'}<ul class="list num">${I.parts.map(p => `<li><a href="#/${B.url}/${p.n}"><strong><span class="vh">Part </span>${p.n}</strong><span>${esc(cased(p.title))}</span>${ch.has(p.n) ? '<span class="new">Changed</span>' : ''}</a></li>`).join('')}</ul>`;
}
async function cfrPart(n, t = 10) {
  const B = CFR[t], tk = route.tok; const P = await json(`data/${B.dir}/part-${n}.json`); if (tk !== route.tok) return; title((t === 10 ? '' : B.name + ' ') + 'Part ' + n, 1); let g = null;
  if (tk !== route.tok) return; setPage({ u: `#/${B.url}/${n}`, t: `${B.name} Part ${n}`, k: B.name, s: cased(P.title) }); main.innerHTML = `<h2>${esc(cased(P.title))}</h2><input id="q" type="search" placeholder="Filter sections" aria-label="Filter sections"><div id="r"></div>`;
  const go = () => { const q = $('#q').value.toLowerCase(); let h = ''; g = null; for (const s of P.sections) { if (q && !s.head.toLowerCase().includes(q)) continue;
    if (s.sub !== g) { h += (g !== null ? '</ul>' : '') + (s.sub ? `<h3>${esc(s.sub)}</h3>` : '') + '<ul class="list">'; g = s.sub; } h += `<li><a href="#/${B.url}/${n}/${encodeURIComponent(s.id)}"><span>${esc(s.head)}</span></a></li>`; }
    $('#r').innerHTML = h ? h + '</ul>' : '<p>No section title matches.</p>'; };
  $('#q').oninput = go; go();
}
async function cfrSec(n, id, q, mode, t = 10) {
  const B = CFR[t], tk = route.tok; const P = await json(`data/${B.dir}/part-${n}.json`), I = await json(`data/${B.dir}/index.json`), i = P.sections.findIndex(s => s.id === id), s = P.sections[i]; if (!s) return cfrPart(n, t);
  const chg = changes(await updates(), t).find(c => c.part === n && c.id === id);
  const label = (t === 10 ? '' : B.name + ' ') + (/^[\d.]+[a-z]?$/.test(id) ? '§ ' + id : id);
  if (tk !== route.tok) return; title(label, 1); setPage({ u: `#/${B.url}/${n}/${encodeURIComponent(id)}`, t: label, k: B.name, s: s.head.replace(/^§\s*\S+\s*/, '') }); const nb = (x, a, z) => x ? `<a class="b" href="#/${B.url}/${n}/${encodeURIComponent(x.id)}">${a}${esc(x.id)}${z}</a>` : '<span></span>';
  if (tk !== route.tok) return; main.innerHTML = `${chg ? `<p class="result warn">${chg.removed ? 'Removed from' : 'Changed in'} the eCFR ${cday(chg.date)}. The text below is the older version. <a href="#/updates">See updates</a></p>` : ''}<article class="cfr"><h2>${esc(s.head)}</h2>${s.html}</article><div class="row pager">${nb(P.sections[i - 1], '‹ ', '')}${nb(P.sections[i + 1], '', ' ›')}</div><p class="mute">${B.name}, eCFR text current as of ${esc(I.date)}</p>`;
  document.querySelectorAll('.cfr img').forEach(m => { const w = document.createElement('div'); w.className = 'fig'; m.replaceWith(w); w.append(m); m.onclick = () => w.classList.toggle('big'); });
  if (q?.startsWith('appb-')) document.getElementById(q)?.scrollIntoView(); else if (q) highlight($('.cfr'), q, MATCH[mode] ? mode : 'all');
}
function highlight(root, q, mode) {
  const mark = re => { const w = document.createTreeWalker(root, 4), L = []; let first; while (w.nextNode()) L.push(w.currentNode);
    for (const t of L) { const p = t.data.split(re); if (p.length < 2) continue; const f = document.createDocumentFragment();
      p.forEach((x, i) => { if (i % 2) { const m = document.createElement('mark'); m.textContent = x; first ||= m; f.append(m); } else f.append(x); }); t.replaceWith(f); }
    return first; };
  for (const re of marks(q, mode)) { const m = mark(re); if (m) return m.scrollIntoView({ block: 'center' }); }
}

/* Documents */
const TYPES = { NUREG:'NUREG', IP:'Inspection Procedures (IP)', IMC:'Inspection Manual Chapters (IMC)', MD:'Management Directives (MD)', RG:'Regulatory Guides', RIS:'Regulatory Issue Summaries (RIS)', EGM:'Enforcement Guidance Memoranda (EGM)', OTH:'Policies, manuals and notices' }, SHORT = { NUREG:'NUREG', IP:'IP', IMC:'IMC', MD:'MD', RG:'RG', RIS:'RIS', EGM:'EGM', OTH:'Other' }, ABOUT = { RIS:'Only those that apply to byproduct material and that the NRC has not withdrawn. Each reflects the rules on its date, so check older ones against the current regulation.', EGM:'Only those in effect that apply to byproduct material.' };
const SERIES = { 'NUREG-1556':'NUREG-1556, Materials Licenses', 'NUREG-1757':'NUREG-1757, Decommissioning', 'NUREG-2155':'NUREG-2155, Part 37 Security', 'NUREG/BR-0':'NUREG/BR, Brochures', 'NUREG/CR-6':'NUREG/CR, Contractor Reports' };
const boxes = () => `<div class="boxes slim">${BOXES.map(b => `<a class="card box" href="#/toolbox/${b.id}"><strong>${b.name}</strong><span>${b.sub}</span></a>`).join('')}</div>`;
async function docs() {
  const tk = route.tok; title('Documents'); const I = await json('data/docs/index.json'), nw = new Set(((await updates())?.docs || []).map(d => d.id)), ban = await uBanner(); let type = store.get('dtype', 'all');
  if (tk !== route.tok) return; main.innerHTML = `<input id="q" type="search" placeholder="Filter ${I.docs.length} NRC documents" aria-label="Filter documents"><div class="seg types" role="group" aria-label="Document type">${['all', ...Object.keys(TYPES)].map(k => `<button class="b" data-k="${k}">${k === 'all' ? 'All' : SHORT[k]}</button>`).join('')}</div>${boxes()}${pinnedStrip(['Document', 'Toolbox'])}${ban}<div id="r"></div><p class="mute">${I.docs.length} documents from nrc.gov, collected ${esc(I.date)}. <a href="#/about">Sources</a></p>`;
  const go = () => { const w = $('#q').value.toLowerCase().split(/\s+/).filter(Boolean); let h = '', g = null;
    for (const k of Object.keys(TYPES)) { if (type !== 'all' && type !== k) continue; const L = I.docs.filter(d => d.type === k && w.every(x => (d.label + ' ' + d.title).toLowerCase().includes(x))); if (!L.length) continue;
      h += `<h2>${TYPES[k]}</h2>${ABOUT[k] ? `<p class="mute">${ABOUT[k]}</p>` : ''}`; g = null; let open = false;
      for (const d of L) { const ser = k === 'NUREG' ? d.label.slice(0, 10) : d.grp || ''; if (ser !== g) { h += (open ? '</ul>' : '') + (ser ? `<h3>${SERIES[ser] || ser}</h3>` : '') + '<ul class="list two">'; g = ser; open = true; }
        h += `<li><a href="#/doc/${d.id}"><span><strong>${esc(k === 'NUREG' ? d.label.replace(/^NUREG-1\d+ /, '') : d.label)}</strong> ${esc(d.title)}${d.st ? `<small class="st">${esc(d.st)}</small>` : ''}</span>${nw.has(d.id) ? '<span class="new">Newer version</span>' : `<span>${esc(d.date || '')}</span>`}</a></li>`; }
      h += '</ul>'; }
    $('#r').innerHTML = h || '<p>No document matches.</p>'; document.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.k === type); b.setAttribute('aria-pressed', b.dataset.k === type); }); $('.seg button.on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); };
  $('#q').oninput = go; $('.seg').onclick = e => { const b = e.target.closest('button'); if (b) { type = b.dataset.k; store.set('dtype', type); go(); } }; go();
}
async function toolbox(id) {
  const tk = route.tok, b = BOXES.find(x => x.id === id); if (!b) return docs(); const I = await json('data/docs/index.json'), C = await json('data/cfr/index.json'), nw = new Set(((await updates())?.docs || []).map(d => d.id));
  if (tk !== route.tok) return; title(b.name, 1); setPage({ u: '#/toolbox/' + id, t: b.name, k: 'Toolbox', s: b.sub }); const by = new Map(I.docs.map(d => [d.id, d]));
  main.innerHTML = `${id === 'ALG' ? hotline() : ''}<button class="b full" id="bs">Search these documents</button>${b.groups.map(([g, L]) => `<h2>${g}</h2><ul class="list two">${L.map(([k, use, jumps = []]) => { const d = by.get(k);
    return `<li><a href="#/doc/${k}"><span><strong>${esc(d.label)}</strong> ${esc(d.title)}${use ? `<small>${esc(use)}</small>` : ''}${d.st ? `<small class="st">${esc(d.st)}</small>` : ''}</span>${nw.has(k) ? '<span class="new">Newer version</span>' : `<span>${esc(d.date || '')}</span>`}</a>${jumps.length ? `<div class="links jump">${jumps.map(([p, t]) => `<a href="#/doc/${k}/${p}">${esc(t)}</a>`).join('')}</div>` : ''}</li>`; }).join('')}</ul>`).join('')}
  <h2>10 CFR</h2><ul class="list">${b.cfr.map(([p, s, t]) => `<li><a href="${secUrl([p, s])}"><span><strong>§ ${s}</strong> ${esc(t)}</span></a></li>`).join('')}</ul>
  <p class="mute">Documents collected ${esc(I.date)}, 10 CFR current as of ${esc(C.date)}. Every document here is also in its usual category in <a href="#/docs">Documents</a>.</p>`;
  $('#bs').onclick = () => { store.set('in', id); location.hash = '#/search'; };
}
let pdfjs;
async function docPage(id, page) {
  const tk = route.tok; const I = await json('data/docs/index.json'), v = I.docs.find(x => x.id === id); if (!v) return docs();
  if (tk !== route.tok) return; title(`${v.label.replace('NUREG-1556 ', '')} ${v.title}`, 1); const tok = route.tok, nv = ((await updates())?.docs || []).some(d => d.id === id);
  const startPg = Math.min(Math.max(1, page || store.get('pg-' + id, 1)), v.sizes.length);
  const docMeta = p => ({ u: `#/doc/${id}/${p}`, t: v.label, k: 'Document', s: `${v.title} · p. ${p}` });
  if (tk !== route.tok) return; setPage(docMeta(startPg)); main.innerHTML = `<div class="pdfbar"><input id="pg" inputmode="numeric" aria-label="Page"><span class="mute">of ${v.sizes.length}</span><button class="b" id="toc">Contents</button><button class="b" id="zo" aria-label="Zoom out"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button><button class="b" id="zi" aria-label="Zoom in"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button>${nv ? '<a class="old" href="#/updates">The NRC lists a newer PDF for this document</a>' : ''}${v.st ? `<p class="old st">${esc(v.st)}</p>` : ''}</div><div id="tocl" hidden></div><div id="pages"></div>`;
  const box = $('#pages'), css = getComputedStyle(main), padTop = parseFloat(css.paddingTop), base = main.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), under = () => padTop + $('.pdfbar').offsetHeight + 8; let z = store.get('zoom', 1), cur = startPg;
  const syncDocPage = p => { if (tok === route.tok) { currentPage = docMeta(p); syncStar(); } };
  if (v.toc.length) $('#tocl').innerHTML = `<ul class="list">${v.toc.map(([l, t, p]) => `<li><a data-p="${p}" href="#" style="padding-left:${14 + l * 14}px"><span>${esc(t)}</span><span>${p}</span></a></li>`).join('')}</ul>`; else $('#toc').hidden = true;
  box.innerHTML = v.sizes.map((_, i) => `<div class="page" data-p="${i + 1}"></div>`).join(''); const pages = [...box.children];
  const layout = () => { pages.forEach((d, i) => { const [w, h] = v.sizes[i]; d.style.width = base * z + 'px'; d.style.height = base * z * h / w + 'px'; drop(d); }); };
  // under(): height covered by the header and the PDF bar
  const goTo = p => { cur = Math.min(Math.max(1, p | 0), pages.length); main.scrollTop = pages[cur - 1].offsetTop - under(); $('#pg').value = cur; syncDocPage(cur); };
  if (!pdfjs) { const m = await import('./lib/pdf.min.mjs'); globalThis.pdfjsWorker = await import('./lib/pdf.worker.min.mjs'); pdfjs = m; }
  const res = await fetch('data/docs/' + v.file); if (!res.ok) throw Error('Could not load document (' + res.status + ')');
  const buf = await res.arrayBuffer(); if (tok !== route.tok) return;
  const doc = await pdfjs.getDocument({ data: buf, cMapUrl: 'lib/cmaps/', cMapPacked: true, standardFontDataUrl: 'lib/standard_fonts/', isEvalSupported: false }).promise;
  if (tok !== route.tok) return doc.destroy(); cleanup = () => { io.disconnect(); want.clear(); main.onscroll = shade; doc.destroy(); };
  // One page is drawn at a time, nearest to the middle of the screen first. A page that has scrolled away is dropped, so a fast scroll does not leave a queue of pages nobody sees.
  const want = new Set(); let busy = false;
  const drop = d => { want.delete(d); d.r = 0; d.task?.cancel(); d.pg?.cleanup(); d.task = d.pg = null; d.querySelectorAll('canvas').forEach(c => { c.width = 0; c.height = 0; }); d.replaceChildren(); };   // cleanup() frees the page's decoded pictures
  const pump = async () => { if (busy) return; busy = true;
    while (want.size) { const mid = main.scrollTop + main.clientHeight / 2, far = d => Math.abs(d.offsetTop + d.offsetHeight / 2 - mid); let d = null; for (const x of want) if (!d || far(x) < far(d)) d = x;
      want.delete(d); const my = d.r; try { await draw(d, my); } catch (x) { if (tok === route.tok && d.r === my) d.textContent = 'This page could not be drawn: ' + x.message; } }
    busy = false; };
  const draw = async (d, my) => { const pg = await doc.getPage(+d.dataset.p); if (d.r !== my) return;
    const w = base * z, dpr = Math.min(devicePixelRatio || 1, 4096 / w, 3), vp = pg.getViewport({ scale: w / pg.getViewport({ scale: 1 }).width * dpr }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    d.pg = pg; d.task = pg.render({ canvasContext: c.getContext('2d'), viewport: vp }); await d.task.promise; if (d.r === my) { d.task = null; d.replaceChildren(c); d.dataset.ok = 1; } };
  const io = new IntersectionObserver(es => { es.forEach(e => { const d = e.target; if (!e.isIntersecting) drop(d); else if (!d.r) { d.r = Symbol(); want.add(d); } }); pump(); }, { root: main, rootMargin: '900px 0px' });
  layout(); goTo(startPg); pages.forEach(p => io.observe(p));
  const rezoom = f => { z = Math.min(4, Math.max(1, z * f)); store.set('zoom', z); const c = cur; io.disconnect(); layout(); goTo(c); pages.forEach(p => io.observe(p)); };
  $('#zi').onclick = () => rezoom(1.4); $('#zo').onclick = () => rezoom(1 / 1.4);
  $('#pg').onchange = e => goTo(+e.target.value);
  $('#toc').onclick = () => { $('#tocl').hidden = !$('#tocl').hidden; main.scrollTop = 0; };
  $('#tocl').onclick = e => { const a = e.target.closest('[data-p]'); if (a) { e.preventDefault(); $('#tocl').hidden = true; goTo(+a.dataset.p); } };
  main.onscroll = () => { shade(); const y = main.scrollTop + under() + 40; let lo = 0, hi = pages.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pages[m].offsetTop <= y) lo = m; else hi = m - 1; } if (cur !== lo + 1) { cur = lo + 1; if (document.activeElement !== $('#pg')) $('#pg').value = cur; store.set('pg-' + id, cur); syncDocPage(cur); } };
}

/* Event reporting */
const PHONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 3.500h3l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500v3a2 2 0 0 1-2.200 2A16.500 16.500 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/></svg>';
const call = (n, l, on = 1) => `<a class="b full call${on ? ' on' : ''}" href="tel:+1${n.replace(/\D/g, '')}">${PHONE}<span>${l} <strong>${n}</strong></span></a>`;
const tel = n => `<a href="tel:+1${n.replace(/\D/g, '')}">${n}</a>`;
const secUrl = ([p, id]) => `#/cfr/${p}/${encodeURIComponent(id)}`, secName = ([, id]) => /^\d/.test(id) ? '§ ' + id : id;
const STATES = '<div class="result warn"><strong>Agreement State licensee?</strong><br>These are NRC rules. Report to your State program, which has its own number and may have different criteria. When you work in NRC jurisdiction under reciprocity, NRC rules apply (<a href="#/cfr/150/150.20">§ 150.20</a>).</div>';
const hocCard = () => `<section class="card hoc"><h2>NRC Operations Center</h2><p>Open 24 hours. Calls are recorded, and collect calls are accepted.</p>${call(HOC.tel, 'Call')}</section>`;
const hotline = () => `<section class="card hoc"><h2>NRC Safety Hotline</h2><p>To report a safety or security concern. Calls go to a Regional Office in business hours, and to the Operations Center on a recorded line at other times.</p>${call(HOTLINE.tel, 'Call')}<p class="more">Email <a href="mailto:${HOTLINE.mail}">${HOTLINE.mail}</a>. If you are worried about protecting your identity, the NRC suggests calling or talking in person. For an emergency, call the Operations Center at ${tel(HOC.tel)}. Concerns about an Agreement State licensee go to that State.</p></section>`;
const docLinks = L => `<ul class="list">${L.map(([u, t]) => `<li><a href="#/doc/${u}"><span>${t}</span></a></li>`).join('')}</ul>`;
const eventList = by => { let h = '', g = -1; for (const e of EVENTS.map((e, i) => [e, i]).sort(([a, i], [b, j]) => a[by] - b[by] || i - j).map(x => x[0])) { if (e[by] !== g) { h += (g < 0 ? '' : '</ul>') + `<h2>${(by === 'g' ? GROUPS : TIERS)[g = e[by]]}</h2><ul class="list ev">`; } h += `<li><a href="#/event/${e.id}"><strong>${esc(e.t)}</strong><span>${esc(e.w)}</span></a></li>`; } return h + '</ul>'; };
function events() {
  title('Event reporting', 1); let by = store.get('evby', 'g') === 'd' ? 'd' : 'g';
  main.innerHTML = `${hocCard()}<details><summary><strong>What to have ready</strong></summary><ul class="have">${HAVE.map(x => `<li>${x}</li>`).join('')}</ul></details>${STATES}
  <div class="seg" id="by" role="group" aria-label="Sort"><button class="b" data-k="g">By type of event</button><button class="b" data-k="d">By deadline</button></div><div id="r"></div>
  <h2>Late or missed reports</h2><ul class="list"><li><a href="#/doc/enforcement-policy/67"><span>Enforcement Policy, section 6.9: failure to make a required report</span></a></li><li><a href="#/doc/enforcement-policy/30"><span>Enforcement Policy, section 2.3.13: loss of NRC-regulated material</span></a></li></ul>
  <h2>How the NRC responds</h2>${docLinks([['md-8.10', 'MD 8.10, assessing a medical event'], ['md-8.3', 'MD 8.3, incident investigation'], ['md-8.2', 'MD 8.2, incident response'], ['md-8.1', 'MD 8.1, abnormal occurrence reports']])}
  <p class="mute">For byproduct material licensees. Source and special nuclear material have similar rules in Parts 40, 70, 73 and 74. An event can meet more than one criterion, and your license may add others.</p>`;
  const go = () => { $('#r').innerHTML = eventList(by); document.querySelectorAll('#by button').forEach(b => { b.classList.toggle('on', b.dataset.k === by); b.setAttribute('aria-pressed', b.dataset.k === by); }); };
  $('#by').onclick = e => { const b = e.target.closest('button'); if (b) { store.set('evby', by = b.dataset.k); go(); } }; go();
}
async function eventPage(id) {
  const tk = route.tok, e = EVENTS.find(x => x.id === id); if (!e) return events(); const I = await json('data/cfr/index.json'), u = await updates(), J = await json('data/cfr49/index.json'), dot = e.dot || [], chg = [...changes(u, 10).filter(c => e.s.some(([p, s]) => p === c.part && s === c.id)), ...changes(u, 49).filter(c => dot.includes(c.id))];
  if (tk !== route.tok) return; title('Event reporting', 1); setPage({ u: '#/event/' + id, t: e.t, k: 'Event', s: e.w }); let h = '';
  e.c.forEach(x => { if (Array.isArray(x)) h += `<p>${esc(x[0])}</p><ul>${x[1].map(y => `<li>${esc(y)}</li>`).join('')}</ul>`; else if (x.startsWith('# ')) h += `<h3>${esc(x.slice(2))}</h3>`; else h += `<p>${esc(x)}</p>`; });
  const btn = { hoc: () => call(HOC.tel, 'Call NRC Operations Center'), nresp: () => call(NRESP.tel, 'Call National Response Center'), region: () => '<a class="b on full call" href="#/contacts">' + PHONE + '<span>NRC Regional Office numbers</span></a>' }[e.who];
  main.innerHTML = `${chg.length ? `<p class="result warn">${chg.map(c => esc(c.name)).join(', ')} changed in the eCFR after this page was written. <a href="#/updates">See updates</a></p>` : ''}
  <h2>${esc(e.t)}</h2><table class="kv due">${e.r.map(([a, b]) => `<tr><th>${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</table>${btn ? btn() : ''}
  <h2>Criteria</h2><article class="card crit">${h}</article>${e.n ? `<h2>Notes</h2><article class="card crit"><ul>${e.n.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>` : ''}
  <h2>Read the regulation</h2><div class="links">${e.s.map(s => `<a href="${secUrl(s)}">${esc(secName(s))}</a>`).join('')}${dot.map(s => `<a href="${dotUrl(s)}">${dotName(s)}</a>`).join('')}</div>
  ${e.g === 0 ? `<h2>How the NRC responds</h2>${docLinks([['md-8.10', 'MD 8.10, assessing a medical event']])}` : ''}
  <p class="mute">Condensed from ${[e.s.length ? `10 CFR, current as of ${esc(I.date)}` : '', dot.length ? `49 CFR, current as of ${esc(J.date)}` : ''].filter(Boolean).join(', and ')}. The regulation controls. Agreement State licensees report to their State.</p>`;
}
function contacts() {
  title('NRC phone numbers', 1); setPage({ u: '#/contacts', t: 'NRC phone numbers', k: 'Event', s: 'Operations Center, Regions, Hotline' });
  main.innerHTML = `${hocCard()}<table class="kv"><tr><th>Second number</th><td>${tel(HOC.tel2)}</td></tr><tr><th>Fax</th><td>${HOC.fax}</td></tr><tr><th>Email</th><td><a href="mailto:${HOC.mail}">${HOC.mail}</a></td></tr></table><p class="mute">Reports that a rule requires by telephone must be made by telephone.</p>
  <h2>Regional Offices</h2>${REGIONS.map(r => `<section class="card region"><h3>${r.n}, ${r.city}</h3><p>${r.tel.map(tel).join(' or ')}</p><p class="mute">${r.states}</p>${r.note ? `<p class="mute">${r.note}</p>` : ''}</section>`).join('')}
  <h2>NRC Safety Hotline</h2><section class="card region"><p>${tel(HOTLINE.tel)}</p><p class="mute">For safety and security concerns. See the <a href="#/toolbox/ALG">Allegation Toolbox</a>.</p></section>
  <h2>National Response Center</h2><section class="card region"><p>${tel(NRESP.tel)} or ${tel(NRESP.tel2)}</p><p class="mute">For DOT <a href="#/event/transport">transport incidents</a>. This is not the Nuclear Regulatory Commission.</p></section>${STATES}
  <p class="mute">NRC numbers are from <a href="#/cfr/20/${encodeURIComponent('Appendix D to Part 20')}">Appendix D to Part 20</a>. National Response Center numbers are from 49 CFR 171.15. The Safety Hotline is from nrc.gov.</p>`;
}

/* Transportation: quick reference, UN numbers, and the shipment check. The rules are in ship.js, the reference text in transport.js. */
const dotUrl = s => { const [t, p, id] = secOf(s); return `#/${CFR[t].url}/${p}/${encodeURIComponent(id)}`; }, dotName = s => { const [t, , id] = secOf(s); return `${t} CFR ${id}`; };
const dotLinks = L => `<div class="links">${L.map(s => `<a href="${dotUrl(s)}">${esc(dotName(s))}</a>`).join('')}</div>`;
const tbq = a => a ? `${fmt(a[0])} TBq (${fmt(a[1])}\u00a0Ci)` : 'Unlimited';
const qual = e => (/ \((.*)\)$/.exec(e.k) || [])[1];
function transportHtml(S, id) {
  const L = S.n.filter(e => e.n === id), row = (h, v, s) => `<tr><th>${h}<small><a href="${dotUrl(s)}">${dotName(s)}</a></small></th><td>${v}</td></tr>`, lq = (e, f) => { const x = exceptedLimit(e, f, 2, false); return x === null ? 'No limit' : activityText(x * 1e12); };
  return `<h2>Transportation</h2>${L.map(e => `${L.length > 1 || (e.n !== e.k && !isH3(e)) ? `<h3>${e.n !== e.k.split(' (')[0] ? 'Listed as ' : ''}${esc(e.k)}</h3>` : ''}<table class="kv">
    ${row('A1, special form', tbq(e.a1), '173.435')}${row('A2, normal form', tbq(e.a2) + (e.k === 'Mo-99' ? '<small>0.74 TBq (20 Ci) for domestic use</small>' : ''), '173.435')}
    ${row('Limited quantity, per package', isH3(e) ? `Gas or luminous paint: ${lq(e, 'tg')}<br>Other solid: ${lq(e, 'ns')}<small>Tritiated water has its own limits.</small>` : `Solid, normal form: ${lq(e, 'ns')}<br>Solid, special form: ${lq(e, 'ss')}<br>Liquid: ${lq(e, 'nl')}<br>Gas, normal form: ${lq(e, 'ng')}`, '173.425')}
    ${row('Exempt from transport rules', `Up to ${activityText(e.eb)} in the consignment, or up to ${fmt(e.ec)} Bq/g`, '173.436')}
    ${e.rq ? `<tr><th>Reportable quantity (RQ)<small>40 CFR 302.4</small></th><td>${fmt(e.rq)} Ci</td></tr>` : ''}</table>`).join('') || `<p>${esc(id)} is not in the A1 and A2 table. ${`<a href="${dotUrl('173.433')}">§ 173.433</a>`} gives general values for unlisted radionuclides, and the shipment check can use them.</p>`}
  <a class="b full" href="#/ship${L.length ? '/' + encodeURIComponent(L[0].k) : ''}">Check a shipment</a>`;
}
async function transport(id) {
  const tk = route.tok; if (id === 'un') { const S = await json('data/transport.json'); if (tk !== route.tok) return; title('UN numbers', 1); setPage({ u: '#/transport/un', t: 'UN numbers', k: 'Transportation', s: 'Class 7 shipping names' });
    main.innerHTML = `<p>Class 7 shipping names from the Hazardous Materials Table. Words in brackets are not part of the shipping name.</p><ul class="list two">${Object.entries(S.un).sort().map(([u, x]) => `<li><a href="${dotUrl('172.101')}"><span><strong>${u}</strong> ${esc(x.n)}${x.i !== x.n ? `<small>[${esc(x.i.replace(/^.*?(?=(?:non.fissile|non-special|less than))/, ''))}]</small>` : ''}</span></a></li>`).join('')}</ul>${dotLinks(['172.101', '172.102'])}`; return; }
  const I = await json('data/cfr49/index.json'), p = PAGES.find(x => x.id === id), u = await updates(); if (tk !== route.tok) return;
  if (!p) { title('Transportation', 1); setPage({ u: '#/transport', t: 'Transportation', k: 'Transportation', s: 'Quick reference and shipment check' }); main.innerHTML = `<a class="b on full" href="#/ship">Check a shipment</a><p class="mute">Works out the package type, label, transport index and RQ from the isotope, activity and dose rates.</p>
    ${TGROUPS.map((g, i) => `<h2>${g}</h2><ul class="list ev">${PAGES.filter(x => x.g === i).map(x => `<li><a href="#/transport/${x.id}"><strong>${esc(x.t)}</strong><span>${esc(x.w)}</span></a></li>`).join('')}${i ? '' : '<li><a href="#/transport/un"><strong>UN numbers</strong><span>Class 7 shipping names</span></a></li>'}</ul>`).join('')}
    <h2>Regulations</h2><ul class="list num"><li><a href="#/dot"><strong>49</strong><span>49 CFR, DOT transport rules</span></a></li><li><a href="#/cfr/71"><strong>71</strong><span>10 CFR Part 71, NRC packaging and transport rules</span></a></li></ul>
    <p class="mute">10 CFR 71.5 makes NRC licensees follow the DOT rules when they ship licensed material or carry it on public highways. Agreement States have matching rules. Certificates, special permits and State rules can add to these.</p>`; return; }
  const chg = p.s.filter(s => { const [t, a, x] = secOf(s); return changes(u, t).some(c => c.part === a && c.id === x); });
  const html = x => typeof x === 'string' ? x.startsWith('# ') ? `<h3>${esc(x.slice(2))}</h3>` : `<p>${esc(x)}</p>` : Array.isArray(x) ? `<p>${esc(x[0])}</p><ul>${x[1].map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : `<div class="scroll"><table class="kv tight${x.h.length > 5 ? ' wide' : ''}"><tr class="hd">${x.h.map(y => `<td>${esc(y)}</td>`).join('')}</tr>${x.r.map(y => `<tr>${y.map(z => `<td>${esc(z)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  title(p.t, 1); setPage({ u: '#/transport/' + p.id, t: p.t, k: 'Transportation', s: p.w }); main.innerHTML = `${chg.length ? `<p class="result warn">${chg.map(dotName).join(', ')} changed in the eCFR after this page was written. <a href="#/updates">See updates</a></p>` : ''}<article class="card crit">${p.c.map(html).join('')}</article>
  ${p.ev ? `<ul class="list"><li><a href="#/event/${p.ev}"><span>Who to call, and the reporting criteria</span></a></li></ul>` : ''}<h2>Read the regulation</h2>${dotLinks(p.s)}<p class="mute">Condensed from the regulations, 49 CFR current as of ${esc(I.date)}. The regulation controls.</p>`;
}
async function ship(preset) {
  const tk = route.tok; title('Shipment check', 1); setPage({ u: preset ? '#/ship/' + encodeURIComponent(preset) : '#/ship', t: 'Shipment check', k: 'Calculator', s: '49 CFR package check' }); const [S, N, L] = await Promise.all([json('data/transport.json'), nuc(), json('data/limits.json')]);
  const s = { items: [{ k: 'Cs-137', a: '', u: 'mCi' }], form: 'ns', art: 'no', count: '1', g: '', surf: '', m1: '', ru: 'mrem/h', dom: true, ...store.get('ship', {}) };
  if (!Array.isArray(s.items) || !s.items.length) s.items = [{ k: 'Cs-137', a: '', u: 'mCi' }];
  const plain = t => t.toLowerCase().replace(/[^a-z0-9]+/g, ''), byN = n => S.n.filter(e => e.n === n.n);
  const find = t => { const e = S.n.find(e => plain(e.k) === plain(t)); if (e) return e; const n = D.exactNuclide(N.nuclides, t), M = n ? byN(n) : []; return M.length === 1 ? M[0] : null; };
  const look = q => { const w = plain(q), M = isotopesFor(N.nuclides, q).flatMap(byN), X = S.n.filter(e => (!e.n || e.g) && plain(e.k).includes(w) || isH3(e) && 'tritium'.startsWith(w)); return [...new Set([...M, ...X])].slice(0, 30); };
  if (preset && find(preset) && !s.items.some(x => x.k === preset)) s.items = [{ k: preset, a: '', u: s.items[0].u }];
  if (tk !== route.tok) return; main.innerHTML = `<section class="card"><div id="rows"></div><button class="b full" id="add">Add another isotope</button></section>
  <section class="card"><label for="form">Contents</label><select id="form"></select><p class="mute" id="fn"></p>
  <label for="art">What is shipped</label><select id="art">${opts([['no','Material or a source'],['yes','Instrument or article']], s.art)}</select>
  <div id="cw"><label for="count">Items in the package, with equal activity</label><input id="count" inputmode="numeric" value="${esc(s.count)}"></div>
  <label class="tick" id="dw"><input type="checkbox" id="dom"${s.dom ? ' checked' : ''}> Domestic shipment</label></section>
  <section class="card"><label for="surf">Highest dose rate at the surface</label><div class="row"><input id="surf" inputmode="decimal" value="${esc(s.surf)}"><select id="ru" class="u wide" aria-label="Dose rate unit">${opts(['mrem/h', 'mSv/h', 'µSv/h'], s.ru)}</select></div>
  <label for="m1">Highest dose rate at 1 m (<span id="mu"></span>)</label><input id="m1" inputmode="decimal" value="${esc(s.m1)}">
  <details class="in"><summary>Weight of the material</summary><p class="mute">Optional. Used only to check whether very low concentrations are exempt.</p><div class="pad"><label for="g">Grams, without packaging</label><input id="g" inputmode="decimal" value="${esc(s.g)}"></div></details></section>
  <div id="out" aria-live="polite"></div><p class="mute">Planning aid for one package. It does not cover LSA, SCO, fissile material or other hazards in the package. Confirm against the regulation before shipping.</p><div class="links"><a href="#/transport">Transportation reference</a><a href="${dotUrl('173.435')}">A1 and A2 table</a></div>`;
  const num = v => { v = String(v).replace(/,/g, '').trim(); return v === '' ? null : Number(v); };
  const forms = () => { const named = s.items.filter(x => x.k.trim()), h3 = named.length > 0 && named.every(x => { const e = find(x.k); return e && isH3(e); }), F = Object.entries(FORMS).filter(([, f]) => h3 || !f.h3); if (!F.some(([k]) => k === s.form)) s.form = 'ns'; const cur = F.map(([k]) => k).join(); if ($('#form').dataset.k !== cur) { $('#form').dataset.k = cur; $('#form').innerHTML = opts(F.map(([k, f]) => [k, f.t]), s.form); } };
  const rows = () => {
    $('#rows').innerHTML = s.items.map((x, i) => `<label for="sn${i}">Isotope${s.items.length > 1 ? ' ' + (i + 1) : ''}</label><input id="sn${i}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(x.k)}">
      <label for="sa${i}">Activity in the package</label><div class="row"><input id="sa${i}" inputmode="decimal" value="${esc(x.a)}"><select id="su${i}" class="u" aria-label="Activity unit">${opts(Object.keys(D.ACT_UNITS).filter(u => u !== 'dpm' && u !== 'pCi'), x.u)}</select></div>${s.items.length > 1 ? `<button class="b rm" data-i="${i}">Remove isotope ${i + 1}</button>` : ''}`).join('');
    s.items.forEach((x, i) => { const f = $('#sn' + i); let picked = f.value;
      for (const [id, k] of [['sn', 'k'], ['sa', 'a'], ['su', 'u']]) $('#' + id + i).addEventListener('input', e => { x[k] = e.target.value; calc(); });
      complete(f, q => (!q.trim() || q === picked && find(q) ? COMMON.flatMap(n => S.n.filter(e => e.n === n)) : look(q)).map(e => ({ h: `<strong>${esc(e.k)}</strong>`, k: `A2 ${e.a2 ? fmt(e.a2[1]) + ' Ci' : 'unlimited'}`, e })), r => { f.value = picked = x.k = r.e.k; calc(); });
      f.addEventListener('focus', () => { picked = f.value; setTimeout(() => { if (document.activeElement === f) f.select(); }); }); f.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) f.blur(); }); });
  };
  const share = (x, a) => x === 0 ? `No limit, ${a} is unlimited` : x > 1 + 1e-9 ? `${fmt(x, 3)} times ${a}` : `${fmt(x * 100, 3)}% of ${a}`;
  const calc = () => {
    forms(); for (const i of ['form', 'art', 'count', 'g', 'surf', 'm1', 'ru']) s[i] = $('#' + i).value; s.dom = $('#dom').checked; store.set('ship', s);
    const E = s.items.map(x => find(x.k)), F = FORMS[s.form], a = F.a === 'a1' ? 'A1' : 'A2', out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
    $('#mu').textContent = s.ru; $('#cw').hidden = s.art !== 'yes'; $('#dw').hidden = !E.some(e => e?.k === 'Mo-99'); $('#fn').textContent = F.a === 'a1' ? 'Special form needs a certificate or test records on file. Without them, choose normal form.' : '';
    const bad = s.items.findIndex((x, i) => !E[i]); if (bad >= 0) return say(s.items[bad].k.trim() ? look(s.items[bad].k).length ? 'Choose an isotope from the list.' : `${esc(s.items[bad].k)} is not in the A1 and A2 table. Type "unlisted" to use the general values in § 173.433.` : '');
    const A = s.items.map(x => num(x.a)); if (A.some(x => x === null)) return say(''); if (A.some(x => !(x > 0) || !isFinite(x))) return say('Enter an activity greater than zero.', 1);
    const k = { 'mrem/h': 1, 'mSv/h': 100, 'µSv/h': .1 }[s.ru], rd = i => { const v = num(s[i]); return v === null ? null : v * k; }, surf = rd('surf'), m1 = rd('m1'), g = num(s.g), cnt = s.art === 'yes' ? num(s.count) : 1;
    if ([surf, m1, g].some(x => x !== null && !(x >= 0 && isFinite(x)))) return say('Enter dose rates and weight as numbers of zero or more.', 1); if (!(cnt >= 1) || cnt % 1) return say('Enter a whole number of items.', 1);
    if (surf !== null && m1 !== null && m1 > surf) return say('The dose rate at 1 m is higher than at the surface. Check the readings.', 1);
    const items = s.items.map((x, i) => ({ e: E[i], bq: A[i] * D.ACT_UNITS[x.u] })), r = classify({ items, form: s.form, article: s.art === 'yes', count: cnt, grams: g || 0, domestic: s.dom });
    const hot = r.type === 'excepted' && surf > .5, type = hot ? 'A' : r.type, lb = shipLabel(surf, m1, r.hrcq), un = type === 'A' ? F.a === 'a1' ? 'UN3332' : 'UN2915' : type === 'B' ? 'UN2916' : s.art === 'yes' ? 'UN2911' : 'UN2910', needs = type === 'A' || type === 'B', name = S.un[un].n, more = [];
    const head = { exempt: ['Below the transport limits', r.exemptActivity <= 1 + 1e-9 ? 'The activity is within the exempt consignment limit, so it is not Class 7 material. The limit is for everything in the consignment, not for each package.' : 'The concentration is within the exempt limit, so it is not Class 7 material.'],
      excepted: ['Excepted package', `${un}, ${esc(name)}`], A: ['Type A package', `${un}, ${esc(name)}`], B: ['Type B package', `UN2916 for Type B(U), UN2917 for Type B(M). The certificate says which.`] }[type];
    if (hot) more.push(`The activity would fit an excepted package, but the surface is over 0.5 mrem/h.${s.art === 'yes' && surf <= 2 ? ' An exclusive use domestic shipment of instruments may go up to 2 mrem/h.' : ''}`);
    if (type === 'excepted' && surf === null) more.push('This needs 0.5 mrem/h or less at the surface. Enter the reading to check it.');
    if (r.fissile) more.push('This contains fissile material. The result holds only if it is excepted under § 173.453. If not, a fissile package and other UN numbers apply.');
    if (r.hrcq) more.push('This is a highway route controlled quantity. Preferred routes, a route plan, trained drivers, a security plan and DOT registration apply.');
    const cat = [0, 2].map(j => items.reduce((t, x) => { const q = L.n[x.e.n]?.s; return t + (q ? x.bq / 1e12 / Number(String(q[j]).replace(/,/g, '')) : 0); }, 0)), c37 = cat[0] >= 1 - 1e-9 ? 1 : cat[1] >= 1 - 1e-9 ? 2 : 0;
    if (c37) more.push(`This is at or above a Category ${c37} quantity. 10 CFR 37 and a DOT security plan apply.`);
    if (needs && lb.over) more.push('Over 1,000 mrem/h at the surface is not allowed, even for exclusive use.'); else if (needs && lb.exclusive) more.push(`Over ${surf > 200 ? '200 mrem/h at the surface' : 'a transport index of 10'}, so it must go as exclusive use${surf > 200 ? ', in a closed vehicle' : ''}, and not by air.`);
    const lines = [['Activity', activityText(r.total)], [`Type A limit`, share(r.typeA, a)]]; if (s.art === 'yes') lines.push(['Limit for each item', F.fixed ? 'None in Table 4' : share(r.item, 'the limit')], ['Limit for the package', F.fixed ? 'None in Table 4' : share(r.items, 'the limit')]); else lines.push(['Limited quantity limit', share(r.limited, 'the limit')]);
    lines.push(['Reportable quantity', !r.rqKnown ? (r.isRq ? `Yes, at least ${fmt(r.rq, 3)} times the RQ from the listed isotopes. Check 40 CFR 302.4 for the rest. Mark the package and papers “RQ”.` : 'Not worked out for this material. See 40 CFR 302.4.') : r.isRq ? `Yes, ${fmt(r.rq, 3)} times the RQ. Mark the package and papers “RQ”.` : 'No']);
    let lab = ''; if (type === 'excepted') lab = '<div class="result">Label<br><strong>No radioactive label.</strong> Mark the outside with the UN number and the inner package “Radioactive”.</div>';
    else if (needs) lab = lb.cat === null ? '<div class="result">Label<br><strong>Enter the dose rates to find the label and transport index.</strong></div>' : `<div class="result">Label<b class="lb l${lb.cat}">${lb.sure ? '' : 'At least '}${LABELS[lb.cat].replace('RADIOACTIVE ', '').replace('WHITE', 'White').replace('YELLOW', 'Yellow')}</b>${lb.ti === null ? 'Enter the reading at 1 m for the transport index.' : `Transport index ${lb.ti}`}${surf === null ? `<br>Enter the surface reading to ${lb.sure ? 'check exclusive use limits' : 'be sure of the label'}.` : ''}<br>${lb.cat === 2 ? 'RADIOACTIVE placards are needed on the vehicle.' : lb.exclusive || !lb.sure ? '' : 'No placards for this package, unless it goes as an exclusive use shipment that needs them.'}${lb.ti > 3 && !lb.exclusive ? '<br>Over TI 3, so not on passenger aircraft.' : ''}</div>`;
    const phys = { ss: '', sg: '', ns: 'solid', nl: 'liquid', ng: 'gas', tg: 'gas or solid', w1: 'liquid', w2: 'liquid', w3: 'liquid' }[s.form];
    const paperUn = type === 'B' ? ['[UN2916 or UN2917]', 'Radioactive material, [Type B(U) or Type B(M)] package'] : [un, name];
    const paper = needs && !r.fissile ? [r.isRq ? 'RQ' : '', ...paperUn, '7', r.name.map(x => x.e.g ? '[radionuclide]' : isH3(x.e) ? 'H-3' : x.e.k).join(', '), phys ? `${phys}, [chemical form]` : '', activityText(r.total), r.hrcq ? 'HRCQ' : '', lb.cat === null || !lb.sure ? '[label category]' : LABELS[lb.cat], lb.cat === 0 && lb.sure ? '' : `TI ${lb.ti === null ? '[transport index]' : lb.ti.toFixed(1)}`, type === 'B' ? '[package identification marking]' : '', lb.exclusive ? 'Exclusive Use Shipment' : ''].filter(Boolean).join(', ') : '';
    out.innerHTML = `<div class="result">Package<b>${head[0]}</b>${head[1]}</div>${more.map(x => `<div class="result warn">${x}</div>`).join('')}${lab}<table class="kv">${lines.map(([h, v]) => `<tr><th>${h}</th><td>${v}</td></tr>`).join('')}</table>
      ${paper ? `<h2>Shipping paper entry</h2><section class="card text"><p id="paper">${esc(paper)}</p><p class="mute">Draft for one package. Fill in the brackets, and add the number and type of packages, the emergency phone number and the certification. <a href="#/transport/papers">What the papers need</a></p></section>` : ''}
      ${type === 'exempt' ? '' : `<div class="links">${[['package', 'Package types'], ['labels', 'Labels'], ['marking', 'Markings'], ['papers', 'Papers']].map(([u, t]) => `<a href="#/transport/${u}">${t}</a>`).join('')}</div>`}`;
  };
  $('#add').onclick = () => { s.items.push({ k: '', a: '', u: s.items[s.items.length - 1].u }); rows(); calc(); $('#sn' + (s.items.length - 1)).focus(); };
  $('#rows').onclick = e => { const b = e.target.closest('.rm'); if (b) { s.items.splice(+b.dataset.i, 1); rows(); calc(); } };
  for (const i of ['form', 'art', 'count', 'g', 'surf', 'm1', 'ru', 'dom']) $('#' + i).addEventListener('input', calc);
  rows(); calc();
}

/* Field calculators: exposure rate, shielding, wipe test and MDA */
const fNum = v => { const s = String(v ?? '').replace(/,/g, '').trim(); return s === '' ? null : Number(s); };
const fRateOpts = Object.keys(F.RATE_UNITS), fDistOpts = Object.keys(F.DIST_UNITS), fThickOpts = Object.keys(F.THICK_UNITS);
const fActOpts = Object.keys(D.ACT_UNITS).filter(u => u !== 'dpm' && u !== 'pCi');
const fIsoFind = (N, q) => { const some = D.findNuclides(N.nuclides, q); return D.exactNuclide(N.nuclides, q) || (some.length === 1 ? some[0] : null); };
const fIsoComplete = (inp, N, pick) => {
  let picked = inp.value;
  complete(inp, q => (!q.trim() || q === picked && fIsoFind(N, q) ? COMMON.map(k => N.map.get(k)).filter(Boolean) : isotopesFor(N.nuclides, q).slice(0, 30)).map(n => ({ h: `<strong>${esc(n.n)}</strong> ${esc(n.e)}`, k: hl(n), n })), r => { inp.value = picked = r.n.n; pick(r.n); });
  inp.addEventListener('focus', () => { picked = inp.value; setTimeout(() => { if (document.activeElement === inp) inp.select(); }); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) inp.blur(); });
};
const calcRow = (href, t, w) => `<li><a href="${href}"><span><strong>${esc(t)}</strong><small>${esc(w)}</small></span></a></li>`;
function calculators() {
  title('Calculators');
  main.innerHTML = `${pinnedStrip(['Calculator'])}
  <h2>Decay &amp; field</h2><ul class="list ev">${calcRow('#/decay', 'Decay calculator', 'Activity decay, original activity, target time and ingrowth')}${F.FIELD_TOOLS.map(x => calcRow('#/field/' + x.id, x.t, x.w)).join('')}</ul>
  <h2>Medical</h2><ul class="list ev">${calcRow('#/release', 'Patient release (10 CFR 35.75)', 'RG 8.39 thresholds, Appendix B, breastfeeding and records')}${calcRow('#/dose', 'Nuclear medicine dose', 'Effective and organ doses for 184 radiopharmaceuticals')}</ul>
  <h2>Transportation</h2><ul class="list ev">${calcRow('#/ship', 'Shipment check (49 CFR)', 'Package type, UN number, label, transport index and shipping paper')}</ul>
  <p class="mute">Calculations use bundled ENSDF / ENDF/B-VIII.1 decay data, NIST SRD 126 narrow-beam attenuation coefficients, RG 8.39 Rev. 1, and 49 CFR. Verify critical measurements and compliance decisions against primary sources.</p>`;
}
async function fieldTool(tool, preset) {
  const meta = F.FIELD_TOOLS.find(x => x.id === tool); if (!meta) return calculators();
  const tk = route.tok; title(meta.t, 1); setPage({ u: '#/field/' + tool, t: meta.t, k: 'Calculator', s: meta.w });

  if (tool === 'exposure') {
    const [N, E] = await Promise.all([nuc(), json('data/emissions.json')]); if (tk !== route.tok) return;
    const s = { mode: 'invsq', find: 'rate', r1: '', d1: '', d1u: 'm', d2: '', d2u: 'm', r2: '', ru: 'mrem/h', n: 'Cs-137', a: '', au: 'mCi', gCustom: '', eq: true, ...store.get('field-exp', {}) };
    if (preset && N.map.has(preset)) { s.n = preset; s.mode = 'point'; s.gCustom = ''; }
    main.innerHTML = `<section class="card"><label for="emode">Calculate from</label><select id="emode">${opts([['invsq','Inverse square law (known reading)'],['point','Point source (activity and Γ)']], s.mode)}</select>
    <label for="efind">Find</label><select id="efind">${opts([['rate','Rate at another distance'],['dist','Distance for a target rate']], s.find)}</select></section>
    <section class="card" id="ep-inv"><label for="er1">Known dose / exposure rate</label><div class="row"><input id="er1" inputmode="decimal" value="${esc(s.r1)}"><select id="eru" class="u wide" aria-label="Rate unit">${opts(fRateOpts, s.ru)}</select></div>
    <label for="ed1">Measured at distance</label><div class="row"><input id="ed1" inputmode="decimal" value="${esc(s.d1)}"><select id="ed1u" class="u" aria-label="Distance unit">${opts(fDistOpts, s.d1u)}</select></div></section>
    <section class="card" id="ep-pt"><label for="en">Isotope</label><input id="en" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.n)}"><div id="eni" class="field-note"></div>
    <label class="tick"><input type="checkbox" id="eeq"${s.eq ? ' checked' : ''}> Include short-lived decay products in equilibrium</label>
    <label for="ea">Activity</label><div class="row"><input id="ea" inputmode="decimal" value="${esc(s.a)}"><select id="eau" class="u" aria-label="Activity unit">${opts(fActOpts, s.au)}</select></div>
    <label for="egc">Custom Γ override (optional, R·cm²/(mCi·h))</label><input id="egc" inputmode="decimal" placeholder="Use computed Γ₂₀" value="${esc(s.gCustom)}"></section>
    <section class="card"><div id="ew-d2"><label for="ed2">Target distance</label><div class="row"><input id="ed2" inputmode="decimal" value="${esc(s.d2)}"><select id="ed2u" class="u" aria-label="Target distance unit">${opts(fDistOpts, s.d2u)}</select></div></div>
    <div id="ew-r2"><label for="er2">Target rate (<span id="er2u"></span>)</label><input id="er2" inputmode="decimal" value="${esc(s.r2)}"></div></section>
    <div id="out" aria-live="polite"></div>
    <p class="mute">Γ₂₀ sums gamma and x-ray lines at or above 20 keV from ENDF/B-VIII.1 using NIST air mass energy-absorption coefficients (1 R ≈ 1 rem). Lower-energy x-rays (for example Tc-99m 18.3 keV or Am-241 L x-rays) are excluded from Γ₂₀; enter a custom Γ if needed. Point-source estimates ignore self-absorption, shielding, and air scatter.</p>`;
    const calc = () => {
      for (const [id, k] of [['emode','mode'],['efind','find'],['er1','r1'],['eru','ru'],['ed1','d1'],['ed1u','d1u'],['ed2','d2'],['ed2u','d2u'],['er2','r2'],['en','n'],['ea','a'],['eau','au'],['egc','gCustom']]) s[k] = $('#' + id).value;
      s.eq = $('#eeq').checked; store.set('field-exp', s);
      const pt = s.mode === 'point', findRate = s.find === 'rate';
      $('#ep-inv').hidden = pt; $('#ep-pt').hidden = !pt; $('#ew-d2').hidden = !findRate; $('#ew-r2').hidden = findRate;
      const ruUse = pt ? 'mrem/h' : s.ru;
      $('#er2u').textContent = ruUse;
      const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
      const rk = F.RATE_UNITS[ruUse];
      let refRateMrem = null, refDistCm = null, gammaNote = '';
      if (!pt) {
        const r1 = fNum(s.r1), d1 = fNum(s.d1);
        if (r1 === null || d1 === null) return say('');
        if (!(r1 > 0 && isFinite(r1)) || !(d1 > 0 && isFinite(d1))) return say('Enter a rate and distance greater than zero.', 1);
        refRateMrem = r1 * rk; refDistCm = d1 * F.DIST_UNITS[s.d1u];
      } else {
        const n = fIsoFind(N, s.n), gc = fNum(s.gCustom);
        const info = n ? F.gammaConstant(N.map, E.n, n.n, { withEq: s.eq, minKeV: 20 }) : null;
        $('#eni').textContent = n
          ? `Γ₂₀ = ${fmt(info.gammaRcm2, 4)} R·cm²/(mCi·h) (${fmt(info.gammaSvM2, 4)} mSv·m²/(GBq·h))${info.eqNames.length ? ` · with ${info.eqNames.join(', ')}` : ''}`
          : s.n.trim() ? 'Choose an isotope from the list.' : '';
        if (gc !== null && (!(gc > 0) || !isFinite(gc))) return say('Enter a custom Γ greater than zero.', 1);
        const gamma = gc !== null ? gc : info?.gammaRcm2 ?? null;
        if (gamma === null) return say(s.n.trim() ? 'Choose an isotope from the list, or enter a custom Γ.' : '');
        if (gamma === 0) return say(`${esc(n.n)} has no photons ≥ 20 keV listed in ENDF/B-VIII.1 (pure beta or low-energy emitter). Bremsstrahlung or custom Γ must be used instead.`, 1);
        const a = fNum(s.a); if (a === null) return say('');
        if (!(a > 0 && isFinite(a))) return say('Enter an activity greater than zero.', 1);
        const bq = a * D.ACT_UNITS[s.au];
        refDistCm = 100; refRateMrem = F.pointRateMremH(gamma, bq, 100);
        gammaNote = gc !== null ? `Using custom Γ = ${fmt(gc, 4)} R·cm²/(mCi·h)` : `Using Γ₂₀ = ${fmt(gamma, 4)} R·cm²/(mCi·h) (${esc(n.n)})`;
      }
      let h = '', d2Cm = null;
      if (findRate) {
        const d2 = fNum(s.d2); if (d2 === null) return say('');
        if (!(d2 > 0 && isFinite(d2))) return say('Enter a target distance greater than zero.', 1);
        d2Cm = d2 * F.DIST_UNITS[s.d2u];
        const rateMrem = F.invSqRate(refRateMrem, refDistCm, d2Cm);
        const rateUnit = rateMrem / rk;
        h = `<div class="result">Estimated rate at ${esc(fmt(d2))} ${esc(s.d2u)}<b>${fmt(rateUnit)} ${esc(ruUse)}</b>${fmt(rateMrem)} mrem/h · ${fmt(rateMrem / 100)} mSv/h${gammaNote ? `<br>${gammaNote}` : ''}</div>`;
      } else {
        const r2 = fNum(s.r2); if (r2 === null) return say('');
        if (!(r2 > 0 && isFinite(r2))) return say('Enter a target rate greater than zero.', 1);
        d2Cm = F.invSqDist(refRateMrem, refDistCm, r2 * rk);
        const d2U = d2Cm / F.DIST_UNITS[s.d2u];
        h = `<div class="result">Distance for ${esc(fmt(r2))} ${esc(ruUse)}<b>${fmt(d2U)} ${esc(s.d2u)}</b>${fmt(d2Cm)} cm · ${fmt(d2Cm / 100)} m · ${fmt(d2Cm / 30.48)} ft${gammaNote ? `<br>${gammaNote}` : ''}</div>`;
      }
      const bds = F.boundaryDistances(refRateMrem, refDistCm);
      h += `<h2>Posting / boundary distances</h2><table class="kv">${bds.map(b => `<tr><th>${esc(b.label)}<small><a href="${secUrl(b.sec)}">${esc(secName(b.sec))}</a></small></th><td>${fmt(b.distCm / 100)} m<small>${fmt(b.distCm / 30.48)} ft (${fmt(b.distCm)} cm)</small></td></tr>`).join('')}</table>`;
      if (pt && d2Cm < 30) h += '<div class="result warn">Point-source approximation breaks down close to extended sources.</div>';
      out.innerHTML = h;
    };
    fIsoComplete($('#en'), N, n => { s.n = n.n; calc(); });
    for (const id of ['emode','efind','er1','eru','ed1','ed1u','ed2','ed2u','er2','en','ea','eau','egc','eeq']) $('#' + id).addEventListener('input', calc);
    calc(); return;
  }

  if (tool === 'shielding') {
    const [N, E] = await Promise.all([nuc(), json('data/emissions.json')]); if (tk !== route.tok) return;
    const s = { find: 'rate', src: 'hvl', hvl: '', tvl: '', hu: 'cm', n: 'Cs-137', mat: 'lead', eq: true, r0: '', target: '', ru: 'mrem/h', thick: '', tu: 'cm', ...store.get('field-shd', {}) };
    if (preset && N.map.has(preset)) { s.n = preset; s.src = 'nuc'; }
    main.innerHTML = `<section class="card"><label for="sfind">Find</label><select id="sfind">${opts([['rate','Rate through a shield'],['thick','Thickness needed']], s.find)}</select>
    <label for="ssrc">Attenuation from</label><select id="ssrc">${opts([['hvl','Enter HVL or TVL'],['nuc','Isotope and material (NIST narrow-beam)']], s.src)}</select></section>
    <section class="card" id="sp-hvl"><label for="shvl">Half-value layer (HVL)</label><div class="row"><input id="shvl" inputmode="decimal" value="${esc(s.hvl)}"><select id="shu" class="u" aria-label="HVL/TVL unit">${opts(fThickOpts, s.hu)}</select></div>
    <label for="stvl">Or tenth-value layer (TVL, same unit)</label><input id="stvl" inputmode="decimal" placeholder="Optional if HVL entered" value="${esc(s.tvl)}"></section>
    <section class="card" id="sp-nuc"><label for="sn">Isotope</label><input id="sn" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.n)}">
    <label for="smat">Material</label><select id="smat">${opts(Object.entries(F.SHIELD_MATS).map(([k, m]) => [k, `${m.name} (${m.rho} g/cm³)`]), s.mat)}</select>
    <label class="tick"><input type="checkbox" id="seq"${s.eq ? ' checked' : ''}> Include short-lived decay products in equilibrium</label><div id="sni" class="field-note"></div></section>
    <section class="card"><label for="sr0">Unshielded rate</label><div class="row"><input id="sr0" inputmode="decimal" value="${esc(s.r0)}"><select id="sru" class="u wide" aria-label="Rate unit">${opts(fRateOpts, s.ru)}</select></div>
    <div id="sw-th"><label for="sth">Shield thickness</label><div class="row"><input id="sth" inputmode="decimal" value="${esc(s.thick)}"><select id="stu" class="u" aria-label="Thickness unit">${opts(fThickOpts, s.tu)}</select></div></div>
    <div id="sw-tg"><label for="stg">Target shielded rate (<span id="stgu"></span>)</label><input id="stg" inputmode="decimal" value="${esc(s.target)}"></div></section>
    <div id="out" aria-live="polite"></div>
    <div class="result warn"><strong>Narrow-beam estimate (no buildup)</strong><br>Scattered photons increase the real dose rate behind thick shields, especially for low-Z materials like concrete and water. Confirm with a survey meter after shielding is installed. See <a href="#/doc/v2/175">NUREG-1556 Vol. 2, Table J-8</a> for published HVL examples.</div>`;
    const calc = () => {
      for (const [id, k] of [['sfind','find'],['ssrc','src'],['shvl','hvl'],['stvl','tvl'],['shu','hu'],['sn','n'],['smat','mat'],['sr0','r0'],['sru','ru'],['sth','thick'],['stu','tu'],['stg','target']]) s[k] = $('#' + id).value;
      s.eq = $('#seq').checked; store.set('field-shd', s);
      const useNuc = s.src === 'nuc', findRate = s.find === 'rate';
      $('#sp-hvl').hidden = useNuc; $('#sp-nuc').hidden = !useNuc; $('#sw-th').hidden = !findRate; $('#sw-tg').hidden = findRate; $('#stgu').textContent = s.ru;
      const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
      const r0 = fNum(s.r0);
      let infoHtml = '';
      let lines = null, hvlCm = null;
      if (!useNuc) {
        const hv = fNum(s.hvl), tv = fNum(s.tvl), uk = F.THICK_UNITS[s.hu];
        if (hv !== null) { if (!(hv > 0 && isFinite(hv))) return say('Enter an HVL greater than zero.', 1); hvlCm = hv * uk; }
        else if (tv !== null) { if (!(tv > 0 && isFinite(tv))) return say('Enter a TVL greater than zero.', 1); hvlCm = F.hvlFromTvl(tv * uk); }
        else return say('');
        infoHtml = `<table class="kv"><tr><th>HVL</th><td>${fmt(hvlCm / uk)} ${esc(s.hu)} (${fmt(hvlCm)} cm)</td></tr><tr><th>TVL</th><td>${fmt(F.tvlFromHvl(hvlCm) / uk)} ${esc(s.hu)} (${fmt(F.tvlFromHvl(hvlCm))} cm)</td></tr></table>`;
      } else {
        const n = fIsoFind(N, s.n);
        if (!n) { $('#sni').textContent = s.n.trim() ? 'Choose an isotope from the list.' : ''; return say(''); }
        const spec = F.photonLines(N.map, E.n, n.n, { withEq: s.eq, minKeV: 20 });
        if (!spec.lines.length) { $('#sni').textContent = `${n.n} has no photon lines ≥ 20 keV.`; return say(`${esc(n.n)} has no photons ≥ 20 keV listed. Use beta/bremsstrahlung shielding guidance or enter HVL/TVL manually.`, 1); }
        lines = spec.lines;
        const ht = F.spectrumHvlTvl(lines, s.mat);
        $('#sni').textContent = `${spec.lines.length} photon lines ≥ 20 keV${spec.eqNames.length ? ` · with ${spec.eqNames.join(', ')}` : ''}`;
        infoHtml = `<table class="kv"><tr><th>1st HVL</th><td>${fmt(ht.hvl1)} cm<small>${fmt(ht.hvl1 * 10)} mm · ${fmt(ht.hvl1 / 2.54)} in</small></td></tr><tr><th>1st TVL</th><td>${fmt(ht.tvl1)} cm<small>${fmt(ht.tvl1 * 10)} mm · ${fmt(ht.tvl1 / 2.54)} in</small></td></tr><tr><th>Equilibrium HVL</th><td>${fmt(ht.hvlEq)} cm<small>${fmt(ht.hvlEq * 10)} mm · ${fmt(ht.hvlEq / 2.54)} in</small></td></tr></table>`;
      }
      if (r0 === null) { out.innerHTML = infoHtml; return; }
      if (!(r0 > 0 && isFinite(r0))) return say('Enter an unshielded rate greater than zero.', 1);
      if (findRate) {
        const th = fNum(s.thick); if (th === null) { out.innerHTML = infoHtml; return; }
        if (!(th >= 0 && isFinite(th))) return say('Enter a thickness of zero or more.', 1);
        const thCm = th * F.THICK_UNITS[s.tu];
        let trans, rate, factor, hvls, tvls;
        if (!useNuc) { const res = F.shieldRate(r0, thCm, hvlCm); ({ transmission: trans, rate, factor, hvls, tvls } = res); }
        else { trans = F.spectrumTransmission(lines, s.mat, thCm); rate = r0 * trans; factor = trans > 0 ? 1 / trans : Infinity; hvls = trans > 0 ? -Math.log2(trans) : Infinity; tvls = hvls / F.LOG2_10; }
        out.innerHTML = `<div class="result">Shielded rate through ${esc(fmt(th))} ${esc(s.tu)}<b>${fmt(rate)} ${esc(s.ru)}</b>Transmission ${fmt(trans * 100, 4)}% · attenuation factor ${fmt(factor, 4)}×<br>${fmt(hvls, 3)} HVLs · ${fmt(tvls, 3)} TVLs</div>${infoHtml}`;
      } else {
        const tg = fNum(s.target); if (tg === null) { out.innerHTML = infoHtml; return; }
        if (!(tg > 0 && isFinite(tg))) return say('Enter a target rate greater than zero.', 1);
        if (tg >= r0) return say('Target rate is already at or above the unshielded rate (no shielding required).');
        const targetT = tg / r0;
        let thCm, hvls, tvls;
        if (!useNuc) { const res = F.shieldThickness(r0, tg, hvlCm); ({ thickCm: thCm, hvls, tvls } = res); }
        else { thCm = F.spectrumThickness(lines, s.mat, targetT); hvls = -Math.log2(targetT); tvls = hvls / F.LOG2_10; }
        out.innerHTML = `<div class="result">Shield thickness needed<b>${fmt(thCm / F.THICK_UNITS[s.tu])} ${esc(s.tu)}</b>${fmt(thCm)} cm · ${fmt(thCm * 10)} mm · ${fmt(thCm / 2.54)} in<br>Transmission ${fmt(targetT * 100, 4)}% · attenuation factor ${fmt(1 / targetT, 4)}× (${fmt(hvls, 3)} HVLs · ${fmt(tvls, 3)} TVLs)</div>${infoHtml}`;
      }
    };
    fIsoComplete($('#sn'), N, n => { s.n = n.n; calc(); });
    for (const id of ['sfind','ssrc','shvl','stvl','shu','sn','smat','seq','sr0','sru','sth','stu','stg']) $('#' + id).addEventListener('input', calc);
    calc(); return;
  }

  if (tool === 'wipe') {
    const s = { mode: 'leak', entry: 'cpm', gross: '', gcnt: '', bkg: '', bcnt: '', ts: '1', tb: '1', eff: '15', area: '0', weff: '100', formula: 'currie', ...store.get('field-wipe', {}) };
    main.innerHTML = `<section class="card"><label for="wmode">Wipe type</label><select id="wmode">${opts(Object.entries(F.WIPE_MODES).map(([k, v]) => [k, v.name]), s.mode)}</select>
    <label for="wentry">Count entry</label><select id="wentry">${opts([['cpm','Count rate (cpm)'],['counts','Total counts and time']], s.entry)}</select>
    <div id="wg-cpm"><label for="wg">Gross sample count rate (cpm)</label><input id="wg" inputmode="decimal" value="${esc(s.gross)}"></div>
    <div id="wg-cnt"><label for="wgc">Gross sample counts</label><input id="wgc" inputmode="decimal" value="${esc(s.gcnt)}"></div>
    <div id="wb-cpm"><label for="wb">Background count rate (cpm)</label><input id="wb" inputmode="decimal" value="${esc(s.bkg)}"></div>
    <div id="wb-cnt"><label for="wbc">Background counts</label><input id="wbc" inputmode="decimal" value="${esc(s.bcnt)}"></div>
    <div class="row pair"><div><label for="wts">Sample time (min)</label><input id="wts" inputmode="decimal" value="${esc(s.ts)}"></div><div><label for="wtb">Background time (min)</label><input id="wtb" inputmode="decimal" value="${esc(s.tb)}"></div></div>
    <label for="wef">Detector efficiency (%)</label><input id="wef" inputmode="decimal" value="${esc(s.eff)}">
    <div id="warea-w"><div class="row pair"><div><label for="warea">Wiped area (cm²)</label><input id="warea" inputmode="decimal" value="${esc(s.area)}"></div><div><label for="wwef">Wipe efficiency (%)</label><input id="wwef" inputmode="decimal" value="${esc(s.weff)}"></div></div></div>
    <label for="wfm">MDA formula</label><select id="wfm">${opts([['currie','Currie (C = 2.71, NUREG-1556)'],['marssim','MARSSIM (C = 3, NUREG-1757)']], s.formula)}</select></section>
    <div id="out" aria-live="polite"></div>
    <p class="mute">1 µCi = 2.22 × 10⁶ dpm = 37,000 Bq. Sealed source leak test limit is 0.005 µCi (11,100 dpm / 185 Bq) per 10 CFR 35.67 &amp; NUREG-1556. DOT removable limits are in <a href="#/dot/173/173.443">49 CFR 173.443</a> and <a href="#/transport/contamination">Contamination</a>.</p>`;
    $('#wmode').addEventListener('change', () => { const m = F.WIPE_MODES[$('#wmode').value]; if (m) { $('#warea').value = m.area; $('#wwef').value = m.wipeEff; } calc(); });
    const calc = () => {
      for (const [id, k] of [['wmode','mode'],['wentry','entry'],['wg','gross'],['wgc','gcnt'],['wb','bkg'],['wbc','bcnt'],['wts','ts'],['wtb','tb'],['wef','eff'],['warea','area'],['wwef','weff'],['wfm','formula']]) s[k] = $('#' + id).value;
      store.set('field-wipe', s);
      const isCnt = s.entry === 'counts', showArea = s.mode !== 'leak';
      $('#wg-cpm').hidden = isCnt; $('#wb-cpm').hidden = isCnt; $('#wg-cnt').hidden = !isCnt; $('#wb-cnt').hidden = !isCnt; $('#warea-w').hidden = !showArea;
      const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
      const eff = fNum(s.eff), ts = fNum(s.ts), tb = fNum(s.tb), area = showArea ? (fNum(s.area) || 0) : 0, weff = showArea ? (fNum(s.weff) || 0) : 100;
      if (eff === null) return say('');
      if (!(eff > 0 && eff <= 100)) return say('Enter detector efficiency between 0 and 100%.', 1);
      if (showArea && (!(area >= 0) || !(weff > 0 && weff <= 100))) return say('Enter area ≥ 0 cm² and wipe efficiency between 0 and 100%.', 1);
      let grossCpm, bkgCpm;
      if (isCnt) {
        const gc = fNum(s.gcnt), bc = fNum(s.bcnt);
        if (gc === null || bc === null || ts === null || tb === null) return say('');
        if (!(gc >= 0) || !(bc >= 0) || !(ts > 0) || !(tb > 0)) return say('Enter counts ≥ 0 and times greater than zero.', 1);
        grossCpm = gc / ts; bkgCpm = bc / tb;
      } else {
        grossCpm = fNum(s.gross); bkgCpm = fNum(s.bkg);
        if (grossCpm === null || bkgCpm === null) return say('');
        if (!(grossCpm >= 0) || !(bkgCpm >= 0)) return say('Enter count rates of zero or more.', 1);
        if ((ts !== null && !(ts > 0)) || (tb !== null && !(tb > 0))) return say('Enter count times greater than zero.', 1);
      }
      const res = F.wipeCalc({ grossCpm, bkgCpm, effPct: eff, tsMin: ts || 0, tbMin: tb || 0, areaCm2: area, wipeEffPct: weff, formula: s.formula });
      let h = `<div class="result">Removable activity<b>${fmt(res.dpm)} dpm</b>${fmt(res.bq)} Bq · ${fmt(res.uCi, 4)} µCi<br>Net ${fmt(res.netCpm)} cpm${res.rawDpm < 0 ? ' (below background; clamped to 0)' : ''}${res.stats ? ` · ±${fmt(res.stats.err95Dpm)} dpm (95%)` : ''}</div>`;
      if (s.mode === 'leak') {
        h += res.uCi >= F.LEAK_LIMIT_UCI
          ? `<div class="result err"><strong>At or above leak test limit (0.005 µCi)</strong><br>11,100 dpm / 185 Bq. Immediately withdraw the source from use and check reporting criteria. <a href="#/event/leak">Leaking sealed source</a></div>`
          : `<div class="result"><strong>Below 0.005 µCi limit</strong> (${fmt(res.uCi / F.LEAK_LIMIT_UCI * 100, 3)}% of limit)</div>`;
      } else if (s.mode === 'dot' && res.perCm2) {
        const bg = res.perCm2.dpmCm2, overBG = bg > 240, overA = bg > 24;
        h += overBG
          ? `<div class="result err"><strong>Exceeds DOT beta/gamma &amp; low-toxicity alpha limit (240 dpm/cm² / 4 Bq/cm²)</strong><br>See <a href="#/transport/contamination">Contamination</a> and <a href="#/dot/173/173.443">49 CFR 173.443</a>.</div>`
          : overA
            ? `<div class="result warn"><strong>Above DOT other-alpha limit (24 dpm/cm²), below beta/gamma limit (240 dpm/cm²)</strong><br>See <a href="#/transport/contamination">Contamination</a> and <a href="#/dot/173/173.443">49 CFR 173.443</a>.</div>`
            : `<div class="result"><strong>Below DOT removable limits</strong> (24 dpm/cm² alpha, 240 dpm/cm² beta/gamma)</div>`;
      }
      const rows = [['Activity', `${fmt(res.dpm)} dpm (${fmt(res.bq)} Bq)`], ['Microcuries', `${fmt(res.uCi, 4)} µCi`]];
      if (res.perCm2) rows.push(['Per cm²', `${fmt(res.perCm2.dpmCm2)} dpm/cm² (${fmt(res.perCm2.bqCm2)} Bq/cm²)`], ['Per 100 cm²', `${fmt(res.perCm2.dpm100)} dpm/100 cm²`], ['µCi/cm²', `${fmt(res.perCm2.uCiCm2, 4)} µCi/cm²`]);
      if (res.stats) {
        rows.push(['1σ uncertainty', `±${fmt(res.stats.sigmaDpm)} dpm (±${fmt(res.stats.sigmaCpm)} cpm)`]);
        rows.push(['Critical level (Lc)', `${fmt(res.stats.mda.lcDpm)} dpm (${fmt(res.stats.mda.lcCpm)} net cpm)`]);
        rows.push(['MDA', `${fmt(res.stats.mda.mdaDpm)} dpm (${fmt(res.stats.mda.mdaBq)} Bq · ${fmt(res.stats.mda.mdaUCi, 4)} µCi)`]);
      }
      h += `<table class="kv">${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
      if (res.stats?.belowLc) h += `<p class="mute">Net count rate is at or below Lc (${fmt(res.stats.mda.lcCpm)} cpm): not distinguishable from background at 95% confidence.</p>`;
      else if (res.stats?.belowMda) h += `<p class="mute">Detected above Lc, but below the MDA (${fmt(res.stats.mda.mdaDpm)} dpm).</p>`;
      if (s.mode === 'area') h += `<div class="links"><a href="#/doc/v9/325">NUREG-1556 Vol. 9 Table R-2</a><a href="#/doc/v9/326">Table R-3</a></div>`;
      out.innerHTML = h;
    };
    for (const id of ['wmode','wentry','wg','wgc','wb','wbc','wts','wtb','wef','warea','wwef','wfm']) $('#' + id).addEventListener('input', calc);
    calc(); return;
  }

  if (tool === 'mda') {
    const s = { bentry: 'cpm', bkg: '', bcnt: '', ts: '2', tb: '2', eff: '10', formula: 'currie', area: '', weff: '100', ...store.get('field-mda', {}) };
    main.innerHTML = `<section class="card"><label for="mbentry">Background entry</label><select id="mbentry">${opts([['cpm','Background count rate (cpm)'],['counts','Background counts in background time']], s.bentry)}</select>
    <div id="mb-cpm"><label for="mb">Background count rate (cpm)</label><input id="mb" inputmode="decimal" value="${esc(s.bkg)}"></div>
    <div id="mb-cnt"><label for="mbc">Background counts</label><input id="mbc" inputmode="decimal" value="${esc(s.bcnt)}"></div>
    <div class="row pair"><div><label for="mts">Sample count time (min)</label><input id="mts" inputmode="decimal" value="${esc(s.ts)}"></div><div><label for="mtb">Background time (min)</label><input id="mtb" inputmode="decimal" placeholder="Same as sample" value="${esc(s.tb)}"></div></div>
    <label for="mef">Detector efficiency (%)</label><input id="mef" inputmode="decimal" value="${esc(s.eff)}">
    <label for="mfm">Formula</label><select id="mfm">${opts([['currie','Currie (C = 2.71, NUREG-1556 Vol. 9)'],['marssim','MARSSIM (C = 3, NUREG-1757 Vol. 2)']], s.formula)}</select>
    <div class="row pair"><div><label for="marea">Area for MDC (cm², optional)</label><input id="marea" inputmode="decimal" value="${esc(s.area)}"></div><div><label for="mwef">Wipe efficiency (%)</label><input id="mwef" inputmode="decimal" value="${esc(s.weff)}"></div></div></section>
    <div id="out" aria-live="polite"></div>
    <div class="links"><a href="#/doc/v9/317">NUREG-1556 Vol. 9 p. 317</a><a href="#/doc/nureg-1757-v2/157">NUREG-1757 Vol. 2 p. 157</a></div>
    <p class="mute">NUREG-1556 Vol. 9 recommends an MDA of 10–50% of the applicable criterion. For the 0.005 µCi (11,100 dpm) leak-test criterion, 10% is 1,110 dpm and 50% is 5,550 dpm.</p>`;
    const calc = () => {
      for (const [id, k] of [['mbentry','bentry'],['mb','bkg'],['mbc','bcnt'],['mts','ts'],['mtb','tb'],['mef','eff'],['mfm','formula'],['marea','area'],['mwef','weff']]) s[k] = $('#' + id).value;
      store.set('field-mda', s);
      const isCnt = s.bentry === 'counts';
      $('#mb-cpm').hidden = isCnt; $('#mb-cnt').hidden = !isCnt;
      const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
      const ts = fNum(s.ts), tbRaw = fNum(s.tb), tb = tbRaw === null ? ts : tbRaw, eff = fNum(s.eff), area = fNum(s.area) || 0, weff = fNum(s.weff) || 100;
      if (ts === null || eff === null) return say('');
      if (!(ts > 0 && isFinite(ts)) || !(tb > 0 && isFinite(tb))) return say('Enter count times greater than zero.', 1);
      if (!(eff > 0 && eff <= 100)) return say('Enter detector efficiency between 0 and 100%.', 1);
      if (!(area >= 0) || !(weff > 0 && weff <= 100)) return say('Enter area ≥ 0 cm² and wipe efficiency between 0 and 100%.', 1);
      let bkgCpm;
      if (isCnt) { const bc = fNum(s.bcnt); if (bc === null) return say(''); if (!(bc >= 0 && isFinite(bc))) return say('Enter background counts of zero or more.', 1); bkgCpm = bc / tb; }
      else { bkgCpm = fNum(s.bkg); if (bkgCpm === null) return say(''); if (!(bkgCpm >= 0 && isFinite(bkgCpm))) return say('Enter background cpm of zero or more.', 1); }
      const r = F.mdaCalc({ bkgCpm, tsMin: ts, tbMin: tb, effPct: eff, areaCm2: area, wipeEffPct: weff, formula: s.formula });
      const rows = [['MDA (dpm)', `${fmt(r.mdaDpm, 5)} dpm`], ['MDA (Bq / µCi)', `${fmt(r.mdaBq, 4)} Bq · ${fmt(r.mdaUCi, 4)} µCi`], ['MDA (net cpm)', `${fmt(r.mdaCpm, 4)} cpm`], ['Critical level (Lc)', `${fmt(r.lcDpm, 4)} dpm (${fmt(r.lcCpm, 4)} net cpm)`], ['Constant C', String(r.C)]];
      if (r.mdc) rows.push(['MDC (per cm²)', `${fmt(r.mdc.dpmCm2, 4)} dpm/cm² (${fmt(r.mdc.bqCm2, 4)} Bq/cm²)`], ['MDC (per 100 cm²)', `${fmt(r.mdc.dpm100, 4)} dpm/100 cm²`], ['MDC (µCi/cm²)', `${fmt(r.mdc.uCiCm2, 4)} µCi/cm²`]);
      const pctLeak = r.mdaDpm / F.LEAK_LIMIT_DPM * 100;
      const cmp = pctLeak <= 10 ? `Good for leak tests (${fmt(pctLeak, 3)}% of 11,100 dpm, ≤ 10%).` : pctLeak <= 50 ? `Within NUREG-1556 10–50% range for leak tests (${fmt(pctLeak, 3)}% of 11,100 dpm).` : `Above 50% of the 0.005 µCi leak-test limit (${fmt(pctLeak, 3)}% of 11,100 dpm). Increase count time or detector efficiency.`;
      out.innerHTML = `<div class="result">Minimum detectable activity<b>${fmt(r.mdaDpm, 5)} dpm</b>${fmt(r.mdaBq, 4)} Bq · ${fmt(r.mdaUCi, 4)} µCi<br>${cmp}</div><table class="kv">${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
    };
    for (const id of ['mbentry','mb','mbc','mts','mtb','mef','mfm','marea','mwef']) $('#' + id).addEventListener('input', calc);
    calc();
  }
}

/* Patient release calculator (10 CFR 35.75 / Regulatory Guide 8.39 Rev. 1) */
async function releasePage(preset) {
  const tk = route.tok; title('Patient release (35.75)', 1); setPage({ u: '#/release', t: 'Patient release (35.75)', k: 'Calculator', s: '10 CFR 35.75 and RG 8.39' });
  const [N, E] = await Promise.all([nuc(), json('data/emissions.json')]); if (tk !== route.tok) return;
  const s = { nid: 'I-131', customNuc: '', customTp: '', customGamma: '', basis: 'admin', act: '', au: 'mCi', ret: '', ru: 'mCi', retMode: 'direct', el: '', eu: 'h', rate: '', rateu: 'mrem/h', model: 'cancer', hlMode: 'physical', tb: '', teff: '', occ: '0.25', rCm: '100', tf: '1', tExp: '', f2: '0.05', t1eff: '0.32', t2eff: '7.3', e1: '0.75', e2: '0.25', bf: false, bfAgent: 'I-131 NaI', ...store.get('release', {}) };
  if (preset && R.RG_NUCLIDES.some(x => x.id === preset)) {
    s.nid = preset;
    const entry = R.RG_NUCLIDES.find(x => x.id === preset);
    const hit = entry && R.RG_BREASTFEEDING.find(x => x.nuc === entry.nuc);
    if (hit) s.bfAgent = hit.name;
  }
  const nucOpts = [...R.RG_NUCLIDES.map(x => [x.id, x.inTable1 === false ? `${x.label} (pure beta, not in Table 1)` : x.pureBeta ? `${x.label} (pure beta)` : x.label]), ['other', 'Other radionuclide (unlisted in Table 1)']];
  main.innerHTML = `<section class="card"><label for="rn">Radionuclide</label><select id="rn">${opts(nucOpts, s.nid)}</select>
  <div id="rcustom"><label for="rcn">Unlisted radionuclide</label><input id="rcn" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(s.customNuc)}">
  <div class="row pair"><div><label for="rctp">Physical half-life (days)</label><input id="rctp" inputmode="decimal" value="${esc(s.customTp)}"></div><div><label for="rcg">Γ (R·cm²/(mCi·h))</label><input id="rcg" inputmode="decimal" value="${esc(s.customGamma)}"></div></div></div>
  <label for="rbasis">Evaluation basis</label><select id="rbasis">${opts([['admin','Administered activity (Table 1 / 2)'],['retained','Retained activity'],['rate','Measured dose rate at 1 m'],['specific','Patient-specific calculation (Appendix B)']], s.basis)}</select>
  <div id="rw-act"><label for="ract">Administered activity</label><div class="row"><input id="ract" inputmode="decimal" value="${esc(s.act)}"><select id="rau" class="u" aria-label="Activity unit">${opts(fActOpts, s.au)}</select></div></div>
  <div id="rw-ret"><label for="rrm">Retained activity from</label><select id="rrm">${opts([['direct','Enter retained activity directly'],['decay','Decay administered activity by elapsed time']], s.retMode)}</select>
  <div id="rw-retd"><label for="rret">Retained activity</label><div class="row"><input id="rret" inputmode="decimal" value="${esc(s.ret)}"><select id="rru" class="u" aria-label="Retained unit">${opts(fActOpts, s.ru)}</select></div></div>
  <div id="rw-retel"><label for="rel">Elapsed time since administration</label><div class="row"><input id="rel" inputmode="decimal" value="${esc(s.el)}"><select id="reu" class="u" aria-label="Elapsed unit">${opts([['h','hours'],['d','days']], s.eu)}</select></div></div></div>
  <div id="rw-rate"><label for="rrate">Measured dose rate at 1 m</label><div class="row"><input id="rrate" inputmode="decimal" value="${esc(s.rate)}"><select id="rrateu" class="u wide" aria-label="Dose rate unit">${opts(fRateOpts, s.rateu)}</select></div></div></section>
  <section class="card" id="rw-spec"><h2>Appendix B parameters</h2>
  <div id="rw-mod"><label for="rmod">I-131 biokinetic model (Table B-1)</label><select id="rmod">${opts([['cancer',R.I131_MODELS.cancer.name],['hyper',R.I131_MODELS.hyper.name],['single','Single-component (Eq. B-2 / B-4)']], s.model)}</select></div>
  <div id="rw-2c"><div class="row pair"><div><label for="rf2">Retained fraction F₂</label><input id="rf2" inputmode="decimal" value="${esc(s.f2)}"></div><div><label for="rt1">T₁eff (days)</label><input id="rt1" inputmode="decimal" value="${esc(s.t1eff)}"></div></div>
  <div class="row pair"><div><label for="rt2">T₂eff (days)</label><input id="rt2" inputmode="decimal" value="${esc(s.t2eff)}"></div><div><label for="re1">E₁ (0–8 h)</label><input id="re1" inputmode="decimal" value="${esc(s.e1)}"></div></div>
  <label for="re2">E₂ (after 8 h)</label><input id="re2" inputmode="decimal" value="${esc(s.e2)}"></div>
  <div id="rw-1c"><label for="rhlm">Half-life used</label><select id="rhlm">${opts([['physical','Physical half-life Tp'],['bio','Biological half-life Tb (computes Teff)'],['eff','Direct effective half-life Teff']], s.hlMode)}</select>
  <div id="rw-tb"><label for="rtb">Biological half-life Tb (days)</label><input id="rtb" inputmode="decimal" value="${esc(s.tb)}"></div>
  <div id="rw-te"><label for="rte">Effective half-life Teff (days)</label><input id="rte" inputmode="decimal" value="${esc(s.teff)}"></div>
  <div class="row pair"><div><label for="rocc">Occupancy factor E</label><input id="rocc" inputmode="decimal" value="${esc(s.occ)}"></div><div><label for="rdist">Distance r (cm)</label><input id="rdist" inputmode="decimal" value="${esc(s.rCm)}"></div></div></div>
  <div class="row pair"><div><label for="rtf">Tissue factor</label><input id="rtf" inputmode="decimal" value="${esc(s.tf)}"></div><div id="rw-texp"><label for="rtexp">Exposure time (days, blank = ∞)</label><input id="rtexp" inputmode="decimal" value="${esc(s.tExp)}"></div></div></section>
  <section class="card"><label class="tick"><input type="checkbox" id="rbf"${s.bf ? ' checked' : ''}> Patient is breastfeeding an infant or child</label>
  <div id="rw-bf"><label for="rbfa">Radiopharmaceutical (RG 8.39 Table 3)</label><select id="rbfa">${opts(R.RG_BREASTFEEDING.map(x => x.name), s.bfAgent)}</select></div></section>
  <div id="out" aria-live="polite"></div>
  <div class="links"><a href="#/cfr/35/35.75">§ 35.75</a><a href="#/cfr/35/35.2075">§ 35.2075</a><a href="#/doc/rg-8.39/8">Table 1</a><a href="#/doc/rg-8.39/11">Table 3</a><a href="#/doc/rg-8.39/25">Appendix B</a><a href="#/doc/ris-2011-01">RIS 2011-01</a><a href="#/doc/ris-2008-11">RIS 2008-11</a></div>
  <p class="mute">Based on 10 CFR 35.75 and Regulatory Guide 8.39, Rev. 1 (April 2020), using the guide's constants (34.6 and 0.693). Unofficial reference. Agreement States may have different requirements; verify against your license conditions and the current regulation.</p>`;
  const autoBf = nid => { const entry = R.RG_NUCLIDES.find(x => x.id === nid); if (!entry) return; const hit = R.RG_BREASTFEEDING.find(x => x.nuc === entry.nuc); if (hit) $('#rbfa').value = hit.name; };
  $('#rn').addEventListener('change', () => { autoBf($('#rn').value); calc(); });
  $('#rmod').addEventListener('change', () => { const m = R.I131_MODELS[$('#rmod').value]; if (m) { $('#rf2').value = m.f2; $('#rt1').value = m.t1; $('#rt2').value = m.t2; $('#re1').value = m.e1; $('#re2').value = m.e2; } calc(); });
  const toMCi = (v, u) => v * D.ACT_UNITS[u] / D.ACT_UNITS.mCi;
  const calc = () => {
    for (const [id, k] of [['rn','nid'],['rcn','customNuc'],['rctp','customTp'],['rcg','customGamma'],['rbasis','basis'],['ract','act'],['rau','au'],['rrm','retMode'],['rret','ret'],['rru','ru'],['rel','el'],['reu','eu'],['rrate','rate'],['rrateu','rateu'],['rmod','model'],['rhlm','hlMode'],['rtb','tb'],['rte','teff'],['rocc','occ'],['rdist','rCm'],['rtf','tf'],['rtexp','tExp'],['rf2','f2'],['rt1','t1eff'],['rt2','t2eff'],['re1','e1'],['re2','e2'],['rbfa','bfAgent']]) s[k] = $('#' + id).value;
    s.bf = $('#rbf').checked; store.set('release', s);
    const isOther = s.nid === 'other', isI131 = s.nid === 'I-131', isSpec = s.basis === 'specific', isRet = s.basis === 'retained', isRate = s.basis === 'rate';
    const is2C = isSpec && isI131 && (s.model === 'cancer' || s.model === 'hyper');
    $('#rcustom').hidden = !isOther; $('#rw-ret').hidden = !isRet; $('#rw-retd').hidden = !isRet || s.retMode !== 'direct'; $('#rw-retel').hidden = !isRet || s.retMode !== 'decay';
    $('#rw-rate').hidden = !isRate; $('#rw-act').hidden = (isRate || (isRet && s.retMode === 'direct')) && !s.bf; $('#rw-spec').hidden = !isSpec; $('#rw-mod').hidden = !isI131;
    $('#rw-2c').hidden = !is2C; $('#rw-1c').hidden = is2C; $('#rw-texp').hidden = is2C; $('#rw-tb').hidden = s.hlMode !== 'bio'; $('#rw-te').hidden = s.hlMode !== 'eff'; $('#rw-bf').hidden = !s.bf;
    const out = $('#out'), say = (m, e) => out.innerHTML = m ? `<div class="result${e ? ' err' : ''}">${m}</div>` : '';
    const entry = isOther ? null : R.RG_NUCLIDES.find(x => x.id === s.nid);
    const customTp = isOther ? fNum(s.customTp) : null, customGamma = isOther ? fNum(s.customGamma) : null;
    if (isOther && (customTp === null || customGamma === null)) return say('Enter physical half-life and Γ, or pick an unlisted radionuclide from the list.');
    if (isOther && (!(customTp > 0) || !(customGamma > 0))) return say('Half-life and Γ must be greater than zero.', 1);
    const tp = entry ? entry.tp : customTp;
    const actV = fNum(s.act), adminMCi = actV !== null ? toMCi(actV, s.au) : 0;
    if (actV !== null && !(actV >= 0 && isFinite(actV))) return say('Enter a valid administered activity.', 1);
    let retainedMCi = 0;
    if (isRet) {
      if (s.retMode === 'direct') { const rv = fNum(s.ret); if (rv === null) return say(''); if (!(rv >= 0)) return say('Enter a retained activity of zero or more.', 1); retainedMCi = toMCi(rv, s.ru); }
      else { const el = fNum(s.el); if (actV === null || el === null) return say(''); if (!(el >= 0)) return say('Enter an elapsed time of zero or more.', 1); retainedMCi = adminMCi * Math.pow(2, -(s.eu === 'h' ? el / 24 : el) / tp); }
    }
    let rateMremH = 0;
    if (isRate) { const rv = fNum(s.rate); if (rv === null) return say(''); if (!(rv >= 0)) return say('Enter a dose rate of zero or more.', 1); rateMremH = rv * F.RATE_UNITS[s.rateu]; }
    if (!entry?.pureBeta && (s.basis === 'admin' || isSpec) && actV === null) return say('');
    const tExpV = fNum(s.tExp), tfV = fNum(s.tf) ?? 1, occV = fNum(s.occ) ?? 0.25, rCmV = fNum(s.rCm) ?? 100;
    if (!(tfV > 0 && tfV <= 1) || !(occV > 0 && occV <= 1) || !(rCmV > 0)) return say('Check tissue factor (0–1], occupancy (0–1], and distance (> 0 cm).', 1);
    const res = R.evaluateRelease({
      nuclideId: isOther ? '' : s.nid, customTp: customTp || 0, customGamma: customGamma || 0,
      basis: s.basis, adminMCi, retainedMCi, rateMremH, model: s.model, halfLifeMode: s.hlMode,
      tbDays: fNum(s.tb) || 0, teffDays: fNum(s.teff) || 0, occ: occV, rCm: rCmV, tissueFactor: tfV,
      tExpDays: tExpV !== null && tExpV > 0 ? tExpV : Infinity,
      f2: fNum(s.f2) ?? 0.05, t1eff: fNum(s.t1eff) ?? 0.32, t2eff: fNum(s.t2eff) ?? 7.3, e1: fNum(s.e1) ?? 0.75, e2: fNum(s.e2) ?? 0.25,
      breastfeeding: s.bf, bfAgent: s.bfAgent,
    });
    let h = '';
    if (res.pureBeta) {
      h += `<div class="result">10 CFR 35.75 release status<b>May release</b>Pure beta emitter (${esc(entry.label)}). RG 8.39 treats dose to others from external exposure as negligible below 5 mSv / 0.5 rem.${entry.inTable1 === false ? ' (Not listed in Table 1; see NUREG-1556 Vol. 9 / licensee guidance for Y-90.)' : ''}</div>`;
    } else {
      const holdTxt = res.holdDays > 0 ? `<br>Estimated hold time to reach limit: <strong>${fmt(res.holdDays, 3)} days</strong> (${fmt(res.holdDays * 24, 3)} hours)` : '';
      const doseLine = res.doseMSv !== null ? `${fmt(res.doseMSv, 3)} mSv (${fmt(res.doseRem, 3)} rem) total effective dose equivalent` : '';
      h += res.canRelease
        ? `<div class="result">10 CFR 35.75 release status<b>May release</b>${doseLine || (isRate ? `Measured ${fmt(rateMremH, 3)} mrem/h vs ${fmt(res.maxR5, 3)} mrem/h limit at 1 m` : isRet ? `Retained ${fmt(retainedMCi, 3)} mCi vs ${fmt(res.maxQ5MCi, 3)} mCi limit` : `Administered ${fmt(adminMCi, 3)} mCi vs ${fmt(res.maxQ5MCi, 3)} mCi limit`)}</div>`
        : `<div class="result err">10 CFR 35.75 release status<b>Do not release yet</b>${doseLine || (isRate ? `Measured ${fmt(rateMremH, 3)} mrem/h exceeds ${fmt(res.maxR5, 3)} mrem/h limit at 1 m` : isRet ? `Retained ${fmt(retainedMCi, 3)} mCi exceeds ${fmt(res.maxQ5MCi, 3)} mCi limit` : `Administered ${fmt(adminMCi, 3)} mCi exceeds ${fmt(res.maxQ5MCi, 3)} mCi limit`)}${holdTxt}</div>`;
      if (res.components) h += `<p class="mute">Two-component contributions: 0–8 h ${fmt(res.components[0], 3)} mSv · rapid ${fmt(res.components[1], 3)} mSv · slow ${fmt(res.components[2], 3)} mSv.</p>`;
      const rows = [
        ['Written instructions (§ 35.75(b))', res.instructionsRequired ? 'Required (> 1 mSv / 0.1 rem)' : 'Not required (≤ 1 mSv / 0.1 rem)'],
        ['Release record (§ 35.2075)', res.recordRequired ? `Required — keep 3 years<br><small>${res.recordReasons.map(esc).join('<br>')}</small>` : 'Not required under Table 1 / 2 alone'],
        ['5 mSv (0.5 rem) limit', `${fmt(res.maxQ5MCi, 3)} mCi (${fmt(res.maxQ5MCi * 0.037, 3)} GBq)${res.maxR5 ? ` · ${fmt(res.maxR5, 3)} mrem/h (${fmt(res.maxR5 / 100, 3)} mSv/h) at 1 m` : ''}`],
        ['1 mSv (0.1 rem) instructions', `${fmt(res.maxQ1MCi, 3)} mCi (${fmt(res.maxQ1MCi * 0.037, 3)} GBq)${res.maxR1 ? ` · ${fmt(res.maxR1, 3)} mrem/h (${fmt(res.maxR1 / 100, 3)} mSv/h) at 1 m` : ''}`],
      ];
      if (res.internalDose) {
        const pct = res.doseMSv > 0 ? res.internalDose.mSv / res.doseMSv * 100 : 0;
        rows.push(['I-131 internal dose (Eq. B-6)', `${fmt(res.internalDose.mSv, 3)} mSv (${fmt(res.internalDose.rem, 3)} rem)<small>${pct > 10 ? 'Over 10% of total dose — consider including internal dose in the calculation.' : '≤ 10% of total dose (may typically be neglected under Appendix B).'}</small>`]);
      }
      h += `<table class="kv">${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
    }
    if (res.breastfeeding) {
      const bf = res.breastfeeding;
      if (bf.noThresh) h += `<div class="result warn"><strong>Breastfeeding — ${esc(bf.agent.name)}</strong><br>RG 8.39 Table 3 lists no activity threshold (see Stabin 1995 / ACMUI recommendations). Recommended interruption: <strong>${esc(bf.dur)}</strong>.</div>`;
      else if (actV === null) h += `<div class="result warn"><strong>Breastfeeding — ${esc(bf.agent.name)}</strong><br>Enter administered activity above to compare against RG 8.39 Table 3 thresholds.${bf.dur ? `<br>Typical interruption: <strong>${esc(bf.dur)}</strong>.` : ''}<br><small>Inst. &gt; ${bf.agent.inst[0]} MBq (${bf.agent.inst[1]} mCi) · Record &gt; ${bf.agent.rec[0]} MBq (${bf.agent.rec[1]} mCi)</small></div>`;
      else h += `<div class="result${bf.record ? ' err' : bf.instructions ? ' warn' : ''}"><strong>Breastfeeding — ${esc(bf.agent.name)}</strong><br>${bf.record ? 'Interruption record required (§ 35.2075(b)) — continued breastfeeding could exceed 5 mSv.' : bf.instructions ? 'Written breastfeeding instructions required (§ 35.75(b)) — continued breastfeeding could exceed 1 mSv.' : 'Below RG 8.39 Table 3 instruction threshold.'}${bf.dur ? `<br>Typical interruption: <strong>${esc(bf.dur)}</strong>.` : ''}<br><small>Inst. &gt; ${bf.agent.inst[0]} MBq (${bf.agent.inst[1]} mCi) · Record &gt; ${bf.agent.rec[0]} MBq (${bf.agent.rec[1]} mCi)</small></div>`;
    }
    h += `<details><summary><strong>Sample instructions &amp; Section 3.1 record items</strong></summary><div class="pad"><h3>E = 0.25 instructions</h3><ul>${R.OCC_25.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>E = 0.125 additional instructions</h3><ul>${R.OCC_125.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>Record elements (keep 3 years)</h3><ul><li>Patient identifier, radionuclide, and administered/retained activity or dose rate</li><li>Date and time of administration and release (and calculation basis if Appendix B used)</li><li>Any occupancy factor &lt; 0.25, effective/biological half-life, or tissue shielding assumed</li><li>Copy of instructions provided, including breastfeeding guidance when § 35.2075(b) applies</li></ul></div></details>`;
    out.innerHTML = h;
  };
  fIsoComplete($('#rcn'), N, n => {
    s.customNuc = n.n;
    $('#rctp').value = n.s > 0 ? Number((n.s / 86400).toPrecision(4)) : '';
    const g = F.gammaConstant(N.map, E.n, n.n, { withEq: true, minKeV: 20 });
    $('#rcg').value = g.gammaRcm2 > 0 ? Number(g.gammaRcm2.toPrecision(4)) : '';
    calc();
  });
  for (const id of ['rn','rcn','rctp','rcg','rbasis','ract','rau','rrm','rret','rru','rel','reu','rrate','rrateu','rmod','rhlm','rtb','rte','rocc','rdist','rtf','rtexp','rf2','rt1','rt2','re1','re2','rbf','rbfa']) $('#' + id).addEventListener('input', calc);
  calc();
}

/* Bookmarks and recents */
function savedPage() {
  title('Bookmarks & recents', 1);
  const bms = saved.getBookmarks(), recs = saved.getRecents();
  const bmHtml = bms.length
    ? `<ul class="list">${bms.map((x, i) => `<li class="bm-row"><a href="${esc(x.u)}"><span><strong>${esc(x.t)}</strong>${x.s || x.k ? `<small>${esc(x.s || x.k)}</small>` : ''}</span></a><div class="bm-tools">${i > 0 ? `<button class="bm-act" data-mv="-1" data-u="${esc(x.u)}" aria-label="Move ${esc(x.t)} up">↑</button>` : ''}${i < bms.length - 1 ? `<button class="bm-act" data-mv="1" data-u="${esc(x.u)}" aria-label="Move ${esc(x.t)} down">↓</button>` : ''}<button class="bm-act" data-rm="${esc(x.u)}" aria-label="Remove bookmark ${esc(x.t)}">×</button></div></li>`).join('')}</ul>`
    : `<p class="mute">No bookmarks yet. Tap the star icon in the top bar on any regulation, isotope, document, calculator, event, or transportation page to pin it here.</p>`;
  const recHtml = recs.length
    ? `<ul class="list">${recs.map(x => { const on = saved.isBookmarked(x.u); return `<li class="bm-row"><a href="${esc(x.u)}"><span><strong>${esc(x.t)}</strong>${x.s || x.k ? `<small>${esc(x.s || x.k)}</small>` : ''}</span></a><button class="bm-act" data-pin="${esc(x.u)}" aria-pressed="${on}" aria-label="${on ? 'Remove bookmark' : 'Bookmark'} ${esc(x.t)}">${STAR_SVG}</button></li>`; }).join('')}</ul>`
    : `<p class="mute">Pages you open appear here automatically.</p>`;
  main.innerHTML = `<div class="row-head"><h2>Bookmarks</h2></div>${bmHtml}<div class="row-head"><h2>Recent</h2>${recs.length ? '<button class="b" id="clr-rec">Clear recents</button>' : ''}</div>${recHtml}`;
  main.onclick = e => {
    const rm = e.target.closest('[data-rm]'); if (rm) { saved.removeBookmark(rm.dataset.rm); return savedPage(); }
    const mv = e.target.closest('[data-mv]'); if (mv) { saved.moveBookmark(mv.dataset.u, +mv.dataset.mv); return savedPage(); }
    const pin = e.target.closest('[data-pin]'); if (pin) { const item = recs.find(x => x.u === pin.dataset.pin); if (item) saved.toggleBookmark(item); return savedPage(); }
    if (e.target.closest('#clr-rec')) { saved.clearRecents(); return savedPage(); }
  };
  cleanup = () => { main.onclick = null; };
}

/* Menu */
const menu = $('#menu'), mbtn = $('#more');
const closeMenu = window.closeMenu = () => { if (menu.hidden) return false; menu.hidden = true; mbtn.setAttribute('aria-expanded', 'false'); return true; };   // MainActivity also calls this for the phone's Back button
menu.innerHTML = `${call(HOC.tel, 'NRC Operations Center<br>')}<div class="mhd">Field reference</div><ul class="mgrp">${[['#/events','Event reporting'],['#/transport','Transportation (49 CFR)'],['#/contacts','NRC phone numbers']].map(([u, t]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul><div class="mhd">App</div><ul class="mgrp">${[...(ENV.isWeb ? [['#/offline','Offline storage']] : []),['#/updates', ENV.hasNet ? 'Check for updates' : 'App & data updates'],['#/about','Sources']].map(([u, t]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>`;
mbtn.onclick = () => { if (closeMenu()) return; menu.hidden = false; mbtn.setAttribute('aria-expanded', 'true'); };
menu.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('pointerdown', e => { if (!menu.hidden && !menu.contains(e.target) && !mbtn.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && closeMenu()) mbtn.focus(); });

/* Service worker & offline storage (web / iOS PWA only) */
let swReg = null, swWaiting = null, swReloading = false, dlJob = null, dlMsg = null, clearArm = false;
const refreshSwView = () => {
  const h = location.hash;
  if (h === '#/offline') offlinePage();
  else if (h === '#/updates') updatesPage();
};
const watchInstalling = worker => {
  if (!worker) return;
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      swWaiting = worker;
      if (!dlJob) refreshSwView();
    } else if (worker.state === 'activated' && !dlJob && location.hash === '#/offline') {
      offlinePage();
    }
  });
};
const applySwUpdate = () => { if (swWaiting) swWaiting.postMessage({ type: 'SKIP_WAITING' }); };
if (ENV.isWeb && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    swReloading = true;
    location.reload();
  });
  const registerSw = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).then(reg => {
    swReg = reg;
    if (reg.waiting) { swWaiting = reg.waiting; if (!dlJob) refreshSwView(); }
    if (reg.installing) watchInstalling(reg.installing);
    reg.addEventListener('updatefound', () => watchInstalling(reg.installing));
  }).catch(() => {});
  if (document.readyState === 'complete') registerSw();
  else addEventListener('load', registerSw, { once: true });
}
const checkAppUpdate = async btn => {
  const st = $('#swstat');
  if (!swReg) { if (st) st.textContent = 'Offline updates are unavailable in this browser.'; return; }
  if (btn) btn.disabled = true;
  if (st) st.textContent = 'Checking for app updates…';
  try {
    await swReg.update();
    if (swReg.waiting) { swWaiting = swReg.waiting; refreshSwView(); return; }
    if (st) st.textContent = swReg.installing ? 'Downloading a newer version…' : 'App is up to date.';
  } catch {
    if (st) st.textContent = 'Could not check. Try again when you have service.';
  } finally {
    if (btn) btn.disabled = false;
  }
};
const swBannerHtml = () => swWaiting ? '<div class="result warn"><strong>App update ready</strong><br>A newer version has been downloaded.<br><button class="b on" id="sw-reload">Reload to update</button></div>' : '';
const loadPwaManifest = async () => {
  const r = await fetch('data/pwa-files.json', { cache: 'no-cache' });
  if (!r.ok) throw Error('Missing offline file list (' + r.status + ')');
  return r.json();
};
const readCacheKeys = async () => {
  const names = await caches.keys();
  const dataCache = await caches.open(DATA_CACHE);
  const dataSet = new Set((await dataCache.keys()).map(r => r.url.split('#')[0]));
  const allSet = new Set(dataSet);
  for (const n of names) {
    if (!n.startsWith('hpfield-app-')) continue;
    const c = await caches.open(n);
    for (const req of await c.keys()) allSet.add(req.url.split('#')[0]);
  }
  return { dataCache, dataSet, allSet };
};
const packTag = st => st.missing === 0 && st.outdated === 0 ? '<span class="pack-tag">Ready</span>' : st.outdated > 0 && st.missing === 0 ? `<span class="pack-tag warn">${st.outdated} to update</span>` : st.cached > 0 ? `<span class="pack-tag">${st.cached} / ${st.total} saved</span>` : '<span class="pack-tag">Not downloaded</span>';
const renderDlProgress = () => {
  if (!dlJob) return;
  const pct = dlJob.totalBytes ? Math.min(100, Math.round(dlJob.doneBytes / dlJob.totalBytes * 100)) : 0;
  const bar = $('#dl-bar'), stat = $('#dl-stat');
  if (bar) bar.style.width = pct + '%';
  if (stat) stat.textContent = `Downloading ${dlJob.doneFiles} of ${dlJob.totalFiles} files (${formatBytes(dlJob.doneBytes)} / ${formatBytes(dlJob.totalBytes)})${dlJob.failedCount ? ` · ${dlJob.failedCount} failed` : ''}…`;
};
async function startDownload(packId, manifest) {
  if (dlJob) return;
  dlMsg = null; clearArm = false;
  navigator.storage?.persist?.().catch(() => {});
  const dataCache = await caches.open(DATA_CACHE);
  const abort = new AbortController();
  dlJob = { packId, abort, doneFiles: 0, totalFiles: 0, doneBytes: 0, totalBytes: 0, failedCount: 0 };
  if (location.hash === '#/offline') offlinePage();
  const res = await downloadPack({
    manifest,
    packId,
    baseUrl: BASE_URL,
    fetchFn: (u, o) => fetch(u, o),
    cache: dataCache,
    hashes: store.get(HASH_KEY, {}),
    saveHashes: h => store.set(HASH_KEY, h),
    concurrency: 4,
    signal: abort.signal,
    onProgress: p => {
      if (!dlJob) return;
      Object.assign(dlJob, p);
      renderDlProgress();
    },
  });
  dlJob = null;
  if (res.quotaExceeded) dlMsg = { kind: 'err', text: 'Device storage is full. Some files could not be saved; free up space and try again.' };
  else if (res.aborted) dlMsg = { kind: 'warn', text: `Download paused (${res.doneFiles} of ${res.totalFiles} saved). Tap Download to resume.` };
  else if (res.failed.length) dlMsg = { kind: 'warn', text: `Saved ${res.doneFiles} of ${res.totalFiles} files. ${res.failed.length} failed — check your connection and try again.` };
  if (location.hash === '#/offline') offlinePage();
}
async function offlinePage() {
  const tk = route.tok; title('Offline storage', 1);
  if (!('caches' in window)) {
    main.innerHTML = '<div class="result warn">Offline storage requires HTTPS (or localhost) and a modern browser.</div>';
    return;
  }
  const [manifest, { allSet }, persisted, est] = await Promise.all([
    loadPwaManifest(),
    readCacheKeys(),
    navigator.storage?.persisted?.().catch(() => false),
    navigator.storage?.estimate?.().catch(() => null),
  ]);
  if (tk !== route.tok) return;
  const info = inspectOffline(manifest, allSet, store.get(HASH_KEY, {}), BASE_URL);
  const allReady = info.all.missing === 0 && info.all.outdated === 0;
  store.set('pwa-all-ready', allReady);
  const iosCard = ENV.isIos && !ENV.isStandalone ? `<section class="card text"><h2>Install on iPhone or iPad</h2><p>Add this app to your Home Screen before downloading documents. iOS keeps Safari and Home Screen app storage separate.</p><ol class="step-list"><li>Tap the <strong>Share</strong> button in Safari.</li><li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li><li>Open <strong>HP Field</strong> from your Home Screen and return to <strong>Offline storage</strong>.</li></ol></section>` : '';
  const allLabel = info.all.cached === 0 ? `Download everything for offline (${formatBytes(info.all.remainingBytes)})` : info.all.missing === 0 && info.all.outdated > 0 ? `Update ${info.all.outdated} changed file${info.all.outdated > 1 ? 's' : ''} (${formatBytes(info.all.remainingBytes)})` : `Download remaining (${formatBytes(info.all.remainingBytes)})`;
  const pct = dlJob?.totalBytes ? Math.min(100, Math.round(dlJob.doneBytes / dlJob.totalBytes * 100)) : 0;
  const summaryHtml = allReady
    ? `<div class="result"><b>Ready for offline use</b>All regulations, search indexes, and ${info.packs.pdfs.total} PDFs are saved on this device (${formatBytes(info.all.totalBytes)}).</div>`
    : `<div class="result"><b>${info.core.missing === 0 ? 'Core calculators ready offline' : 'Preparing offline app'}</b>${info.packs.pdfs.cached} of ${info.packs.pdfs.total} PDFs saved<br>${formatBytes(info.all.cachedBytes)} of ${formatBytes(info.all.totalBytes)}${dlJob ? `<div class="pbar"><div id="dl-bar" style="width:${pct}%"></div></div><p class="mute" id="dl-stat">${dlJob.totalFiles ? `Downloading ${dlJob.doneFiles} of ${dlJob.totalFiles} files (${formatBytes(dlJob.doneBytes)} / ${formatBytes(dlJob.totalBytes)})…` : 'Preparing download…'}</p><button class="b" id="dl-cancel">Cancel</button>` : `<br><button class="b on full" id="dl-all">${esc(allLabel)}</button><p class="mute">Use Wi-Fi if you can. Downloads resume where they left off if interrupted.</p>`}</div>`;
  const msgHtml = dlMsg && !dlJob ? `<div class="result ${dlMsg.kind}">${esc(dlMsg.text)}</div>` : '';
  const coreHtml = `<section class="card pack"><div class="pack-head"><div><strong>App &amp; calculators</strong><p class="mute">${info.core.total} files · ${formatBytes(info.core.totalBytes)} · decay, field calculators, patient release, isotopes, dose, transport and event criteria</p></div>${info.core.missing === 0 ? '<span class="pack-tag">Ready</span>' : '<span class="pack-tag warn">Caching</span>'}</div></section>`;
  const packsHtml = PACKS.map(p => {
    const st = info.packs[p.id];
    const btn = st.remainingBytes > 0 ? `<button class="b" data-dl="${p.id}"${dlJob ? ' disabled' : ''}>${st.missing === 0 && st.outdated > 0 ? 'Update' : 'Download'} (${formatBytes(st.remainingBytes)})</button>` : '';
    return `<section class="card pack"><div class="pack-head"><div><strong>${esc(p.name)}</strong><p class="mute">${esc(p.desc)} · ${formatBytes(st.totalBytes)}</p></div>${packTag(st)}</div>${btn}</section>`;
  }).join('');
  const storageRows = [['Saved downloads', formatBytes(info.all.cachedBytes)]];
  if (est && typeof est.usage === 'number') storageRows.push(['Browser storage used', formatBytes(est.usage) + (est.quota ? ` of ${formatBytes(est.quota)}` : '')]);
  storageRows.push(['Storage protection', persisted ? 'Protected from routine cleanup' : 'Standard (may be cleared when low on space)']);
  main.innerHTML = `${iosCard}${swBannerHtml()}${summaryHtml}${msgHtml}<h2>Offline packs</h2>${coreHtml}${packsHtml}
  <h2>Storage &amp; app updates</h2><table class="kv">${storageRows.map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join('')}</table>
  <p class="mute">Any regulation or PDF you open while online is saved automatically. On iPhone and iPad, iOS can reclaim web storage if the device runs very low on space—check this page before heading to a site without service.</p>
  <button class="b full" id="sw-check">Check for app update</button><p class="mute" id="swstat" aria-live="polite"></p>
  ${info.all.cached > 0 && !dlJob ? `<button class="b full" id="dl-clear">${clearArm ? `Tap again to clear ${formatBytes(info.all.cachedBytes)}` : 'Clear offline downloads'}</button>` : ''}`;
  if ($('#sw-reload')) $('#sw-reload').onclick = applySwUpdate;
  if ($('#sw-check')) $('#sw-check').onclick = e => checkAppUpdate(e.currentTarget);
  if ($('#dl-all')) $('#dl-all').onclick = () => startDownload('all', manifest);
  if ($('#dl-cancel')) $('#dl-cancel').onclick = () => { dlJob?.abort.abort(); };
  if ($('#dl-clear')) $('#dl-clear').onclick = async () => {
    if (!clearArm) { clearArm = true; return offlinePage(); }
    clearArm = false; dlMsg = null;
    await clearOfflineData({ cacheStorage: caches, cacheName: DATA_CACHE, saveHashes: h => store.set(HASH_KEY, h) });
    store.set('pwa-all-ready', false);
    offlinePage();
  };
  main.querySelectorAll('[data-dl]').forEach(b => { b.onclick = () => startDownload(b.dataset.dl, manifest); });
}

/* Update check */
const WEEK = 7 * 864e5, day = t => new Date(t).toLocaleDateString([], { dateStyle: 'medium' }), cday = d => day(d + 'T12:00');
const stamp = async () => (await Promise.all(['docs', 'cfr', 'cfr49'].map(x => json(`data/${x}/index.json`)))).map(x => x.date).join(' ');
const updates = async () => { const u = store.get('upd', null); return u && u.data === await stamp() ? u : null; };   // results from an older install are dropped
let running = null, progress = '';
function runCheck() {
  return running ||= (async () => { try {
    const W = await json('data/docs/watch.json'), old = await updates(), get = async u => { const r = await fetch('/net?u=' + encodeURIComponent(u)); if (!r.ok) throw Error('No answer'); return r.text(); };
    const r = await check(get, W, (n, t) => { progress = `Checking ${n} of ${t}`; const e = $('#ustat'); if (e) e.textContent = progress; });
    if (r.failed.length > W.sources.length) return { offline: true };
    const keep = (o, n, k) => [...n, ...(o || []).filter(x => !n.some(y => k(x) === k(y)))];   // a failed page must not hide an earlier finding
    const u = { data: await stamp(), at: Date.now(), docs: keep(old?.docs, r.docs, x => x.name + (x.ml || x.note)), cfr: [10, 49].flatMap(t => changes(r.failed.includes(CFR[t].name) ? old : r, t)), failed: r.failed };
    store.set('upd', u); return u;
  } finally { running = null; progress = ''; } })();
}
const partKey = c => `${c.title || 10} CFR Part ${c.part}`, uCount = u => u ? u.docs.length + new Set(u.cfr.map(partKey)).size : 0;
const uBanner = async () => {
  if (!ENV.hasNet) {
    return store.get('pwa-all-ready', false)
      ? '<p class="mute">Saved for offline use · <a href="#/offline">Offline storage</a></p>'
      : '<p class="mute"><a href="#/offline">Offline storage</a> · download regulations and PDFs for use without service</p>';
  }
  const u = await updates(), n = uCount(u);
  return n ? `<p class="result warn"><a href="#/updates">${n} update${n > 1 ? 's' : ''} available from the NRC or eCFR</a></p>` : `<p class="mute"><a href="#/updates">Check for updates</a>${u ? `, last checked ${day(u.at)}` : ''}</p>`;
};
async function updatesPage(msg = '') {
  const tk = route.tok; title('Updates', 1); const I = await json('data/docs/index.json'), C = await json('data/cfr/index.json'), C49 = await json('data/cfr49/index.json');
  if (tk !== route.tok) return;
  if (!ENV.hasNet) {
    main.innerHTML = `<p>This app holds NRC documents collected ${cday(I.date)}, 10 CFR text current as of ${cday(C.date)}, and 49 CFR text current as of ${cday(C49.date)}.</p>
    ${swBannerHtml()}
    <button class="b on full" id="sw-check">Check for app update</button><p class="mute" id="swstat" aria-live="polite"></p>
    <p class="mute">When you open the web app with service, new app releases and bundled data updates download in the background. Live checks against nrc.gov and ecfr.gov run only in the Android app, because browsers block direct cross-site requests to those servers.</p>
    <div class="links"><a href="#/offline">Offline storage</a><a href="https://www.ecfr.gov/current/title-10">10 CFR on eCFR</a><a href="https://www.ecfr.gov/current/title-49">49 CFR on eCFR</a><a href="https://www.nrc.gov">nrc.gov</a></div>`;
    if ($('#sw-reload')) $('#sw-reload').onclick = applySwUpdate;
    $('#sw-check').onclick = e => checkAppUpdate(e.currentTarget);
    return;
  }
  const u = await updates(), n = uCount(u), parts = u ? [...new Set(u.cfr.map(partKey))] : [];
  if (tk !== route.tok) return; main.innerHTML = `<p>This app holds NRC documents collected ${cday(I.date)}, 10 CFR text current as of ${cday(C.date)}, and 49 CFR text current as of ${cday(C49.date)}.</p>
  <button class="b on full" id="go"${running ? ' disabled' : ''}>Check now</button> <span id="ustat" class="mute" aria-live="polite">${esc(progress || msg || (u ? 'Last checked ' + day(u.at) : 'Not checked yet'))}</span>
  <label class="tick"><input type="checkbox" id="auto"${store.get('auto', true) ? ' checked' : ''}> Check weekly when I open the app and have service</label>
  ${u && !n && !u.failed.length ? '<div class="result"><b>Everything is current</b>No newer versions were listed.</div>' : ''}${u && !n && u.failed.length ? '<div class="result warn">No newer versions found, but not everything could be checked.</div>' : ''}
  ${u?.docs.length ? `<h2>Documents</h2><ul class="list">${u.docs.map(d => `<li><a class="hit" href="${esc(d.url)}"><strong>${esc(d.name)}</strong><small>${d.ml ? `New PDF on nrc.gov, ${esc(d.ml)}` : esc(d.note)}</small></a></li>`).join('')}</ul>` : ''}
  ${parts.length ? `<h2>Regulations</h2>${parts.map(p => { const L = u.cfr.filter(c => partKey(c) === p); return `<details><summary><strong>${p}</strong><span>${L.length} section${L.length > 1 ? 's' : ''} changed</span></summary><ul class="list">${L.map(c => `<li><a class="hit" href="https://www.ecfr.gov/current/title-${c.title || 10}/${/^\d+\.\d/.test(c.id) ? 'section-' + esc(c.id) : 'part-' + c.part}"><strong>${esc(c.name)}</strong><small>${c.removed ? 'Removed' : 'Changed'} ${cday(c.date)}</small></a></li>`).join('')}</ul></details>`; }).join('')}` : ''}
  ${n ? '<p class="mute">Links open the current version in your browser. The copies in this app stay as they are until you install a newer version of the app.</p>' : ''}
  ${u?.failed.length ? `<details><summary>${u.failed.length} could not be checked</summary><p>${u.failed.map(esc).join('<br>')}</p></details>` : ''}`;
  $('#auto').onchange = e => store.set('auto', e.target.checked);
  const tok = route.tok, wait = () => { $('#go').disabled = true; $('#ustat').textContent = progress || 'Checking'; runCheck().then(r => { if (tok === route.tok) updatesPage(r.offline ? 'No connection. Try again when you have service.' : ''); }, e => { if (tok === route.tok) updatesPage('The check failed: ' + e.message); }); };
  $('#go').onclick = wait; if (running) wait();
}
if (ENV.hasNet) setTimeout(async () => { const u = await updates().catch(() => null); if (store.get('auto', true) && !(u && Date.now() - u.at < WEEK)) runCheck().then(r => { if (!r.offline && /^#\/(docs|cfr|dot|updates)$/.test(location.hash)) route(); }, () => {}); }, 4000);

/* Search across everything */
const HINT = { all:'Finds every word, in any order. "Add" also finds "adds" and "added".', exact:'Finds these words together, exactly as typed.', part:'Finds parts of words. "Licens" finds license, licensee and licensing.' };
// Reads files a few ahead of the one in use, in order.
async function* ahead(L, path) { for (let i = 0; i < L.length; i++) { for (const x of L.slice(i, i + 6)) json(path(x)).catch(() => {}); yield [L[i], await json(path(L[i]))]; } }
// The words of a 10 CFR section. Much quicker than parsing it as a page; tools/test_plain.mjs checks that the result is the same.
const plain = s => (s.head + ' ' + sectionText(s.html)).replace(/\s+/g, ' ');
const SEARCH_TOOLS = [{ t: 'Calculators', w: 'Decay, field, medical and transportation calculators', u: '#/calculators' }, { t: 'Decay calculator', w: 'Activity decay, original activity, target time and ingrowth', u: '#/decay' }, ...F.FIELD_TOOLS.map(x => ({ t: x.t, w: x.w, u: '#/field/' + x.id })), { t: 'Patient release (10 CFR 35.75)', w: 'RG 8.39 release limits, instructions, breastfeeding and records', u: '#/release' }, { t: 'Nuclear medicine dose', w: 'Effective and organ doses for 184 radiopharmaceuticals', u: '#/dose' }, { t: 'Shipment check (49 CFR)', w: 'Package type, UN number, label, transport index and shipping paper', u: '#/ship' }];
async function search(q0 = '') {
  const mode = MATCH[store.get('match', 'all')] ? store.get('match', 'all') : 'all'; title('Search'); main.innerHTML = `<form id="f" class="row"><input id="q" type="search" placeholder="Leak test, 20.1301, survey meter" aria-label="Search regulations and guidance" value="${esc(q0)}"><button class="b u">Search</button></form>
  <label for="in">Search in</label><select id="in">${opts([['all','Everything'],['cfr','10 CFR'],['dot','49 CFR'],...Object.entries(TYPES),...BOXES.map(b => [b.id, b.name])], store.get('in', 'all'))}</select>
  <div class="seg" id="how" role="group" aria-label="Match">${Object.entries(MATCH).map(([k, v]) => `<button type="button" class="b${k === mode ? ' on' : ''}" aria-pressed="${k === mode}" data-k="${k}">${v}</button>`).join('')}</div><p class="mute" id="hint">${HINT[mode]}</p><div id="saved"></div><div id="r"></div>`;
  const setMode = k => { store.set('match', k); const t = $('#q').value; if (q0) return t.trim() ? run(t) : route(); search().then(() => $('#q').value = t); };
  $('#how').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.k !== mode) setMode(b.dataset.k); };
  const run = t => { store.set('in', $('#in').value); const h = '#/search/' + encodeURIComponent(t.trim()); if (location.hash === h) route(); else location.hash = h; };
  const hide = complete($('#q'), async t => { const [S, N, C, C49, I] = await Promise.all([json('data/suggest.json'), nuc(), json('data/cfr/index.json'), json('data/cfr49/index.json'), json('data/docs/index.json')]);
    return searchFor({ S, N: N.nuclides, C, C49, I, E: EVENTS, P: PAGES, F: SEARCH_TOOLS }, t, $('#in').value, cased).map(x => ({ ...x, h: esc(x.t) })); }, x => { if (x.u) location.hash = x.u; else { $('#q').value = x.t; run(x.t); } });
  $('#f').onsubmit = e => { e.preventDefault(); hide(); $('#q').blur(); run($('#q').value); };
  $('#in').onchange = () => { store.set('in', $('#in').value); if (q0) route(); };
  if (!q0) { $('#saved').innerHTML = pinnedStrip(['10 CFR','49 CFR','Document','Toolbox','Isotope','Event','Transportation','Calculator']); return; }
  const tok = route.tok, r = $('#r'), where = $('#in').value, box = boxDocs(where), q = q0.toLowerCase().replace(/^§\s*/, ''); r.innerHTML = '<p class="mute">Searching…</p>';
  const N = await nuc(), hit = D.findNuclides(N.nuclides, q)[0], id = hit && hit.n.toLowerCase(), full = hit && hit.e.toLowerCase() + id.replace(/^[a-z]+/, ''), sq = q.replace(/[\s-]/g, '');
  const same = !!hit && [id, full, id.replace(/^([a-z]+)-(.+)$/, '$2$1')].some(x => x.replace(/-/g, '') === sq), alts = same && mode !== 'exact' && [full, id];   // Ir-192 also finds Iridium-192
  const rank = matcher(q, mode, alts);
  const snip = (t, i) => (i > 60 ? '…' : '') + esc(t.slice(Math.max(0, i - 60), i + 140)) + '…'; let total = 0, rested = performance.now();
  const rest = async () => { if (performance.now() - rested > 50) { await new Promise(f => setTimeout(f)); rested = performance.now(); } return tok === route.tok; };   // lets the screen update and taps through during a long search
  // A closed group is filled in when it is opened.
  const block = (h, hits) => { if (!hits.length) return; if (!total) r.textContent = ''; const open = total < 40, d = document.createElement('details'); total += hits.length; hits.sort((a, b) => b.s - a.s);
    const fill = () => { d.ontoggle = null; d.insertAdjacentHTML('beforeend', `<ul class="list">${hits.slice(0, 50).map(x => `<li><a class="hit" href="${x.u}"><strong>${esc(x.h)}</strong><small>${x.t}</small></a></li>`).join('')}</ul>${hits.length > 50 ? `<p class="mute">Showing the best 50 of ${hits.length}. Add a word to narrow it.</p>` : ''}`); };
    d.innerHTML = `<summary><strong>${h}</strong><span>${hits.length}</span></summary>`; if (open) { d.open = true; fill(); } else d.ontoggle = fill; r.append(d); };
  if (where === 'all') { const hits = []; for (const x of SEARCH_TOOLS) { const t = `${x.t} ${x.w}`, m = rank(t.toLowerCase()); if (m) hits.push({ s: m[1] + (m[0] < x.t.length ? 3 : 0), h: x.t, u: x.u, t: esc(x.w) }); } block('Calculators', hits); }
  if (where === 'all') block('Nuclear medicine dose', doseSearch(await json('data/dose.json'), q0).slice(0, 50).map((g, i) => ({ s: -i, h: `${g.n} ${g.a}`, u: '#/dose/' + encodeURIComponent(`${g.n} ${g.a}`), t: !g.c.length ? 'Link to the FDA label' : g.t || g.c.some(c => c.k) ? 'Effective dose and organ doses' : 'Effective dose' })));
  if (tok !== route.tok) return;
  if (where === 'all') { const hits = []; for (const e of EVENTS) { const t = eventText(e), m = rank(t.toLowerCase()); if (m) hits.push({ s: m[1] + (m[0] < e.t.length ? 3 : 0), h: e.t, u: '#/event/' + e.id, t: `${esc(e.w)}. ${snip(t, m[0])}` }); } block('Event reporting', hits); }
  if (where === 'all') { const hits = []; for (const e of PAGES) { const t = pageText(e), m = rank(t.toLowerCase()); if (m) hits.push({ s: m[1] + (m[0] < e.t.length ? 3 : 0), h: e.t, u: '#/transport/' + e.id, t: snip(t, m[0]) }); } block('Transportation', hits); }
  for (const [T, B] of Object.entries(CFR)) if (where === 'all' || where === B.url) for await (const [p, P] of ahead((await json(`data/${B.dir}/index.json`)).parts, p => `data/${B.dir}/part-${p.n}.json`)) { if (!await rest()) return; const hits = [];
    for (const s of P.sections) { s.text ||= plain(s); s.low ||= s.text.toLowerCase(); const m = rank(s.low); if (m) hits.push({ s: m[1] + (m[0] < s.head.length ? 3 : 0), h: s.head, u: `#/${B.url}/${p.n}/${encodeURIComponent(s.id)}/${encodeURIComponent(m[2] || q)}/${mode}`, t: snip(s.text, m[0]) }); }
    block(`${T} CFR Part ${p.n}`, hits); }
  if (where !== 'cfr' && where !== 'dot') for await (const [v, T] of ahead((await json('data/docs/index.json')).docs.filter(v => where === 'all' || where === v.type || box.has(v.id)), v => `data/docs/${v.id}.json`)) { if (!await rest()) return; T.low ||= T.pages.map(x => x.toLowerCase()); const hits = [];
    T.low.forEach((t, i) => { const m = rank(t); if (m) hits.push({ s: m[1], h: 'Page ' + (i + 1), u: `#/doc/${v.id}/${i + 1}`, t: snip(T.pages[i], m[0]) }); });
    block(`${esc(v.label)} ${esc(v.title)}${v.st ? `<small class="st">${esc(v.st)}</small>` : ''}`, hits); }
  if (!total) r.innerHTML = `<p>Nothing matches. Try fewer or different words${mode === 'part' ? '.' : ', or:'}</p>${mode === 'part' ? '' : `<button class="b full" id="wider">${mode === 'exact' ? 'Search for all the words' : 'Search for partial matches'}</button>`}`;
  if ($('#wider')) $('#wider').onclick = () => setMode(mode === 'exact' ? 'all' : 'part');
}
async function about() {
  const tk = route.tok; title('Sources', 1); const N = await nuc(), [credits, dcred] = await Promise.all(['DECAY', 'DOSE'].map(async k => (await fetch(`data/${k}-DATA-CREDITS.txt`)).text())); const S = await json('data/transport.json'); let c = {}, n = {}, d = {}; try { d = await json('data/cfr49/index.json'); c = await json('data/cfr/index.json'); n = await json('data/docs/index.json'); } catch {}
  if (tk !== route.tok) return; main.innerHTML = `<h2>Decay data</h2><div class="card text"><p>${esc(N.source)}. Calculations use these values. Versions 1.0 and 1.1 used ICRP Publication 107, so some half-lives and decay fractions differ. Check which half-life your procedures or source certificate use.</p>
  <p>This app is not affiliated with or endorsed by Brookhaven National Laboratory or the U.S. Department of Energy. Verify critical values against the primary sources.</p></div>
  <h2>Field calculators</h2><div class="card text"><p>Gamma exposure constants (Γ₂₀) and narrow-beam shielding estimates use ENDF/B-VIII.1 photon lines (≥ 20 keV) and NIST Standard Reference Database 126 X-ray mass attenuation and dry-air energy-absorption coefficients (Hubbell &amp; Seltzer). Wipe-test and MDA formulas follow NUREG-1556 Vol. 9 and Vol. 11 (Currie, C = 2.71) and NUREG-1757 Vol. 2 (MARSSIM, C = 3). Shielding estimates omit photon buildup; see NUREG-1556 Vol. 2 Table J-8 for published HVL examples.</p></div>
  <h2>Patient release</h2><div class="card text"><p>Thresholds, two-component I-131 biokinetic defaults, sample instructions, breastfeeding guidance (Table 3), and record triggers follow 10 CFR 35.75, 10 CFR 35.2075, and NRC Regulatory Guide 8.39, Rev. 1 (April 2020), using the guide's constants (34.6 and 0.693).</p></div>
  <h2>Nuclear medicine dose</h2><div class="card text"><p>Effective doses: Andersson and others, EJNMMI Physics 2014, corrected 2015. They use adult male and female computer phantoms and ICRP Publication 103 weighting factors.</p><p>Organ doses: NUREG/CR-6345, 1996. They use an older adult male phantom, so the two sets do not match exactly. Many tables assume the bladder is emptied every 4.8 hours.</p>
  <p>Doses by age for F-18 FDG, oral Tc-99m pertechnetate and oral I-131 iodide: Andersson and others, EJNMMI Physics 2025, calculated with IDAC-Dose 2.2 and ICRP reference models from newborn to adult. Its values for a 100-day-old infant are left out because they are identical to the newborn values.</p>
  <p>All other values are for a reference adult. Effective dose is for comparing procedures and for radiation protection, not for one person's risk, and it does not apply to treatment doses. Newer agents such as Lu-177 and Ga-68 DOTATATE or PSMA are not in these sources, so the app links to their FDA labels instead.</p><p>Published values that failed a check are left out, for example where they differ from the earlier published value by more than a factor of 2.</p></div>
  <h2>10 CFR</h2><div class="card text"><p>Text from the Electronic Code of Federal Regulations (ecfr.gov), current as of ${esc(c.date)}. The Part 20 Appendix B table pages are from the 2026 annual edition, and the limits typed on the isotope pages were checked against them row by row. Not updated automatically.</p></div><h2>NRC documents</h2><div class="card text"><p>NUREGs, inspection procedures, inspection manual chapters, management directives, regulatory guides, regulatory issue summaries, and the enforcement and allegation policies and manuals as published on nrc.gov, collected ${esc(n.date)}. Not updated automatically.</p></div>
  <h2>Transportation</h2><div class="card text"><p>49 CFR text from the Electronic Code of Federal Regulations, current as of ${esc(d.date)}. Only the sections that apply to radioactive material are stored, and the Hazardous Materials Table is cut to its Class 7 rows. A1, A2 and exempt values are read from 49 CFR 173 and match 10 CFR 71 Appendix A. Reportable quantities are from 40 CFR 302.4, current as of ${esc(S.epa)}. The update check covers 49 CFR but not 40 CFR.</p></div>
  <h2>Event reporting</h2><div class="card text"><p>Condensed from 10 CFR, with each section linked, and from 49 CFR 171.15, 171.16 and 173.443. Contact numbers are from Appendix D to Part 20. The Safety Hotline is from nrc.gov, checked December 29, 2026.</p></div>
  <p>Unofficial reference copies. Confirm against the current regulation and your license conditions before relying on them for compliance.</p><p class="mute">HP Field Reference 1.4</p><details><summary>Decay data credits</summary><pre>${esc(credits)}</pre></details><details><summary>Dose data credits</summary><pre>${esc(dcred)}</pre></details>`;
}

let cleanup = null; window.appReady = true;
const shade = () => document.body.classList.toggle('under', main.scrollTop > 4);   // the header is clear until something scrolls under it
// Hide the tab bar while the on-screen keyboard is open, so it does not cover the field being typed in.
const tall = {}; const fit = () => { const vv = window.visualViewport, h = vv && (!vv.scale || vv.scale < 1.05) ? vv.height : innerHeight, w = innerWidth; tall[w] = Math.max(tall[w] || 0, h); document.body.classList.toggle('kb', h < tall[w] - 150); };
fit(); addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit);
const TOP_TABS = new Set(['calculators','isotopes','cfr','dot','docs','search']);
async function route() {
  route.tok = Symbol(); const tok = route.tok; closeMenu(); cleanup?.(); cleanup = null; main.onscroll = shade; main.scrollTop = 0; shade();
  const dec = x => { try { return decodeURIComponent(x); } catch { return x; } };
  const [, a = 'calculators', b, c, d, e] = location.hash.split('/').map(dec);
  setPage(null, TOP_TABS.has(a));
  const tab = { calculators:'calculators', decay:'calculators', field:'calculators', release:'calculators', dose:'calculators', ship:'calculators', isotope:'isotopes', about:'docs', updates:'docs', offline:'docs', doc:'docs', toolbox:'docs', event:'events', dot:'cfr' }[a] || a; main.className = a === 'doc' ? 'doc' : ''; document.querySelectorAll('nav a').forEach(x => { const on = x.hash === '#/' + tab; x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  try { await ({ calculators: () => calculators(), decay: () => decay(b), field: () => b ? fieldTool(b, c) : calculators(), release: () => releasePage(b), saved: () => savedPage(), dose: () => dose(b), isotopes, isotope: () => isotope(b), cfr: () => c ? cfrSec(b, c, d, e) : b ? cfrPart(b) : cfr(), dot: () => c ? cfrSec(b, c, d, e, 49) : b ? cfrPart(b, 49) : cfr(49), transport: () => transport(b), ship: () => ship(b), docs, doc: () => docPage(b, +c), toolbox: () => toolbox(b), search: () => search(b), events, event: () => eventPage(b), contacts, offline: () => offlinePage(), updates: () => updatesPage(), about }[a] || (() => calculators()))(); }
  catch (e) {
    if (tok === route.tok) {
      if (ENV.isWeb && (!navigator.onLine || /failed to fetch|load failed|networkerror|missing file|could not load|importing a module|dynamically imported/i.test(e.message))) {
        main.innerHTML = '<div class="result warn"><strong>Not saved for offline use</strong><br>This page is not saved for offline use yet. Connect to the internet to open it, or download everything ahead of time in Offline storage.<br><a class="b on" href="#/offline">Open Offline storage</a></div>';
      } else {
        main.innerHTML = `<div class="result err">This could not be opened: ${esc(e.message)}</div>`;
      }
    }
    console.error(e);
  }
}
$('#back').onclick = () => { if (history.length > 1) history.back(); else location.hash = '#/calculators'; }; addEventListener('hashchange', route); route();
