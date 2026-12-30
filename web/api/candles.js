/* /api/candles?symbol=RELIANCE&tf=1d|1wk - candles for the full chart (web/full-chart.html).
 *
 * Upstox's public historical-candle API (no token needed), with today's bar built from its
 * 30-minute candles. Splits, bonuses and demergers are adjusted (_adjust.js). Daily: 10 years.
 * Weekly: 20 years, built from the adjusted daily bars, so a demerger week is right too.
 * NIFTY50, NIFTY500, MIDCAP150 and SMALLCAP250 give the index, for the RS line.
 */
"use strict";
const zlib = require("zlib");
const { send } = require("./_lib");
const { adjustFor, staleEnd, withBse } = require("./_adjust");

const API = "https://api.upstox.com/v2/historical-candle";
const MASTER = "https://assets.upstox.com/market-quote/instruments/exchange/NSE.json.gz";
const SYMBOL = /^[A-Z0-9&_.-]{1,24}$/;
const INDEX = { NIFTY50: "NSE_INDEX|Nifty 50", NIFTY500: "NSE_INDEX|Nifty 500", MIDCAP150: "NSE_INDEX|NIFTY MIDCAP 150", SMALLCAP250: "NSE_INDEX|NIFTY SMLCAP 250" };
// a stock moved to trade-to-trade (BE / BZ) or listed on SME (SM / ST) keeps its history; EQ wins a tie
const RANK = { EQ: 0, EQUITY: 0, BE: 2, BZ: 3, SM: 4, ST: 5 };
let keys = null, keysDay = "", loading = null;

const istDay = (ms = Date.now()) => new Date(ms + 19800e3).toISOString().slice(0, 10);
const get = (url) => fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(9000) });

// requests that arrive together share one download of the (2 MB) list; if it fails, yesterday's list will do
function instruments() {
  if (keys && keysDay === istDay()) return Promise.resolve(keys);
  if (!loading) loading = readList().catch((e) => { if (keys) return keys; throw e; }).finally(() => { loading = null; });
  return loading;
}
async function readList() {
  const r = await get(MASTER);
  if (!r.ok) throw new Error("The NSE stock list is unavailable");
  let buf = Buffer.from(await r.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);
  const map = new Map(), rank = new Map();
  for (const x of JSON.parse(buf.toString("utf8"))) {
    if (x.segment !== "NSE_EQ" || !x.trading_symbol || !x.instrument_key) continue;
    const k = x.instrument_type ? RANK[x.instrument_type] : 0, s = x.trading_symbol.trim().toUpperCase();
    if (k == null || (rank.has(s) && rank.get(s) <= k)) continue;
    map.set(s, { key: x.instrument_key, name: x.name || "" }); rank.set(s, k);
  }
  keys = map; keysDay = istDay();
  return map;
}
const shift = (iso, years, days = 0) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCFullYear(d.getUTCFullYear() + years); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
async function rows(url) {
  const r = await get(url);
  if (!r.ok) throw new Error(`Upstox answered ${r.status}`);
  const j = await r.json();
  return (j.data && j.data.candles) || [];
}

async function daily(key, years) {
  const k = encodeURIComponent(key), today = istDay(), calls = [];
  for (let back = 0; back < years; back += 10)              // at most 10 years per call
    calls.push(rows(`${API}/${k}/day/${shift(today, -back)}/${shift(today, -back - 10, 1)}`).catch((e) => { if (!back) throw e; return []; }));
  calls.push(rows(`${API}/intraday/${k}/30minute`).catch(() => []));
  const parts = await Promise.all(calls), intra = parts.pop();
  const byDay = new Map();
  for (const p of parts) for (const r of p) if ([r[1], r[2], r[3], r[4]].every((x) => typeof x === "number" && x > 0)) byDay.set(r[0].slice(0, 10), [r[1], r[2], r[3], r[4], r[5] || 0]);
  if (intra.length) {                                       // newest first
    const day = intra[0][0].slice(0, 10), b = intra.filter((r) => r[0].slice(0, 10) === day);
    if (!byDay.has(day)) byDay.set(day, [b[b.length - 1][1], Math.max(...b.map((r) => r[2])), Math.min(...b.map((r) => r[3])), b[0][4], b.reduce((s, r) => s + (r[5] || 0), 0)]);
  }
  const d = [...byDay.keys()].sort(), col = (i) => d.map((x) => byDay.get(x)[i]);
  return { d, o: col(0), h: col(1), l: col(2), c: col(3), v: col(4) };
}
function weekly(k) {                                        // each week is dated its Monday
  const out = { d: [], o: [], h: [], l: [], c: [], v: [] };
  k.d.forEach((day, i) => {
    const t = new Date(day + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
    const w = t.toISOString().slice(0, 10), n = out.d.length - 1;
    if (out.d[n] === w) {
      out.h[n] = Math.max(out.h[n], k.h[i]); out.l[n] = Math.min(out.l[n], k.l[i]); out.c[n] = k.c[i]; out.v[n] += k.v[i];
    } else { out.d.push(w); out.o.push(k.o[i]); out.h.push(k.h[i]); out.l.push(k.l[i]); out.c.push(k.c[i]); out.v.push(k.v[i]); }
  });
  return out;
}

module.exports = async (req, res) => {
  const q = new URL(req.url, "http://x").searchParams;
  const sym = String(q.get("symbol") || "").trim().toUpperCase(), tf = q.get("tf") === "1wk" ? "1wk" : "1d";
  if (!SYMBOL.test(sym)) return send(res, 400, { error: "Not an NSE symbol" });
  try {
    const hit = INDEX[sym] ? { key: INDEX[sym], name: sym } : (await instruments()).get(sym);
    if (!hit) return send(res, 404, { error: `${sym} is not an NSE stock symbol` });
    let raw = await daily(hit.key, tf === "1wk" ? 20 : 10);
    // a stock that joined NSE later: its earlier years come from BSE, under the same ISIN
    const from = staleEnd(raw), late = raw.d.length > 1 && raw.d[0] > shift(istDay(), tf === "1wk" ? -20 : -10, 30);
    if (!INDEX[sym] && (from || late))
      raw = withBse(raw, from, await daily(hit.key.replace("NSE_EQ|", "BSE_EQ|"), tf === "1wk" ? 20 : 10).catch(() => null)) || raw;
    if (raw.d.length < 2) return send(res, 404, { error: `No price history for ${sym}` });
    const a = INDEX[sym] ? { k: raw, adjusted: [], splits: [] } : await adjustFor(sym, raw);
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=3600");
    return send(res, 200, { symbol: sym, name: hit.name, interval: tf, adjusted: a.adjusted, splits: a.splits, ...(tf === "1wk" ? weekly(a.k) : a.k) });
  } catch (e) {
    return send(res, 502, { error: "Price data is unavailable right now. Try again shortly." });
  }
};
module.exports.weekly = weekly;
