// Small shims so the PDF viewer also runs on phones with an older Android System WebView.
(function () {
  function def(o, k, f) { if (o && !o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }); }
  function at(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; }
  [Array.prototype, String.prototype, Object.getPrototypeOf(Int8Array.prototype)].forEach(function (p) { def(p, 'at', at); });
  def(Element.prototype, 'replaceChildren', function () { this.textContent = ''; this.append.apply(this, arguments); });
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  def(String.prototype, 'replaceAll', function (a, b) { return a instanceof RegExp ? this.replace(a, b) : this.split(a).join(typeof b === 'function' ? b(a) : b); });
  def(Promise, 'withResolvers', function () { var r = {}; r.promise = new Promise(function (a, b) { r.resolve = a; r.reject = b; }); return r; });
  def(Promise, 'any', function (l) { return new Promise(function (a, b) { var n = l.length; l.forEach(function (p) { Promise.resolve(p).then(a, function (e) { if (!--n) b(e); }); }); }); });
  if (!window.structuredClone) window.structuredClone = function c(v) {
    if (v === null || typeof v !== 'object') return v;
    if (ArrayBuffer.isView(v)) return v.slice ? v.slice() : v; if (v instanceof ArrayBuffer) return v.slice(0); if (v instanceof Date) return new Date(v);
    if (v instanceof Map) return new Map(Array.from(v, function (e) { return [c(e[0]), c(e[1])]; })); if (v instanceof Set) return new Set(Array.from(v, c));
    if (Array.isArray(v)) return v.map(c); var o = {}; Object.keys(v).forEach(function (k) { o[k] = c(v[k]); }); return o; };
  if (window.AbortSignal && !AbortSignal.any) AbortSignal.any = function (l) { var c = new AbortController(); l.forEach(function (s) { if (s.aborted) c.abort(); else s.addEventListener('abort', function () { c.abort(); }); }); return c.signal; };
})();
