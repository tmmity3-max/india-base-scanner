/* SEPA BREAKOUT SETUP layout: the trend background (daily charts) and Minervini's Trend Template. Pure functions, no DOM.
 *  trendZones(): the chart background. Over the next 20 days green beat the Nifty 500 by 0.86 % on average, yellow
 *       by -0.02 %, red by -0.20 %, with about 7 colour changes a year (close against EMA 50 / 200 alone: 0.55 %, 20).
 * The BUY / PULLBACK / IPO BREAKOUT / EXIT marks were removed on 24 Dec 2026 (last in commit 3adfa56a). */
(function (root) {
  'use strict';

  const nul = (n) => new Array(n).fill(null);
  function ma(x, len, alpha, skip) {     // EMA seeded with the simple average of the first `len` values
    const out = nul(x.length);
    let s = 0, k = 0, e = null;
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (v == null) { if (e !== null) out[i] = e; continue; }
      if (e === null) { s += v; if (++k === len) { e = s / len; out[i] = e; } continue; }
      e = alpha * v + (1 - alpha) * e; out[i] = e;
    }
    return out;
  }
  const ema = (x, n) => ma(x, n, 2 / (n + 1));
  function sma(x, n) {
    const out = nul(x.length);
    let s = 0, k = 0;
    for (let i = 0; i < x.length; i++) {
      if (x[i] != null) { s += x[i]; k++; }
      if (i >= n && x[i - n] != null) { s -= x[i - n]; k--; }
      if (i >= n - 1 && k === n) out[i] = s / n;
    }
    return out;
  }
  const wPerf = (x, i) => {                // weighted 12-month return in %, latest quarter twice
    if (i < 252) return null;
    const a = x[i], q = [x[i - 63], x[i - 126], x[i - 189], x[i - 252]];
    if (!a || q.some((v) => !v)) return null;
    return (2 * (a / q[0] - 1) + (a / q[1] - 1) + (a / q[2] - 1) + (a / q[3] - 1)) / 5 * 100;
  };

  /** Trend per bar: g = close > EMA 50 > EMA 200 with SMA 200 rising, r = close < EMA 200 without a rising trend
   *  behind it, y = in between, null = not enough history. */
  function trendOf(c) {
    const e50 = ema(c, 50), e200 = ema(c, 200), s200 = sma(c, 200);
    return c.map((x, i) => {
      if (i < 222) return null;
      const up = s200[i] > s200[i - 20];
      if (x > e50[i] && e50[i] > e200[i] && up) return 'g';
      return x < e200[i] && !(up && e50[i] > e200[i]) ? 'r' : 'y';
    });
  }
  /**
   * Background colours (daily charts). Green also needs an RS score above 0 and the benchmark above its 200-day
   * average (else yellow); a new colour counts after 3 closes in a row. Without a benchmark: the trend alone.
   * @param data {c} daily candles   @param rsv RS line (stock / Nifty 500 x 100)
   */
  function trendZones(data, rsv) {
    const { c } = data, raw = trendOf(c);
    let a = raw;
    if (rsv) {
      const bc = c.map((x, i) => (rsv[i] ? x / rsv[i] * 100 : null)), b200 = sma(bc, 200);
      a = raw.map((z, i) => {
        const s = wPerf(c, i), b = wPerf(bc, i);
        if (z == null || s == null || b == null || b200[i] == null) return null;
        return z === 'g' && !(s > b && bc[i] > b200[i]) ? 'y' : z;
      });
    }
    let cur = null, cand = null, k = 0;
    return a.map((z) => {
      if (z == null) return null;
      if (cur == null || z === cur) { cur = z; cand = null; k = 0; return cur; }
      k = z === cand ? k + 1 : 1; cand = z;
      if (k >= 3) { cur = z; cand = null; k = 0; }
      return cur;
    });
  }
  /**
   * Minervini's Trend Template (the 8 SEPA stage-2 rules) per bar. Rule 8 asks for an IBD RS rating >= 70; a single
   * chart cannot rank the whole market, so it uses the RS score (weighted 12-month return minus the benchmark's):
   * across the Nifty 500, 2009-2026, a rating of 70 sat at an RS score of about +17 (80: +28, 90: +50).
   * @param data {c, h, l} candles, oldest first
   * @param rsv  optional RS line (stock / benchmark x 100)
   * @param interval '1d' | '1wk'
   * @returns {ok: [8 arrays of true / false / null], pass: count per bar, v: values per bar, labels}
   */
  const TT_RS = 17;
  function trendTemplate(data, rsv, interval = '1d') {
    const wk = interval === '1wk', { c, h, l } = data, n = c.length;
    const P = wk ? { a: 10, b: 30, d: 40, up: 4, yr: 52, q: [13, 26, 39, 52] } : { a: 50, b: 150, d: 200, up: 21, yr: 252, q: [63, 126, 189, 252] };
    const s50 = sma(c, P.a), s150 = sma(c, P.b), s200 = sma(c, P.d);
    const bc = rsv ? c.map((x, i) => (rsv[i] ? x / rsv[i] * 100 : null)) : null;
    const wp = (x, i) => {
      if (i < P.q[3]) return null;
      const a = x[i], q = P.q.map((k) => x[i - k]);
      if (!a || q.some((v) => !v)) return null;
      return (2 * (a / q[0] - 1) + (a / q[1] - 1) + (a / q[2] - 1) + (a / q[3] - 1)) / 5 * 100;
    };
    const ok = Array.from({ length: 8 }, () => nul(n)), pass = nul(n), v = nul(n);
    const pct = (a, b) => (a / b - 1) * 100;
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i < n; i++) {
      if (i >= P.yr) { hi = -Infinity; lo = Infinity; for (let k = i - P.yr + 1; k <= i; k++) { if (h[k] > hi) hi = h[k]; if (l[k] < lo) lo = l[k]; } }
      if (s200[i] == null || s200[i - P.up] == null || i < P.yr) continue;
      const sp = wp(c, i), bp = bc ? wp(bc, i) : null, rs = sp != null && bp != null ? sp - bp : null;
      const r = [c[i] > s150[i] && c[i] > s200[i], s150[i] > s200[i], s200[i] > s200[i - P.up], s50[i] > s150[i] && s50[i] > s200[i],
        c[i] > s50[i], c[i] >= 1.25 * lo, c[i] >= 0.75 * hi, rs == null ? null : rs >= TT_RS];
      r.forEach((x, k) => { ok[k][i] = x; });
      pass[i] = r.filter((x) => x === true).length;
      v[i] = [pct(c[i], s150[i]), pct(c[i], s200[i]), pct(s150[i], s200[i]), pct(s200[i], s200[i - P.up]), pct(s50[i], s150[i]),
        pct(s50[i], s200[i]), pct(c[i], s50[i]), pct(c[i], lo), pct(c[i], hi), rs];
    }
    const m = wk ? ['10W', '30W', '40W', '1 month'] : ['50', '150', '200', '1 month'];
    const labels = [`Price > SMA ${m[1]} & ${m[2]}`, `SMA ${m[1]} > SMA ${m[2]}`, `SMA ${m[2]} rising (${m[3]})`, `SMA ${m[0]} > SMA ${m[1]} & ${m[2]}`,
      `Price > SMA ${m[0]}`, '≥ 25% above 52W low', 'Within 25% of 52W high', `RS score ≥ +${TT_RS} (≈ RS 70)`];
    return { ok, pass, v, labels, rsMin: TT_RS };
  }

  const api = { trendTemplate, trendZones };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BreakoutSignals = api;
})(typeof window !== 'undefined' ? window : globalThis);
