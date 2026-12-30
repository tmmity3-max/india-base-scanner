/* The full chart - more drawing tools (channels, pitchforks, Fibonacci and Gann, cycles,
 * patterns, Elliott waves, harmonics, geometric studies, forecast, volume studies, notes and marks).
 *
 * Loaded before draw.js, which merges these tools into its toolbar. Each tool describes
 * itself as simple shapes in screen coordinates; draw.js draws them and picks them.
 *
 * A tool: { id, title, kind, n, icon, geom(it, P, I) => shapes, closed?, text?, askLabel?, hint? }
 *   kind  "one" (a click), "two" (drag or two clicks), "multi" (n clicks), "text" (a click, then type)
 *   P     the drawing's points on screen [[x, y], ...]; it.pts are the stored points ({d, f, p})
 *   I     { g, cv, c, col, w, ghost, fmtP, label } - chart geometry, point converter, chart data
 * Shapes:
 *   {k: "l",  x1, y1, x2, y2, ext: 0 | 1 (ray) | 2 (both ways), dash, w, col, a}
 *   {k: "pl", pts, close, fill: colour | true (line colour), fa, dash, w, col, a, nohit}
 *   {k: "el", cx, cy, rx, ry, ang, a0, a1, fill, fa, dash, w, col, a}
 *   {k: "tx", x, y, s, col, size, align, base, bg, fg, bold, nohit}
 */
