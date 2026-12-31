/* The full chart page: loads the candles (/api/candles, adjusted for splits, bonuses and demergers),
 * works out the overlays and hands them to chart.js. Opened over the site by app.js, or on its own at
 * /full-chart?symbol=RELIANCE. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k, d) { try { return localStorage.getItem("ibs-full-" + k) || d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("ibs-full-" + k, v); } catch (e) { /* private window */ } },
  };
  const pick = (v, list) => (list.includes(v) ? v : list[0]);
  const BENCH = { NIFTY50: "Nifty 50", NIFTY500: "Nifty 500", MIDCAP150: "Midcap 150", SMALLCAP250: "Smallcap 250" };
  const Index = window.IndexNames;
  const clean = (s) => { const v = String(s || "").trim().toUpperCase().replace(/^NSE:/, ""), x = Index.find(v); return x ? x.key : v; };   // "NIFTY 50" -> NIFTY50
  const title = (s) => { const x = Index.find(s); return x ? x.label : s; };
  const embedded = window.parent !== window;
  const S = {
    sym: clean(new URLSearchParams(location.search).get("symbol") || "RELIANCE"),
    tf: pick(store.get("tf"), ["1d", "1wk"]), layout: pick(store.get("layout"), ["setup", "sepa"]),
    type: pick(store.get("type"), ["candles", "bars"]), bench: pick(store.get("bench"), Object.keys(BENCH)),
    bases: store.get("bases", "1") === "1", box: store.get("box", "1") === "1",
  };
  let data = null, req = 0;

  // ---------- maths ----------
  function sma(x, n) {
    let s = 0;
    return x.map((v, i) => { s += v; if (i >= n) s -= x[i - n]; return i >= n - 1 ? s / n : null; });
  }
  function ema(x, n) {                                     // seeded with the simple average, as charting sites do
    const out = new Array(x.length).fill(null), a = 2 / (n + 1);
    if (x.length < n) return out;
    let e = x.slice(0, n).reduce((p, q) => p + q, 0) / n;
    out[n - 1] = e;
    for (let i = n; i < x.length; i++) out[i] = e = a * x[i] + (1 - a) * e;
    return out;
  }
  function bands(c) {
    const m = sma(c, 20), U = [], L = [];
    m.forEach((v, i) => {
      if (v == null) { U.push(null); L.push(null); return; }
      let s = 0;
      for (let k = i - 19; k <= i; k++) s += (c[k] - v) ** 2;
      const d = 2 * Math.sqrt(s / 20);
      U.push(v + d); L.push(v - d);
    });
    return { m, U, L };
  }

  // ---------- data ----------
  const cache = new Map();
  function candles(sym, tf) {
    const k = sym + "|" + tf, hit = cache.get(k);
    if (hit && Date.now() - hit.at < 5 * 60e3) return hit.p;
    const ask = () => fetch(`/api/candles?symbol=${encodeURIComponent(sym)}&tf=${tf}`);
    // a 5xx is usually the server just waking up: ask once more before showing an error
    const p = ask().then((r) => (r.status >= 500 ? new Promise((ok) => setTimeout(ok, 1500)).then(ask) : r)).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Price data is unavailable right now. Try again shortly.");
      return j;
    });
    cache.set(k, { at: Date.now(), p });
    p.catch(() => cache.delete(k));
    return p;
  }
  const quiet = (p) => p.catch(() => null);
  async function scanFile(sym) {                           // fundamentals, for stocks on today's screens
    const r = await fetch(`${await window.ibsDataBase()}charts/${encodeURIComponent(sym)}.json`);
    return r.ok ? r.json() : null;
  }
  let ratings = null;                                      // {symbol: 1-99}, every ranked stock, from the daily scan
  const rating = async (sym) => {
    if (!ratings) ratings = (async () => {
      const base = await window.ibsDataBase(), get = async (f) => { const r = await fetch(base + f); return r.ok ? r.json() : null; };
      const all = await get("rs.json").catch(() => null);
      if (all && all.r) return all.r;
      const day = await get("latest.json").catch(() => null), out = {};     // before the first rs.json: stocks on the screens
      if (day) for (const x of Object.values(day.screens).flat()) if (x.rs_rating != null) out[x.symbol] = x.rs_rating;
      return out;
    })();
    return (await ratings)[sym];
  };
  function build(k, bench, n500) {
    const d = { symbol: k.symbol, interval: k.interval, d: k.d, o: k.o, h: k.h, l: k.l, c: k.c, v: k.v, splits: k.splits, adjusted: k.adjusted };
    const B = bands(k.c);
    d.ov = { bbU: B.U, bbL: B.L, sma20: B.m, ema40: ema(k.c, 40) };
    d.vx = window.FullCalc.volume(k.v, k.interval);
    d.bases = window.FullCalc.bases(d, k.interval);
    const R = bench ? window.FullCalc.rs(d, bench, k.interval) : null;
    if (R) { R.name = BENCH[S.bench]; d.rs = R; }
    if (S.layout === "sepa") {
      const e50 = ema(k.c, 50);
      let bg;
      if (k.interval === "1d") {
        const r5 = n500 ? window.FullCalc.rs(d, n500, "1d") : null;
        bg = window.BreakoutSignals.trendZones(d, r5 ? r5.rsv : null);
      } else {
        const e200 = ema(k.c, 200);
        bg = k.c.map((x, i) => (e200[i] == null ? null : x < e200[i] ? "r" : x > e50[i] ? "g" : "y"));
      }
      d.mama = { e21: ema(k.c, 21), e50, bg, tt: window.BreakoutSignals.trendTemplate(d, R ? R.rsv : null, k.interval) };
    }
    return d;
  }

  // ---------- page ----------
  const chart = new window.FullChart($("cv"), {
    readout: $("readout"), type: S.type, bases: S.bases, onBar: () => numbers(),
    onScale: ({ auto, log }) => { $("auto").setAttribute("aria-pressed", auto); $("log").setAttribute("aria-pressed", log); },
  });
  const layer = chart.drawLayer = new window.TCDraw.Layer(chart, $("drawbar"), { float: $("drawfloat"), status: $("drawstatus") });

  let fund = null;
  const nf = (v, d = 1) => (v == null || !isFinite(v) ? "–" : new Intl.NumberFormat("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v));
  const sg = (v) => (v == null ? "–" : `${v >= 0 ? "+" : "−"}${nf(Math.abs(v))}%`);
  const tone = (v) => (v == null ? "na" : v >= 0 ? "pos" : "neg");
  function numbers() {                                      // box at the top left of the price pane
    const el = $("numbers");
    if (!data || !S.box) { el.hidden = true; return; }
    const n = data.c.length, last = n - 1, yr = data.interval === "1wk" ? 52 : 252, unit = data.interval === "1wk" ? "weeks" : "days";
    const from = (k) => Math.max(0, n - k), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const hi = Math.max(...data.h.slice(from(yr))), lo = Math.min(...data.l.slice(from(yr)));
    const offHi = (data.c[last] / hi - 1) * 100, offLo = (data.c[last] / lo - 1) * 100;
    const turn = data.c.slice(from(50)).map((c, i) => c * data.v[from(50) + i] / 1e7);
    const adr = avg(data.h.slice(from(20)).map((h, i) => (h / data.l[from(20) + i] - 1) * 100));
    let html = "";
    const T = data.mama && data.mama.tt;
    if (T) {
      const i = chart._bar >= 0 && chart._bar < n ? chart._bar : last, p = T.pass[i];
      html += `<tr class="fo-cols"><th colspan="4">SEPA Trend Template: ${p == null ? "not enough history" : `${p} of 8${p === 8 ? ", stage 2" : ""}`}</th></tr>`;
      if (p != null) for (let k = 0; k < 8; k += 2) html += "<tr>" + [k, k + 1].map((q) => {
        const ok = T.ok[q][i];
        return `<th>${esc(T.labels[q])}</th><td class="${ok == null ? "na" : ok ? "pos" : "neg"}">${ok == null ? "no data" : ok ? "✓" : "✗"}</td>`;
      }).join("") + "</tr>";
    }
    if (fund && (fund.pe != null || fund.roe != null)) html += `<tr><th>P/E</th><td>${nf(fund.pe, 0)}</td><th>ROE</th><td>${fund.roe == null ? "–" : nf(fund.roe, 0) + "%"}</td></tr>`;
    html += `<tr><th>From 52W high</th><td class="${tone(offHi)}">${sg(offHi)}</td><th>From 52W low</th><td class="${tone(offLo)}">${sg(offLo)}</td></tr>` +
      (Index.find(data.symbol) ? "" : `<tr><th>Turnover ₹ cr</th><td>${nf(turn[turn.length - 1])}</td><th>Average, 50 ${unit}</th><td>${nf(avg(turn))}</td></tr>`) +
      `<tr><th>Range, 20 ${unit}</th><td>${nf(adr)}%</td><th>Volume vs average</th><td>${data.vx.rv[last] == null ? "–" : nf(data.vx.rv[last], 2) + "×"}</td></tr>`;
    el.innerHTML = `<table>${html}</table>`;
    el.hidden = false;
  }
  /* The market box: is each index's latest daily close above its 21 EMA? Shown with the numbers box. */
  const MARKET = ["NIFTY50", "MIDCAP150", "SMALLCAP250"], above = {};
  function drawMarket() {
    const el = $("market");
    el.hidden = !data || !S.box;
    const cell = (v) => `<span>21 EMA <i class="${v == null ? "na" : v ? "pos" : "neg"}" title="${v == null ? "No data" : v ? "Above" : "Below"}">${v == null ? "–" : v ? "▲" : "▼"}</i></span>`;
    el.innerHTML = "<b>Indices (Daily)</b>" + MARKET.map((k) => `<span class="tc-sig-tf">${esc(title(k).replace(/^Nifty (?=\D)/, ""))}</span>${cell(above[k])}`).join("");
  }
  function market() {                                       // after the chart, so it never holds it up
    drawMarket();
    Promise.all(MARKET.map((k) => quiet(candles(k, "1d")).then((b) => {
      if (!b || !b.c.length) return;
      const e = ema(b.c, 21).pop();
      above[k] = e == null ? null : b.c[b.c.length - 1] > e;
    }))).then(drawMarket);
  }
  function legend() {
    const i = (c, t, k = "") => `<span><i class="${k}" style="${k === "box" || k === "tri" ? "" : k === "dash" ? "border-color:" + c : "background:" + c}"></i>${t}</span>`;
    const wk = S.tf === "1wk";
    $("legend").innerHTML = (S.layout === "sepa"
      ? i("#FF9800", "EMA 21") + i("#2962FF", "EMA 50") +
        (wk ? ["Above EMA 200 and 50", "Above EMA 200 only", "Below EMA 200"] : ["Uptrend, RS above 0, strong market", "Mixed", "Downtrend"])
          .map((t, k) => i(["rgba(29,191,110,.5)", "rgba(245,197,24,.55)", "rgba(224,49,49,.5)"][k], t)).join("")
      : i("#2563EB", "40 EMA") + i("#F59E0B", "20 SMA", "dash") + i("#F59E0B", "Bollinger Bands (20, 2)") + (S.bases ? i("", "Base", "box") + i("", "Breakout", "tri") : "")) +
      i("var(--tc-rs)", "RS line") + i("var(--tc-rs-ma)", "RS average") + i("var(--tc-rs-lead)", "RS high before price", "dot");
  }
  function sync() {
    document.querySelectorAll("[data-tf]").forEach((b) => b.setAttribute("aria-pressed", !S.dual && b.dataset.tf === S.tf)); $("dual").setAttribute("aria-pressed", !!S.dual);
    document.querySelectorAll("[data-type]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.type === S.type));
    $("bases").setAttribute("aria-pressed", S.bases); $("bases").hidden = S.layout !== "setup";
    $("box").setAttribute("aria-pressed", S.box); $("resbtn").setAttribute("aria-pressed", store.get("res", "1") === "1");
    $("layout").value = S.layout; $("bench").value = S.bench;
    $("ranges").innerHTML = ((view ? view.activeIv : S.tf) === "1wk" ? [[26, "6M"], [52, "1Y"], [104, "2Y"], [260, "5Y"], [520, "10Y"], [9999, "Max"]] : [[63, "3M"], [126, "6M"], [250, "1Y"], [500, "2Y"], [1250, "5Y"], [9999, "Max"]])
      .map(([n, t]) => `<button type="button" class="tc-btn" data-range="${n}">${t}</button>`).join("");
    legend();
  }
  function adjNote(list) {
    const el = $("adj");
    el.hidden = !list.length;
    if (!list.length) return;
    const day = (d) => new Date(d + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    el.textContent = `Adjusted: ${list.map((a) => `${a.type === "split" ? "split / bonus" : "demerger"} ${day(a.ex)}`).join(", ")}`;
    el.title = "Prices before this date are scaled so the chart has no false gap. Splits and bonuses the price source already adjusts are not listed.";
  }
  function message(title, text) {
    $("msg").hidden = !title;
    $("msg").innerHTML = title ? `<b>${esc(title)}</b><small>${esc(text)}</small>` : "";
  }
  // ---------- daily and weekly side by side (dual.js): on by its button only, off on every new visit ----------
  let view = null;
  const picked = () => (view ? view.active : chart);            // the chart the buttons work on
  async function dual(keepView) {                           // fills the second chart; the main one is already on screen
    if (!S.dual || !data) return;
    if (!view) {
      view = window.DualChart({ Chart: window.FullChart, main: chart, iv: S.tf, wrap: $("wrap"), stage: $("cv").parentElement, readout: $("readout"), sig: $("market"), box: $("numbers"),
        opts: { type: S.type, bases: S.bases }, onSelect: () => sync() });
    }
    const V = view, sym = S.sym, iv = V.iv;
    try {
      const [k, b, n5] = await Promise.all([candles(sym, iv), quiet(candles(S.bench, iv)), S.layout === "sepa" && iv === "1d" ? quiet(candles("NIFTY500", "1d")) : null]);
      if (V !== view || sym !== S.sym) return;
      if (k.c.length < 30) throw new Error("Not enough price history for this one.");
      const d = build(k, b, n5); d.rsRank = data && data.rsRank;
      V.set(d, !!keepView); V.chart.setEarnings(chart.earnDates || []);
    } catch (e) { if (V === view && sym === S.sym) V.fail(iv === "1wk" ? "No weekly chart" : "No daily chart", e.message); }
  }
  function setDual(on) {
    S.dual = on;
    if (on) dual(); else if (view) { view.close(); view = null; }
    sync();
  }
  async function load(keepView) {
    const my = ++req, sym = S.sym;
    $("sym").value = title(sym); $("name").classList.add("tc-loading");
    document.title = `${title(sym)}, full chart`;
    try { history.replaceState(null, "", `?symbol=${encodeURIComponent(sym)}`); } catch (e) { /* ignore */ }
    window.IBSResults.setSymbol(Index.find(sym) ? "" : sym);
    if (!data) message("Loading", title(sym));
    try {
      const [k, b, n5, scan, rank] = await Promise.all([candles(sym, S.tf), quiet(candles(S.bench, S.tf)),
        S.layout === "sepa" && S.tf === "1d" ? quiet(candles("NIFTY500", "1d")) : null, quiet(scanFile(sym)), rating(sym)]);
      if (my !== req) return;
      if (k.c.length < 30) throw new Error(`Only ${k.c.length} ${S.tf === "1wk" ? "weeks" : "days"} of price history, too few for this chart.`);
      fund = (scan && scan.fund) || null;
      data = build(k, b, n5);
      data.rsRank = rank;
      message();
      $("name").innerHTML = `<span class="tc-cname">${esc((fund && fund.name) || k.name || "")}${Index.find(sym) ? " · NSE index" : ""}</span>`;
      adjNote(k.adjusted || []);
      chart.setData(data, !!keepView); dual(keepView);
      numbers(); market(); sync();
    } catch (e) {
      if (my !== req) return;
      data = null; chart.clear(); if (view) view.fail("", ""); numbers(); drawMarket(); $("name").textContent = ""; $("adj").hidden = true;
      message(title(sym), e.message);
    }
    $("name").classList.remove("tc-loading");
  }

  // ---------- height: one screen, or what the bar under the chart was dragged to (a share of the screen) ----------
  const body = $("body");
  function fit() {
    const top = body.getBoundingClientRect().top + scrollY, own = +store.get("h", 0);
    $("wrap").style.setProperty("--tc-body-h", `${Math.max(320, Math.round(own ? own * innerHeight : innerHeight - top - 14))}px`);
  }
  window.ChartGrip($("hgrip"), { size: () => body.offsetHeight, scroller: () => document.scrollingElement,
    set: (px) => $("wrap").style.setProperty("--tc-body-h", `${Math.max(320, Math.min(px, innerHeight * 3))}px`),
    save: () => store.set("h", (body.offsetHeight / innerHeight).toFixed(3)), reset: () => { store.set("h", ""); fit(); } });
  addEventListener("resize", fit);
  const rowsRO = new ResizeObserver(() => requestAnimationFrame(fit));       // the rows above it wrap or change
  document.querySelectorAll(".tc-top, .tc-readout").forEach((el) => rowsRO.observe(el));

  // ---------- controls ----------
  window.IBSResults.init($("results")); window.IBSResults.show(store.get("res", "1") === "1");
  const menu = (open) => { $("menu").hidden = !open; $("gear").setAttribute("aria-expanded", open); };
  $("gear").addEventListener("click", () => menu($("menu").hidden));
  document.addEventListener("pointerdown", (e) => { if (!$("menu").hidden && !$("menu").contains(e.target) && e.target !== $("gear")) menu(false); }, true);
  const setTf = (tf) => { if (S.dual) setDual(false); if (tf === S.tf) return; S.tf = tf; store.set("tf", tf); load(); };
  $("wrap").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const a = b.dataset.act;
    if (b.dataset.tf) setTf(b.dataset.tf);
    else if (b.id === "dual") setDual(!S.dual);
    else if (b.dataset.type) { S.type = b.dataset.type; store.set("type", S.type); chart.setType(S.type); if (view) view.chart.setType(S.type); sync(); }
    else if (b.dataset.range) picked().show(+b.dataset.range);
    else if (a === "in") picked().zoom(1 / 1.25);
    else if (a === "out") picked().zoom(1.25);
    else if (a === "reset") picked().reset();
    else if (a === "auto") picked().setAuto(!picked().auto);
    else if (a === "log") picked().setLog(!picked().log);
    else if (a === "panes") { chart.resetPanes(); if (view) view.panes(); }
    else if (a === "bases") { S.bases = !S.bases; store.set("bases", S.bases ? "1" : "0"); chart.setBases(S.bases); if (view) view.chart.setBases(S.bases); sync(); }
    else if (a === "box") { S.box = !S.box; store.set("box", S.box ? "1" : "0"); numbers(); drawMarket(); sync(); }
    else if (a === "results") { const on = store.get("res", "1") !== "1"; store.set("res", on ? "1" : "0"); window.IBSResults.show(on); sync(); }
  });
  $("layout").addEventListener("change", (e) => { S.layout = e.target.value; store.set("layout", S.layout); load(true); });
  $("bench").addEventListener("change", (e) => { S.bench = e.target.value; store.set("bench", S.bench); load(true); });
  const go = () => { const s = clean($("sym").value); if (s && s !== S.sym) { S.sym = s; load(); } picked().cv.focus({ preventScroll: true }); };
  $("search").addEventListener("submit", (e) => { e.preventDefault(); go(); });
  $("sym").addEventListener("focus", () => $("sym").select());
  const idxOpts = Index.all.map((x) => `<option value="${esc(x.label)}">NSE index</option>`).join("");
  $("symList").innerHTML = idxOpts;
  (async () => {
    try {
      const r = await fetch(`${await window.ibsDataBase()}symbols.json`);
      if (r.ok) $("symList").innerHTML = idxOpts + (await r.json()).map(([s, n]) => `<option value="${esc(s)}">${esc(n || "")}</option>`).join("");
    } catch (e) { /* the box still takes a typed symbol */ }
  })();
  $("save").addEventListener("click", () => {
    if (!data) return;
    // both charts, side by side or one under the other as on screen
    const main = $("cv"), all = view ? [main, view.chart.cv] : [main], R = all.map((c) => c.getBoundingClientRect()), r = main.width / main.clientWidth;
    const L = Math.min(...R.map((q) => q.left)), Tp = Math.min(...R.map((q) => q.top)), W = Math.max(...R.map((q) => q.right)) - L, H = Math.max(...R.map((q) => q.bottom)) - Tp, head = 30 * r, out = document.createElement("canvas"), css = getComputedStyle(document.documentElement);
    out.width = Math.round(W * r); out.height = Math.round(H * r + head);
    const x = out.getContext("2d");
    x.fillStyle = css.getPropertyValue("--surface"); x.fillRect(0, 0, out.width, out.height);
    x.fillStyle = css.getPropertyValue("--ink"); x.font = `600 ${14 * r}px sans-serif`; x.textBaseline = "middle";
    x.fillText(`${title(S.sym)}, ${view ? "daily and weekly" : S.tf === "1wk" ? "weekly" : "daily"}, ${data.d[data.d.length - 1]}`, 10 * r, head / 2);
    all.forEach((c, i) => x.drawImage(c, (R[i].left - L) * r, head + (R[i].top - Tp) * r, R[i].width * r, R[i].height * r));
    out.toBlob((b) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = `${S.sym}-${view ? "1d-1wk" : S.tf}.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  });
  const close = () => { if (embedded) window.parent.postMessage({ ibsFull: "close" }, location.origin); else location.href = "/"; };
  $("close").addEventListener("click", close);
  // capture: read the drawing state before the drawing tools act on the same key
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if (e.key === "Escape") {
      if (!$("menu").hidden) { menu(false); return; }
      // Esc first cancels a tool, a selection or an open tool list; only then does it close the chart
      if (typing || layer.tool !== "cursor" || layer.sel || layer.temp || layer.editing || layer.ruler || document.querySelector(".draw-fly:not([hidden])")) return;
      close();
    } else if (!typing && (e.key === "d" || e.key === "D")) setTf("1d");
    else if (!typing && (e.key === "w" || e.key === "W")) setTf("1wk");
  }, true);
  setInterval(() => {                                       // today's bar, while the market is open
    const t = new Date(Date.now() + 19800e3), m = t.getUTCHours() * 60 + t.getUTCMinutes(), wd = t.getUTCDay();
    if (!document.hidden && data && wd >= 1 && wd <= 5 && m >= 555 && m <= 935 && !layer.drag && !layer.temp && !layer.editing) load(true);
  }, 5 * 60e3);
  sync(); load();
})();
