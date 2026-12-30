// Records what the NRC pages list today as the baseline for the app's update check. Run after docs.py and cfr.py.
// usage: node watch.mjs DATA_DIR [cfr49]
import fs from 'fs'; import { parse } from '../www/check.js';
const D = process.argv[2], I = JSON.parse(fs.readFileSync(D + '/docs/index.json')), C = JSON.parse(fs.readFileSync(D + '/cfr/index.json')), B = 'https://www.nrc.gov/regulations-legislation/', P = B + 'nureg-series-publications/publications-prepared-by-nrc-staff/';
// 49 CFR is stored in part, so the check also needs to know which sections
const cfr49 = () => { const I = JSON.parse(fs.readFileSync(D + '/cfr49/index.json')), parts = I.parts.map(p => p.n); return { date: I.date, parts, ids: parts.flatMap(n => JSON.parse(fs.readFileSync(`${D}/cfr49/part-${n}.json`)).sections.map(s => s.id)).filter(x => x !== 'Authority') }; };
if (process.argv[3] === 'cfr49') { const f = D + '/docs/watch.json', W = JSON.parse(fs.readFileSync(f)); W.cfr49 = cfr49(); fs.writeFileSync(f, JSON.stringify({ cfr: W.cfr, cfr49: W.cfr49, sources: W.sources })); console.log(W.cfr49.ids.length, 'sections of 49 CFR watched'); process.exit(); }   // after cfr49.py alone, without the network
const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return r.text(); }, by = Object.fromEntries(I.docs.map(d => [d.id, d])), nm = i => by[i].label;
const T = (name, url, type, key) => { const L = I.docs.filter(d => d.type === type); return { kind: 'table', name, url, rows: Object.fromEntries(L.map(d => [key(d), d.id])), names: Object.fromEntries(L.map(d => [d.id, d.label])) }; };
const S = [T('Inspection procedures', B + 'inspection-manual/inspection-procedures', 'IP', d => 'IP|' + d.label.slice(3)), T('Inspection manual chapters', B + 'inspection-manual/inspection-manual-chapters', 'IMC', d => 'IMC|' + d.label.slice(4)),
  T('Regulatory guides', B + 'regulatory-guides-by-division/division-8---occupational-health/regulatory-guides-821---840', 'RG', d => '#' + d.label.match(/\d+\.\d+/)[0])];
const V = 'consolidated-guidance-about-materials-licenses-nureg-1556', W = 'consolidated-decommissioning-guidance-nureg-1757';
for (let i = 1; i <= 22; i++) S.push({ kind: 'page', id: 'v' + i, name: nm('v' + i), url: `${P}${V}/v${i}` });
for (let i = 1; i <= 3; i++) S.push({ kind: 'page', id: 'nureg-1757-v' + i, name: nm('nureg-1757-v' + i), url: `${P}${W}/v${i}` });
S.push({ kind: 'first', id: 'enforcement-policy', name: nm('enforcement-policy'), url: 'https://www.nrc.gov/about-nrc/regulatory/enforcement/enforce-pol' });   // lists the current policy first, then its history
const E = 'https://www.nrc.gov/regulations-legislation/how-we-regulate/', after = (id, url, text) => S.push({ kind: 'after', id, name: nm(id), url, text });
after('enforcement-manual', E + 'enforcement/guidance', 'the NRC issued Revision'); after('enforcement-manual-appendix-c', E + 'enforcement/guidance', 'Appendix C: Standard'); after('enforcement-manual-appendix-e', E + 'enforcement/guidance', 'Appendix E: Examples'); after('allegation-manual', E + 'allegations', 'Management of Allegations');
S.push({ kind: 'index', name: 'Enforcement Manual', what: 'A new change notice is listed', pattern: '/enf-man/((?:cn|revision)[\\w-]+)"', url: E + 'enforcement/guidance/change-notice-index' });
S.push(T('Management directives', 'https://www.nrc.gov/documents-reports/document-collections/management-directives/volume-8', 'MD', d => '=' + d.label.slice(3)));
for (const n of ['0240', '0313']) S.push({ kind: 'page', id: 'nureg-br-' + n, name: nm('nureg-br-' + n), url: `${B}nureg-series-publications/brochures-prepared-by-nrc-staff/br${n}` });
S.push({ kind: 'page', id: 'nureg-cr-6345', name: nm('nureg-cr-6345'), url: `${B}nureg-series-publications/publications-prepared-by-nrc-contractors/cr6345` });
const RIS = 'https://www.nrc.gov/documents-reports/generic-communications/regulatory-issue-summaries', yr = I.date.slice(0, 4);   // the year page is the one the library was collected in; a new year is reported by the first source
S.push({ kind: 'index', name: 'RIS', what: 'The # list has started', pattern: '/regulatory-issue-summaries/(20\\d\\d)"', url: RIS }, { kind: 'index', name: 'RIS', what: 'RIS # is listed', pattern: `RIS-(${yr.slice(2)}-\\d+)`, url: `${RIS}/${yr}` },
  { kind: 'index', name: 'Enforcement guidance memoranda', what: 'The NRC changed its list (#)', pattern: '/docs/ML\\w+/(ML\\w+)\\.pdf', url: E + 'enforcement/guidance/appendix-a' });
S.push({ kind: 'page', id: 'form-3', name: nm('form-3'), url: 'https://www.nrc.gov/documents-reports/forms-nrc/nrc-form-3---notice-to-employees' });
S.push({ kind: 'page', id: 'nureg-2155', name: nm('nureg-2155'), url: P + 'nureg-2155/r2' }, { kind: 'index', name: 'NUREG-2155', what: 'Revision # is listed', pattern: '/nureg-2155/(r\\d+)"', url: P + 'nureg-2155' },
  { kind: 'index', name: 'NUREG-1556', what: 'Volume # is listed', pattern: '/' + V + '/(v\\d+)"', url: P + V }, { kind: 'index', name: 'NUREG-1757', what: 'Volume # is listed', pattern: '/' + W + '/(v\\d+)"', url: P + W });
const q = S.slice(); await Promise.all([1, 2, 3].map(async () => { for (let s; (s = q.shift());) s.known = parse(s, await get(s.url)); }));
for (const s of S) for (const [k, v] of Object.entries(s.known)) { if (!v.length) throw Error('nothing found on ' + s.url); if (k !== 'index' && !v.includes(by[k].ml)) throw Error(`${k}: bundled ${by[k].ml} is not what the NRC lists: ${v}`); }
const have = new Set(S.flatMap(s => Object.keys(s.known))), miss = I.docs.filter(d => !have.has(d.id)).map(d => d.id); console.log('not covered on their own (a supplement shares its volume page):', miss);
fs.writeFileSync(D + '/docs/watch.json', JSON.stringify({ cfr: { date: C.date, parts: C.parts.map(p => p.n) }, cfr49: cfr49(), sources: S })); console.log(S.length, 'pages watched;', have.size - 1, 'documents');