(() => {
  "use strict";

  const PHI = 1.618033988749895;
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
  const FCOL = ["#787B86", "#F23645", "#FF9800", "#4CAF50", "#089981", "#00BCD4", "#787B86", "#2962FF", "#AB47BC", "#E91E63"];
  const UP = "#089981", DN = "#F23645", BLUE = "#2962FF";
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const mid = (a, b) => lerp(a, b, 0.5);
  const L = (a, b, o = {}) => ({ k: "l", x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...o });
  const T = (x, y, s, o = {}) => ({ k: "tx", x, y, s, ...o });
  const pt3 = (P) => [P[0], P[1] || P[0], P[2] || P[1] || P[0]];
  // vertical offset of point c from the line through a and b (screen y at c's x)
  const offY = (a, b, c) => c[1] - (a[1] + (b[1] - a[1]) * ((c[0] - a[0]) / ((b[0] - a[0]) || 1)));
  const sample = (f, n = 48) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
  const bar = (I, p) => I.cv.idxOf(p);
  const pctOf = (from, to) => (from ? ((to - from) / from) * 100 : 0);
  const sgn = (v) => (v >= 0 ? "+" : "");

  // ---------- channels ----------
  function fibChannel(it, P, I) {
    const [a, b, c] = pt3(P), dy = offY(a, b, c), out = [];
    FIB.forEach((lv, k) => {
      const y = dy * lv;
      if (k) out.push({ k: "pl", pts: [[a[0], a[1] + dy * FIB[k - 1]], [b[0], b[1] + dy * FIB[k - 1]], [b[0], b[1] + y], [a[0], a[1] + y]], close: true, fill: FCOL[k], fa: 0.07, w: 0, nohit: true });
      out.push(L([a[0], a[1] + y], [b[0], b[1] + y], { col: FCOL[k], w: 1.2 }));
      out.push(T(b[0] + 4, b[1] + y, String(lv), { col: FCOL[k], size: 10, align: "left", base: "middle", nohit: true }));
    });
    return out;
  }
  function disjoint(it, P, I) {
    const [a, b, c] = pt3(P), d = [c[0] + (b[0] - a[0]), c[1] - (b[1] - a[1])];
    return [{ k: "pl", pts: [a, b, d, c], close: true, fill: true, w: 0, nohit: true }, L(a, b), L(c, d)];
  }
  function flatTop(it, P, I) {
    const [a, b, c] = pt3(P), f1 = [a[0], c[1]], f2 = [b[0], c[1]];
    return [{ k: "pl", pts: [a, b, f2, f1], close: true, fill: true, w: 0, nohit: true }, L(a, b), L(f1, f2)];
  }
  function regression(it, P, I) {
    const c = I.c, g = I.g;
    if (!c) return [L(P[0], P[1])];
    let i1 = Math.round(bar(I, it.pts[0])), i2 = Math.round(bar(I, it.pts[1]));
    if (i1 > i2) [i1, i2] = [i2, i1];
    i1 = Math.max(0, i1); i2 = Math.min(c.c.length - 1, i2);
    const n = i2 - i1 + 1;
    if (n < 2) return [L(P[0], P[1])];
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = i1; i <= i2; i++) { sx += i; sy += c.c[i]; sxx += i * i; sxy += i * c.c[i]; }
    const m = (n * sxy - sx * sy) / ((n * sxx - sx * sx) || 1), k0 = (sy - m * sx) / n;
    let ss = 0;
    for (let i = i1; i <= i2; i++) ss += (c.c[i] - (m * i + k0)) ** 2;
    const sd = Math.sqrt(ss / n), f = (i, d) => [g.X(i), g.Y(m * i + k0 + d)];
    return [
      { k: "pl", pts: [f(i1, 2 * sd), f(i2, 2 * sd), f(i2, -2 * sd), f(i1, -2 * sd)], close: true, fill: true, fa: 0.08, w: 0, nohit: true },
      L(f(i1, 0), f(i2, 0)), L(f(i1, 2 * sd), f(i2, 2 * sd), { w: 1 }), L(f(i1, -2 * sd), f(i2, -2 * sd), { w: 1 }),
      T(g.X(i2) + 4, g.Y(m * i2 + k0), `R ${n} bars`, { size: 10, align: "left", base: "middle", nohit: true }),
    ];
  }
  // pitchforks: pivot a, then the swing points b and c. Origin of the median line by variant.
  function pitchfork(variant) {
    return (it, P, I) => {
      const [a, b, c] = pt3(P), M = mid(b, c);
      const O = variant === "schiff" ? [a[0], (a[1] + b[1]) / 2] : variant === "modified" ? mid(a, b) : a;
      const u = [M[0] - O[0], M[1] - O[1]], len = Math.hypot(u[0], u[1]) || 1, K = 4000 / len;
      const far = (p) => [p[0] + u[0] * K, p[1] + u[1] * K];
      const out = [
        { k: "pl", pts: [b, far(b), far(c), c], close: true, fill: true, fa: 0.06, w: 0, nohit: true },
        L(O, M, { ext: 1, col: "#F23645" }), L(b, far(b)), L(c, far(c)), L(b, c, { w: 1, dash: [4, 4] }),
      ];
      if (variant !== "standard") out.push(L(a, O, { w: 1, dash: [3, 3] }));
      if (variant === "inside" || variant === "standard") {
        const h1 = mid(b, M), h2 = mid(c, M);
        out.push(L(h1, far(h1), { w: 1, dash: [5, 4] }), L(h2, far(h2), { w: 1, dash: [5, 4] }));
      }
      return out;
    };
  }

  // ---------- Fibonacci ----------
  function fibTimeZone(it, P, I) {
    const g = I.g, i0 = bar(I, it.pts[0]), du = bar(I, it.pts[1]) - i0, out = [];
    if (!du) return [L([P[0][0], 0], [P[0][0], g.priceH])];
    [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89].forEach((f, k) => {
      const x = g.X(i0 + du * f);
      if (x < -2 || x > g.plotW + 2) return;
      out.push(L([x, 0], [x, g.priceH], { col: FCOL[k % FCOL.length], w: 1.2 }));
      out.push(T(x + 3, 12, String(f), { col: FCOL[k % FCOL.length], size: 10, align: "left", nohit: true }));
    });
    return out;
  }
  function fibFan(it, P, I) {
    const [a, b] = P, out = [];
    [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lv, k) => {
      const e = [b[0], a[1] + (b[1] - a[1]) * lv];
      out.push(L(a, e, { ext: 1, col: FCOL[k + 1], w: 1.2 }));
      out.push(T(b[0] + 4, e[1], String(lv), { col: FCOL[k + 1], size: 10, align: "left", base: "middle", nohit: true }));
    });
    out.push(L(a, [b[0], a[1]], { w: 1, dash: [3, 4] }), L([b[0], a[1]], b, { w: 1, dash: [3, 4] }));
    return out;
  }
  function fibExt2(it, P, I) {
    const g = I.g, [a, b] = P, p1 = it.pts[0].p, mv = it.pts[1].p - p1, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]) + 60, out = [L(a, b, { w: 1, dash: [3, 4] })];
    [0, 0.618, 1, 1.272, 1.618, 2, 2.618].forEach((lv, k) => {
      const price = p1 + mv * lv, y = g.Y(price);
      out.push(L([x0, y], [x1, y], { col: FCOL[k + 1], w: 1.2 }));
      out.push(T(x0 + 3, y - 2, `${lv} (${I.fmtP(price)})`, { col: FCOL[k + 1], size: 11, align: "left", base: "bottom", nohit: true }));
    });
    return out;
  }
  function fibSpeedFan(it, P, I) {
    const [a, b] = P, out = [], LV = [0.25, 0.382, 0.5, 0.618, 0.75];
    out.push({ k: "pl", pts: [a, [b[0], a[1]], b, [a[0], b[1]]], close: true, w: 1, col: "#787B86", a: 0.6 });
    LV.forEach((lv, k) => {
      const e1 = [b[0], a[1] + (b[1] - a[1]) * lv], e2 = [a[0] + (b[0] - a[0]) * lv, b[1]];
      out.push(L(a, e1, { ext: 1, col: FCOL[k + 1], w: 1.1 }), L(a, e2, { ext: 1, col: FCOL[k + 1], w: 1.1, dash: [5, 3] }));
      out.push(L([a[0], e1[1]], [b[0], e1[1]], { w: 0.7, col: "#787B86", a: 0.5, nohit: true }), L([e2[0], a[1]], [e2[0], b[1]], { w: 0.7, col: "#787B86", a: 0.5, nohit: true }));
    });
    out.push(L(a, b, { ext: 1 }));
    return out;
  }
  function trendFibTime(it, P, I) {
    const g = I.g, [a, b, c] = pt3(P), du = bar(I, it.pts[1]) - bar(I, it.pts[0]), ic = bar(I, it.pts[2] || it.pts[1]), out = [];
    out.push({ k: "pl", pts: [a, b, c], w: 1, dash: [3, 4] });
    [0, 0.382, 0.5, 0.618, 1, 1.382, 1.618, 2, 2.618].forEach((lv, k) => {
      const x = g.X(ic + du * lv);
      out.push(L([x, 0], [x, g.priceH], { col: FCOL[k % FCOL.length], w: 1.1 }));
      out.push(T(x + 3, 12, String(lv), { col: FCOL[k % FCOL.length], size: 10, align: "left", nohit: true }));
    });
    return out;
  }
  function fibCircles(it, P, I) {
    const [a, b] = P, c = mid(a, b), r = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, out = [L(a, b, { w: 1, dash: [3, 4] })];
    [0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618, 2.618].forEach((lv, k) => out.push({ k: "el", cx: c[0], cy: c[1], rx: r * lv, ry: r * lv, col: FCOL[(k + 1) % FCOL.length], w: 1.1 }));
    return out;
  }
  function fibArcs(it, P, I) {
    const [a, b] = P, r = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(a[1] - b[1], a[0] - b[0]), out = [L(a, b, { w: 1, dash: [3, 4] })];
    [0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((lv, k) => out.push({ k: "el", cx: b[0], cy: b[1], rx: r * lv, ry: r * lv, a0: ang - Math.PI / 2, a1: ang + Math.PI / 2, col: FCOL[k + 1], w: 1.2 }));
    return out;
  }
  function fibWedge(it, P, I) {
    const [a, b, c] = pt3(P), r = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let a0 = Math.atan2(b[1] - a[1], b[0] - a[0]), a1 = Math.atan2(c[1] - a[1], c[0] - a[0]);
    let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const s = Math.min(a0, a0 + d), e = Math.max(a0, a0 + d), out = [L(a, b), L(a, [a[0] + Math.cos(a0 + d) * r, a[1] + Math.sin(a0 + d) * r])];
    FIB.slice(1).forEach((lv, k) => out.push({ k: "el", cx: a[0], cy: a[1], rx: r * lv, ry: r * lv, a0: s, a1: e, col: FCOL[k + 1], w: 1.2 }));
    return out;
  }
  function fibSpiral(it, P, I) {
    const [a, b] = P, r0 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t0 = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const pts = sample((t) => { const th = -6 * Math.PI + t * 8 * Math.PI, r = r0 * Math.pow(PHI, th / (Math.PI / 2)); return [a[0] + Math.cos(t0 + th) * r, a[1] + Math.sin(t0 + th) * r]; }, 400)
      .filter((p) => Math.abs(p[0] - a[0]) < 6000 && Math.abs(p[1] - a[1]) < 6000);
    return [{ k: "pl", pts }, L(a, b, { w: 1, dash: [3, 4] })];
  }

  // ---------- Gann ----------
  function gannFan(it, P, I) {
    const [a, b] = P, dx = b[0] - a[0], dy = b[1] - a[1], out = [];
    [[8, "8x1"], [4, "4x1"], [3, "3x1"], [2, "2x1"], [1, "1x1"], [1 / 2, "1x2"], [1 / 3, "1x3"], [1 / 4, "1x4"], [1 / 8, "1x8"]].forEach(([r, name], k) => {
      const e = r <= 1 ? [a[0] + dx, a[1] + dy * r] : [a[0] + dx / r, a[1] + dy];
      out.push(L(a, e, { ext: 1, col: r === 1 ? BLUE : FCOL[(k % 6) + 1], w: r === 1 ? 1.6 : 1.1 }));
      out.push(T(e[0] + 3, e[1], name, { col: r === 1 ? BLUE : FCOL[(k % 6) + 1], size: 10, align: "left", base: "middle", nohit: true }));
    });
    return out;
  }
  function gannBox(it, P, I) {
    const [a, b] = P, LV = [0, 0.25, 0.382, 0.5, 0.618, 0.75, 1], out = [];
    out.push({ k: "pl", pts: [a, [b[0], a[1]], b, [a[0], b[1]]], close: true, fill: true, fa: 0.05 });
    LV.forEach((lv, k) => {
      const x = a[0] + (b[0] - a[0]) * lv, y = a[1] + (b[1] - a[1]) * lv;
      out.push(L([x, a[1]], [x, b[1]], { col: FCOL[k], w: 1, a: 0.8 }), L([a[0], y], [b[0], y], { col: FCOL[k], w: 1, a: 0.8 }));
      out.push(T(x, Math.max(a[1], b[1]) + 11, String(lv), { col: FCOL[k], size: 9, nohit: true }), T(Math.min(a[0], b[0]) - 3, y, String(lv), { col: FCOL[k], size: 9, align: "right", base: "middle", nohit: true }));
    });
    out.push(L(a, b, { w: 1, a: 0.6 }), L([a[0], b[1]], [b[0], a[1]], { w: 1, a: 0.6 }));
    return out;
  }
  function gannSquare(it, P, I) {
    const [a, b] = P, out = [{ k: "pl", pts: [a, [b[0], a[1]], b, [a[0], b[1]]], close: true, fill: true, fa: 0.05 }];
    const at = (u, v) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * v];
    [0.25, 0.5, 0.75].forEach((lv) => out.push(L(at(lv, 0), at(lv, 1), { w: 0.8, a: 0.6 }), L(at(0, lv), at(1, lv), { w: 0.8, a: 0.6 })));
    out.push(L(at(0, 0), at(1, 1), { col: BLUE }), L(at(0, 1), at(1, 0), { col: BLUE }));
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) out.push(L(at(u, v), at(1 - u, 0.5), { w: 0.9, col: "#FF9800" }), L(at(u, v), at(0.5, 1 - v), { w: 0.9, col: "#FF9800" }));
    out.push({ k: "el", cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(b[0] - a[0]) / 2, ry: Math.abs(b[1] - a[1]) / 2, col: "#AB47BC", w: 1 });
    return out;
  }

  // ---------- cycles ----------
  function cyclic(it, P, I) {
    const g = I.g, i0 = bar(I, it.pts[0]), du = Math.abs(bar(I, it.pts[1]) - i0), out = [];
    if (du < 1) return [L([P[0][0], 0], [P[0][0], g.priceH])];
    for (let k = 0; k < 400; k++) {
      const x = g.X(i0 + du * k);
      if (x > g.plotW + 2) break;
      if (x >= -2) out.push(L([x, 0], [x, g.priceH], { w: k ? 1 : 1.6, dash: k ? [5, 4] : null }));
    }
    return out;
  }
  function timeCycles(it, P, I) {
    const g = I.g, [a, b] = P, dx = Math.abs(b[0] - a[0]), out = [];
    if (dx < 3) return [L(a, b)];
    for (let k = 0; k < 300; k++) {
      const x0 = a[0] + dx * k;
      if (x0 > g.plotW + dx) break;
      if (x0 + dx < -2) continue;
      out.push({ k: "el", cx: x0 + dx / 2, cy: a[1], rx: dx / 2, ry: Math.max(8, Math.abs(b[1] - a[1])), a0: b[1] <= a[1] ? Math.PI : 0, a1: b[1] <= a[1] ? 2 * Math.PI : Math.PI, w: k ? 1 : 1.5 });
    }
    return out;
  }
  function sine(it, P, I) {
    const g = I.g, [a, b] = P, q = (b[0] - a[0]) || 1, A = b[1] - a[1];
    const pts = [];
    for (let x = 0; x <= g.plotW; x += 2) pts.push([x, a[1] + A * Math.sin((Math.PI / 2) * ((x - a[0]) / q))]);
    return [{ k: "pl", pts }, L([0, a[1]], [g.plotW, a[1]], { w: 0.7, dash: [3, 4], a: 0.6, nohit: true })];
  }

  // ---------- shapes ----------
  function rotRect(it, P, I) {
    const [a, b, c] = pt3(P), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const h = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny;
    return [{ k: "pl", pts: [a, b, [b[0] + nx * h, b[1] + ny * h], [a[0] + nx * h, a[1] + ny * h]], close: true, fill: true }];
  }
  function arc3(it, P, I) {
    const [a, b, c] = pt3(P);
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1e-6 || P.length < 3) return [L(a, b)];
    const s = (p) => p[0] * p[0] + p[1] * p[1];
    const ux = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d, uy = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
    const r = Math.hypot(a[0] - ux, a[1] - uy), A = Math.atan2(a[1] - uy, a[0] - ux), B = Math.atan2(b[1] - uy, b[0] - ux), C = Math.atan2(c[1] - uy, c[0] - ux);
    const norm = (x) => ((x - A) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    const ccw = norm(C) < norm(B), span = ccw ? norm(B) : norm(B) - 2 * Math.PI;
    return [{ k: "pl", pts: sample((t) => [ux + Math.cos(A + span * t) * r, uy + Math.sin(A + span * t) * r], 64) }];
  }
  const quad = (a, ctl, b) => sample((t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * ctl[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * ctl[1] + t * t * b[1]], 40);
  function curve(it, P, I) {
    const [a, b, c] = pt3(P);
    if (P.length < 3) return [L(a, b)];
    const m = mid(a, b);
    return [{ k: "pl", pts: quad(a, [2 * c[0] - m[0], 2 * c[1] - m[1]], b) }];
  }
  function dcurve(it, P, I) {
    const [a, m, b] = pt3(P);
    const bulge = (p, q, s) => { const d = [q[0] - p[0], q[1] - p[1]], h = mid(p, q); return [h[0] - d[1] * 0.35 * s, h[1] + d[0] * 0.35 * s]; };
    return [{ k: "pl", pts: [...quad(a, bulge(a, m, 1), m), ...quad(m, bulge(m, b, -1), b)] }];
  }

  // ---------- arrows and marks ----------
  function arrowMark(dir) {
    return (it, P, I) => {
      const [x, y] = P[0], s = 7 + I.w, f = dir === "left" ? 1 : -1;
      const pts = [[x, y], [x + f * s * 1.1, y - s], [x + f * s * 1.1, y - s * 0.4], [x + f * s * 2.2, y - s * 0.4], [x + f * s * 2.2, y + s * 0.4], [x + f * s * 1.1, y + s * 0.4], [x + f * s * 1.1, y + s]];
      return [{ k: "pl", pts, close: true, fill: true, fa: 1, w: 0 }];
    };
  }
  function flag(it, P, I) {
    const [x, y] = P[0];
    return [L([x, y], [x, y - 30], { w: 2 }), { k: "pl", pts: [[x, y - 30], [x + 20, y - 25], [x, y - 19]], close: true, fill: true, fa: 1, w: 1 }];
  }

  // ---------- text and notes (their text is it.text, or it.label for two-point notes) ----------
  function textBox(x, y, s, I, o = {}) { return T(x, y, s || o.ph || "", { size: 12, bg: o.bg || I.col, fg: o.fg || "#FFFFFF", align: o.align || "left", base: o.base || "middle", box: true, pad: 6, ...o }); }
  function callout(it, P, I) {
    const [a, b] = P;
    return [L(a, b, { w: 1.2 }), { k: "el", cx: a[0], cy: a[1], rx: 3, ry: 3, fill: true, fa: 1, w: 1 }, textBox(b[0], b[1], I.label || "Callout", I, { tail: null })];
  }
  function note(it, P, I) {
    const [x, y] = P[0];
    return [{ k: "pl", pts: [[x, y], [x + 14, y], [x + 18, y + 4], [x + 18, y + 18], [x, y + 18]], close: true, fill: "#F9C80E", fa: 1, col: "#B8860B", w: 1 },
      L([x + 4, y + 7], [x + 14, y + 7], { col: "#7A5C00", w: 1, nohit: true }), L([x + 4, y + 11], [x + 14, y + 11], { col: "#7A5C00", w: 1, nohit: true }),
      textBox(x + 24, y + 9, it.text, I, { bg: "#FFF8D6", fg: "#3D3000", border: "#E0C050" })];
  }
  function balloon(it, P, I) {
    const [x, y] = P[0];
    return [{ k: "pl", pts: [[x, y], [x + 8, y - 16], [x + 18, y - 16]], close: true, fill: true, fa: 1, w: 0, nohit: true },
      textBox(x + 4, y - 26, it.text, I, { round: 12 })];
  }
  function comment(it, P, I) {
    const [x, y] = P[0];
    return [{ k: "pl", pts: [[x, y], [x + 6, y - 14], [x + 16, y - 14]], close: true, fill: "#FFFFFF", fa: 1, col: I.col, w: 1, nohit: true },
      textBox(x, y - 24, it.text, I, { bg: "#FFFFFF", fg: "#1A1A1A", border: I.col, round: 4 })];
  }
  function priceNote(it, P, I) {
    const [a, b] = P, txt = `${I.fmtP(it.pts[0].p)}${I.label ? "  " + I.label : ""}`;
    return [L(a, b, { w: 1.2 }), { k: "el", cx: a[0], cy: a[1], rx: 3.5, ry: 3.5, fill: true, fa: 1, w: 1 }, textBox(b[0], b[1], txt, I)];
  }
  function signpost(it, P, I) {
    const [x, y] = P[0];
    return [L([x, y], [x, y - 40], { w: 2 }), { k: "el", cx: x, cy: y, rx: 3, ry: 3, fill: true, fa: 1, w: 1 }, textBox(x, y - 48, it.text, I, { align: "center", round: 4 })];
  }
  function table(it, P, I) {
    const rows = String(it.text || "").split("\n").map((r) => r.split("|").map((s) => s.trim()));
    return [{ k: "tbl", x: P[0][0], y: P[0][1], rows, col: I.col }];
  }
  function stamp(it, P, I) { return [T(P[0][0], P[0][1], it.text || "⭐", { size: 26, base: "middle" })]; }

  // ---------- patterns ----------
  const NAMES = {
    xabcd: ["X", "A", "B", "C", "D"], abcd: ["A", "B", "C", "D"], cypher: ["X", "A", "B", "C", "D"], shark: ["0", "X", "A", "B", "C"],
    gartley: ["X", "A", "B", "C", "D"], bat: ["X", "A", "B", "C", "D"], butterfly: ["X", "A", "B", "C", "D"], crab: ["X", "A", "B", "C", "D"],
  };
  function ptLabels(P, names, I, up) {
    return P.map((p, k) => (names[k] ? T(p[0], p[1] + ((k % 2 ? -1 : 1) * (up ? -1 : 1)) * 12, names[k], { size: 11, bold: true, align: "center", base: "middle", col: I.col, halo: true, nohit: true }) : null)).filter(Boolean);
  }
  const ratio = (it, i, j, k, l) => { const d1 = Math.abs(it.pts[j].p - it.pts[i].p); return d1 ? Math.abs(it.pts[l].p - it.pts[k].p) / d1 : 0; };
  function harmonic(id, title) {
    return (it, P, I) => {
      const names = NAMES[id], out = [];
      const up = P.length > 1 && P[1][1] < P[0][1];
      if (P.length >= 3) out.push({ k: "pl", pts: [P[0], P[1], P[2]], close: true, fill: true, fa: 0.12, w: 0, nohit: true });
      if (P.length >= 5) out.push({ k: "pl", pts: [P[2], P[3], P[4]], close: true, fill: true, fa: 0.12, w: 0, nohit: true });
      out.push({ k: "pl", pts: P });
      const dash = { w: 1, dash: [4, 4] };
      const rt = (i, j, k, l, p, q) => { if (it.pts[l]) { const m = mid(P[p], P[q]); out.push(L(P[p], P[q], dash), T(m[0], m[1], ratio(it, i, j, k, l).toFixed(3), { size: 10, bg: I.col, fg: "#FFFFFF", box: true, pad: 3, nohit: true })); } };
      rt(0, 1, 1, 2, 0, 2); rt(1, 2, 2, 3, 1, 3); rt(2, 3, 3, 4, 2, 4);
      if (it.pts[4] && id !== "abcd") rt(0, 1, 1, 4, 0, 4);
      out.push(...ptLabels(P, names, I, up));
      if (title && P.length >= 3) { const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3]; out.push(T(c[0], c[1], title, { size: 11, bold: true, align: "center", base: "middle", col: I.col, nohit: true })); }
      return out;
    };
  }
  function abcd(it, P, I) {
    const out = [{ k: "pl", pts: P }], dash = { w: 1, dash: [4, 4] };
    const r = (i, j, k, l, p, q) => { if (it.pts[l]) { const m = mid(P[p], P[q]); out.push(L(P[p], P[q], dash), T(m[0], m[1], ratio(it, i, j, k, l).toFixed(3), { size: 10, bg: I.col, fg: "#FFFFFF", box: true, pad: 3, nohit: true })); } };
    r(0, 1, 1, 2, 0, 2); r(1, 2, 2, 3, 1, 3);
    return out.concat(ptLabels(P, NAMES.abcd, I, P.length > 1 && P[1][1] < P[0][1]));
  }
  function headShoulders(it, P, I) {
    const out = [];
    if (P.length >= 3) out.push({ k: "pl", pts: [P[0], P[1], P[2]], close: true, fill: true, fa: 0.1, w: 0, nohit: true });
    if (P.length >= 5) out.push({ k: "pl", pts: [P[2], P[3], P[4]], close: true, fill: true, fa: 0.14, w: 0, nohit: true });
    if (P.length >= 7) out.push({ k: "pl", pts: [P[4], P[5], P[6]], close: true, fill: true, fa: 0.1, w: 0, nohit: true });
    out.push({ k: "pl", pts: P });
    if (P.length >= 5) out.push(L(P[2], P[4], { ext: 2, w: 1.2, dash: [6, 4], col: "#F23645" }));
    const up = P.length > 1 && P[1][1] < P[0][1], lab = { 1: "Left shoulder", 3: "Head", 5: "Right shoulder" };
    for (const k of [1, 3, 5]) if (P[k]) out.push(T(P[k][0], P[k][1] + (up ? -12 : 12), lab[k], { size: 11, bold: true, align: "center", base: "middle", col: I.col, halo: true, nohit: true }));
    return out;
  }
  function elliott(names) {
    return (it, P, I) => {
      const out = [{ k: "pl", pts: P }], up = P.length > 1 && P[1][1] < P[0][1];
      P.forEach((p, k) => { if (k && names[k - 1]) { const hi = (k % 2 === 1) === up; out.push(T(p[0], p[1] + (hi ? -13 : 13), `(${names[k - 1]})`, { size: 11, bold: true, align: "center", base: "middle", col: I.col, halo: true, nohit: true })); } });
      return out;
    };
  }

  // ---------- geometric studies ----------
  function dedekind(it, P, I) {
    const [a, b] = P, at = (u, v) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * v];
    const out = [{ k: "pl", pts: [at(0, 0), at(1, 0), at(1, 1), at(0, 1)], close: true, fill: true, fa: 0.05 }];
    out.push(L(at(0, 0), at(1, 1)), L(at(0, 1), at(1, 0)), L(at(0.5, 0), at(0.5, 1), { w: 1 }), L(at(0, 0.5), at(1, 0.5), { w: 1 }));
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) out.push(L(at(u, v), at(0.5, Math.abs(1 - v)), { w: 0.9, col: "#FF9800" }), L(at(u, v), at(Math.abs(1 - u), 0.5), { w: 0.9, col: "#FF9800" }));
    out.push(L(at(0.5, 0), at(1, 0.5), { w: 0.9, col: "#AB47BC" }), L(at(1, 0.5), at(0.5, 1), { w: 0.9, col: "#AB47BC" }), L(at(0.5, 1), at(0, 0.5), { w: 0.9, col: "#AB47BC" }), L(at(0, 0.5), at(0.5, 0), { w: 0.9, col: "#AB47BC" }));
    return out;
  }
  // sonic studies: rays from the first point at slope multiples of the base move (golden: powers of 1.618)
  function sonic(golden, sup) {
    return (it, P, I) => {
      const [a, b] = P, dx = b[0] - a[0], dy = b[1] - a[1], q = golden ? PHI : 2;
      const R = sup ? [1 / (q * q), 1 / q, 1, q, q * q] : [1 / q, 1, q];
      const out = [];
      R.forEach((r, k) => {
        const e = r <= 1 ? [a[0] + dx, a[1] + dy * r] : [a[0] + dx / r, a[1] + dy];
        out.push(L(a, e, { ext: 1, col: r === 1 ? BLUE : FCOL[(k % 6) + 1], w: r === 1 ? 1.6 : 1.1 }));
        out.push(T(e[0] + 3, e[1], r === 1 ? "1" : r > 1 ? r.toFixed(3) : `1/${(1 / r).toFixed(3)}`, { size: 10, align: "left", base: "middle", col: r === 1 ? BLUE : FCOL[(k % 6) + 1], nohit: true }));
      });
      out.push({ k: "el", cx: a[0], cy: a[1], rx: Math.hypot(dx, dy), ry: Math.hypot(dx, dy), a0: Math.min(0, Math.atan2(dy, dx)), a1: Math.max(0, Math.atan2(dy, dx)), w: 0.9, dash: [3, 3] });
      return out;
    };
  }

  // ---------- forecasting ----------
  function forecast(it, P, I) {
    const [a, b] = P, up = it.pts[1].p >= it.pts[0].p, col = up ? UP : DN, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = 10;
    const pc = pctOf(it.pts[0].p, it.pts[1].p), bars = Math.round(bar(I, it.pts[1]) - bar(I, it.pts[0]));
    return [
      L(a, b, { col, dash: [6, 4], w: 1.6 }),
      { k: "pl", pts: [b, [b[0] - h * Math.cos(ang - 0.45), b[1] - h * Math.sin(ang - 0.45)], [b[0] - h * Math.cos(ang + 0.45), b[1] - h * Math.sin(ang + 0.45)]], close: true, fill: col, fa: 1, w: 0, col },
      { k: "el", cx: a[0], cy: a[1], rx: 3.5, ry: 3.5, fill: col, fa: 1, w: 1, col },
      T(b[0], b[1] + (up ? -18 : 18), `${sgn(pc)}${pc.toFixed(2)}% · ${I.fmtP(it.pts[1].p)} · ${bars} bars`, { size: 11, bg: col, fg: "#FFFFFF", box: true, pad: 4, align: "center", base: "middle", nohit: true }),
    ];
  }

  // ---------- volume studies ----------
  function avwap(it, P, I) {
    const c = I.c, g = I.g;
    if (!c) return [];
    const i0 = Math.max(0, Math.round(bar(I, it.pts[0]))), pts = [];
    let pv = 0, vv = 0;
    for (let i = i0; i < c.c.length; i++) {
      const tp = (c.h[i] + c.l[i] + c.c[i]) / 3, v = c.v && c.v[i] > 0 ? c.v[i] : 1;
      pv += tp * v; vv += v;
      pts.push([g.X(i), g.Y(pv / vv)]);
    }
    if (!pts.length) return [];
    const last = pts[pts.length - 1];
    return [{ k: "el", cx: P[0][0], cy: pts[0][1], rx: 3.5, ry: 3.5, fill: true, fa: 1, w: 1 }, { k: "pl", pts, w: Math.max(1.5, I.w) },
      T(Math.min(last[0] + 4, g.plotW - 4), last[1] - 8, `AVWAP ${I.fmtP(pv / vv)}`, { size: 10, align: last[0] + 80 > g.plotW ? "right" : "left", col: I.col, halo: true, nohit: true })];
  }
  function volProfile(it, P, I) {
    const c = I.c, g = I.g;
    if (!c) return [];
    let i1 = Math.round(bar(I, it.pts[0])), i2 = Math.round(bar(I, it.pts[1]));
    if (i1 > i2) [i1, i2] = [i2, i1];
    i1 = Math.max(0, i1); i2 = Math.min(c.c.length - 1, i2);
    if (i2 <= i1) return [L(P[0], P[1])];
    let lo = Infinity, hi = -Infinity;
    for (let i = i1; i <= i2; i++) { lo = Math.min(lo, c.l[i]); hi = Math.max(hi, c.h[i]); }
    const N = 24, step = (hi - lo) / N || 1, vol = new Array(N).fill(0), upv = new Array(N).fill(0);
    for (let i = i1; i <= i2; i++) {
      const v = c.v && c.v[i] > 0 ? c.v[i] : 1, b0 = Math.max(0, Math.floor((c.l[i] - lo) / step)), b1 = Math.min(N - 1, Math.floor((c.h[i] - lo) / step)), share = v / (b1 - b0 + 1);
      for (let k = b0; k <= b1; k++) { vol[k] += share; if (c.c[i] >= c.o[i]) upv[k] += share; }
    }
    const max = Math.max(...vol), poc = vol.indexOf(max), total = vol.reduce((s, v) => s + v, 0);
    // value area: 70% of the volume around the POC
    let va = vol[poc], lo2 = poc, hi2 = poc;
    while (va < total * 0.7 && (lo2 > 0 || hi2 < N - 1)) {
      const dn = lo2 > 0 ? vol[lo2 - 1] : -1, upn = hi2 < N - 1 ? vol[hi2 + 1] : -1;
      if (upn >= dn) { hi2++; va += vol[hi2]; } else { lo2--; va += vol[lo2]; }
    }
    const x0 = g.X(i1), x1 = g.X(i2), W = Math.max(30, (x1 - x0) * 0.45), out = [];
    out.push({ k: "pl", pts: [[x0, g.Y(hi)], [x1, g.Y(hi)], [x1, g.Y(lo)], [x0, g.Y(lo)]], close: true, w: 0.8, dash: [3, 3], col: "#787B86", fill: "#787B86", fa: 0.03 });
    for (let k = 0; k < N; k++) {
      const yT = g.Y(lo + step * (k + 1)), yB = g.Y(lo + step * k), h = Math.max(1, yB - yT - 1), len = (vol[k] / (max || 1)) * W, inVA = k >= lo2 && k <= hi2;
      const ul = vol[k] ? len * (upv[k] / vol[k]) : 0;
      out.push({ k: "pl", pts: [[x0, yT], [x0 + ul, yT], [x0 + ul, yT + h], [x0, yT + h]], close: true, fill: UP, fa: inVA ? 0.55 : 0.25, w: 0, nohit: true });
      out.push({ k: "pl", pts: [[x0 + ul, yT], [x0 + len, yT], [x0 + len, yT + h], [x0 + ul, yT + h]], close: true, fill: DN, fa: inVA ? 0.55 : 0.25, w: 0, nohit: true });
    }
    const yp = g.Y(lo + step * (poc + 0.5));
    out.push(L([x0, yp], [x1, yp], { col: "#FF9800", w: 1.5 }), T(x1 + 3, yp, `POC ${I.fmtP(lo + step * (poc + 0.5))}`, { size: 10, align: "left", base: "middle", col: "#FF9800", halo: true, nohit: true }));
    return out;
  }

  // ---------- icons (24 x 24, stroked) ----------
  const I_ = {
    fibchannel: '<path d="M3 17L17 3M7 21L21 7"/><path d="M5 19L19 5" stroke-dasharray="2 2"/>',
    disjoint: '<path d="M3 14L13 4M7 21L19 9"/>',
    flattop: '<path d="M3 18L19 6M3 6h16"/>',
    regression: '<path d="M3 17L21 7M3 21L21 11M3 13L21 3" /><circle cx="8" cy="15" r="1"/><circle cx="14" cy="9" r="1"/>',
    pitchfork: '<path d="M3 20L11 12M11 12l9-5M11 12l9 3M15 4l-4 8 4 8"/>',
    schiff: '<path d="M3 16L11 12M11 12l9-5M11 12l9 3M15 4l-4 8 4 8"/><circle cx="3" cy="20" r="1.4"/>',
    mschiff: '<path d="M6 16L11 12M11 12l9-5M11 12l9 3M15 4l-4 8 4 8"/><circle cx="3" cy="20" r="1.4"/>',
    ipitchfork: '<path d="M3 20L11 12M11 12l9-5M11 12l9 3M13 10l7-1M13 14l7 1"/>',
    fibtz: '<path d="M4 3v18M7 3v18M10 3v18M14 3v18M20 3v18"/>',
    fibfan: '<path d="M3 20L21 4M3 20L21 9M3 20L21 14M3 20h18"/>',
    fibext2: '<path d="M3 20L10 8"/><path d="M12 4h9M12 9h9M12 14h9M12 19h9"/>',
    fibsrfan: '<path d="M3 21V3h18M3 21L21 3M3 21L21 9M3 21L15 3"/>',
    trendfibtime: '<path d="M3 18l5-10 4 6"/><path d="M14 3v18M17 3v18M21 3v18"/>',
    fibcircles: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2.5"/>',
    fibarcs: '<path d="M21 12a9 9 0 0 1-9 9M21 12a5.5 5.5 0 0 1-5.5 5.5"/><path d="M3 3l18 9"/>',
    fibwedge: '<path d="M3 20L21 4M3 20h18M10 20a7 7 0 0 0-2-5M15 20a12 12 0 0 0-3.5-8.5"/>',
    fibspiral: '<path d="M12 12a2 2 0 1 1 2 2 4 4 0 0 1-6-4 6 6 0 0 1 10-2 8 8 0 0 1-2 12"/>',
    gannfan: '<path d="M3 21L21 3M3 21L21 12M3 21L12 3M3 21L21 17M3 21L7 3"/>',
    gannbox: '<rect x="3" y="3" width="18" height="18"/><path d="M3 21L21 3M3 3l18 18M12 3v18M3 12h18"/>',
    gannsquare: '<rect x="3" y="3" width="18" height="18"/><path d="M3 21L21 3M3 3l18 18"/><circle cx="12" cy="12" r="5"/>',
    cyclic: '<path d="M3 3v18M9 3v18M15 3v18M21 3v18" stroke-dasharray="3 2"/>',
    timecycles: '<path d="M2 16a4 4 0 0 1 8 0M10 16a4 4 0 0 1 8 0M18 16a3 3 0 0 1 4-2.8"/>',
    sine: '<path d="M2 12c2.5-8 5-8 7.5 0s5 8 7.5 0 3.5-5 5-3"/>',
    rotrect: '<path d="M4 14L14 4l6 6-10 10z"/>',
    polyline: '<path d="M3 18l5-9 5 6 8-11"/>',
    arc: '<path d="M3 18a10 10 0 0 1 18 0"/>',
    curve: '<path d="M3 19C7 5 17 5 21 19"/>',
    dcurve: '<path d="M3 16c3-10 6-10 9-4s6 6 9-4"/>',
    arrowLeft: '<path d="M4 12l7-6v3.6h9v4.8h-9V18z"/>',
    arrowRight: '<path d="M20 12l-7-6v3.6H4v4.8h9V18z"/>',
    flag: '<path d="M5 21V4M5 4l12 3-12 5"/>',
    callout: '<rect x="9" y="3" width="12" height="8" rx="1"/><path d="M3 21l7-10"/>',
    note: '<path d="M5 3h10l4 4v14H5z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
    balloon: '<path d="M4 4h16v11H11l-5 5v-5H4z"/>',
    comment: '<path d="M4 5h16v10H9l-4 4V15H4z"/><path d="M8 9h8M8 12h5"/>',
    pricenote: '<path d="M3 20l7-7"/><rect x="10" y="5" width="11" height="8" rx="1"/><circle cx="3" cy="20" r="1.4"/>',
    signpost: '<path d="M12 21V9"/><path d="M5 3h12l3 3-3 3H5z"/>',
    table: '<rect x="3" y="5" width="18" height="14"/><path d="M3 10h18M3 14.5h18M9 5v14M15 5v14"/>',
    stamp: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z"/>',
    xabcd: '<path d="M2 18L7 6l4 8 5-10 6 14"/>',
    abcd: '<path d="M3 18L9 6l5 8 7-10"/>',
    headshoulders: '<path d="M2 18l4-7 3 4 3-11 3 11 3-4 4 7"/><path d="M2 15h20" stroke-dasharray="2 2"/>',
    elliott: '<path d="M2 20l4-8 3 4 5-12 3 6 5-6"/>',
    ecorr: '<path d="M3 5l6 12 5-7 7 10"/>',
    etri: '<path d="M2 6l4 12 4-9 4 7 4-4 4 3"/>',
    ecombo: '<path d="M3 5l5 10 4-6 4 9 5-12"/>',
    harmonic: '<path d="M2 18L7 5l5 9 4-7 6 11"/><path d="M2 18l10-4M7 5l9 2" stroke-dasharray="2 2"/>',
    dedekind: '<rect x="3" y="3" width="18" height="18"/><path d="M3 3l18 18M21 3L3 21M12 3l9 9-9 9-9-9z"/>',
    sonic: '<path d="M3 21L21 9M3 21L15 3M3 21L21 15"/><path d="M12 21a9 9 0 0 0-1.5-5" />',
    forecast: '<path d="M3 18l12-10" stroke-dasharray="3 2"/><path d="M15 8l6-3-2 6z"/><circle cx="3" cy="18" r="1.6"/>',
    avwap: '<path d="M3 17c4-1 5-8 9-8s5 5 9 3"/><circle cx="3" cy="17" r="1.6"/>',
    vprofile: '<path d="M4 4h9M4 8h14M4 12h17M4 16h10M4 20h6M4 3v18"/>',
  };

  const E = (ns) => ns.split(",");
  const TOOLS = [
    // channels
    { id: "fibchannel", title: "Fib channel: drag the base line, then click to set the width", kind: "multi", n: 3, icon: I_.fibchannel, geom: fibChannel },
    { id: "disjoint", title: "Disjoint channel: drag one line, then click where the mirrored line starts", kind: "multi", n: 3, icon: I_.disjoint, geom: disjoint, closed: true },
    { id: "flattop", title: "Flat top / bottom: drag the trend line, then click the flat level", kind: "multi", n: 3, icon: I_.flattop, geom: flatTop, closed: true },
    { id: "regression", title: "Regression channel: drag across the bars (linear regression of the closes, ±2 standard deviations)", kind: "two", icon: I_.regression, geom: regression },
    { id: "pitchfork", title: "Pitchfork: click the pivot, then the two swing points", kind: "multi", n: 3, icon: I_.pitchfork, geom: pitchfork("standard") },
    { id: "schiff", title: "Schiff pitchfork: click the pivot, then the two swing points", kind: "multi", n: 3, icon: I_.schiff, geom: pitchfork("schiff") },
    { id: "mschiff", title: "Modified Schiff pitchfork: click the pivot, then the two swing points", kind: "multi", n: 3, icon: I_.mschiff, geom: pitchfork("modified") },
    { id: "ipitchfork", title: "Inside pitchfork: click the pivot, then the two swing points", kind: "multi", n: 3, icon: I_.ipitchfork, geom: pitchfork("inside") },
    // Fibonacci and Gann
    { id: "fibtz", title: "Fib time zone: drag one unit of time", kind: "two", icon: I_.fibtz, geom: fibTimeZone },
    { id: "fibfan", title: "Fib fan: drag the move", kind: "two", icon: I_.fibfan, geom: fibFan },
    { id: "fibext2", title: "Fib extension (two point): drag the move", kind: "two", icon: I_.fibext2, geom: fibExt2 },
    { id: "fibsrfan", title: "Fib speed resistance fan: drag the move", kind: "two", icon: I_.fibsrfan, geom: fibSpeedFan },
    { id: "trendfibtime", title: "Trend-based Fib time: drag the move, then click the pullback", kind: "multi", n: 3, icon: I_.trendfibtime, geom: trendFibTime },
    { id: "fibcircles", title: "Fib circles: drag across the circle", kind: "two", icon: I_.fibcircles, geom: fibCircles },
    { id: "fibarcs", title: "Fib speed resistance arcs: drag from the start to the end of the move", kind: "two", icon: I_.fibarcs, geom: fibArcs },
    { id: "fibwedge", title: "Fib wedge: click the centre, then the two edges", kind: "multi", n: 3, icon: I_.fibwedge, geom: fibWedge },
    { id: "fibspiral", title: "Fib spiral: drag from the centre", kind: "two", icon: I_.fibspiral, geom: fibSpiral },
    { id: "gannfan", title: "Gann fan: drag the 1x1 line", kind: "two", icon: I_.gannfan, geom: gannFan },
    { id: "gannbox", title: "Gann box", kind: "two", icon: I_.gannbox, geom: gannBox },
    { id: "gannsquare", title: "Gann square", kind: "two", icon: I_.gannsquare, geom: gannSquare },
    // shapes
    { id: "rotrect", title: "Rotated rectangle: drag one side, then click to set the width", kind: "multi", n: 3, icon: I_.rotrect, geom: rotRect, closed: true },
    { id: "arc", title: "Arc: click both ends, then a point on the arc", kind: "multi", n: 3, icon: I_.arc, geom: arc3 },
    { id: "curve", title: "Curve: click both ends, then the top of the curve", kind: "multi", n: 3, icon: I_.curve, geom: curve },
    { id: "dcurve", title: "Double curve: click the start, the middle and the end", kind: "multi", n: 3, icon: I_.dcurve, geom: dcurve },
    // cycles
    { id: "cyclic", title: "Cyclic lines: drag one cycle", kind: "two", icon: I_.cyclic, geom: cyclic },
    { id: "timecycles", title: "Time cycles: drag one cycle (up or down sets the height)", kind: "two", icon: I_.timecycles, geom: timeCycles },
    { id: "sine", title: "Sine line: drag from a zero crossing to the first peak", kind: "two", icon: I_.sine, geom: sine },
    // patterns
    { id: "xabcd", title: "XABCD pattern: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.xabcd, geom: harmonic("xabcd", "") },
    { id: "abcd", title: "ABCD pattern: click A, B, C and D", kind: "multi", n: 4, icon: I_.abcd, geom: abcd },
    { id: "headshoulders", title: "Head and shoulders: click the start, left shoulder, neck, head, neck, right shoulder and end", kind: "multi", n: 7, icon: I_.headshoulders, geom: headShoulders },
    { id: "eimpulse", title: "Elliott impulse wave (1 2 3 4 5): click the start and the five waves", kind: "multi", n: 6, icon: I_.elliott, geom: elliott(E("1,2,3,4,5")) },
    { id: "ecorrection", title: "Elliott correction wave (A B C): click the start and three waves", kind: "multi", n: 4, icon: I_.ecorr, geom: elliott(E("A,B,C")) },
    { id: "etriangle", title: "Elliott triangle wave (A B C D E): click the start and five waves", kind: "multi", n: 6, icon: I_.etri, geom: elliott(E("A,B,C,D,E")) },
    { id: "edouble", title: "Elliott double combo (W X Y): click the start and three waves", kind: "multi", n: 4, icon: I_.ecombo, geom: elliott(E("W,X,Y")) },
    { id: "etriple", title: "Elliott triple combo (W X Y X Z): click the start and five waves", kind: "multi", n: 6, icon: I_.ecombo, geom: elliott(E("W,X,Y,X,Z")) },
    { id: "gartley", title: "Gartley: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("gartley", "Gartley") },
    { id: "bat", title: "Bat: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("bat", "Bat") },
    { id: "butterfly", title: "Butterfly: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("butterfly", "Butterfly") },
    { id: "crab", title: "Crab: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("crab", "Crab") },
    { id: "shark", title: "Shark: click 0, X, A, B and C", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("shark", "Shark") },
    { id: "cypher", title: "Cypher: click X, A, B, C and D", kind: "multi", n: 5, icon: I_.harmonic, geom: harmonic("cypher", "Cypher") },
    // geometric studies
    { id: "dedekind", title: "Dedekind tessellation", kind: "two", icon: I_.dedekind, geom: dedekind },
    { id: "sonic", title: "Sonic: drag the base move (rays at ½, 1 and 2 times its slope)", kind: "two", icon: I_.sonic, geom: sonic(false, false) },
    { id: "supersonic", title: "Supersonic: drag the base move (rays at ¼ to 4 times its slope)", kind: "two", icon: I_.sonic, geom: sonic(false, true) },
    { id: "goldsonic", title: "Golden sonic: drag the base move (rays at 1/φ, 1 and φ times its slope)", kind: "two", icon: I_.sonic, geom: sonic(true, false) },
    { id: "goldsupersonic", title: "Golden supersonic: drag the base move (rays at 1/φ² to φ² times its slope)", kind: "two", icon: I_.sonic, geom: sonic(true, true) },
    // forecasting, volume
    { id: "forecast", title: "Forecast: drag from now to the price and date you expect", kind: "two", icon: I_.forecast, geom: forecast },
    { id: "avwap", title: "Anchored VWAP: click the bar to anchor it", kind: "one", icon: I_.avwap, geom: avwap },
    { id: "vprofile", title: "Fixed range volume profile: drag across the bars", kind: "two", icon: I_.vprofile, geom: volProfile },
    // notes and marks
    { id: "callout", title: "Callout: drag from the point to where the text goes, then type", kind: "two", icon: I_.callout, geom: callout, askLabel: true },
    { id: "note", title: "Note", kind: "text", icon: I_.note, geom: note },
    { id: "balloon", title: "Balloon", kind: "text", icon: I_.balloon, geom: balloon },
    { id: "comment", title: "Comment", kind: "text", icon: I_.comment, geom: comment },
    { id: "pricenote", title: "Price note: drag from the price to where the note goes", kind: "two", icon: I_.pricenote, geom: priceNote, askLabel: true },
    { id: "signpost", title: "Signpost", kind: "text", icon: I_.signpost, geom: signpost },
    { id: "table", title: "Table: one row per line, cells split by |", kind: "text", icon: I_.table, geom: table },
    { id: "flag", title: "Flag mark", kind: "one", icon: I_.flag, geom: flag },
    { id: "stamp", title: "Icon stamp: type an emoji or symbol", kind: "text", icon: I_.stamp, geom: stamp },
    { id: "arrowLeft", title: "Arrow mark left", kind: "one", icon: I_.arrowLeft, geom: arrowMark("left"), filled: true },
    { id: "arrowRight", title: "Arrow mark right", kind: "one", icon: I_.arrowRight, geom: arrowMark("right"), filled: true },
  ];

  window.TCDrawMore = { TOOLS };
})();
