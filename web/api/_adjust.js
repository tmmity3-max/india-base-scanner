/* Price adjustments shared by /api/chart and /api/candles, ported from TradeSync.
 *
 * Upstox and Yahoo adjust old prices for splits and bonuses, but not for demergers: on the ex-date
 * the parent drops by the value that left (VEDL, 30 Apr 2026). As adjusted charts do, every bar
 * before the ex-date is scaled by the ex-day gap (ex-day open / previous close). Volume is left
 * alone, because the number of shares does not change.
 *
 * A split or bonus the price source has not adjusted yet (it can take a few days) is spotted the
 * same way: the ex-day gap matches NSE's ratio. Prices are scaled and volume the other way round.
 *
 * Ex-dates come from NSE's corporate actions list, which .github/workflows/results.yml
 * refreshes every evening on the `results` branch. If it can't be read, the copies in web/market are used.
 */
"use strict";
const SRC = "https://raw.githubusercontent.com/tmmity3-max/india-base-scanner/results/_";
const LOCAL = { demergers: require("../market/demergers.json"), splits: require("../market/splits.json") };
const TTL = 3600e3;
let cache = null, at = 0;

async function list(name) {
  try {
    const r = await fetch(`${SRC}${name}.json`, { signal: AbortSignal.timeout(3000) });
    const j = r.ok ? await r.json() : null;
    if (j && j.rows && typeof j.rows === "object") return j.rows;
  } catch (e) { /* use the bundled copy */ }
  return LOCAL[name].rows;
}
async function actions() {
  if (cache && Date.now() - at < TTL) return cache;
  const [demergers, splits] = await Promise.all([list("demergers"), list("splits")]);
  cache = { demergers, splits }; at = Date.now();
  return cache;
}

/** Is this gap the split itself, still unadjusted? Only for ratios a normal day can't be confused with. */
const isSplitGap = (gap, f) => f > 0 && Math.abs(Math.log(f)) > 0.2 && Math.abs(Math.log(gap / f)) < 0.12;

/**
 * k: {d: [ISO dates], o, h, l, c, v}, oldest first. Returns {k: adjusted copy, adjusted: [{type, ex, f}]}.
 * Factors are read from the prices as given, so several events multiply correctly.
 */
function adjust(k, demergers = [], splits = []) {
  const ev = [];
  const gapAt = (ex) => {
    const i = k.d.indexOf(ex);                              // not traded that day, or outside the history: -1
    return i > 0 && k.c[i - 1] > 0 && k.o[i] > 0 ? { i, gap: k.o[i] / k.c[i - 1] } : null;
  };
  for (const [ex, f] of splits) {
    const g = gapAt(ex);
    if (g && isSplitGap(g.gap, f)) ev.push({ type: "split", ex, f, i: g.i });
  }
  for (const ex of demergers) {
    const g = gapAt(ex);
    if (g && g.gap > 0.03 && g.gap < 0.98 && !ev.some((e) => e.ex === ex)) ev.push({ type: "demerger", ex, f: g.gap, i: g.i });
  }
  if (!ev.length) return { k, adjusted: [] };
  const out = { ...k, o: k.o.slice(), h: k.h.slice(), l: k.l.slice(), c: k.c.slice(), v: k.v.slice() };
  for (const e of ev)
    for (let i = 0; i < e.i; i++) {
      for (const p of ["o", "h", "l", "c"]) out[p][i] *= e.f;
      if (e.type === "split") out.v[i] /= e.f;
    }
  for (const p of ["o", "h", "l", "c"]) out[p] = out[p].map((x) => Math.round(x * 100) / 100);
  out.v = out.v.map(Math.round);
  return { k: out, adjusted: ev.map(({ type, ex, f }) => ({ type, ex, f: Math.round(f * 1e4) / 1e4 })).sort((a, b) => (a.ex < b.ex ? -1 : 1)) };
}

/**
 * A stock that moved from BSE to NSE has no real NSE prices before that day. Yahoo fills the time with one
 * frozen price and no volume, then jumps (KOVAI, 20 Apr 2026); Upstox leaves a hole in the dates. Returns the
 * index where real trading starts: the last jump of over 10% that follows 15 or more frozen days, or a hole of
 * over 30 days, in the last five years. 0 when there is none.
 */
function staleEnd(k) {
  let run = 0, start = 0;                                  // run: frozen days just before bar i
  for (let i = 1; i < k.c.length; i++) {
    const hole = Date.parse(k.d[i]) - Date.parse(k.d[i - 1]) > 30 * 864e5;
    if ((run >= 15 || hole) && Math.abs(k.o[i] / k.c[i - 1] - 1) > 0.1) start = i;
    run = !k.v[i] && k.c[i] === k.c[i - 1] ? run + 1 : 0;
  }
  return start >= k.c.length - 1260 ? start : 0;
}
/** NSE bars from index `from`, with BSE's before them. Null when BSE has nothing earlier or its prices don't match. */
function withBse(ns, from, bo) {
  if (!bo) return null;
  const at = new Map(bo.d.map((d, i) => [d, i])), r = [];
  for (let i = from; i < ns.d.length && r.length < 60; i++) if (at.has(ns.d[i])) r.push(ns.c[i] / bo.c[at.get(ns.d[i])]);
  if (!r.length || Math.abs(r.sort((a, b) => a - b)[r.length >> 1] - 1) > 0.05) return null;
  const n = bo.d.filter((d) => d < ns.d[from]).length;
  if (!n) return null;
  const out = {};
  for (const p of ["d", "o", "h", "l", "c", "v"]) out[p] = bo[p].slice(0, n).concat(ns[p].slice(from));
  return out;
}

async function adjustFor(sym, k) {
  const A = await actions();
  return { ...adjust(k, A.demergers[sym], A.splits[sym]), splits: A.splits[sym] || [] };
}
module.exports = { adjust, adjustFor, staleEnd, withBse };
