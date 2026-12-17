/* Rebuild — barcode reader for food packs (EAN-13, UPC-A and EAN-8)
 * Safari on iPhone has no built-in barcode reader for web pages, so this reads camera frames itself:
 * it scans lines across the picture, turns each into black and white runs, and matches the runs against
 * the EAN digit patterns. Only codes whose check digit is right are returned.
 * Pure functions, so they run in the browser and in tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Barcode = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Widths in modules of the "L" digit patterns (space, bar, space, bar). "G" patterns are these reversed,
  // and right-hand "R" patterns have the same widths as L, starting with a bar.
  const L = [[3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2], [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2]];
  const G = L.map(p => p.slice().reverse());
  // Which left-hand digits use G tells you the first digit of an EAN-13.
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLG', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function checkDigitOk(d) {
    let sum = 0;
    for (let i = d.length - 2, w = 3; i >= 0; i--, w = 4 - w) sum += +d[i] * w;
    return (10 - sum % 10) % 10 === +d[d.length - 1];
  }

  /* ------------------------------------------------------------ one line */
  // Light-or-dark for each pixel of a line, from a threshold that follows the local contrast.
  function binarise(lum, div) {
    const n = lum.length, s = lum;
    let gmin = 255, gmax = 0;
    for (let i = 0; i < n; i++) { if (s[i] < gmin) gmin = s[i]; if (s[i] > gmax) gmax = s[i]; }
    if (gmax - gmin < 24) return null;
    const gmid = (gmin + gmax) / 2, w = Math.max(4, Math.round(n / (div || 14))), out = new Uint8Array(n);
    // Sliding min and max over the window.
    for (let i = 0; i < n; i++) {
      let lo = 255, hi = 0;
      const a = Math.max(0, i - w), b = Math.min(n - 1, i + w);
      for (let j = a; j <= b; j++) { const v = s[j]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const t = hi - lo > (gmax - gmin) * 0.25 ? (lo + hi) / 2 : gmid;
      out[i] = s[i] < t ? 1 : 0;   // 1 = bar
    }
    return out;
  }
  // Run lengths, always starting with a light run (which may be 0 long).
  function runsOf(bits) {
    const runs = [];
    let cur = 0, len = 0;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === cur) len++;
      else { runs.push(len); cur = bits[i]; len = 1; }
    }
    runs.push(len);
    return runs;
  }

  function matchDigit(r, i, unit, tables) {
    let best = -1, bestSet = 0, bestErr = Infinity;
    const w = r[i] + r[i + 1] + r[i + 2] + r[i + 3];
    if (w < unit * 5 || w > unit * 9.5) return null;
    const u = w / 7;
    for (let t = 0; t < tables.length; t++) {
      for (let d = 0; d < 10; d++) {
        const p = tables[t][d];
        let err = 0;
        for (let k = 0; k < 4; k++) err += Math.abs(r[i + k] / u - p[k]);
        if (err < bestErr) { bestErr = err; best = d; bestSet = t; }
      }
    }
    return bestErr <= 1.5 ? { d: best, g: bestSet === 1 } : null;
  }
  const guard = (r, i, n, unit) => { for (let k = 0; k < n; k++) if (r[i + k] < unit * 0.35 || r[i + k] > unit * 2.4) return false; return true; };

  // b is the index of the first bar of the start guard.
  function tryEAN13(r, b) {
    if (b + 58 >= r.length) return null;
    const unit = (r[b] + r[b + 1] + r[b + 2]) / 3;
    if (!guard(r, b, 3, unit) || r[b - 1] < unit * 2.5) return null;
    let digits = '', parity = '';
    for (let j = 0; j < 6; j++) {
      const m = matchDigit(r, b + 3 + j * 4, unit, [L, G]); if (!m) return null;
      digits += m.d; parity += m.g ? 'G' : 'L';
    }
    if (!guard(r, b + 27, 5, unit)) return null;
    for (let j = 0; j < 6; j++) {
      const m = matchDigit(r, b + 32 + j * 4, unit, [L]); if (!m) return null;
      digits += m.d;
    }
    if (!guard(r, b + 56, 3, unit)) return null;
    if (b + 59 < r.length && r[b + 59] < unit * 2.5) return null;
    const first = PARITY.indexOf(parity);
    if (first < 0) return null;
    const code = first + digits;
    return checkDigitOk(code) ? code : null;
  }
  function tryEAN8(r, b) {
    if (b + 42 >= r.length) return null;
    const unit = (r[b] + r[b + 1] + r[b + 2]) / 3;
    if (!guard(r, b, 3, unit) || r[b - 1] < unit * 2.5) return null;
    let digits = '';
    for (let j = 0; j < 4; j++) { const m = matchDigit(r, b + 3 + j * 4, unit, [L]); if (!m) return null; digits += m.d; }
    if (!guard(r, b + 19, 5, unit)) return null;
    for (let j = 0; j < 4; j++) { const m = matchDigit(r, b + 24 + j * 4, unit, [L]); if (!m) return null; digits += m.d; }
    if (!guard(r, b + 40, 3, unit)) return null;
    if (b + 43 < r.length && r[b + 43] < unit * 2.5) return null;
    return checkDigitOk(digits) ? digits : null;
  }
  function decodeRuns(r) {
    for (let b = 1; b < r.length; b += 2) {
      const c = tryEAN13(r, b) || tryEAN8(r, b);
      if (c) return c;
    }
    return null;
  }
  // lum: brightness 0–255 along one line. Reads it both ways round.
  function decodeLine(lum) {
    // A wide window copes with uneven light; a narrow one with blur that flattens thin bars.
    for (const div of [14, 60]) {
      const bits = binarise(lum, div); if (!bits) return null;
      const c = decodeRuns(runsOf(bits)) || decodeRuns(runsOf(bits.slice().reverse()));
      if (c) return c;
    }
    return null;
  }

  /* ------------------------------------------------------------ a picture */
  // data: RGBA bytes (ImageData.data). Scans rows around the middle, and columns when asked.
  // Returns { code, votes } for the code read on most lines, or null.
  function decodeImage(data, width, height, opts) {
    opts = opts || {};
    const votes = {};
    const lines = opts.lines || 15;
    const lumAt = i => (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    const tally = c => { if (c) votes[c] = (votes[c] || 0) + 1; };
    for (let k = 0; k < lines; k++) {
      // 0.5, 0.45, 0.55, 0.4, 0.6, ... of the height
      const f = 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (0.8 / lines);
      const y = Math.min(height - 2, Math.max(1, Math.round(f * height)));
      const row = new Float32Array(width);
      for (let x = 0; x < width; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) s += lumAt(((y + dy) * width + x) * 4);
        row[x] = s / 3;
      }
      tally(decodeLine(row));
    }
    if (opts.columns) {
      for (let k = 0; k < lines; k++) {
        const f = 0.5 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (0.8 / lines);
        const x = Math.min(width - 2, Math.max(1, Math.round(f * width)));
        const col = new Float32Array(height);
        for (let y = 0; y < height; y++) {
          let s = 0;
          for (let dx = -1; dx <= 1; dx++) s += lumAt((y * width + x + dx) * 4);
          col[y] = s / 3;
        }
        tally(decodeLine(col));
      }
    }
    let best = null;
    Object.keys(votes).forEach(c => { if (!best || votes[c] > best.votes) best = { code: c, votes: votes[c] }; });
    return best;
  }

  /* ------------------------------------------------------------ for tests */
  // The bars of a code as a string of 1s (bar) and 0s (space), without quiet zones.
  function encode(code) {
    const mod = p => p.map((w, i) => String(i % 2).repeat(w)).join('');            // starts with a space
    const inv = s => s.replace(/./g, c => c === '1' ? '0' : '1');
    if (code.length === 8) {
      let s = '101';
      for (let i = 0; i < 4; i++) s += mod(L[+code[i]]);
      s += '01010';
      for (let i = 4; i < 8; i++) s += inv(mod(L[+code[i]]));
      return s + '101';
    }
    const par = PARITY[+code[0]];
    let s = '101';
    for (let i = 1; i < 7; i++) s += mod((par[i - 1] === 'G' ? G : L)[+code[i]]);
    s += '01010';
    for (let i = 7; i < 13; i++) s += inv(mod(L[+code[i]]));
    return s + '101';
  }

  return { decodeLine, decodeImage, encode, checkDigitOk, binarise, runsOf };
});
