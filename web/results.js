/* The quarterly results table under the charts (index.html and full-chart.html): earnings per share, sales, profit after
 * tax, operating margin and debt to assets of the last 8 quarters, each with its change on a year (YoY) or a quarter
 * (QoQ) earlier.
 *
 * The `results` branch holds the figures as the company filed them on NSE (scripts/results.py). EPS is put on today's
 * share count here, with the split and bonus dates in market/splits-old.json (January 2024 to November 2026, a fixed
 * list) and the branch's _splits.json (later ones, updated daily).
 *
 * quarterName and quarters need no DOM: tested in node (tests/results.test.mjs).
 */
(function (root) {
  "use strict";
  /** "2026-09-30" -> "Q2 FY27" (financial years end in March) */
  function quarterName(d) {
    const [y, m] = d.split("-").map(Number);
    return `Q${m <= 3 ? 4 : Math.ceil(m / 3) - 1} FY${String((m <= 3 ? y : y + 1) % 100).padStart(2, "0")}`;
  }
  /** the quarter end n quarters before d */
  const before = (d, n) => { const [y, m] = d.split("-").map(Number); return new Date(Date.UTC(y, m - n * 3, 0)).toISOString().slice(0, 10); };
  /** Filed rows -> the last `show` quarters, oldest first. splits: [[ex-date, price factor], ...]; a filing made on or
      after an ex-date already counts the new shares. No change is given when the earlier quarter is missing, was not above
      zero (EPS, sales, PAT) or was filed on the other basis (consolidated or standalone); the margin's and debt to
      assets' are in points. */
  function quarters(rows, splits, show = 8) {
    const adj = rows.map((r) => Object.assign({}, r, {
      eps: r.eps == null ? null : (splits || []).reduce((e, [ex, f]) => (r.f && ex > r.f.slice(0, 10) ? e * f : e), r.eps) }));
    const by = new Map(adj.map((r) => [r.d, r]));
    const change = (r, key) => {
      const on = (n) => {
        const old = by.get(before(r.d, n)), now = r[key], was = old && old[key];
        if (now == null || was == null || old.c !== r.c) return null;
        if (key === "opm" || key === "da") return Math.round((now - was) * 10) / 10;
        return was > 0 ? Math.round((now / was - 1) * 1000) / 10 : null;
      };
      return { yoy: on(4), qoq: on(1) };
    };
    return adj.sort((a, b) => a.d.localeCompare(b.d)).slice(-show).map((r) => ({
      d: r.d, q: quarterName(r.d), eps: r.eps == null ? null : Math.round(r.eps * 100) / 100, sales: r.sales, opm: r.opm,
      pat: r.pat == null ? null : r.pat, da: r.da == null ? null : r.da, patCh: change(r, "pat"), daCh: change(r, "da"),
      epsCh: change(r, "eps"), salesCh: change(r, "sales"), opmCh: change(r, "opm") }));
  }

  // ---------- the table ----------
  const cache = new Map(), mark = { yoy: "a year", qoq: "a quarter" };
  let el, mode = "yoy", now = null, sym = "", want = true, splitP = null;
  try { if (localStorage.getItem("ibs-rescmp") === "qoq") mode = "qoq"; } catch (e) { /* private window */ }

  const get = (url) => fetch(url).then((r) => { if (r.status === 404) return null; if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  const allSplits = () => splitP || (splitP = Promise.all([get("market/splits-old.json"), get(root.IBS_RESULTS_BASE + "_splits.json")])
    .then((l) => (s) => l.flatMap((j) => (j && j.rows && j.rows[s]) || [])).catch((e) => { splitP = null; throw e; }));
  function read(s) {
    if (!cache.has(s)) {
      const p = Promise.all([get(root.IBS_RESULTS_BASE + encodeURIComponent(s) + ".json"), allSplits()])
        .then(([j, splits]) => { const q = (j && j.q) || []; return { bank: !!(q[0] && q[0].b), insurer: !!(q[0] && q[0].i), c: q[0] ? q[0].c : null, quarters: quarters(q, splits(s)) }; });
      cache.set(s, p); p.catch(() => cache.delete(s));
    }
    return cache.get(s);
  }
  const nf = (v, d) => (v == null ? "–" : (v < 0 ? "−" : "") + Math.abs(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }));
  function change(v, unit, good = 1) {                      // good: -1 when a fall is the good news (debt)
    if (v == null) return "<small>–</small>";
    return `<small class="${v * good > 0 ? "up" : v * good < 0 ? "down" : ""}">${v > 0 ? "+" : v < 0 ? "−" : ""}${nf(Math.abs(v), unit === "%" ? 0 : 1)}${unit}</small>`;
  }
  /* deeper colour for a bigger change, full at 100% */
  const shade = (v) => (v == null || !v ? "" : ` style="background:color-mix(in srgb,var(${v > 0 ? "--up" : "--down"}) ${Math.round(8 + Math.min(Math.abs(v), 100) * 0.24)}%,transparent)"`);
  function row(label, title, key, digits, unit) {
    return `<tr><th scope="row" title="${title}">${label}</th>` + now.quarters.map((q) => {
      const c = q[key + "Ch"][mode];
      return `<td${unit === "%" ? shade(c) : ""}><b>${nf(q[key], typeof digits === "function" ? digits(q[key]) : digits)}${unit === " pt" && q[key] != null ? "%" : ""}</b>${q[key] == null || (key === "da" && c == null) ? "" : change(c, unit, key === "da" ? -1 : 1)}</td>`;
    }).join("") + "</tr>";
  }
  function draw() {
    if (!el) return;
    el.hidden = !want || !sym;
    if (el.hidden) return;
    if (!now) { el.innerHTML = "<p>Loading quarterly results</p>"; return; }
    if (!now.quarters.length) { el.innerHTML = `<p>${now.failed ? "Quarterly results could not be loaded." : "Quarterly results of this company are not on file yet."}</p>`; return; }
    el.innerHTML = `<div class="tcr-scroll" tabindex="0" role="region" aria-label="Quarterly results"><table><thead><tr><th scope="col" title="Source: NSE filings, ${now.c ? "consolidated" : "standalone"}">Quarterly</th>` +
      now.quarters.map((q) => `<th scope="col">${q.q}</th>`).join("") + "</tr></thead><tbody>" +
      row("EPS ₹", "Basic earnings per share of the quarter, adjusted for later splits and bonuses", "eps", 2, "%") +
      row(now.insurer ? "Premium Cr" : now.bank ? "Income Cr" : "Sales Cr", now.insurer ? "Net premium, ₹ crore" : now.bank ? "Total income, ₹ crore" : "Revenue from operations, ₹ crore", "sales", (v) => (v < 100 ? 1 : 0), "%") +
      row("PAT Cr", "Profit after tax, before the minority share, ₹ crore", "pat", (v) => (Math.abs(v) < 100 ? 1 : 0), "%") +
      (now.insurer ? "" : row("OPM", now.bank ? "Operating profit before provisions, % of total income" : "Operating profit before interest, tax, depreciation and other income, % of sales", "opm", 1, " pt")) +
      (now.quarters.some((q) => q.da != null) ? row("Debt / assets", "Borrowings as % of total assets, filed with the March and September results", "da", 1, " pt") : "") +
      `</tbody></table></div><div class="tcr-mode" role="group" aria-label="Compare with">` +
      Object.keys(mark).map((m) => `<button type="button" class="tcr-b" data-cmp="${m}" aria-pressed="${m === mode}" title="Change on ${mark[m]} earlier">${m === "yoy" ? "YoY" : "QoQ"}</button>`).join("") + "</div>";
    el.firstChild.scrollLeft = el.firstChild.scrollWidth;              // the latest quarter, on a narrow screen
  }
  function load() {
    now = null; draw();
    if (!want || !sym) return;
    const s = sym;
    read(s).catch(() => ({ quarters: [], failed: true })).then((j) => { if (s === sym) { now = j; draw(); } });
  }
  root.IBSResults = {
    quarterName, quarters,
    init(box) {
      el = box;
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-cmp]"); if (!b) return;
        const left = el.firstChild.scrollLeft;
        mode = b.dataset.cmp;
        try { localStorage.setItem("ibs-rescmp", mode); } catch (x) { /* private window */ }
        draw();
        el.firstChild.scrollLeft = left;
        el.querySelector(`[data-cmp="${mode}"]`).focus();
      });
    },
    show(on) { want = on; load(); },
    /** "" for none: an NSE index has no results */
    setSymbol(s) { if (s !== sym) { sym = s; load(); } },
  };
})(typeof window !== "undefined" ? window : globalThis);
