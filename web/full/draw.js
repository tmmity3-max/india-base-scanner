/* The full chart's drawing tools, from TradeSync (which started from web/draw.js)
 *
 * Trend line, info line, ray, extended line, horizontal line and ray, vertical line,
 * arrow, arrow marks, rectangle, ellipse, parallel channel, Fibonacci retracement,
 * path, polyline, brush, text and a ruler that measures price, % and time, plus the tools in
 * draw-more.js (channels, pitchforks, Fib and Gann, cycles, patterns, notes, volume studies).
 *
 * Drawings are kept in this browser, one list per stock (shared by Daily and Weekly).
 * Each point is stored as a date plus a bar offset and a price, so a drawing stays on
 * the same candles when new days are added. Colours come from the --tc-* variables.
 */
(() => {
  "use strict";

  const TOOLS = [
    // id, title, keyboard shortcut (Alt+key), how it is drawn, icon
    ["cursor", "Select and move drawings", "", "none", '<path d="M6 3l12 9-5.2 1.1L15.5 20l-2.4 1-2.7-6.8L6 18z"/>'],
    ["trend", "Trend line", "T", "two", '<path d="M4 19L20 5"/><circle cx="4" cy="19" r="1.7"/><circle cx="20" cy="5" r="1.7"/>'],
    ["infoline", "Info line: price change, %, bars, days and angle", "I", "two", '<path d="M3 20L13 10"/><circle cx="3" cy="20" r="1.6"/><circle cx="13" cy="10" r="1.6"/><rect x="13" y="3" width="8" height="6" rx="1"/>'],
    ["ray", "Ray", "", "two", '<path d="M5 19L22 3"/><circle cx="5" cy="19" r="1.7"/><circle cx="12" cy="12.4" r="1.7"/>'],
    ["extended", "Extended line", "", "two", '<path d="M2 21L22 3"/><circle cx="8.5" cy="15" r="1.7"/><circle cx="15.5" cy="9" r="1.7"/>'],
    ["hline", "Horizontal line", "H", "one", '<path d="M2 12h20"/><circle cx="12" cy="12" r="1.7"/>'],
    ["hray", "Horizontal ray", "J", "one", '<path d="M7 12h15"/><circle cx="7" cy="12" r="1.7"/>'],
    ["vline", "Vertical line", "V", "one", '<path d="M12 2v20"/><circle cx="12" cy="12" r="1.7"/>'],
    ["arrow", "Arrow", "", "two", '<path d="M4 20L19 5M19 5h-7.5M19 5v7.5"/>'],
    ["arrowUp", "Arrow mark up", "", "one", '<path d="M12 4l6 7h-3.6v8H9.6v-8H6z"/>'],
    ["arrowDown", "Arrow mark down", "", "one", '<path d="M12 20l6-7h-3.6V5H9.6v8H6z"/>'],
    ["rect", "Rectangle", "R", "two", '<rect x="4" y="6" width="16" height="12" rx="1"/>'],
    ["ellipse", "Ellipse (drag the axis, then move to set the width and click)", "E", "channel", '<ellipse cx="12" cy="12" rx="9.5" ry="5" transform="rotate(-25 12 12)"/>'],
    ["channel", "Parallel channel", "C", "channel", '<path d="M3 15L15 3M9 21L21 9"/>'],
    ["fib", "Fibonacci retracement", "F", "two", '<path d="M3 4h18M3 9h18M3 13.5h18M3 20h18"/>'],
    ["path", "Path (click each point, double-click to finish)", "P", "path", '<path d="M3 18l5-8 5 5 8-11"/><circle cx="3" cy="18" r="1.4"/><circle cx="21" cy="4" r="1.4"/>'],
    ["brush", "Brush", "B", "brush", '<path d="M21 3l-8.6 8.6"/><path d="M12.4 11.6c-1.6-.5-3.3.2-3.9 1.8-.6 1.5-.1 2.9-2.5 4.1 3 1.2 6.4.4 7.6-1.8.7-1.3.3-2.8-1.2-4.1z"/><path d="M3 21c1.6-.9 3.1-1 4.6-.4"/>'],
    ["text", "Text", "X", "text", '<path d="M5 5h14M12 5v15M9 20h6"/>'],
    ["ruler", "Ruler: measure price, % and time (or Shift + drag)", "M", "two", '<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>'],
    // added for TANMOY SETUP (TradingView-style tools)
    ["angle", "Trend angle", "", "two", '<path d="M4 19L19 6"/><path d="M4 19h16"/><path d="M11 19a7 7 0 0 0-1.6-4.6"/>'],
    ["cross", "Cross line", "", "one", '<path d="M12 2v20M2 12h20"/><circle cx="12" cy="12" r="1.7"/>'],
    ["fibext", "Trend-based Fib extension: drag the move, then click where the pullback ends", "", "channel", '<path d="M3 20l6-12 4 6"/><path d="M11 4h10M11 9h10M13 14h8M11 19h10"/>'],
    ["long", "Long position (target and stop): click at the entry, then drag the handles", "L", "one", '<rect x="4" y="4" width="16" height="8" class="up"/><rect x="4" y="12" width="16" height="7" class="dn"/><path d="M4 12h16"/>'],
    ["short", "Short position (target and stop): click at the entry, then drag the handles", "S", "one", '<rect x="4" y="5" width="16" height="7" class="dn"/><rect x="4" y="12" width="16" height="8" class="up"/><path d="M4 12h16"/>'],
    ["pricerange", "Price range", "", "two", '<path d="M5 4h14M5 20h14M12 6v12M9 9l3-3 3 3M9 15l3 3 3-3"/>'],
    ["daterange", "Date range", "", "two", '<path d="M4 5v14M20 5v14M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/>'],
    ["circle", "Circle: drag from the centre", "", "two", '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.3"/>'],
    ["triangle", "Triangle: drag one side, then click the third corner", "", "channel", '<path d="M12 4l9 16H3z"/>'],
    ["highlighter", "Highlighter", "", "brush", '<path d="M15 4l5 5-8 8H7v-5z"/><path d="M4 21h9"/>'],
    ["pricelabel", "Price label", "", "one", '<path d="M4 6h12l4 5-4 5H4z"/><path d="M8 11h5"/>'],
    ["polyline", "Polyline (click each point, double-click to finish)", "", "path", '<path d="M3 18l5-9 5 6 8-11"/>'],
  ];
  // more tools from draw-more.js (channels, pitchforks, Fib and Gann, cycles, patterns, notes, ...)
  const MORE = {};
  for (const m of (window.TCDrawMore && window.TCDrawMore.TOOLS) || []) { MORE[m.id] = m; TOOLS.push([m.id, m.title, "", m.kind, m.icon]); }
  const FILLED = new Set(["arrowUp", "arrowDown", "cursor", ...Object.values(MORE).filter((m) => m.filled).map((m) => m.id)]);
  const TEXTY = new Set(["text", ...Object.values(MORE).filter((m) => m.kind === "text").map((m) => m.id)]);
  // the vertical toolbar's groups, like TradingView's left toolbar (the arrow on a group opens all its tools)
  // ids starting with "#" are section headings in a group's list
  const GROUPS = [
    ["cursor", "Cursor", ["cursor"]],
    ["lines", "Lines", ["#Lines", "trend", "ray", "extended", "arrow", "infoline", "angle", "#Horizontal and vertical", "hline", "hray", "vline", "cross"]],
    ["channels", "Channels", ["#Channels", "channel", "fibchannel", "disjoint", "flattop", "regression", "#Pitchforks", "pitchfork", "schiff", "mschiff", "ipitchfork"]],
    ["fib", "Fibonacci and Gann", ["#Fibonacci", "fib", "fibext", "fibext2", "fibtz", "fibfan", "fibsrfan", "trendfibtime", "fibcircles", "fibarcs", "fibwedge", "fibspiral", "#Gann", "gannfan", "gannbox", "gannsquare"]],
    ["shapes", "Shapes", ["#Shapes", "rect", "rotrect", "ellipse", "circle", "triangle", "#Paths", "path", "polyline", "arc", "curve", "dcurve"]],
    ["cycles", "Cycles", ["cyclic", "timecycles", "sine"]],
    ["patterns", "Patterns", ["#Patterns", "xabcd", "abcd", "headshoulders", "#Elliott waves", "eimpulse", "ecorrection", "etriangle", "edouble", "etriple", "#Harmonic patterns", "gartley", "bat", "butterfly", "crab", "shark", "cypher"]],
    ["geometry", "Geometric studies", ["dedekind", "sonic", "supersonic", "goldsonic", "goldsupersonic"]],
    ["proj", "Forecasting: target and stop", ["long", "short", "forecast"]],
    ["volume", "Volume studies", ["avwap", "vprofile"]],
    ["measure", "Measure", ["pricerange", "daterange", "ruler"]],
    ["text", "Text, notes and arrows", ["#Text and notes", "text", "pricelabel", "callout", "note", "balloon", "comment", "pricenote", "signpost", "table", "#Marks", "flag", "stamp", "#Arrows", "arrowUp", "arrowDown", "arrowLeft", "arrowRight", "#Brushes", "brush", "highlighter"]],
  ];
  const isTool = (id) => id[0] !== "#";
  const DEF_FAV = ["trend", "hline", "rect", "fib", "long", "text"];
  const KIND = Object.fromEntries(TOOLS.map((t) => [t[0], t[3]]));
  const TITLE = Object.fromEntries(TOOLS.map((t) => [t[0], t[1]]));
  const COLORS = [["ink", "Ink"], ["#2962FF", "Blue"], ["#F23645", "Red"], ["#089981", "Green"], ["#FF9800", "Orange"], ["#AB47BC", "Purple"], ["#F9C80E", "Yellow"]];
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FIB_COL = ["#787B86", "#F23645", "#FF9800", "#4CAF50", "#089981", "#00BCD4", "#787B86"];
  const TOL = 7;                     // how close (px) a pointer must be to pick a drawing
  // Its own list per stock. Until something is drawn here, the drawings made on the small chart are shown.
  const SKEY = (sym) => `ibs-full-draw:${sym}`;
  const OLD_SKEY = (sym) => `ibs-draw:${sym}`;
  const PKEY = "ibs-full-draw-prefs";

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const colorOf = (c) => (c === "ink" || !c ? css("--tc-ink") : c === "up" ? css("--tc-up") : c === "down" ? css("--tc-down") : c);
  const fmtP = (v) => (v == null || !isFinite(v) ? "" : v.toLocaleString("en-IN", { maximumFractionDigits: Math.abs(v) >= 1000 ? 1 : 2, minimumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2 }));
  const uid = () => Math.random().toString(36).slice(2, 10);

  function load(sym) {
    try { const v = JSON.parse(localStorage.getItem(SKEY(sym)) || localStorage.getItem(OLD_SKEY(sym)) || "[]"); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function save(sym, items) {
    try { localStorage.setItem(SKEY(sym), JSON.stringify(items)); }   // an empty list stays: the small chart's drawings must not come back
    catch (e) { /* storage full or private window */ }
  }

  // ---------- points: date + bar offset + price <-> chart index ----------
  function lowerBound(arr, v) {
    let lo = 0, hi = arr.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < v) lo = m + 1; else hi = m; }
    return lo;
  }
  function makeConv(g, dates, dmap) {
    const idxOf = (a) => { let b = dmap.get(a.d); if (b === undefined) b = Math.min(dates.length - 1, lowerBound(dates, a.d)); return b + (a.f || 0); };
    return {
      idxOf,
      x: (a) => g.X(idxOf(a)),
      y: (a) => g.Y(a.p),
      anchor(idx, p) {
        const n = dates.length; const b = Math.max(0, Math.min(n - 1, Math.round(idx)));
        return { d: dates[b], f: Math.round((idx - b) * 1000) / 1000, p: Math.abs(p) >= 100 ? Math.round(p * 100) / 100 : +p.toPrecision(6) };
      },
      idxAt: (x) => g.start + x / g.step - 0.5,
      dates,
    };
  }

  // ---------- geometry helpers ----------
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  // a line through a and b, stretched far past b (ray) or both ways (extended)
  function stretch(ax, ay, bx, by, back, fwd) {
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, F = 20000;
    return [back ? ax - ux * F : ax, back ? ay - uy * F : ay, fwd ? bx + ux * F : bx, fwd ? by + uy * F : by];
  }

  // screen points of a drawing
  function screenPts(it, cv) { return it.pts.map((a) => [cv.x(a), cv.y(a)]); }

  // a tilted ellipse from its axis ends a, b and a width point c (screen coordinates);
  // older two-point ellipses are the box between a and b
  function ellipseGeom(P) {
    const [a, b] = P;
    if (P.length < 3) return { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(a[0] - b[0]) / 2, ry: Math.abs(a[1] - b[1]) / 2, ang: 0 };
    const c = P[2], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: L / 2, ry: Math.abs(dx * (c[1] - a[1]) - dy * (c[0] - a[0])) / L, ang: Math.atan2(dy, dx) };
  }
  // the axis ends and the two width points
  function ellipseHandles(E) {
    const ca = Math.cos(E.ang), sa = Math.sin(E.ang);
    return [[E.cx - ca * E.rx, E.cy - sa * E.rx], [E.cx + ca * E.rx, E.cy + sa * E.rx],
            [E.cx - sa * E.ry, E.cy + ca * E.ry], [E.cx + sa * E.ry, E.cy - ca * E.ry]];
  }
  // the info line's box: price change, % change, bars, days and the line's angle on screen
  function drawInfoBox(ctx, g, cv, it, a, b, col) {
    const A = it.pts[0], B = it.pts[1];
    const i1 = cv.idxOf(A), i2 = cv.idxOf(B), bars = Math.round(i2 - i1);
    const dates = cv.dates || [];
    const k1 = Math.round(i1), k2 = Math.round(i2);
    const days = k1 >= 0 && k2 >= 0 && k1 < dates.length && k2 < dates.length ? Math.round((new Date(dates[k2]) - new Date(dates[k1])) / 864e5) : Math.round(bars * 7 / 5);
    const dP = B.p - A.p, pct = A.p ? (dP / A.p) * 100 : 0;
    const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI;
    // like TradingView: a soft grey, see-through panel with no border, beside the middle of the line on its
    // lower side (to the right of a rising line, to the left of a falling one), so the line and the bars at its
    // end stay clear
    const lines = [
      [`${dP >= 0 ? "+" : ""}${fmtP(dP)} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`, "↕"],
      [`${bars} bars (${days}d)`, "↔"],
      [`${ang.toFixed(1)}°`, "∠"],
    ];
    ctx.save();
    ctx.font = `400 12px ${css("--tc-body")}`; ctx.textBaseline = "middle";
    const pad = 9, lh = 19, iw = 18;
    const w = Math.max(...lines.map(([l]) => ctx.measureText(l).width)) + iw + pad * 2, h = lines.length * lh + pad * 2 - 4;
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const rising = (b[0] - a[0]) * (a[1] - b[1]) >= 0;          // up and to the right (or down and to the left)
    let bx = rising ? mx + 8 : mx - w - 8, by = my + 14;
    if (by + h > g.priceH - 2) by = my - h - 14;                 // no room below: above the line instead
    bx = Math.max(2, Math.min(g.plotW - w - 2, bx)); by = Math.max(2, Math.min(g.priceH - h - 2, by));
    ctx.globalAlpha = 0.86; ctx.fillStyle = css("--tc-surface-2") || "#F0F3FA";
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, w, h, 4); else ctx.rect(bx, by, w, h); ctx.fill();
    ctx.globalAlpha = 1;
    lines.forEach(([l, ic], n) => {
      const y = by + pad - 2 + lh / 2 + n * lh;
      ctx.fillStyle = css("--tc-ink-2") || css("--tc-ink"); ctx.textAlign = "center"; ctx.fillText(ic, bx + pad + 6, y);
      ctx.textAlign = "left"; ctx.fillStyle = n === 0 ? (dP >= 0 ? css("--tc-up") : css("--tc-down")) : css("--tc-ink");
      ctx.fillText(l, bx + pad + iw, y);
    });
    ctx.restore();
  }

  // ---------- fill and text label on any drawing ----------
  const CLOSED = new Set(["rect", "ellipse", "channel", "circle", "triangle", ...Object.values(MORE).filter((m) => m.closed).map((m) => m.id)]);      // drawings with an inside that can be filled
  const LABEL_SIZE = 13;
  const DEF_FILL_A = { rect: 0.12, ellipse: 0.15, channel: 0.1, circle: 0.12, triangle: 0.12 };
  const FIBX = [0, 0.382, 0.618, 1, 1.272, 1.618, 2, 2.618];
  const FIBX_COL = ["#787B86", "#F23645", "#FF9800", "#4CAF50", "#089981", "#2962FF", "#AB47BC", "#E91E63"];
  // long / short position: entry a, target b, stop c (a default 1:2 stop while it is being drawn)
  function posGeom(it, P, g) {
    const entry = it.pts[0].p, target = it.pts[1].p;
    const stop = it.pts[2] ? it.pts[2].p : entry - (target - entry) / 2;
    const x0 = Math.min(P[0][0], P[1][0]), x1 = Math.max(P[0][0], P[1][0], x0 + 30);
    return { entry, target, stop, x0, x1, yE: g.Y(entry), yT: g.Y(target), yS: g.Y(stop) };
  }
  function boxText(ctx, lines, x, y, bg, fg, minLeft) {
    ctx.save(); ctx.font = `600 11px ${css("--tc-body")}`; ctx.textBaseline = "middle";
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12, h = lines.length * 14 + 6;
    if (minLeft != null && x - w / 2 < minLeft) x = minLeft + w / 2;      // keep clear of the handles on the left edge
    ctx.globalAlpha = 0.92; ctx.fillStyle = bg; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = 1; ctx.fillStyle = fg; ctx.textAlign = "center";
    lines.forEach((l, k) => ctx.fillText(l, x, y - h / 2 + 10 + k * 14));
    ctx.restore();
  }
  const pctTxt = (from, to) => `${to >= from ? "+" : ""}${fmtP(to - from)} (${from ? (((to - from) / from) * 100 >= 0 ? "+" : "") + (((to - from) / from) * 100).toFixed(2) : "0"}%)`;
  function barsDays(cv, a, b) {
    const i1 = cv.idxOf(a), i2 = cv.idxOf(b), bars = Math.round(i2 - i1), d = cv.dates || [];
    const k1 = Math.round(i1), k2 = Math.round(i2);
    const days = k1 >= 0 && k2 >= 0 && k1 < d.length && k2 < d.length ? Math.round((new Date(d[k2]) - new Date(d[k1])) / 864e5) : Math.round(bars * 7 / 5);
    return `${bars} bars, ${days}d`;
  }
  const inTri = (x, y, [a, b, c]) => {
    const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
    const d1 = s([x, y], a, b), d2 = s([x, y], b, c), d3 = s([x, y], c, a);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  // fill of a closed drawing: none, the line colour (default), or its own colour and opacity
  function fillOf(it) {
    if (it.fill === "none") return null;
    return { col: colorOf(it.fill || it.color), a: it.fillA != null ? it.fillA : it.fill ? 0.2 : DEF_FILL_A[it.type] || 0.12 };
  }
  const upright = (a) => (a > Math.PI / 2 ? a - Math.PI : a < -Math.PI / 2 ? a + Math.PI : a);
  // where a drawing's label sits: centred inside closed shapes, above the middle of lines
  function labelAnchor(it, P, g) {
    const t = it.type;
    if (!P.length || TEXTY.has(t)) return null;
    const along = (a, b) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ang: upright(Math.atan2(b[1] - a[1], b[0] - a[0])), align: "center", base: "bottom", off: -6 });
    if (MORE[t]) {
      const m = MORE[t];
      if (m.askLabel) return null;                      // callouts and price notes draw their own text
      if (m.closed) { const n = P.length; return { x: P.reduce((s, p) => s + p[0], 0) / n, y: P.reduce((s, p) => s + p[1], 0) / n, ang: 0, align: "center", base: "middle", off: 0 }; }
      return P.length > 1 ? along(P[0], P[1]) : { x: P[0][0] + 8, y: P[0][1], ang: 0, align: "left", base: "bottom", off: -10 };
    }
    if (t === "rect") { const [a, b] = P; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, ang: 0, align: "center", base: "middle", off: 0 }; }
    if (t === "ellipse") { if (P.length < 2) return null; const E = ellipseGeom(P); return { x: E.cx, y: E.cy, ang: upright(E.ang), align: "center", base: "middle", off: 0 }; }
    if (t === "channel") {
      const [a, b] = P, c = P[2] || P[1], dy = c[1] - b[1] - (c[0] - b[0]) * ((b[1] - a[1]) / ((b[0] - a[0]) || 1));
      return { ...along(a, b), y: (a[1] + b[1]) / 2 + dy / 2, base: "middle", off: 0 };
    }
    if (t === "trend" || t === "ray" || t === "extended" || t === "arrow" || t === "infoline" || t === "angle" || ((t === "path" || t === "polyline") && P.length > 1)) return along(P[0], P[1]);
    if (t === "circle") return { x: P[0][0], y: P[0][1], ang: 0, align: "center", base: "middle", off: 0 };
    if (t === "triangle") { const c = P[2] || P[1]; return { x: (P[0][0] + P[1][0] + c[0]) / 3, y: (P[0][1] + P[1][1] + c[1]) / 3, ang: 0, align: "center", base: "middle", off: 0 }; }
    if (t === "cross") return { x: P[0][0] + 8, y: P[0][1], ang: 0, align: "left", base: "bottom", off: -5 };
    if (t === "long" || t === "short") {
      const G = posGeom(it, P, g), far = Math.abs(G.yT - G.yE) > Math.abs(G.yS - G.yE) ? G.yT : G.yS;
      return { x: (G.x0 + G.x1) / 2, y: (G.yE + far) / 2, ang: 0, align: "center", base: "middle", off: 0 };
    }
    if (t === "pricerange" || t === "daterange") return { x: (P[0][0] + P[1][0]) / 2, y: Math.min(P[0][1], P[1][1]) - 4, ang: 0, align: "center", base: "bottom", off: -14 };
    if (t === "fibext") { const c = P[2] || P[1]; return { x: c[0] + 4, y: c[1], ang: 0, align: "left", base: "top", off: 8 }; }
    if (t === "pricelabel") return { x: P[0][0] + 8, y: P[0][1] - 32, ang: 0, align: "left", base: "bottom", off: -2 };
    if (t === "brush" || t === "highlighter" || t === "path" || t === "polyline") return { x: P[0][0], y: P[0][1], ang: 0, align: "left", base: "bottom", off: -8 };
    if (t === "hline") return { x: g.plotW - 10, y: P[0][1], ang: 0, align: "right", base: "bottom", off: -5 };
    if (t === "hray") return { x: P[0][0] + 8, y: P[0][1], ang: 0, align: "left", base: "bottom", off: -5 };
    if (t === "vline") return { x: P[0][0], y: 12, ang: -Math.PI / 2, align: "right", base: "bottom", off: -6 };
    if (t === "arrowUp" || t === "arrowDown") {
      const s = 7 + (it.width || 2), up = t === "arrowUp";
      return { x: P[0][0], y: P[0][1] + (up ? s * 2.2 + 4 : -s * 2.2 - 4), ang: 0, align: "center", base: up ? "top" : "bottom", off: 0 };
    }
    if (t === "fib") {
      const p1 = it.pts[0].p, p2 = it.pts[1].p, top = Math.min(g.Y(p1), g.Y(p2));
      return { x: (P[0][0] + P[1][0]) / 2, y: top - 16, ang: 0, align: "center", base: "bottom", off: 0 };
    }
    return null;
  }
  // the label's lines laid out in the anchor's own (rotated) frame
  function labelLayout(ctx, A, text) {
    const lines = String(text).split("\n"), lh = LABEL_SIZE * 1.3, n = lines.length;
    ctx.save(); ctx.font = `500 ${LABEL_SIZE}px ${css("--tc-body")}`;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)); ctx.restore();
    const ys = lines.map((_, k) => (A.base === "middle" ? A.off + (k - (n - 1) / 2) * lh : A.base === "bottom" ? A.off - (n - 1 - k) * lh - lh / 2 : A.off + k * lh + lh / 2));
    const x0 = A.align === "center" ? -w / 2 : A.align === "right" ? -w : 0;
    return { lines, ys, box: [x0 - 4, ys[0] - lh / 2 - 2, x0 + w + 4, ys[n - 1] + lh / 2 + 2] };
  }
  function drawLabel(ctx, A, text, col, alpha) {
    const L = labelLayout(ctx, A, text);
    ctx.save(); ctx.translate(A.x, A.y); ctx.rotate(A.ang);
    ctx.font = `500 ${LABEL_SIZE}px ${css("--tc-body")}`; ctx.textAlign = A.align; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    L.lines.forEach((ln, k) => {
      ctx.lineWidth = 3; ctx.strokeStyle = css("--tc-surface"); ctx.globalAlpha = 0.85 * alpha; ctx.strokeText(ln, 0, L.ys[k]);
      ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.fillText(ln, 0, L.ys[k]);
    });
    ctx.restore();
  }
  function inLabel(ctx, A, text, x, y) {
    const [x0, y0, x1, y1] = labelLayout(ctx, A, text).box, dx = x - A.x, dy = y - A.y;
    const u = dx * Math.cos(A.ang) + dy * Math.sin(A.ang), v = -dx * Math.sin(A.ang) + dy * Math.cos(A.ang);
    return u >= x0 && u <= x1 && v >= y0 && v <= y1;
  }
  const HINT = "+ Add text";

  // ---------- simple shapes from draw-more.js ----------
  function shapeFill(sh, it, col) {
    if (!sh.fill) return null;
    if (sh.fill === true) { const F = fillOf(it); return F ? { col: F.col, a: sh.fa != null && !it.fill && it.fillA == null ? sh.fa : F.a } : null; }
    return { col: colorOf(sh.fill), a: sh.fa != null ? sh.fa : 0.12 };
  }
  function txBox(ctx, sh, g) {
    const size = sh.size || 11, lines = String(sh.s).split("\n"), lh = size * 1.3, pad = sh.box ? sh.pad || 4 : 0;
    ctx.save(); ctx.font = `${sh.bold ? 600 : 500} ${size}px ${css("--tc-body")}`;
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + pad * 2, h = lines.length * lh + pad * 2 - (sh.box ? 0 : lh - size);
    ctx.restore();
    const x0 = sh.align === "center" ? sh.x - w / 2 : sh.align === "right" ? sh.x - w : sh.x;
    let y0 = sh.base === "middle" ? sh.y - h / 2 : sh.base === "bottom" ? sh.y - h : sh.base === "top" ? sh.y : sh.y - h / 2, bx = x0;
    if (sh.box && g && sh.x >= 0 && sh.x <= g.plotW && sh.y >= 0 && sh.y <= g.priceH) {   // a note box whose point is on the chart stays fully on it
      bx = Math.max(2, Math.min(g.plotW - w - 2, bx)); y0 = Math.max(2, Math.min(g.priceH - h - 2, y0));
    }
    return { lines, lh, pad, size, x0: bx, y0, w, h };
  }
  function tblBox(ctx, sh) {
    ctx.save(); ctx.font = `500 12px ${css("--tc-body")}`;
    const ncol = Math.max(1, ...sh.rows.map((r) => r.length)), cw = new Array(ncol).fill(24);
    sh.rows.forEach((r) => r.forEach((s, k) => { cw[k] = Math.max(cw[k], ctx.measureText(s).width + 14); }));
    ctx.restore();
    return { cw, rh: 20, w: cw.reduce((a, b) => a + b, 0), h: Math.max(1, sh.rows.length) * 20 };
  }
  function drawShapes(ctx, shapes, it, col, w, ghost, g) {
    const base = ghost ? 0.85 : 1;
    for (const sh of shapes) {
      if (!sh) continue;
      ctx.save();
      ctx.globalAlpha = base * (sh.a != null ? sh.a : 1);
      const sc = sh.col ? colorOf(sh.col) : col;
      const lw = sh.w != null ? sh.w : w;                  // 0 = no outline (the canvas ignores lineWidth 0)
      ctx.strokeStyle = sc; ctx.fillStyle = sc; if (lw > 0) ctx.lineWidth = lw;
      if (sh.dash) ctx.setLineDash(sh.dash);
      if (sh.k === "l") {
        const s = sh.ext ? stretch(sh.x1, sh.y1, sh.x2, sh.y2, sh.ext === 2, true) : [sh.x1, sh.y1, sh.x2, sh.y2];
        if (lw > 0) { ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); }
      } else if (sh.k === "pl" || sh.k === "el") {
        ctx.beginPath();
        if (sh.k === "pl") { sh.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (sh.close) ctx.closePath(); }
        else ctx.ellipse(sh.cx, sh.cy, Math.max(0.5, sh.rx), Math.max(0.5, sh.ry), sh.ang || 0, sh.a0 != null ? sh.a0 : 0, sh.a1 != null ? sh.a1 : Math.PI * 2);
        const F = shapeFill(sh, it, col);
        if (F) { ctx.save(); ctx.fillStyle = F.col; ctx.globalAlpha = base * F.a; ctx.fill(); ctx.restore(); }
        if (lw > 0) ctx.stroke();
      } else if (sh.k === "tx") {
        const B = txBox(ctx, sh, g);
        ctx.font = `${sh.bold ? 600 : 500} ${B.size}px ${css("--tc-body")}`; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.setLineDash([]);
        if (sh.box) {
          ctx.fillStyle = sh.bg ? colorOf(sh.bg) : css("--tc-surface");
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(B.x0, B.y0, B.w, B.h, sh.round || 3); else ctx.rect(B.x0, B.y0, B.w, B.h);
          ctx.fill();
          if (sh.border) { ctx.lineWidth = 1; ctx.strokeStyle = colorOf(sh.border); ctx.stroke(); }
        }
        const fg = sh.box ? (sh.fg || css("--tc-ink")) : sc;
        B.lines.forEach((ln, k) => {
          const ty = B.y0 + B.pad + B.lh * k + (sh.box ? B.lh / 2 : B.size / 2);
          if (sh.halo) { ctx.lineWidth = 3; ctx.strokeStyle = css("--tc-surface"); ctx.lineJoin = "round"; ctx.strokeText(ln, B.x0 + B.pad, ty); }
          ctx.fillStyle = fg; ctx.fillText(ln, B.x0 + B.pad, ty);
        });
      } else if (sh.k === "tbl") {
        const B = tblBox(ctx, sh);
        ctx.setLineDash([]); ctx.lineWidth = 1;
        ctx.fillStyle = css("--tc-surface"); ctx.fillRect(sh.x, sh.y, B.w, B.h);
        ctx.globalAlpha = base * 0.15; ctx.fillStyle = sc; ctx.fillRect(sh.x, sh.y, B.w, B.rh); ctx.globalAlpha = base;
        ctx.strokeStyle = sc; ctx.strokeRect(sh.x + 0.5, sh.y + 0.5, B.w, B.h);
        ctx.font = `500 12px ${css("--tc-body")}`; ctx.textBaseline = "middle"; ctx.fillStyle = css("--tc-ink");
        sh.rows.forEach((r, i) => {
          if (i) { ctx.beginPath(); ctx.moveTo(sh.x, sh.y + i * B.rh + 0.5); ctx.lineTo(sh.x + B.w, sh.y + i * B.rh + 0.5); ctx.stroke(); }
          let cx = sh.x;
          B.cw.forEach((cw, k) => {
            if (k && i === 0) { ctx.beginPath(); ctx.moveTo(cx + 0.5, sh.y); ctx.lineTo(cx + 0.5, sh.y + B.h); ctx.stroke(); }
            ctx.font = `${i === 0 ? 600 : 500} 12px ${css("--tc-body")}`;
            if (r[k]) ctx.fillText(r[k], cx + 7, sh.y + i * B.rh + B.rh / 2);
            cx += cw;
          });
        });
      }
      ctx.restore();
    }
  }
  function hitShapes(ctx, shapes, x, y, it, g) {
    for (const sh of shapes) {
      if (!sh || sh.nohit) continue;
      if (sh.k === "l") {
        const s = sh.ext ? stretch(sh.x1, sh.y1, sh.x2, sh.y2, sh.ext === 2, true) : [sh.x1, sh.y1, sh.x2, sh.y2];
        if (distSeg(x, y, ...s) < TOL) return true;
      } else if (sh.k === "pl" || sh.k === "el") {
        const pts = sh.k === "pl" ? sh.pts : Array.from({ length: 49 }, (_, k) => {
          const a0 = sh.a0 != null ? sh.a0 : 0, a1 = sh.a1 != null ? sh.a1 : Math.PI * 2, t = a0 + (a1 - a0) * (k / 48), ca = Math.cos(sh.ang || 0), sa = Math.sin(sh.ang || 0);
          const ex = Math.cos(t) * sh.rx, ey = Math.sin(t) * sh.ry;
          return [sh.cx + ex * ca - ey * sa, sh.cy + ex * sa + ey * ca];
        });
        const n = pts.length, closed = sh.k === "pl" ? sh.close : sh.a0 == null;
        for (let k = 1; k < n + (closed ? 1 : 0); k++) { const a = pts[k - 1], b = pts[k % n]; if (distSeg(x, y, a[0], a[1], b[0], b[1]) < TOL) return true; }
        if (closed && shapeFill(sh, it, "#000")) {
          let inside = false;
          for (let i = 0, j = n - 1; i < n; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / ((pts[j][1] - pts[i][1]) || 1e-9) + pts[i][0]) inside = !inside;
          if (inside) return true;
        }
      } else if (sh.k === "tx") {
        const B = txBox(ctx, sh, g);
        if (x >= B.x0 - 3 && x <= B.x0 + B.w + 3 && y >= B.y0 - 3 && y <= B.y0 + B.h + 3) return true;
      } else if (sh.k === "tbl") {
        const B = tblBox(ctx, sh);
        if (x >= sh.x && x <= sh.x + B.w && y >= sh.y && y <= sh.y + B.h) return true;
      }
    }
    return false;
  }

  // ---------- drawing one item ----------
  function drawItem(ctx, g, cv, it, selected, ghost, hovered) {
    const P = screenPts(it, cv), col = colorOf(it.color);
    const w = it.type === "brush" ? (it.width || 2) * 2 + 1 : it.type === "highlighter" ? (it.width || 2) * 5 + 6 : it.width || 2;   // brush strokes are drawn thicker
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (ghost) ctx.globalAlpha = 0.85;
    if (it.dash && !TEXTY.has(it.type)) ctx.setLineDash(it.dash === "dot" ? [1, w + 3] : [w * 3 + 3, w * 2 + 2]);   // line style: dashed / dotted
    const seg = (x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    const t = it.type;
    if (t === "trend" || t === "ray" || t === "extended" || t === "arrow") {
      const [a, b] = P;
      const s = stretch(a[0], a[1], b[0], b[1], t === "extended", t === "ray" || t === "extended");
      seg(...s);
      if (t === "arrow") {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 9 + w * 2;
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45));
        ctx.lineTo(b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45));
        ctx.closePath(); ctx.fill();
      }
    } else if (t === "hline") {
      seg(0, Math.round(P[0][1]) + 0.5, g.plotW, Math.round(P[0][1]) + 0.5);
    } else if (t === "hray") {
      seg(P[0][0], Math.round(P[0][1]) + 0.5, g.plotW, Math.round(P[0][1]) + 0.5);
    } else if (t === "vline") {
      seg(Math.round(P[0][0]) + 0.5, 0, Math.round(P[0][0]) + 0.5, g.priceH);
    } else if (t === "arrowUp" || t === "arrowDown") {
      const [x, y] = P[0], up = t === "arrowUp", s = 7 + w;
      ctx.beginPath();
      if (up) { ctx.moveTo(x, y); ctx.lineTo(x + s, y + s * 1.1); ctx.lineTo(x + s * 0.4, y + s * 1.1); ctx.lineTo(x + s * 0.4, y + s * 2.2); ctx.lineTo(x - s * 0.4, y + s * 2.2); ctx.lineTo(x - s * 0.4, y + s * 1.1); ctx.lineTo(x - s, y + s * 1.1); }
      else { ctx.moveTo(x, y); ctx.lineTo(x + s, y - s * 1.1); ctx.lineTo(x + s * 0.4, y - s * 1.1); ctx.lineTo(x + s * 0.4, y - s * 2.2); ctx.lineTo(x - s * 0.4, y - s * 2.2); ctx.lineTo(x - s * 0.4, y - s * 1.1); ctx.lineTo(x - s, y - s * 1.1); }
      ctx.closePath(); ctx.fill();
    } else if (t === "rect") {
      const [a, b] = P, x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), W = Math.abs(a[0] - b[0]), H = Math.abs(a[1] - b[1]);
      const F = fillOf(it);
      if (F) { ctx.fillStyle = F.col; ctx.globalAlpha = F.a; ctx.fillRect(x, y, W, H); ctx.globalAlpha = ghost ? 0.85 : 1; }
      ctx.strokeRect(x, y, W, H);
    } else if (t === "ellipse") {
      if (ghost && P.length === 2 && !it.stage) {
        // step 1: the axis as a line with its ends and middle marked
        seg(P[0][0], P[0][1], P[1][0], P[1][1]);
        ctx.lineWidth = 1.5; ctx.fillStyle = css("--tc-surface"); ctx.strokeStyle = css("--tc-focus") || col;
        for (const [hx, hy] of [P[0], P[1], [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2]]) { ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      } else {
        const E = ellipseGeom(P);
        ctx.beginPath(); ctx.ellipse(E.cx, E.cy, Math.max(E.rx, 0.5), Math.max(E.ry, 0.5), E.ang, 0, Math.PI * 2);
        const F = fillOf(it);
        if (F) { ctx.fillStyle = F.col; ctx.globalAlpha = F.a; ctx.fill(); ctx.globalAlpha = ghost ? 0.85 : 1; }
        ctx.stroke();
        if (ghost && P.length === 3) {          // step 2: show the four handles while sizing
          ctx.lineWidth = 1.5; ctx.fillStyle = css("--tc-surface"); ctx.strokeStyle = css("--tc-focus") || col;
          for (const [hx, hy] of ellipseHandles(E)) { ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        }
      }
    } else if (t === "infoline") {
      const [a, b] = P;
      seg(a[0], a[1], b[0], b[1]);
      drawInfoBox(ctx, g, cv, it, a, b, col);
    } else if (t === "channel") {
      const [a, b] = P, c = P[2] || P[1], dy = c[1] - b[1] - (c[0] - b[0]) * ((b[1] - a[1]) / ((b[0] - a[0]) || 1));
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0], b[1] + dy); ctx.lineTo(a[0], a[1] + dy); ctx.closePath();
      const F = fillOf(it);
      if (F) { ctx.fillStyle = F.col; ctx.globalAlpha = F.a; ctx.fill(); ctx.globalAlpha = ghost ? 0.85 : 1; }
      seg(a[0], a[1], b[0], b[1]); seg(a[0], a[1] + dy, b[0], b[1] + dy);
      ctx.setLineDash([4, 4]); ctx.lineWidth = 1; seg(a[0], a[1] + dy / 2, b[0], b[1] + dy / 2); ctx.setLineDash([]);
    } else if (t === "fib") {
      const [a, b] = P, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
      const p1 = it.pts[0].p, p2 = it.pts[1].p;
      ctx.font = `500 11px ${css("--tc-body")}`; ctx.textBaseline = "bottom";
      let prevY = null;
      FIB.forEach((lv, k) => {
        const price = p2 + (p1 - p2) * lv, y = Math.round(g.Y(price)) + 0.5;
        if (prevY != null) { ctx.fillStyle = FIB_COL[k]; ctx.globalAlpha = 0.08; ctx.fillRect(x0, Math.min(prevY, y), x1 - x0, Math.abs(y - prevY)); }
        ctx.globalAlpha = ghost ? 0.85 : 1; ctx.strokeStyle = FIB_COL[k]; ctx.lineWidth = 1.2;
        seg(x0, y, x1, y);
        ctx.fillStyle = FIB_COL[k];
        ctx.fillText(`${lv} (${fmtP(price)})`, x0 + 3, y - 2);
        prevY = y;
      });
      ctx.strokeStyle = col; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; seg(a[0], a[1], b[0], b[1]); ctx.setLineDash([]);
    } else if (MORE[t]) {
      drawShapes(ctx, MORE[t].geom(it, P, { g, cv, c: cv.data, col, w, ghost, fmtP, label: it.label }), it, col, w, ghost, g);
    } else if (t === "path" || t === "polyline" || t === "brush") {
      ctx.beginPath(); P.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      if (t === "path" && P.length > 1) {   // small arrowhead at the end, like a path drawing
        const a = P[P.length - 2], b = P[P.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 8 + w * 1.5;
        ctx.beginPath(); ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45));
        ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)); ctx.stroke();
      }
    } else if (t === "highlighter") {
      ctx.globalAlpha = ghost ? 0.3 : 0.35;
      ctx.beginPath(); P.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (t === "angle") {
      const [a, b] = P;
      seg(a[0], a[1], b[0], b[1]);
      const len = Math.max(40, Math.abs(b[0] - a[0]));
      ctx.lineWidth = 1; ctx.setLineDash([4, 4]); seg(a[0], a[1], a[0] + (b[0] >= a[0] ? len : -len), a[1]); ctx.setLineDash([]);
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      const r = Math.min(36, len * 0.6), dir = b[0] >= a[0] ? 0 : Math.PI;
      ctx.beginPath(); ctx.arc(a[0], a[1], r, Math.min(dir, -ang), Math.max(dir, -ang)); ctx.stroke();
      ctx.font = `600 11px ${css("--tc-body")}`; ctx.textBaseline = "middle";
      ctx.fillText(`${Math.round(ang * 180 / Math.PI)}°`, a[0] + (b[0] >= a[0] ? r + 6 : -r - 30), a[1] - 8);
    } else if (t === "cross") {
      const [x, y] = P[0];
      seg(0, Math.round(y) + 0.5, g.plotW, Math.round(y) + 0.5);
      seg(Math.round(x) + 0.5, 0, Math.round(x) + 0.5, g.priceH);
    } else if (t === "circle") {
      const [a, b] = P, r = Math.max(0.5, Math.hypot(b[0] - a[0], b[1] - a[1]));
      ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, Math.PI * 2);
      const F = fillOf(it);
      if (F) { ctx.fillStyle = F.col; ctx.globalAlpha = F.a; ctx.fill(); ctx.globalAlpha = ghost ? 0.85 : 1; }
      ctx.stroke();
    } else if (t === "triangle") {
      const [a, b] = P, c = P[2] || P[1];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
      const F = fillOf(it);
      if (F) { ctx.fillStyle = F.col; ctx.globalAlpha = F.a; ctx.fill(); ctx.globalAlpha = ghost ? 0.85 : 1; }
      ctx.stroke();
    } else if (t === "fibext") {
      const [a, b] = P, c = P[2] || P[1], move = it.pts[1].p - it.pts[0].p, base = (it.pts[2] || it.pts[1]).p;
      ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); ctx.setLineDash([]);
      const x0 = c[0], x1 = c[0] + Math.max(60, Math.abs(b[0] - a[0]));
      ctx.font = `500 11px ${css("--tc-body")}`; ctx.textBaseline = "bottom";
      FIBX.forEach((lv, k) => {
        const price = base + move * lv, y = Math.round(g.Y(price)) + 0.5;
        ctx.strokeStyle = FIBX_COL[k]; ctx.fillStyle = FIBX_COL[k]; ctx.lineWidth = 1.2;
        seg(x0, y, x1, y); ctx.fillText(`${lv} (${fmtP(price)})`, x0 + 3, y - 2);
      });
    } else if (t === "long" || t === "short") {
      const G = posGeom(it, P, g), W = G.x1 - G.x0, up = "#089981", dn = "#F23645";
      ctx.globalAlpha = 0.18; ctx.fillStyle = up; ctx.fillRect(G.x0, Math.min(G.yE, G.yT), W, Math.abs(G.yT - G.yE));
      ctx.fillStyle = dn; ctx.fillRect(G.x0, Math.min(G.yE, G.yS), W, Math.abs(G.yS - G.yE));
      ctx.globalAlpha = ghost ? 0.85 : 1; ctx.lineWidth = 1;
      ctx.strokeStyle = up; seg(G.x0, G.yT, G.x1, G.yT);
      ctx.strokeStyle = dn; seg(G.x0, G.yS, G.x1, G.yS);
      ctx.strokeStyle = css("--tc-ink"); seg(G.x0, G.yE, G.x1, G.yE);
      const risk = Math.abs(G.entry - G.stop), rr = risk ? Math.abs(G.target - G.entry) / risk : 0, mx = (G.x0 + G.x1) / 2;
      const ml = G.x0 + 12;
      boxText(ctx, [`Target ${fmtP(G.target)}  ${pctTxt(G.entry, G.target)}`], mx, G.yT + (G.yT < G.yE ? -12 : 12), up, "#FFFFFF", ml);
      boxText(ctx, [`Stop ${fmtP(G.stop)}  ${pctTxt(G.entry, G.stop)}`], mx, G.yS + (G.yS > G.yE ? 12 : -12), dn, "#FFFFFF", ml);
      boxText(ctx, [`Entry ${fmtP(G.entry)}  ·  Risk:Reward 1 : ${rr.toFixed(2)}`], mx, G.yE, css("--tc-ink"), css("--tc-surface"), ml);
    } else if (t === "pricerange" || t === "daterange") {
      const [a, b] = P, col2 = it.pts[1].p >= it.pts[0].p ? "#2962FF" : "#F23645";
      ctx.globalAlpha = 0.12; ctx.fillStyle = col2;
      ctx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
      ctx.globalAlpha = ghost ? 0.85 : 1; ctx.strokeStyle = col2; ctx.fillStyle = col2; ctx.lineWidth = 1.3;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (t === "pricerange") {
        seg(Math.min(a[0], b[0]), a[1], Math.max(a[0], b[0]), a[1]); seg(Math.min(a[0], b[0]), b[1], Math.max(a[0], b[0]), b[1]); seg(mx, a[1], mx, b[1]);
        boxText(ctx, [pctTxt(it.pts[0].p, it.pts[1].p)], mx, b[1] + (b[1] < a[1] ? -14 : 14), col2, "#FFFFFF");
      } else {
        seg(a[0], Math.min(a[1], b[1]), a[0], Math.max(a[1], b[1])); seg(b[0], Math.min(a[1], b[1]), b[0], Math.max(a[1], b[1])); seg(a[0], my, b[0], my);
        boxText(ctx, [barsDays(cv, it.pts[0], it.pts[1])], mx, Math.max(a[1], b[1]) + 14, col2, "#FFFFFF");
      }
    } else if (t === "pricelabel") {
      const [x, y] = P[0];
      ctx.font = `600 11px ${css("--tc-body")}`; ctx.textBaseline = "middle";
      const txt = fmtP(it.pts[0].p), tw = ctx.measureText(txt).width + 12;
      ctx.fillRect(x + 7, y - 30, tw, 20); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y - 16); ctx.lineTo(x + 14, y - 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = it.color === "#F9C80E" ? "#1A1A1A" : (it.color === "ink" || !it.color ? css("--tc-surface") : "#FFFFFF");
      ctx.fillText(txt, x + 13, y - 20);
    } else if (t === "text") {
      const [x, y] = P[0], size = 11 + (it.width || 2) * 2;
      ctx.font = `500 ${size}px ${css("--tc-body")}`; ctx.textBaseline = "middle";
      const lines = String(it.text || "").split("\n");
      lines.forEach((ln, k) => {
        ctx.lineWidth = 3; ctx.strokeStyle = css("--tc-surface"); ctx.globalAlpha = 0.85; ctx.strokeText(ln, x, y + k * size * 1.25);
        ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.fillText(ln, x, y + k * size * 1.25);
      });
    }
    // the drawing's own text, or a faint "+ Add text" inside a selected closed shape
    if (!TEXTY.has(t) && !(ghost && it.stage == null && t === "ellipse" && P.length === 2)) {
      const A = labelAnchor(it, P, g);
      if (A && it.label) drawLabel(ctx, A, it.label, col, ghost ? 0.85 : 1);
      else if (A && selected && CLOSED.has(t) && !g.mini) drawLabel(ctx, A, HINT, col, 0.55);
    }
    if (selected || hovered) {                           // TradingView shows a drawing's points on hover too
      ctx.setLineDash([]);
      ctx.globalAlpha = 1; ctx.lineWidth = 1.5; ctx.strokeStyle = css("--tc-focus") || col; ctx.fillStyle = css("--tc-surface");
      if (it.locked) {                                   // locked: a small padlock at the first point instead of handles
        const [x, y] = P[0] || [0, 0];
        ctx.fillStyle = css("--tc-focus") || col; ctx.fillRect(x - 4, y - 1, 8, 6);
        ctx.beginPath(); ctx.arc(x, y - 2, 2.6, Math.PI, 0); ctx.stroke();
      } else for (const [x, y] of handlePts(it, P, g)) { ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    ctx.restore();
  }
  // where the drag handles sit
  function handlePts(it, P, g) {
    if (it.type === "ellipse" && P.length === 3) return ellipseHandles(ellipseGeom(P));
    if (it.type === "hline") return [[Math.min(g.plotW - 24, Math.max(24, P[0][0])), P[0][1]]];
    if (it.type === "vline") return [[P[0][0], Math.min(g.priceH - 20, Math.max(20, P[0][1]))]];
    if (it.type === "brush" || it.type === "highlighter") return [];
    if (it.type === "long" || it.type === "short") {   // entry, target, stop on the left edge; width on the right
      const G = posGeom(it, P, g);
      return [[G.x0, G.yE], [G.x0, G.yT], [G.x0, G.yS], [G.x1, G.yE]];
    }
    if (TEXTY.has(it.type) || it.type === "arrowUp" || it.type === "arrowDown" || it.type === "pricelabel" || (MORE[it.type] && MORE[it.type].kind === "one")) return [P[0]];
    if (it.type === "cross") return [[Math.min(g.plotW - 24, Math.max(24, P[0][0])), P[0][1]]];
    // width point of a channel: on the middle of the parallel line, as in TradingView, not where the width was
    // clicked (that can be far outside the channel). Dragging it from there sets the width the same way.
    if ((it.type === "channel" || it.type === "fibchannel") && P.length === 3) {
      const [a, b, c] = P, dy = c[1] - b[1] - (c[0] - b[0]) * ((b[1] - a[1]) / ((b[0] - a[0]) || 1));
      return [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + dy]];
    }
    if (it.type === "flattop" && P.length === 3) return [P[0], P[1], [(P[0][0] + P[1][0]) / 2, P[2][1]]];   // on the flat line
    return P;
  }

  // price tags on the scale for horizontal lines
  function drawAxisTags(ctx, g, cv, items, sel) {
    ctx.save(); ctx.font = `${g.mini ? 10 : 11}px ${css("--tc-body")}`; ctx.textBaseline = "middle";
    for (const it of items) {
      if (it.type !== "hline" && it.type !== "hray" && !(it === sel && it.pts.length)) continue;
      let pts = it.type === "hline" || it.type === "hray" ? [it.pts[0]] : it === sel ? it.pts : [];
      if (it === sel && (it.type === "channel" || it.type === "fibchannel" || it.type === "flattop") && pts.length === 3) {
        const H = handlePts(it, screenPts(it, cv), g);           // the width point's tag where its handle is drawn
        pts = [pts[0], pts[1], { ...pts[2], p: g.priceAt(H[2][1]) }];
      }
      for (const a of pts) {
        const y = cv.y(a); if (y < 0 || y > g.priceH) continue;
        const th = g.mini ? 15 : 18;
        ctx.fillStyle = colorOf(it.color); ctx.fillRect(g.plotW + 1, y - th / 2, g.axisW - 2, th);
        ctx.fillStyle = it.color === "#F9C80E" ? "#1A1A1A" : (it.color === "ink" || !it.color ? css("--tc-surface") : "#FFFFFF");
        ctx.fillText(fmtP(a.p), g.plotW + 6, y);
      }
    }
    ctx.restore();
  }

  // the ruler: a shaded box with the price change, % change, bars and days
  function drawRuler(ctx, g, cv, r, dates) {
    const [a, b] = r.pts, x1 = cv.x(a), y1 = cv.y(a), x2 = cv.x(b), y2 = cv.y(b);
    const upMove = b.p >= a.p, col = upMove ? "#2962FF" : "#F23645";
    ctx.save();
    ctx.fillStyle = col; ctx.globalAlpha = 0.14;
    ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 1.3;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    ctx.beginPath(); ctx.moveTo(mx, y1); ctx.lineTo(mx, y2); ctx.moveTo(x1, my); ctx.lineTo(x2, my); ctx.stroke();
    // arrowheads at the end of the move
    const head = (x, y, dx, dy) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * 6 - dy * 4, y - dy * 6 + dx * 4); ctx.lineTo(x - dx * 6 + dy * 4, y - dy * 6 - dx * 4); ctx.closePath(); ctx.fill(); };
    ctx.fillStyle = col;
    if (Math.abs(y2 - y1) > 10) head(mx, y2, 0, Math.sign(y2 - y1));
    if (Math.abs(x2 - x1) > 10) head(x2, my, Math.sign(x2 - x1), 0);
    const i1 = cv.idxOf(a), i2 = cv.idxOf(b), bars = Math.round(i2 - i1);
    const dP = b.p - a.p, pct = a.p ? (dP / a.p) * 100 : 0;
    let days;
    const k1 = Math.round(i1), k2 = Math.round(i2);
    if (k1 >= 0 && k2 >= 0 && k1 < dates.length && k2 < dates.length) days = Math.round((new Date(dates[k2]) - new Date(dates[k1])) / 864e5);
    else days = Math.round(bars * 7 / 5);
    const l1 = `${dP >= 0 ? "+" : ""}${fmtP(dP)} (${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%)`;
    const l2 = `${bars} bars, ${days}d`;
    ctx.font = `500 12px ${css("--tc-body")}`; ctx.textBaseline = "middle";
    const w = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 16, h = 38;
    let bx = mx - w / 2, by = upMove ? Math.min(y1, y2) - h - 6 : Math.max(y1, y2) + 6;
    bx = Math.max(2, Math.min(g.plotW - w - 2, bx)); by = Math.max(2, Math.min(g.priceH - h - 2, by));
    ctx.fillStyle = col; ctx.globalAlpha = 0.92; ctx.fillRect(bx, by, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = "#FFFFFF"; ctx.fillText(l1, bx + 8, by + 12); ctx.fillText(l2, bx + 8, by + 27);
    ctx.restore();
  }

  // alert levels for the stock on the chart: dotted orange line with a bell tag
  function drawAlerts(ctx, g, alerts) {
    if (!alerts || !alerts.length) return;
    ctx.save(); ctx.font = `500 11px ${css("--tc-body")}`; ctx.textBaseline = "middle";
    for (const al of alerts) {
      if (al.price == null) continue;
      const y = Math.round(g.Y(al.price)) + 0.5;
      if (y < 0 || y > g.priceH) continue;
      ctx.strokeStyle = "#FF9800"; ctx.lineWidth = 1.2; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(g.plotW, y); ctx.stroke(); ctx.setLineDash([]);
      const label = `🔔 ${al.type === "below" ? "below" : "above"} ${fmtP(al.price)}`;
      const w = ctx.measureText(label).width + 10;
      ctx.fillStyle = "#FF9800"; ctx.fillRect(g.plotW - w - 4, y - 9, w, 18);
      ctx.fillStyle = "#1A1A1A"; ctx.fillText(label, g.plotW - w + 1, y + 0.5);
    }
    ctx.restore();
  }

  // ---------- hit testing ----------
  function hitItem(it, x, y, g, cv, ctx) {
    const P = screenPts(it, cv), t = it.type;
    if (it.label) { const A = labelAnchor(it, P, g); if (A && inLabel(ctx, A, it.label, x, y)) return true; }
    if (t === "trend" || t === "arrow" || t === "ray" || t === "extended") {
      const s = stretch(P[0][0], P[0][1], P[1][0], P[1][1], t === "extended", t === "ray" || t === "extended");
      return distSeg(x, y, ...s) < TOL;
    }
    if (t === "hline") return Math.abs(y - P[0][1]) < TOL;
    if (t === "hray") return Math.abs(y - P[0][1]) < TOL && x >= P[0][0] - TOL;
    if (t === "vline") return Math.abs(x - P[0][0]) < TOL;
    if (t === "arrowUp") return Math.abs(x - P[0][0]) < 12 && y > P[0][1] - 4 && y < P[0][1] + 26;
    if (t === "arrowDown") return Math.abs(x - P[0][0]) < 12 && y < P[0][1] + 4 && y > P[0][1] - 26;
    if (t === "rect") {
      const x0 = Math.min(P[0][0], P[1][0]) - TOL, x1 = Math.max(P[0][0], P[1][0]) + TOL;
      const y0 = Math.min(P[0][1], P[1][1]) - TOL, y1 = Math.max(P[0][1], P[1][1]) + TOL;
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    }
    if (t === "ellipse") {
      const E = ellipseGeom(P), dx = x - E.cx, dy = y - E.cy;
      const u = dx * Math.cos(E.ang) + dy * Math.sin(E.ang), v = -dx * Math.sin(E.ang) + dy * Math.cos(E.ang);
      return (u / (E.rx + TOL)) ** 2 + (v / (E.ry + TOL)) ** 2 <= 1;
    }
    if (t === "infoline") return distSeg(x, y, P[0][0], P[0][1], P[1][0], P[1][1]) < TOL;
    if (t === "channel") {
      const [a, b] = P, c = P[2] || P[1], dy = c[1] - b[1] - (c[0] - b[0]) * ((b[1] - a[1]) / ((b[0] - a[0]) || 1));
      if (distSeg(x, y, a[0], a[1], b[0], b[1]) < TOL || distSeg(x, y, a[0], a[1] + dy, b[0], b[1] + dy) < TOL) return true;
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]);
      if (x < x0 || x > x1) return false;
      const yl = a[1] + (b[1] - a[1]) * ((x - a[0]) / ((b[0] - a[0]) || 1));
      return (y - yl) * (y - yl - dy) <= 0;
    }
    if (t === "fib") {
      const x0 = Math.min(P[0][0], P[1][0]) - TOL, x1 = Math.max(P[0][0], P[1][0]) + TOL;
      if (x < x0 || x > x1) return false;
      const p1 = it.pts[0].p, p2 = it.pts[1].p;
      return FIB.some((lv) => Math.abs(g.Y(p2 + (p1 - p2) * lv) - y) < TOL);
    }
    if (t === "angle") return distSeg(x, y, P[0][0], P[0][1], P[1][0], P[1][1]) < TOL;
    if (t === "cross") return Math.abs(y - P[0][1]) < TOL || Math.abs(x - P[0][0]) < TOL;
    if (t === "circle") { const r = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]); return Math.hypot(x - P[0][0], y - P[0][1]) <= r + TOL; }
    if (t === "triangle") {
      const T = [P[0], P[1], P[2] || P[1]];
      return inTri(x, y, T) || T.some((a, k) => { const b = T[(k + 1) % 3]; return distSeg(x, y, a[0], a[1], b[0], b[1]) < TOL; });
    }
    if (t === "fibext") {
      const c = P[2] || P[1], x0 = c[0] - TOL, x1 = c[0] + Math.max(60, Math.abs(P[1][0] - P[0][0])) + TOL;
      const move = it.pts[1].p - it.pts[0].p, base = (it.pts[2] || it.pts[1]).p;
      return (x >= x0 && x <= x1 && FIBX.some((lv) => Math.abs(g.Y(base + move * lv) - y) < TOL))
        || distSeg(x, y, P[0][0], P[0][1], P[1][0], P[1][1]) < TOL || distSeg(x, y, P[1][0], P[1][1], c[0], c[1]) < TOL;
    }
    if (t === "long" || t === "short") {
      const G = posGeom(it, P, g);
      return x >= G.x0 - TOL && x <= G.x1 + TOL && y >= Math.min(G.yT, G.yS) - TOL && y <= Math.max(G.yT, G.yS) + TOL;
    }
    if (t === "pricerange" || t === "daterange") {
      return x >= Math.min(P[0][0], P[1][0]) - TOL && x <= Math.max(P[0][0], P[1][0]) + TOL && y >= Math.min(P[0][1], P[1][1]) - TOL && y <= Math.max(P[0][1], P[1][1]) + TOL;
    }
    if (t === "pricelabel") return x >= P[0][0] - 4 && x <= P[0][0] + 90 && y >= P[0][1] - 32 && y <= P[0][1] + 4;
    if (t === "highlighter") {
      const tol = TOL + (it.width || 2) * 2.5;
      for (let k = 1; k < P.length; k++) if (distSeg(x, y, P[k - 1][0], P[k - 1][1], P[k][0], P[k][1]) < tol) return true;
      return false;
    }
    if (MORE[t]) return hitShapes(ctx, MORE[t].geom(it, P, { g, cv, c: cv.data, col: colorOf(it.color), w: it.width || 2, ghost: false, fmtP, label: it.label }), x, y, it, g);
    if (t === "path" || t === "polyline" || t === "brush") {
      for (let k = 1; k < P.length; k++) if (distSeg(x, y, P[k - 1][0], P[k - 1][1], P[k][0], P[k][1]) < TOL) return true;
      return false;
    }
    if (t === "text") {
      const size = 11 + (it.width || 2) * 2, lines = String(it.text || "").split("\n");
      ctx.save(); ctx.font = `500 ${size}px ${css("--tc-body")}`;
      const w = Math.max(...lines.map((l) => ctx.measureText(l).width)); ctx.restore();
      return x >= P[0][0] - 4 && x <= P[0][0] + w + 4 && y >= P[0][1] - size && y <= P[0][1] + size * 1.25 * (lines.length - 1) + size;
    }
    return false;
  }

  // =====================================================================
  // The layer that lives on the main chart
  // =====================================================================
  class Layer {
    constructor(chart, bar, opts = {}) {
      this.chart = chart; this.bar = bar; this.cv = chart.cv;
      this.floatEl = opts.float || null; this.statusEl = opts.status || null;
      this.tool = "cursor"; this.items = []; this.sel = null; this.temp = null; this.ruler = null; this.drag = null;
      this.sym = null; this.dates = []; this.dmap = new Map(); this.undo = []; this.alerts = [];
      const p = (() => { try { return JSON.parse(localStorage.getItem(PKEY) || "{}"); } catch (e) { return {}; } })();
      this.color = p.color || "#2962FF"; this.width = p.width || 2; this.magnet = !!p.magnet; this.keep = false; this.hidden = !!p.hidden;   // keep: off on every visit, so a tool draws once
      this.fill = p.fill || null; this.fillA = p.fillA != null ? p.fillA : null;   // fill for new closed shapes (null: the line colour)
      this.fav = Array.isArray(p.fav) ? p.fav.filter((id) => KIND[id]) : DEF_FAV.slice();   // starred tools on the floating bar
      this.grp = p.grp && typeof p.grp === "object" ? p.grp : {};                         // last tool used in each group
      this.fpos = p.fpos && typeof p.fpos.fx === "number" ? p.fpos : null;               // floating bar position (share of the chart)
      this.onAlertLine = null;           // set by the page: (symbol, drawing) => open the Create alert window
      this.onAlertKey = null;            // set by the page: Alt + A => open the Create alert window
      this.view = !!opts.view;           // shows the drawings of another chart (dual.js): nothing can be drawn or changed here
      this.onSave = null;                // called after every change, for that second chart
      if (this.view) return;
      if (bar) this.buildBar();
      // drawings arriving from another device (the cloud sync writes them into this browser's storage)
      this.onStore = (e) => {
        if (!this.sym || e.key !== SKEY(this.sym) || !this.cv.isConnected) return;
        if (this.drag || this.temp || this.editing) return;   // mid-edit: the next save merges in the cloud
        this.items = load(this.sym); this.fitScale();
        if (this.sel && !this.items.includes(this.sel)) this.sel = this.items.find((x) => x.id === this.sel.id) || null;
        this.chart.draw();
      };
      window.addEventListener("storage", this.onStore);
      document.addEventListener("keydown", (e) => this.key(e));
      if (window.ibsAlerts) window.ibsAlerts.onChange(() => this.refreshAlerts());
    }
    prefs() { try { localStorage.setItem(PKEY, JSON.stringify({ color: this.color, width: this.width, magnet: this.magnet, hidden: this.hidden, fill: this.fill, fillA: this.fillA, fav: this.fav, grp: this.grp, fpos: this.fpos })); } catch (e) { /* ignore */ } if (this.onSave) this.onSave(); }
    /** after a split or bonus the candles are on a new price scale: bring the drawings along (tc-splits.js) */
    fitScale() {
      const c = this.data;
      if (!c || !window.TCSplits || !this.items.length || c.symbol !== this.sym || this.drag || this.temp || this.editing) return;
      const r = window.TCSplits.fit(this.items, c.d, c.c, c.splits || null);
      if (r.moved) { this.undo = []; this.redo = []; }
      if (r.changed) this.persist();
    }
    refreshAlerts() { this.alerts = window.ibsAlerts && this.sym ? window.ibsAlerts.forSymbol(this.sym) : []; this.redraw(); }

    setData(c) {
      this.dates = c.d; this.dmap = new Map(c.d.map((d, i) => [d, i]));
      const sym = c.symbol || null;
      if (sym !== this.sym) {
        this.sym = sym; this.items = sym ? load(sym) : []; this.sel = null; this.temp = null; this.ruler = null; this.undo = []; this.redo = [];
        this.closeText();
      }
      this.data = c;
      this.fitScale();
      this.alerts = window.ibsAlerts && sym ? window.ibsAlerts.forSymbol(sym) : [];
      this.syncBar();
    }
    /** The geometry of the pane being drawn in (this.pane): the price pane, or volume / RS with their own
        value scale and y measured from that pane's top. */
    get g() { return this.paneG(this.pane); }
    paneG(id) {
      const G = this.chart.geo, P = G && G.panes && id && id !== "price" ? G.panes[id] : null;
      return P ? { ...G, Y: P.Y, priceAt: P.priceAt, priceH: P.h, top: P.top, pane: id } : G;
    }
    /** The pane at canvas y (null in the gaps and the date row). */
    paneAt(y) {
      const G = this.chart.geo;
      if (!G || !G.panes) return "price";
      for (const id in G.panes) { const P = G.panes[id]; if (P.h > 0 && y >= P.top && y <= P.top + P.h) return id; }
      return null;
    }
    /** A copy of a pointer event with y measured from the top of pane id. */
    local(e, id) {
      const G = this.chart.geo, P = G && G.panes && G.panes[id];
      return { offsetX: e.offsetX, offsetY: e.offsetY - (P ? P.top : 0), button: e.button, pointerType: e.pointerType, shiftKey: e.shiftKey, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
    }
    onPane(it) { return (it.pane || "price") === (this.pane || "price"); }
    down(e) {
      if (this.view) return false;
      const id = this.temp ? this.temp.pane || "price" : this.paneAt(e.offsetY);
      if (!id) return false;
      // a position (long / short) and the price-only tools belong on the price pane
      if (id !== "price" && !this.temp && (this.tool === "long" || this.tool === "short")) return false;
      this.pane = id;
      const r = this._down(this.local(e, id));
      if (this.temp && !this.temp.pane) this.temp.pane = id;
      return r;
    }
    move(e, pressed) {
      if (this.view) return false;
      const id = this.drag ? this.drag.item.pane || "price" : this.temp ? this.temp.pane || "price" : this.paneAt(e.offsetY);
      if (!id) {
        if (this.hoverIt) { this.hoverIt = null; this.redraw(); }
        this.cv.classList.remove("over-handle", "over-drawing");
        return false;
      }
      this.pane = id;
      return this._move(this.local(e, id), pressed);
    }
    up(e) {
      if (this.drag) this.pane = this.drag.item.pane || "price";
      else if (this.temp) this.pane = this.temp.pane || "price";
      return this._up(this.local(e, this.pane || "price"));
    }
    dblclick(e) {
      if (this.view) return false;
      const id = this.temp ? this.temp.pane || "price" : this.paneAt(e.offsetY);
      if (!id) return false;
      this.pane = id;
      return this._dblclick(this.local(e, id));
    }
    conv() { const cv = makeConv(this.g, this.dates, this.dmap); cv.data = this.chart.c; return cv; }
    redraw() { this.chart.draw(); }
    persist() { if (this.view) return; if (window.TCSplits && this.data && this.data.symbol === this.sym) window.TCSplits.stamp(this.items, this.data.d, this.data.c); if (this.sym) save(this.sym, this.items); if (this.onSave) this.onSave(); }
    /** (view) take over the drawings of the chart they are made on */
    reload(from) { this.items = this.sym ? load(this.sym) : []; this.hidden = from.hidden; this.fitScale(); this.redraw(); }
    snapshot() { this.undo.push(JSON.stringify(this.items)); if (this.undo.length > 60) this.undo.shift(); this.redo = []; }
    undoLast() {
      if (!this.undo.length) return;
      (this.redo = this.redo || []).push(JSON.stringify(this.items));
      this.items = JSON.parse(this.undo.pop()); this.sel = null; this.persist(); this.syncBar(); this.redraw();
    }
    redoLast() {
      if (!this.redo || !this.redo.length) return;
      this.undo.push(JSON.stringify(this.items));
      this.items = JSON.parse(this.redo.pop()); this.sel = null; this.persist(); this.syncBar(); this.redraw();
    }
    // a copy of a drawing, a few bars to the right (Clone button, Ctrl+V after Ctrl+C)
    cloneOf(src) {
      if (!src) return;
      const cv = this.conv(), dI = Math.max(3, Math.round(30 / Math.max(1, this.g.step)));
      const it = JSON.parse(JSON.stringify(src)); it.id = uid(); delete it.locked;
      it.pts = it.pts.map((o) => ({ ...cv.anchor(cv.idxOf(o) + dI, 0), p: o.p }));
      this.snapshot(); this.items.push(it); this.sel = it; this.persist(); this.syncBar(); this.redraw();
    }

    // a chart point under the pointer: snapped to a bar, and with the magnet on to its open, high, low or close
    pointAt(x, y, snap = true) {
      const g = this.g, cv = this.conv();
      let idx = cv.idxAt(x); if (snap) idx = Math.round(idx);
      let p = g.priceAt(y);
      const c = this.chart.c, i = Math.round(idx);
      if (this.magnet && (this.pane || "price") === "price" && c && i >= 0 && i < c.c.length) {
        let best = null, bd = 30;
        for (const v of [c.o[i], c.h[i], c.l[i], c.c[i]]) { const d = Math.abs(g.Y(v) - y); if (d < bd) { bd = d; best = v; } }
        if (best != null) p = best;
      }
      return cv.anchor(idx, p);
    }
    inPrice(x, y) { const g = this.g; return !!g && x >= 0 && x <= g.plotW && y >= 0 && y <= g.priceH; }

    setTool(id) {
      for (const [gid, , ids] of GROUPS) if (ids.includes(id)) { this.grp[gid] = id; this.prefs(); }
      if (this.temp && KIND[this.temp.type] === "path" && this.temp.pts.length > 2) this.finishPath();
      this.temp = null; this.tool = id; this.closeText();
      if (id !== "cursor") this.sel = null;
      this.cv.classList.toggle("drawing", id !== "cursor");
      this.syncBar(); this.redraw();
    }

    // ---------- pointer events (called by the chart through the pane wrappers above) ----------
    _down(e) {
      const g = this.g; if (!g || !this.chart.c) return false;
      if (e.pointerType === "mouse" && e.button !== 0) return false;
      const x = e.offsetX, y = e.offsetY;
      if (this.ruler && !this.temp) { this.ruler = null; this.redraw(); }
      const q = this.temp;
      if (q && q.quick && q.follow) {                    // Shift + click, move, click: this click sets the end
        if (this.inPrice(x, y)) q.pts[1] = this.pointAt(x, y);
        this.press = null; this.finish(); return true;
      }
      if (this.tool === "cursor") {
        if (e.shiftKey && this.inPrice(x, y)) {          // Shift + drag: quick ruler
          const pt = this.pointAt(x, y);
          this.temp = { type: "ruler", pts: [pt, { ...pt }], quick: true }; this.press = { x, y, moved: false };
          return true;
        }
        if (this.hidden) return false;
        const cv = this.conv();
        if (this.onHint(x, y)) { this.openLabel(this.sel); return true; }
        // an end point (handle) under the pointer drags only that point, as in TradingView, whether or not the
        // drawing is selected yet; the selected drawing goes first, then the others from the top. Moving the whole
        // drawing needs a press on its body, away from the points.
        const hk = this.handleAt(x, y);
        if (hk) {
          this.snapshot(); this.sel = hk.item; this.drag = { kind: "handle", item: hk.item, h: hk.h };
          this.syncBar(); this.redraw(); return true;
        }
        const hit = this.hitAt(x, y);
        if (hit && hit.locked) { this.sel = hit; this.syncBar(); this.redraw(); return true; }   // locked: select only
        if (hit) {
          this.snapshot();
          this.sel = hit; this.drag = { kind: "move", item: hit, x, y, orig: JSON.parse(JSON.stringify(hit.pts)), moved: false };
          this.syncBar(); this.redraw();
          return true;
        }
        if (this.sel) { this.sel = null; this.syncBar(); this.redraw(); }
        return false;                                     // nothing here: let the chart pan
      }
      if (!this.inPrice(x, y)) return false;
      const kind = KIND[this.tool], pt = this.pointAt(x, y, kind !== "brush");
      if (kind === "one") { this.commit({ type: this.tool, pts: [pt] }); return true; }
      if (kind === "text") { this.openText(x, y, pt); return true; }
      if (kind === "brush") { this.temp = { type: this.tool, pts: [pt] }; this.press = { x, y }; return true; }
      if (kind === "path") {
        if (!this.temp) this.temp = { type: this.tool, pts: [pt, { ...pt }] };
        else { this.temp.pts[this.temp.pts.length - 1] = pt; this.temp.pts.push({ ...pt }); }
        this.redraw(); return true;
      }
      if (kind === "multi") {                             // n clicks (a drag also places the second point)
        if (!this.temp) { this.temp = { type: this.tool, pts: [pt, { ...pt }] }; this.press = { x, y, moved: false }; }
        else this.addPoint(pt);
        this.redraw(); return true;
      }
      if (kind === "channel" && this.temp && this.temp.stage === 2) { this.temp.pts[2] = this.tool === "ellipse" ? this.pointAt(x, y, false) : pt; this.finish(); return true; }
      // two-point tools: drag from the first point to the second, or click twice
      if (this.temp) { this.temp.pts[1] = pt; this.afterSecond(); return true; }
      this.temp = { type: this.tool, pts: [pt, { ...pt }] }; this.press = { x, y, moved: false };
      this.redraw();
      return true;
    }
    _move(e, pressed) {
      const g = this.g; if (!g || !this.chart.c) return false;
      const x = e.offsetX, y = e.offsetY;
      if (this.drag) {
        const it = this.drag.item, cv = this.conv();
        if (this.drag.kind === "handle") {
          const keepX = it.type === "hline", keepY = it.type === "vline";
          if ((it.type === "long" || it.type === "short") && it.pts.length === 3) {
            const pt = this.pointAt(x, y), h = this.drag.h;
            if (h === 0) { if (cv.idxOf(pt) < cv.idxOf(it.pts[1])) it.pts[0] = pt; else it.pts[0] = { ...it.pts[0], p: pt.p }; }   // entry price and left edge
            else if (h === 1) it.pts[1] = { ...it.pts[1], p: pt.p };
            else if (h === 2) it.pts[2] = { ...it.pts[2], p: pt.p };
            else if (cv.idxOf(pt) > cv.idxOf(it.pts[0])) it.pts[1] = { ...it.pts[1], d: pt.d, f: pt.f };
          } else if (it.type === "ellipse" && it.pts.length === 3) {
            if (this.drag.h >= 2) it.pts[2] = this.pointAt(x, y, false);       // a width handle
            else {                                                             // an axis end: keep the width
              const ry = ellipseGeom(screenPts(it, cv)).ry;
              it.pts[this.drag.h] = this.pointAt(x, y);
              const E = ellipseGeom(screenPts(it, cv));
              const wx = E.cx - Math.sin(E.ang) * ry, wy = E.cy + Math.cos(E.ang) * ry;
              it.pts[2] = cv.anchor(cv.idxAt(wx), g.priceAt(wy));
            }
          } else {
            const pt = this.pointAt(x, y, KIND[it.type] !== "brush");
            const old = it.pts[this.drag.h];
            it.pts[this.drag.h] = { d: keepX ? old.d : pt.d, f: keepX ? old.f : pt.f, p: keepY ? old.p : pt.p };
          }
        } else {
          const dx = x - this.drag.x, dy = y - this.drag.y;
          if (Math.abs(dx) + Math.abs(dy) > 2) this.drag.moved = true;
          const dI = KIND[it.type] === "brush" ? dx / g.step : Math.round(dx / g.step);
          it.pts = this.drag.orig.map((o) => cv.anchor(cv.idxOf(o) + dI, g.priceAt(g.Y(o.p) + dy)));
        }
        this.redraw(); return true;
      }
      if (this.temp) {
        const t = this.temp;
        if (KIND[t.type] === "brush") {
          if (!pressed) return true;
          const last = t.pts[t.pts.length - 1], cv = this.conv();
          if (Math.hypot(cv.x(last) - x, cv.y(last) - y) > 2) t.pts.push(this.pointAt(x, y, false));
        } else if (t.stage === 2) t.pts[2] = this.pointAt(x, y, t.type !== "ellipse");   // the ellipse width is free, not snapped to a bar
        else {
          t.pts[t.pts.length - 1] = this.pointAt(x, y);
          if (this.press && pressed && Math.hypot(x - this.press.x, y - this.press.y) > 4) this.press.moved = true;
        }
        this.redraw(); return true;
      }
      // hover feedback in select mode
      if (this.tool === "cursor" && !this.hidden && !pressed) {
        const hp = this.inPrice(x, y) ? this.handleAt(x, y) : null, onPt = !!hp;
        const hit = !onPt && this.inPrice(x, y) ? this.hitAt(x, y) : null, over = !!hit;
        const hv = (hp && hp.item) || hit || null;
        if (hv !== this.hoverIt) { this.hoverIt = hv; this.redraw(); }
        this.cv.classList.toggle("over-handle", onPt);
        this.cv.classList.toggle("over-drawing", over);
      }
      return false;
    }
    _up(e) {
      if (this.drag) {
        const d = this.drag; this.drag = null;
        if (d.kind === "move" && !d.moved) this.undo.pop();   // just a click to select
        this.persist(); this.redraw(); return true;
      }
      const t = this.temp;
      if (!t) return false;
      if (t.quick) {                                           // Shift + drag ruler: it stops where the button is let go
        const p = this.press; this.press = null;
        if (e && this.g && this.inPrice(e.offsetX, e.offsetY)) t.pts[1] = this.pointAt(e.offsetX, e.offsetY);
        const far = p && e && Math.hypot(e.offsetX - p.x, e.offsetY - p.y) > 3;
        if (far || (p && p.moved)) this.finish();
        else { t.follow = true; this.redraw(); }       // a Shift-click (as in TradingView): the ruler follows the mouse until the next click
        return true;
      }
      if (KIND[t.type] === "brush") { if (t.pts.length > 1) this.commit(t); else this.temp = null; this.redraw(); return true; }
      if (KIND[t.type] === "multi") { if (this.press && this.press.moved) this.addPoint(t.pts[t.pts.length - 1]); this.press = null; return true; }
      if (KIND[t.type] === "path" || t.stage === 2) return true;
      if (this.press && this.press.moved) { this.press = null; this.afterSecond(); return true; }
      this.press = null;                                       // a click: wait for the second click
      return true;
    }
    _dblclick(e) {
      if (this.temp && KIND[this.temp.type] === "path") { this.finishPath(); return true; }
      if (this.tool !== "cursor") return true;
      const hit = this.inPrice(e.offsetX, e.offsetY) && this.hitAt(e.offsetX, e.offsetY);
      if (!hit) return false;
      this.sel = hit; this.syncBar();
      if (TEXTY.has(hit.type)) this.openText(e.offsetX, e.offsetY, hit.pts[0], hit);
      else this.openLabel(hit);                                  // double-click any drawing to give it text
      return true;
    }
    // multi-point tools: place the current point; done when all n are placed
    addPoint(pt) {
      const t = this.temp, n = (MORE[t.type] && MORE[t.type].n) || 3;
      t.pts[t.pts.length - 1] = pt;
      if (t.pts.length >= n) { this.commit(t); return; }
      t.pts.push({ ...pt });
    }
    afterSecond() {
      const t = this.temp;
      if (KIND[t.type] === "channel" && !t.stage) { t.stage = 2; t.pts[2] = { ...t.pts[1] }; this.redraw(); return; }
      this.finish();
    }
    finish() {
      const t = this.temp; this.temp = null;
      if (!t) return;
      if (t.type === "ruler") { this.ruler = t; if (!t.quick && !this.keep) this.setTool("cursor"); else this.redraw(); return; }
      const cv = this.conv(), [a, b] = t.pts;
      if ((KIND[t.type] === "two" || t.type === "ellipse") && Math.hypot(cv.x(a) - cv.x(b), cv.y(a) - cv.y(b)) < 3) { this.redraw(); return; }  // nothing drawn
      this.commit(t);
    }
    finishPath() {
      const t = this.temp; this.temp = null;
      if (t) { t.pts.pop(); if (t.pts.length >= 2) this.commit(t); }
      this.redraw();
    }
    commit(t) {
      if ((t.type === "long" || t.type === "short") && t.pts.length === 1) t.pts = this.positionPts(t.type, t.pts[0]);
      this.snapshot();
      const isMark = t.type === "arrowUp" || t.type === "arrowDown";
      const it = { id: uid(), type: t.type, pts: t.pts, color: isMark && this.color === "ink" ? (t.type === "arrowUp" ? "up" : "down") : this.color, width: this.width };
      const pane = t.pane || this.pane || "price"; if (pane !== "price") it.pane = pane;
      if (this.dash && !TEXTY.has(t.type)) it.dash = this.dash;
      if (t.text != null) it.text = t.text;
      Object.assign(it, this.newFill(t.type));
      this.items.push(it); this.temp = null; this.persist();
      // other tools draw once, then back to the cursor; the brush and highlighter stay on for the next stroke
      if (!this.keep && KIND[t.type] !== "brush") { this.tool = "cursor"; this.cv.classList.remove("drawing"); this.sel = it; }
      this.syncBar(); this.redraw();
      if (MORE[t.type] && MORE[t.type].askLabel) { this.sel = it; this.openLabel(it); }   // callouts: type the text now
    }
    // a new long / short position from its entry: target 3x and stop 1.5x the average bar range away (1:2), 20 bars wide
    positionPts(type, e) {
      const c = this.chart.c, cv = this.conv(), i = Math.max(0, Math.min(c.c.length - 1, Math.round(cv.idxOf(e))));
      let rng = 0, k = 0;
      for (let j = Math.max(0, i - 19); j <= i; j++) { rng += c.h[j] - c.l[j]; k++; }
      rng = (k ? rng / k : e.p * 0.02) || e.p * 0.02;
      const dir = type === "long" ? 1 : -1, bars = Math.max(10, Math.round(140 / Math.max(1, this.g.step)));
      const r2 = (v) => Math.round(v * 100) / 100;
      return [e, { ...cv.anchor(cv.idxOf(e) + bars, 0), p: r2(e.p + dir * rng * 3) }, { d: e.d, f: e.f, p: r2(e.p - dir * rng * 1.5) }];
    }
    newFill(type) {
      if (!CLOSED.has(type)) return {};
      const f = {};
      if (this.fill) f.fill = this.fill;
      if (this.fillA != null) f.fillA = this.fillA;
      return f;
    }
    // is the pointer on the faint "+ Add text" of the selected closed shape?
    onHint(x, y) {
      const it = this.sel;
      if (!it || it.label || !CLOSED.has(it.type) || !this.onPane(it)) return false;
      const A = labelAnchor(it, screenPts(it, this.conv()), this.g);
      return !!A && inLabel(this.chart.ctx, A, HINT, x, y);
    }
    // the drawing handle (end point) at x, y: {item, h}, or null
    handleAt(x, y) {
      if (this.hidden) return null;
      const g = this.g, cv = this.conv();
      const order = this.sel ? [this.sel, ...this.items.slice().reverse().filter((i) => i !== this.sel)] : this.items.slice().reverse();
      for (const it of order) {
        if (it.locked || !this.items.includes(it) || !this.onPane(it)) continue;
        const reach = it.type === "long" || it.type === "short" ? 11 : it === this.sel ? 8 : 7;
        const H = handlePts(it, screenPts(it, cv), g);
        let best = -1, bd = reach;
        H.forEach(([hx, hy], k) => { const d = Math.hypot(hx - x, hy - y); if (d < bd) { bd = d; best = k; } });
        if (best >= 0) return { item: it, h: best };
      }
      return null;
    }
    hitAt(x, y) {
      const g = this.g, cv = this.conv(), ctx = this.chart.ctx;
      for (let k = this.items.length - 1; k >= 0; k--) if (this.onPane(this.items[k]) && hitItem(this.items[k], x, y, g, cv, ctx)) return this.items[k];
      return null;
    }
    deleteSel() {
      if (!this.sel) return;
      this.snapshot(); this.items = this.items.filter((i) => i !== this.sel); this.sel = null;
      this.persist(); this.syncBar(); this.redraw();
    }
    clearAll() {
      if (!this.items.length) return;
      if (!confirm(`Remove all ${this.items.length} drawings on ${this.sym}? You can undo with Ctrl+Z.`)) return;
      this.snapshot(); this.items = []; this.sel = null; this.persist(); this.syncBar(); this.redraw();
    }

    // ---------- text box ----------
    // a small text box over the chart; done(value) runs on Enter or when it loses focus
    textEditor(x, y, value, color, center, done) {
      this.closeText();
      const box = document.createElement("textarea");
      box.className = "draw-text" + (center ? " center" : ""); box.rows = Math.max(1, String(value).split("\n").length); box.value = value;
      box.placeholder = "Type, then Enter";
      const left = this.cv.offsetLeft + x - (center ? 80 : 0);
      box.style.left = `${Math.max(this.cv.offsetLeft + 2, left)}px`; box.style.top = `${this.cv.offsetTop + (this.g.top || 0) + y - 14}px`;
      box.style.color = color;
      this.cv.parentElement.appendChild(box);
      this.textBox = box;
      const finish = (keep) => {
        if (this.textBox !== box) return;
        const v = box.value.trim(); this.closeText();
        done(keep, v);
      };
      box.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); finish(true); }
        if (e.key === "Escape") { e.preventDefault(); finish(false); }
      });
      box.addEventListener("input", () => { box.rows = Math.max(1, box.value.split("\n").length); });
      // the click that opened the box ends with the browser focusing the chart (mousedown after pointerdown):
      // ignore a blur in the first moments and take focus back, or the empty box closes before you can type
      const t0 = performance.now();
      box.addEventListener("blur", () => {
        if (performance.now() - t0 < 500) { setTimeout(() => { if (this.textBox === box) box.focus(); }, 0); return; }
        finish(true);
      });
      box.focus(); box.select();                      // focus at once so the first keys are not lost
      setTimeout(() => { if (this.textBox === box && document.activeElement !== box) box.focus(); }, 0);
    }
    openText(x, y, pt, editing) {
      if (editing) this.pane = editing.pane || "price";
      const pane = this.pane || "price";
      this.textEditor(x, y, editing ? editing.text || "" : "", colorOf(editing ? editing.color : this.color), false, (keep, v) => {
        if (!keep) return;
        if (editing) {
          this.snapshot();
          if (v) editing.text = v; else { this.items = this.items.filter((i) => i !== editing); this.sel = null; }
          this.persist(); this.syncBar(); this.redraw();
        } else if (v) this.commit({ type: TEXTY.has(this.tool) ? this.tool : "text", pts: [pt], text: v, pane });
        else if (!this.keep) this.setTool("cursor");
      });
    }
    // the text that goes with any drawing (Shift+Enter for a new line; empty removes it)
    openLabel(it) {
      this.pane = it.pane || "price";
      if (TEXTY.has(it.type)) { const p = screenPts(it, this.conv())[0]; this.openText(p[0], p[1], it.pts[0], it); return; }
      const SP = screenPts(it, this.conv()), P0 = (MORE[it.type] && MORE[it.type].askLabel ? SP[1] : SP[0]) || [40, 40];
      const A = labelAnchor(it, SP, this.g) || { x: P0[0] + 8, y: P0[1] - 16, align: "left" };
      const center = A.align === "center";
      const x = center ? Math.max(84, Math.min(this.g.plotW - 84, A.x)) : Math.max(4, Math.min(this.g.plotW - 170, A.align === "right" ? A.x - 160 : A.x));
      this.textEditor(x, Math.max(16, Math.min(this.g.priceH - 16, A.y)), it.label || "", colorOf(it.color), center, (keep, v) => {
        if (!keep || v === (it.label || "")) { this.redraw(); return; }
        this.snapshot();
        if (v) it.label = v; else delete it.label;
        this.persist(); this.syncBar(); this.redraw();
      });
    }
    closeText() { if (this.textBox) { const b = this.textBox; this.textBox = null; b.remove(); } }

    // ---------- keyboard ----------
    key(e) {
      const tg = e.target;
      if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return;
      if (!this.chart.c || !this.cv.offsetParent) return;      // chart not on screen
      if ((e.ctrlKey || e.metaKey) && ((e.key === "z" || e.key === "Z") && e.shiftKey || e.key === "y" || e.key === "Y")) {
        if (this.redo && this.redo.length) { e.preventDefault(); this.redoLast(); }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "z" || e.key === "Z")) {
        if (this.undo.length) { e.preventDefault(); this.undoLast(); }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "C") && this.sel && !(window.getSelection() + "")) { e.preventDefault(); this.clip = JSON.parse(JSON.stringify(this.sel)); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === "v" || e.key === "V") && this.clip) { e.preventDefault(); this.cloneOf(this.clip); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.code === "KeyA" && this.onAlertKey) { e.preventDefault(); this.onAlertKey(); return; }   // Alt + A: create an alert, as in TradingView
        const tool = TOOLS.find((x) => x[2] && (e.code === `Key${x[2]}` || (e.key || "").toUpperCase() === x[2]));
        if (tool) { e.preventDefault(); this.setTool(tool[0]); }
        return;
      }
      if (e.key === "Escape") {
        if (this.temp && KIND[this.temp.type] === "path") { this.finishPath(); e.stopImmediatePropagation(); return; }
        if (this.temp || this.ruler || this.tool !== "cursor" || this.sel) {
          this.temp = null; this.ruler = null; this.sel = null; this.setTool("cursor");
          e.stopImmediatePropagation();
        }
        return;
      }
      if (e.key === "Enter" && this.temp && KIND[this.temp.type] === "path") { e.preventDefault(); this.finishPath(); return; }
      if ((e.key === "Delete" || e.key === "Backspace") && this.sel) { e.preventDefault(); this.deleteSel(); }
    }

    // ---------- drawing on the chart ----------
    render(ctx, G) {
      if (!this.dates.length) return;
      const ids = G.panes ? Object.keys(G.panes).filter((id) => G.panes[id].h > 0) : ["price"];
      for (const id of ids) {
        const g = this.paneG(id), top = g.top || 0, on = (it) => (it.pane || "price") === id;
        const cv = makeConv(g, this.dates, this.dmap);
        cv.data = this.chart.c;
        ctx.save(); ctx.translate(0, top);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, g.plotW, g.priceH); ctx.clip();
        if (id === "price") drawAlerts(ctx, g, this.alerts);
        const items = this.items.filter(on);
        if (!this.hidden) for (const it of items) drawItem(ctx, g, cv, it, it === this.sel, false, it === this.hoverIt && !this.drag);
        if (this.temp && this.temp.type !== "ruler" && on(this.temp)) drawItem(ctx, g, cv, { ...this.temp, color: this.color, width: this.width, dash: this.dash, ...this.newFill(this.temp.type) }, false, true);
        const r = this.temp && this.temp.type === "ruler" ? this.temp : this.ruler;
        if (r && on(r)) drawRuler(ctx, g, cv, r, this.dates);
        ctx.restore();
        if (!this.hidden) drawAxisTags(ctx, g, cv, items, this.sel);
        ctx.restore();
      }
    }

    // ---------- toolbar ----------
    buildBar() {
      const bar = this.bar;
      bar.innerHTML = "";
      bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "Drawing tools");
      if (this.floatEl) bar.setAttribute("aria-orientation", "vertical");
      const icon = (paths, fill) => `<svg viewBox="0 0 24 24" aria-hidden="true" class="${fill ? "fill" : ""}">${paths}</svg>`;
      const toolIcon = (id) => { const t = TOOLS.find((x) => x[0] === id); return icon(t[4], FILLED.has(id)); };
      const toolTitle = (id) => { const t = TOOLS.find((x) => x[0] === id); return t[2] ? `${t[1]} (Alt+${t[2]})` : t[1]; };
      this.toolIcon = toolIcon; this.toolTitle = toolTitle;
      let into = bar;                     // where the next buttons go
      const mk = (cls, title, html, onClick) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = cls; b.title = title; b.setAttribute("aria-label", title); b.innerHTML = html;
        b.addEventListener("click", onClick); into.appendChild(b); return b;
      };
      const sep = () => { const s = document.createElement("span"); s.className = "draw-sep"; s.setAttribute("aria-hidden", "true"); into.appendChild(s); };
      this.mk = mk;
      this.toolBtns = {}; this.grpBtns = [];
      if (this.floatEl) {
        // vertical toolbar: one button per group showing its last tool; the small arrow lists the whole group
        for (const [gid, gname, ids] of GROUPS) {
          const wrap = document.createElement("div"); wrap.className = "draw-grp"; bar.appendChild(wrap);
          into = wrap;
          const tools = ids.filter(isTool);
          const cur = () => (tools.includes(this.grp[gid]) ? this.grp[gid] : tools[0]);
          const main = mk("draw-btn", toolTitle(cur()), toolIcon(cur()), () => { const id = cur(); this.setTool(this.tool === id && id !== "cursor" ? "cursor" : id); });
          let more = null;
          if (tools.length > 1) {
            more = mk("draw-more", `All ${gname.toLowerCase()} tools`, '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="M2 1l4 3-4 3z"/></svg>', (e) => { e.stopPropagation(); this.openFly(gid, gname, ids, wrap); });
            more.setAttribute("aria-haspopup", "menu"); more.setAttribute("aria-expanded", "false");
          }
          this.grpBtns.push({ gid, ids, main, more, cur });
          into = bar;
          if (gid === "cursor") sep();
        }
        sep();
      } else {
        for (const [id, title, key, , paths] of TOOLS) {
          const filled = FILLED.has(id);
          this.toolBtns[id] = mk("draw-btn", key ? `${title} (Alt+${key})` : title, icon(paths, filled), () => this.setTool(this.tool === id && id !== "cursor" ? "cursor" : id));
          if (id === "cursor" || id === "vline" || id === "arrowDown" || id === "fib") sep();
        }
        sep();
      }
      // switches that apply to all drawings
      this.magnetBtn = mk("draw-btn", "Magnet: snap points to open, high, low or close", icon('<path d="M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3z"/><path d="M6 7h4M14 7h4"/>'), () => { this.magnet = !this.magnet; this.prefs(); this.syncBar(); });
      this.keepBtn = mk("draw-btn", "Stay in drawing mode: keep the tool after each drawing (off: draw once, then back to the cursor)", icon('<path d="M4 20l1.2-4.2L15.5 5.5a2 2 0 0 1 2.8 2.8L8 18.6z"/><path d="M14 7l3 3"/><path d="M16 15a4 4 0 1 0 4 4"/><path d="M20 15v4h-4"/>'), () => { this.keep = !this.keep; this.prefs(); this.syncBar(); });
      this.hideBtn = mk("draw-btn", "Hide drawings", icon('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'), () => { this.hidden = !this.hidden; this.sel = null; this.prefs(); this.syncBar(); this.redraw(); });
      this.undoBtn = mk("draw-btn", "Undo (Ctrl+Z)", icon('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'), () => this.undoLast());
      this.clearBtn = mk("draw-btn draw-clear", "Remove all drawings on this stock", icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11l4 5M14 11l-4 5"/>'), () => this.clearAll());
      if (this.floatEl) this.buildFloat();
      // edit box: shown only while a drawing is selected or being drawn, like TradingView
      this.editBox = document.createElement("span");
      this.editBox.className = "draw-edit"; this.editBox.setAttribute("role", "group"); this.editBox.setAttribute("aria-label", "Edit drawing");
      (this.floatEl ? this.floatEl : bar).appendChild(this.editBox);
      into = this.editBox;
      const sw = document.createElement("span"); sw.className = "draw-colors"; sw.setAttribute("role", "group"); sw.setAttribute("aria-label", "Colour");
      this.swatches = COLORS.map(([c, name]) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "draw-sw"; b.title = name; b.setAttribute("aria-label", `Colour: ${name}`);
        b.style.setProperty("--sw", c === "ink" ? "var(--tc-ink)" : c);
        b.addEventListener("click", () => {
          this.color = c; this.prefs();
          if (this.sel) { this.snapshot(); this.sel.color = c; this.persist(); }
          this.syncBar(); this.redraw();
        });
        sw.appendChild(b); return [c, b];
      });
      this.editBox.appendChild(sw);
      this.widthBtn = mk("draw-btn draw-width", "Line width", "", () => {
        this.width = this.width >= 4 ? 1 : this.width + 1; this.prefs();
        if (this.sel) { this.snapshot(); this.sel.width = this.width; this.persist(); }
        this.syncBar(); this.redraw();
      });
      // line style: solid, dashed, dotted (like TradingView's line style menu)
      this.styleBtn = mk("draw-btn draw-style", "Line style", "", () => {
        const order = [undefined, "dash", "dot"], cur = this.sel ? this.sel.dash : this.dash;
        const nx = order[(order.indexOf(cur) + 1) % 3];
        this.dash = nx;
        if (this.sel) { this.snapshot(); if (nx) this.sel.dash = nx; else delete this.sel.dash; this.persist(); }
        this.syncBar(); this.redraw();
      });
      // inside colour for closed shapes: none, or one of the colours, at an opacity
      this.fillGroup = document.createElement("span");
      this.fillGroup.className = "draw-colors draw-fill"; this.fillGroup.setAttribute("role", "group"); this.fillGroup.setAttribute("aria-label", "Fill inside");
      this.fillGroup.innerHTML = '<svg class="draw-fill-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 11l7-7 7 7-7 7z"/><path d="M19 15c0 1.2 1 2.2 1 3a1 1 0 0 1-2 0c0-.8 1-1.8 1-3z"/></svg>';
      this.editBox.appendChild(this.fillGroup);
      const setFill = (f, a) => {
        if (f !== undefined) this.fill = f;
        if (a !== undefined) this.fillA = a;
        this.prefs();
        if (this.sel && CLOSED.has(this.sel.type)) {
          this.snapshot();
          if (f !== undefined) { if (f) this.sel.fill = f; else delete this.sel.fill; }
          if (a !== undefined) this.sel.fillA = a;
          this.persist();
        }
        this.syncBar(); this.redraw();
      };
      this.fillSwatches = [["none", "No fill"], ...COLORS].map(([c, name]) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "draw-sw" + (c === "none" ? " none" : ""); b.title = c === "none" ? "No fill" : `Fill: ${name}`;
        b.setAttribute("aria-label", b.title);
        if (c !== "none") b.style.setProperty("--sw", c === "ink" ? "var(--tc-ink)" : c);
        b.addEventListener("click", () => setFill(c));
        this.fillGroup.appendChild(b); return [c, b];
      });
      into = this.fillGroup;
      // opacity: − and + around the value, in 5% steps from 5% to 100%
      const stepFill = (dir) => {
        const v = Math.round(this.curFillA() * 20) + dir;
        setFill(undefined, Math.max(1, Math.min(20, v)) / 20);
      };
      this.opDown = mk("draw-btn draw-step", "Less fill opacity", "−", () => stepFill(-1));
      this.opBtn = document.createElement("span");
      this.opBtn.className = "draw-op"; this.opBtn.setAttribute("aria-live", "polite");
      this.fillGroup.appendChild(this.opBtn);
      this.opUp = mk("draw-btn draw-step", "More fill opacity", "+", () => stepFill(1));
      into = this.editBox;
      this.labelBtn = mk("draw-btn", "Add text to the drawing (or double-click it)", icon('<path d="M4 6h11M9.5 6v13M7 19h5"/><path d="M18 12v7M14.5 15.5h7"/>'), () => { if (this.sel) this.openLabel(this.sel); });
      this.alertBtn = mk("draw-btn draw-alert", "Create an alert on the selected line (price crossing it)", icon('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'), () => {
        const it = this.sel;
        if (it && window.ibsAlerts && window.ibsAlerts.canAlertDrawing(it) && this.onAlertLine) this.onAlertLine(this.sym, it);
      });
      this.cloneBtn = mk("draw-btn", "Clone the drawing (or Ctrl+C, then Ctrl+V)", icon('<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>'), () => this.cloneOf(this.sel));
      this.lockBtn = mk("draw-btn", "Lock the drawing (it can't be moved by mistake)", icon('<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), () => {
        if (!this.sel) return;
        this.snapshot(); if (this.sel.locked) delete this.sel.locked; else this.sel.locked = true;
        this.persist(); this.syncBar(); this.redraw();
      });
      this.delBtn = mk("draw-btn", "Delete the selected drawing (Delete)", icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'), () => this.deleteSel());
      this.syncBar();
    }
    // ---------- floating bar inside the chart: starred tools + the edit box; drag the grip to move it ----------
    buildFloat() {
      const fl = this.floatEl;
      fl.innerHTML = "";
      fl.setAttribute("role", "toolbar"); fl.setAttribute("aria-label", "Favourite drawing tools");
      const grip = document.createElement("span");
      grip.className = "draw-grip"; grip.title = "Drag to move this bar"; grip.setAttribute("aria-hidden", "true");
      grip.innerHTML = '<svg viewBox="0 0 8 16"><circle cx="2" cy="3" r="1.2"/><circle cx="6" cy="3" r="1.2"/><circle cx="2" cy="8" r="1.2"/><circle cx="6" cy="8" r="1.2"/><circle cx="2" cy="13" r="1.2"/><circle cx="6" cy="13" r="1.2"/></svg>';
      fl.appendChild(grip);
      this.favBox = document.createElement("span"); this.favBox.className = "draw-favs"; fl.appendChild(this.favBox);
      this.renderFavs();
      grip.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const st = fl.offsetParent; if (!st) return;
        const r0 = fl.getBoundingClientRect(), sx = e.clientX - r0.left, sy = e.clientY - r0.top;
        try { grip.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        const mv = (ev) => {
          const sr = st.getBoundingClientRect();
          const x = Math.max(0, Math.min(sr.width - fl.offsetWidth, ev.clientX - sr.left - sx));
          const y = Math.max(0, Math.min(sr.height - fl.offsetHeight, ev.clientY - sr.top - sy));
          fl.style.left = `${x}px`; fl.style.top = `${y}px`;
          this.fpos = { fx: x / Math.max(1, sr.width), fy: y / Math.max(1, sr.height) };
        };
        const end = () => { grip.removeEventListener("pointermove", mv); grip.removeEventListener("pointerup", end); grip.removeEventListener("pointercancel", end); this.prefs(); };
        grip.addEventListener("pointermove", mv); grip.addEventListener("pointerup", end); grip.addEventListener("pointercancel", end);
      });
      grip.addEventListener("dblclick", () => { this.fpos = null; this.prefs(); this.placeFloat(); });
      const ro = new ResizeObserver(() => this.placeFloat());
      ro.observe(this.cv); fl.parentElement.querySelectorAll(".fund-ov,.tc-sig").forEach((el) => ro.observe(el));
      this.placeFloat();
    }
    placeFloat() {
      const fl = this.floatEl, st = fl && fl.offsetParent;
      if (!st) return;
      const W = st.clientWidth, H = st.clientHeight;
      let top = 8 + this.cv.offsetTop;                                          // its own place: top centre, or under the boxes over the chart where they would meet
      const mid = Math.max(0, (W - fl.offsetWidth) / 2);
      for (const el of st.querySelectorAll(".fund-ov,.tc-sig")) {
        if (el.offsetWidth && mid + fl.offsetWidth + 6 > el.offsetLeft && mid < el.offsetLeft + el.offsetWidth + 6 && el.offsetTop < top + fl.offsetHeight) top = Math.max(top, el.offsetTop + el.offsetHeight + 6);
      }
      const fx = this.fpos ? this.fpos.fx : mid / Math.max(1, W), fy = this.fpos ? this.fpos.fy : top / Math.max(1, H);
      fl.style.left = `${Math.max(0, Math.min(W - fl.offsetWidth, fx * W))}px`;
      fl.style.top = `${Math.max(0, Math.min(H - fl.offsetHeight, fy * H))}px`;
    }
    renderFavs() {
      if (!this.favBox) return;
      this.favBox.innerHTML = "";
      this.favBtns = {};
      for (const id of this.fav) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "draw-btn"; b.title = this.toolTitle(id); b.setAttribute("aria-label", this.toolTitle(id));
        b.innerHTML = this.toolIcon(id);
        b.addEventListener("click", () => this.setTool(this.tool === id ? "cursor" : id));
        this.favBox.appendChild(b); this.favBtns[id] = b;
      }
      if (this.editBox) this.syncBar();
    }
    toggleFav(id) {
      this.fav = this.fav.includes(id) ? this.fav.filter((x) => x !== id) : this.fav.concat(id);
      this.prefs(); this.renderFavs(); this.placeFloat();
    }
    // the list of a group's tools, each with a star for the floating bar
    openFly(gid, gname, ids, anchor) {
      const was = this.fly && this.fly.dataset.gid === gid;
      this.closeFly();
      if (was) return;
      const fly = document.createElement("div");
      fly.className = "draw-fly"; fly.dataset.gid = gid; fly.setAttribute("role", "menu"); fly.setAttribute("aria-label", gname);
      fly.innerHTML = `<div class="draw-fly-h">${gname}</div>`;
      for (const id of ids) {
        if (!isTool(id) && id.slice(1).toLowerCase() === gname.toLowerCase()) continue;   // same as the list's title
        if (!isTool(id)) { const h = document.createElement("div"); h.className = "draw-fly-sec"; h.textContent = id.slice(1); fly.appendChild(h); continue; }
        const t = TOOLS.find((x) => x[0] === id), row = document.createElement("div");
        row.className = "draw-fly-row";
        const b = document.createElement("button");
        b.type = "button"; b.className = "draw-fly-tool"; b.setAttribute("role", "menuitem"); b.title = t[1];
        b.setAttribute("aria-pressed", this.tool === id ? "true" : "false");
        b.innerHTML = `${this.toolIcon(id)}<span>${t[1].split(":")[0]}</span>${t[2] ? `<kbd>Alt+${t[2]}</kbd>` : ""}`;
        b.addEventListener("click", () => { this.closeFly(); this.setTool(id); });
        const star = document.createElement("button");
        star.type = "button"; star.className = "draw-star";
        const on = this.fav.includes(id);
        star.setAttribute("aria-pressed", on ? "true" : "false");
        star.title = on ? "Remove from the favourites bar" : "Add to the favourites bar";
        star.setAttribute("aria-label", `${star.title}: ${t[1].split(":")[0]}`);
        star.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';
        star.addEventListener("click", (e) => {
          e.stopPropagation(); this.toggleFav(id);
          const now = this.fav.includes(id);
          star.setAttribute("aria-pressed", now ? "true" : "false");
          star.title = now ? "Remove from the favourites bar" : "Add to the favourites bar";
        });
        row.appendChild(b); row.appendChild(star); fly.appendChild(row);
      }
      const host = this.bar.parentElement;
      host.appendChild(fly);
      const ar = anchor.getBoundingClientRect(), hr = host.getBoundingClientRect();
      fly.style.left = `${ar.right - hr.left + 4}px`;
      fly.style.top = `${Math.max(0, Math.min(hr.height - fly.offsetHeight - 4, ar.top - hr.top))}px`;
      this.fly = fly;
      const g = this.grpBtns.find((x) => x.gid === gid);
      if (g && g.more) g.more.setAttribute("aria-expanded", "true");
      this.flyOff = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !fly.contains(e.target)) this.closeFly(); };
      setTimeout(() => { document.addEventListener("pointerdown", this.flyOff, true); document.addEventListener("keydown", this.flyOff, true); }, 0);
      const first = fly.querySelector(".draw-fly-tool"); if (first) first.focus();
    }
    closeFly() {
      if (!this.fly) return;
      this.fly.remove(); this.fly = null;
      document.removeEventListener("pointerdown", this.flyOff, true); document.removeEventListener("keydown", this.flyOff, true);
      for (const g of this.grpBtns || []) if (g.more) g.more.setAttribute("aria-expanded", "false");
    }
    // fill opacity of the selected closed shape, or the one new shapes get
    curFillA() {
      const it = this.sel && CLOSED.has(this.sel.type) ? this.sel : { type: this.tool, fill: this.fill || undefined, fillA: this.fillA != null ? this.fillA : undefined, color: this.color };
      const F = fillOf(it);
      return F ? F.a : it.fillA != null ? it.fillA : 0.2;
    }
    syncBar() {
      if (!this.bar || !this.toolBtns) return;
      for (const [id, b] of Object.entries(this.toolBtns)) b.setAttribute("aria-pressed", id === this.tool ? "true" : "false");
      for (const G of this.grpBtns || []) {
        const id = G.ids.includes(this.tool) ? this.tool : G.cur();
        if (G.main.dataset.tool !== id) { G.main.dataset.tool = id; G.main.innerHTML = this.toolIcon(id); G.main.title = this.toolTitle(id); G.main.setAttribute("aria-label", this.toolTitle(id)); }
        G.main.setAttribute("aria-pressed", G.ids.includes(this.tool) ? "true" : "false");
      }
      for (const [id, b] of Object.entries(this.favBtns || {})) b.setAttribute("aria-pressed", id === this.tool ? "true" : "false");
      const cur = this.sel ? this.sel.color : this.color;
      for (const [c, b] of this.swatches) b.setAttribute("aria-pressed", c === cur ? "true" : "false");
      const w = this.sel ? this.sel.width || 2 : this.width;
      this.widthBtn.innerHTML = `<span class="draw-w" style="--w:${w}px"></span>`;
      this.widthBtn.title = `Line width ${w}px (click to change)`;
      this.magnetBtn.setAttribute("aria-pressed", this.magnet ? "true" : "false");
      this.keepBtn.setAttribute("aria-pressed", this.keep ? "true" : "false");
      this.hideBtn.setAttribute("aria-pressed", this.hidden ? "true" : "false");
      this.hideBtn.title = this.hidden ? "Show drawings" : "Hide drawings";
      const canAlert = !!(this.sel && window.ibsAlerts && window.ibsAlerts.canAlertDrawing(this.sel) && this.onAlertLine);
      this.alertBtn.hidden = !canAlert;
      const closed = this.sel ? CLOSED.has(this.sel.type) : CLOSED.has(this.tool);
      this.fillGroup.hidden = !closed;
      if (closed) {
        const f = this.sel ? this.sel.fill || this.sel.color : this.fill || this.color;
        for (const [c, b] of this.fillSwatches) b.setAttribute("aria-pressed", c === f ? "true" : "false");
        const a = Math.round(this.curFillA() * 100);
        this.opBtn.textContent = `${a}%`; this.opBtn.title = `Fill opacity ${a}%`;
        this.opBtn.classList.toggle("off", f === "none");
        this.opDown.disabled = f === "none" || a <= 5;
        this.opUp.disabled = f === "none" || a >= 100;
      }
      const ds = this.sel ? this.sel.dash : this.dash, tx = this.sel ? TEXTY.has(this.sel.type) : TEXTY.has(this.tool);
      this.styleBtn.hidden = tx;
      this.styleBtn.innerHTML = `<span class="draw-ls ${ds || "solid"}"></span>`;
      this.styleBtn.title = `Line style: ${ds === "dash" ? "dashed" : ds === "dot" ? "dotted" : "solid"} (click to change)`;
      this.cloneBtn.hidden = !this.sel;
      this.lockBtn.hidden = !this.sel;
      this.lockBtn.setAttribute("aria-pressed", this.sel && this.sel.locked ? "true" : "false");
      this.lockBtn.title = this.sel && this.sel.locked ? "Unlock the drawing" : "Lock the drawing (it can't be moved by mistake)";
      this.labelBtn.hidden = !this.sel;
      this.labelBtn.title = this.sel && this.sel.label ? "Edit the drawing's text (or double-click it)" : "Add text to the drawing (or double-click it)";
      this.delBtn.hidden = !this.sel;
      this.editBox.hidden = !(this.sel || this.tool !== "cursor");
      if (this.floatEl) {
        const empty = !this.fav.length && this.editBox.hidden;
        if (this.floatEl.hidden !== empty) this.floatEl.hidden = empty;
        if (this.floatEl.offsetParent) this.placeFloat();
      }
      this.delBtn.disabled = !this.sel;
      this.undoBtn.disabled = !this.undo.length;
      this.clearBtn.disabled = !this.items.length;
      const status = this.statusEl || (this.bar.parentElement && this.bar.parentElement.querySelector(".draw-status"));
      if (status) {
        status.textContent = this.tool === "cursor"
          ? (this.items.length ? `${this.items.length} drawing${this.items.length > 1 ? "s" : ""} on this stock, saved in this browser` : "")
          : KIND[this.tool] === "path" ? `${TITLE[this.tool].split(" (")[0]}: click each point, double-click or Enter to finish`
          : KIND[this.tool] === "multi" || MORE[this.tool] ? `${TITLE[this.tool]}. Esc to cancel.`
          : this.tool === "ruler" ? "Ruler: drag from one point to another (Shift + drag works any time)"
          : this.tool === "long" || this.tool === "short" ? `${this.tool === "long" ? "Long" : "Short"} position: click at the entry price. Then drag the handles: target, stop, entry (left edge) and width (right). Esc to cancel.`
          : this.tool === "fibext" ? "Fib extension: drag from the start to the end of the move, then click where the pullback ended. Esc to cancel."
          : this.tool === "triangle" ? "Triangle: drag one side, then click the third corner. Esc to cancel."
          : this.tool === "circle" ? "Circle: drag from the centre outwards. Esc to cancel."
          : `${TITLE[this.tool]}: ${KIND[this.tool] === "one" ? "click on the chart" : KIND[this.tool] === "text" ? "click where the text goes" : this.tool === "ellipse" ? "drag the axis, then move the mouse to set the width and click" : KIND[this.tool] === "channel" ? "drag the first line, then click to set the width" : "drag, or click two points"}. Esc to cancel.`;
        status.title = status.textContent;              // the line is cut with "…" when long; hover shows it all
      }
    }
  }

  // drawings on a small chart in the charts-only grid: shown, not editable
  function renderSaved(ctx, g, c) {
    if (!c.symbol) return;
    let prefsHidden = false;
    try { prefsHidden = !!JSON.parse(localStorage.getItem(PKEY) || "{}").hidden; } catch (e) { /* ignore */ }
    if (prefsHidden) return;
    const items = load(c.symbol).filter((it) => !it.pane || it.pane === "price");
    if (!items.length) return;
    if (window.TCSplits) window.TCSplits.fit(items, c.d, c.c, c.splits || null);   // on this copy only, not saved
    const cv = makeConv(g, c.d, new Map(c.d.map((d, i) => [d, i])));
    cv.data = c;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, g.plotW, g.priceH); ctx.clip();
    for (const it of items) drawItem(ctx, g, cv, it, false, false);
    ctx.restore();
    drawAxisTags(ctx, g, cv, items, null);
  }

  window.TCDraw = { Layer, renderSaved };
})();
