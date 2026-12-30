// Bookmarks and recents state helpers. No DOM access, so it can be tested in Node.
export const MAX_BOOKMARKS = 100;
export const MAX_RECENTS = 25;

// Strip search-highlight query/mode segments from CFR section URLs so the same section isn't duplicated.
export function canonicalUrl(hash) {
  const s = String(hash || '');
  const parts = s.split('/');
  if ((parts[1] === 'cfr' || parts[1] === 'dot') && parts.length > 4) return parts.slice(0, 4).join('/');
  return s;
}

// Collapse PDF page routes (#/doc/<id>/<page>) to #/doc/<id> when deduplicating recents.
export function docKey(hash) {
  const u = canonicalUrl(hash);
  const parts = u.split('/');
  if (parts[1] === 'doc' && parts[2]) return `#/doc/${parts[2]}`;
  return u;
}

export function createSavedStore(storage) {
  const read = key => {
    const v = storage.get(key, []);
    return Array.isArray(v) ? v : [];
  };
  const write = (key, list) => storage.set(key, list);

  const getBookmarks = () => read('bookmarks');
  const isBookmarked = u => {
    const c = canonicalUrl(u);
    return getBookmarks().some(x => canonicalUrl(x.u) === c);
  };

  const toggleBookmark = ({ u, t, k, s = '' }) => {
    const c = canonicalUrl(u), list = getBookmarks();
    const i = list.findIndex(x => canonicalUrl(x.u) === c);
    if (i >= 0) {
      list.splice(i, 1);
      write('bookmarks', list);
      return { saved: false, list };
    }
    list.unshift({ u: c, t, k, s, at: Date.now() });
    const trimmed = list.slice(0, MAX_BOOKMARKS);
    write('bookmarks', trimmed);
    return { saved: true, list: trimmed };
  };

  const removeBookmark = u => {
    const c = canonicalUrl(u);
    const next = getBookmarks().filter(x => canonicalUrl(x.u) !== c);
    write('bookmarks', next);
    return next;
  };

  const moveBookmark = (u, dir) => {
    const c = canonicalUrl(u), list = getBookmarks();
    const i = list.findIndex(x => canonicalUrl(x.u) === c);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return list;
    [list[i], list[j]] = [list[j], list[i]];
    write('bookmarks', list);
    return list;
  };

  const getRecents = () => read('recents');
  const recordRecent = ({ u, t, k, s = '', at = Date.now() }) => {
    const c = canonicalUrl(u), dk = docKey(c);
    const list = getRecents().filter(x => docKey(x.u) !== dk);
    list.unshift({ u: c, t, k, s, at });
    const trimmed = list.slice(0, MAX_RECENTS);
    write('recents', trimmed);
    return trimmed;
  };

  const clearRecents = () => {
    write('recents', []);
    return [];
  };

  const bookmarksFor = kinds => {
    const allow = new Set(kinds);
    return getBookmarks().filter(x => allow.has(x.k));
  };

  return { getBookmarks, isBookmarked, toggleBookmark, removeBookmark, moveBookmark, getRecents, recordRecent, clearRecents, bookmarksFor };
}
