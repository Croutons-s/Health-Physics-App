// usage: node tools/test_saved.mjs
import { MAX_BOOKMARKS, MAX_RECENTS, canonicalUrl, docKey, createSavedStore } from '../www/saved.js';

let bad = 0;
const ok = (name, cond, detail = '') => {
  if (!cond) bad++;
  console.log(cond ? 'ok' : 'FAIL', name, detail);
};

const mem = () => {
  const data = new Map();
  return {
    get(k, d) { return data.has(k) ? structuredClone(data.get(k)) : d; },
    set(k, v) { data.set(k, structuredClone(v)); },
  };
};

// canonicalUrl and docKey
ok('canonicalUrl strips CFR search query and mode', canonicalUrl('#/cfr/20/20.1301/dose/all') === '#/cfr/20/20.1301');
ok('canonicalUrl strips DOT search query and mode', canonicalUrl('#/dot/173/173.443/wipe/exact') === '#/dot/173/173.443');
ok('canonicalUrl keeps plain CFR section', canonicalUrl('#/cfr/35/35.75') === '#/cfr/35/35.75');
ok('canonicalUrl keeps PDF page route', canonicalUrl('#/doc/rg-8.39/8') === '#/doc/rg-8.39/8');
ok('docKey collapses PDF pages to doc root', docKey('#/doc/rg-8.39/8') === '#/doc/rg-8.39' && docKey('#/doc/rg-8.39/11') === '#/doc/rg-8.39');
ok('docKey keeps non-doc URLs distinct', docKey('#/cfr/20/20.1301') === '#/cfr/20/20.1301');

// Bookmarks CRUD, canonical deduplication, reordering, cap
const s = createSavedStore(mem());
ok('starts empty', s.getBookmarks().length === 0 && s.getRecents().length === 0);

const r1 = s.toggleBookmark({ u: '#/cfr/20/20.1301/limit/all', t: '§ 20.1301', k: '10 CFR', s: 'Dose limits' });
ok('toggle adds canonical bookmark', r1.saved === true && s.isBookmarked('#/cfr/20/20.1301') && s.getBookmarks()[0].u === '#/cfr/20/20.1301');
s.toggleBookmark({ u: '#/doc/rg-8.39/8', t: 'RG 8.39', k: 'Document', s: 'p. 8' });
s.toggleBookmark({ u: '#/doc/rg-8.39/11', t: 'RG 8.39', k: 'Document', s: 'p. 11' });
ok('PDF page bookmarks stay distinct', s.getBookmarks().length === 3 && s.isBookmarked('#/doc/rg-8.39/8') && s.isBookmarked('#/doc/rg-8.39/11'));

// Ordering: newest inserted is index 0: [p.11, p.8, § 20.1301]
s.moveBookmark('#/doc/rg-8.39/11', -1);
ok('moveBookmark up at top is no-op', s.getBookmarks()[0].u === '#/doc/rg-8.39/11');
s.moveBookmark('#/cfr/20/20.1301', 1);
ok('moveBookmark down at bottom is no-op', s.getBookmarks()[2].u === '#/cfr/20/20.1301');
s.moveBookmark('#/cfr/20/20.1301', -1);
ok('moveBookmark swaps upward', s.getBookmarks()[1].u === '#/cfr/20/20.1301' && s.getBookmarks()[2].u === '#/doc/rg-8.39/8');

// bookmarksFor filtering
ok('bookmarksFor filters by kind', s.bookmarksFor(['Document']).length === 2 && s.bookmarksFor(['10 CFR']).length === 1 && s.bookmarksFor(['Isotope']).length === 0);

// Remove and toggle off
s.removeBookmark('#/doc/rg-8.39/8');
ok('removeBookmark deletes item', s.getBookmarks().length === 2 && !s.isBookmarked('#/doc/rg-8.39/8'));
const rOff = s.toggleBookmark({ u: '#/cfr/20/20.1301/other/exact', t: '§ 20.1301', k: '10 CFR' });
ok('toggle off matches canonical URL', rOff.saved === false && !s.isBookmarked('#/cfr/20/20.1301'));

// Cap at MAX_BOOKMARKS
const sBmCap = createSavedStore(mem());
for (let i = 0; i < MAX_BOOKMARKS + 10; i++) sBmCap.toggleBookmark({ u: `#/isotope/X-${i}`, t: `X-${i}`, k: 'Isotope' });
ok('bookmarks capped at MAX_BOOKMARKS', sBmCap.getBookmarks().length === MAX_BOOKMARKS && sBmCap.getBookmarks()[0].u === `#/isotope/X-${MAX_BOOKMARKS + 9}`);

// Recents: PDF deduplication, ordering, cap, clearRecents
const sr = createSavedStore(mem());
sr.recordRecent({ u: '#/doc/rg-8.39/8', t: 'RG 8.39', k: 'Document', s: 'p. 8', at: 1 });
sr.recordRecent({ u: '#/cfr/20/20.1301/x/all', t: '§ 20.1301', k: '10 CFR', s: 'Dose', at: 2 });
sr.recordRecent({ u: '#/doc/rg-8.39/11', t: 'RG 8.39', k: 'Document', s: 'p. 11', at: 3 });
const recs = sr.getRecents();
ok('PDF recents deduplicate and newest moves first', recs.length === 2 && recs[0].u === '#/doc/rg-8.39/11' && recs[1].u === '#/cfr/20/20.1301');

for (let i = 0; i < MAX_RECENTS + 12; i++) sr.recordRecent({ u: `#/isotope/N-${i}`, t: `N-${i}`, k: 'Isotope', at: 10 + i });
ok('recents capped at MAX_RECENTS', sr.getRecents().length === MAX_RECENTS && sr.getRecents()[0].u === `#/isotope/N-${MAX_RECENTS + 11}`);

sr.clearRecents();
ok('clearRecents empties list', sr.getRecents().length === 0);

console.log(bad ? `FAILURES ${bad}` : 'ALL PASS');
process.exit(bad ? 1 : 0);
