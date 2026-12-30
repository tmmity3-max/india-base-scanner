/* Drawings follow splits, bonuses and demergers (from TradeSync).
 *
 * The candles are always fully adjusted, so after a 1-to-20 split every old candle is divided by 20 while a
 * saved drawing still holds the price it was drawn at. Each drawing therefore remembers the scale it was drawn
 * on:  k: {w: Monday of a finished week, c: that week's close}.  When the same week later shows another close,
 * the drawing's prices are multiplied by the ratio. This follows demerger scaling too.
 * Drawings without a k (made on the small chart) are tried against NSE's split dates and ratios instead.
 */
(function (root) {
  "use strict";
  const MIN = 0.02;                                   // a smaller change is a data correction, not a split
  const monday = (d) => { const t = Date.parse(d + "T00:00:00Z"), wd = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - wd * 864e5).toISOString().slice(0, 10); };
  const round = (p) => (Math.abs(p) >= 100 ? Math.round(p * 100) / 100 : +p.toPrecision(6));

  /** closes per week, and the last finished week as a reference */
  function weeks(dates, closes) {
    const m = new Map();
    for (let i = 0; i < dates.length; i++) if (closes[i] > 0) m.set(monday(dates[i]), closes[i]);
    const ks = [...m.keys()], w = ks[ks.length - 2];
    return { m, ref: w ? { w, c: m.get(w) } : null };
  }
  /** events = [[ex-date, factor], ...] -> [[ex-date, product of this factor and every later one], ...] */
  function cumulative(events) {
    let f = 1;
    return events.slice().sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([d, x]) => [d, (f *= x)]);
  }
  /** the ratio for a drawing with a reference week (1 = nothing to do) */
  function ratio(k, W, events) {
    const c = W.m.get(k.w);
    if (!(c > 0) || !(k.c > 0)) return 1;
    const f = c / k.c;
    if (Math.abs(f - 1) <= MIN) return 1;
    // NSE's exact ratio when it is that split, so every device gets the same prices
    const known = cumulative(events || []).map((e) => e[1]).concat((events || []).map((e) => e[1]));
    const hit = known.find((x) => Math.abs(f / x - 1) < 0.005);
    return hit || f;
  }
  /** the ratio for an older drawing without a reference */
  function guess(it, dates, closes, events) {
    const pts = it.pts.filter((a) => a && a.d && a.p > 0), last = dates[dates.length - 1];
    if (!pts.length) return 1;
    const closeAt = (d) => {
      let lo = 0, hi = dates.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (dates[m] <= d) lo = m + 1; else hi = m; }
      return closes[Math.max(0, lo - 1)];
    };
    const miss = (f) => pts.reduce((s, a) => s + Math.abs(Math.log((a.p * f) / closeAt(a.d))), 0);
    // by week: a weekly bar is dated its Monday, before an ex-date in the same week
    let best = 1, off = miss(1);
    for (const [ex, f] of cumulative(events.filter((e) => monday(e[0]) <= monday(last)))) {
      if (f > 0.67 && f < 1.5) continue;              // too close to a normal distance from the price to tell
      if (pts.some((a) => a.d >= ex)) continue;       // on a bar from after the split: drawn after it
      const m = miss(f);
      if (m < off) { best = f; off = m; }
    }
    return best;
  }
  /** Bring drawings to the scale of these candles, in place. events: the stock's list, or null when it could not be
   *  loaded (older drawings are then left alone). Returns {moved: how many, changed: whether to save}. */
  function fit(items, dates, closes, events) {
    const out = { moved: 0, changed: false };
    if (!items.length || !dates || !closes || dates.length < 10) return out;
    const W = weeks(dates, closes);
    if (!W.ref) return out;
    for (const it of items) {
      if (!it || !Array.isArray(it.pts) || (it.pane && it.pane !== "price")) continue;
      if (!it.k && !events) continue;
      const f = it.k ? ratio(it.k, W, events) : guess(it, dates, closes, events);
      if (f !== 1) {
        for (const a of it.pts) if (a && a.p > 0) a.p = round(a.p * f);
        out.moved++;
      }
      if (f !== 1 || !it.k) { it.k = { w: W.ref.w, c: W.ref.c }; out.changed = true; }
    }
    return out;
  }
  /** Give new drawings the scale they were drawn on. */
  function stamp(items, dates, closes) {
    if (!dates || !closes || dates.length < 10) return;
    let ref = null;
    for (const it of items) {
      if (it.k || (it.pane && it.pane !== "price")) continue;
      ref = ref || weeks(dates, closes).ref;
      if (!ref) return;
      it.k = { w: ref.w, c: ref.c };
    }
  }

  root.TCSplits = { fit, stamp };
})(typeof window === "undefined" ? globalThis : window);
