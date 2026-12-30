/* The full chart's maths, from TradeSync (ported there from this repo). Pure functions, no DOM.
 *  - bases():  the base / breakout walk of india_base_scanner.py _walk_bases + base_boxes
 *              (same rules as pine/base_breakout_pro.pine, closed bars only)
 *  - rs():     RS line = 100 x close / index close, its moving average, blue dots at a new
 *              RS high, pink when RS makes the high before price, and the RS score
 *  - volume(): 30-bar EMA of volume, HVY / HVQ (highest volume in a year / quarter), relative volume
 * Weekly charts use the same rules with lengths scaled to weeks (see TF). */
(function (root) {
  'use strict';

  // Lengths per timeframe. Daily = India Base Scanner's defaults.
  var TF = {
    '1d': { smaF: 50, smaS: 200, volF: 10, volS: 50, hist: 1260, rsMa: 50, rsHi: 250, perf: [63, 126, 189, 252], vEma: 30, year: 252, qtr: 63 },
    '1wk': { smaF: 10, smaS: 40, volF: 2, volS: 10, hist: 260, rsMa: 10, rsHi: 52, perf: [13, 26, 39, 52], vEma: 10, year: 52, qtr: 13 }
  };
  var BASE = { minWeeks: 3, minDepth: 5, maxDepth: 35, trendFilter: true, squatPct: 40 };

  function smaArr(x, n) {
    var out = new Array(x.length).fill(NaN), s = 0;
    for (var i = 0; i < x.length; i++) {
      s += x[i];
      if (i >= n) s -= x[i - n];
      if (i >= n - 1) out[i] = s / n;
    }
    return out;
  }
  // Python's round(): halves go to the even number
  function pyRound(v) {
    var f = Math.floor(v), d = v - f;
    if (Math.abs(d - 0.5) < 1e-9) return f % 2 === 0 ? f : f + 1;
    return Math.round(v);
  }
  var DAY = 864e5;
  var dayNum = function (iso) { return Date.parse(iso + 'T00:00:00Z') / DAY; };

  /**
   * c = {d: ISO dates, h, l, c, v} oldest first -> [{s, e, i0, i1, p, l, t, bo, sq}]
   * One box per base: from its starting high (s / i0) to the breakout bar (e / i1, bo = 1),
   * or to the last bar while it is still forming (bo = 0). p = pivot, l = low of the base,
   * t = label like "VCP+Sky · B2 · 7w", sq = breakout closed in the lower 40% of its bar.
   */
  function bases(c, interval) {
    var P = TF[interval] || TF['1d'], n = c.c.length, out = [];
    if (n < 60) return out;
    var h = c.h, l = c.l, cl = c.c, v = c.v || [];
    var sF = smaArr(cl, P.smaF), sS = smaArr(cl, P.smaS);
    var vF = smaArr(v.map(function (x) { return x || 0; }), P.volF), vS = smaArr(v.map(function (x) { return x || 0; }), P.volS);
    var days = c.d.map(dayNum);
    var priorAth = new Array(n), mx = -Infinity;
    for (var i = 0; i < n; i++) { priorAth[i] = i ? mx : NaN; mx = Math.max(mx, h[i]); }

    var start = Math.max(0, n - P.hist);
    var peak = NaN, low = NaN, peakI = -1, peakSky = false, active = false, baseN = 0, prevLow = NaN;
    var found = [];
    for (i = start; i < n; i++) {
      var restart = false;
      if (peakI < 0) restart = true;
      else {
        low = Math.min(low, l[i]);
        var depth = (peak - low) / peak * 100, weeks = (days[i] - days[peakI]) / 7;
        if (depth > BASE.maxDepth) restart = true;
        else if (!active) {
          if (h[i] > peak) restart = true;
          else if (weeks >= BASE.minWeeks && depth >= BASE.minDepth) active = true;
        } else if (cl[i] > peak) {
          var ok = !BASE.trendFilter || ((isNaN(sF[i]) || cl[i] > sF[i]) && (isNaN(sS[i]) || cl[i] > sS[i]));
          if (ok) {
            var undercut = !isNaN(prevLow) && low < prevLow;
            baseN = undercut ? 1 : baseN + 1;
            prevLow = low;
            var k = Math.max(5, Math.min(100, Math.floor((i - peakI) / 3)));
            var hh = -Infinity, ll = Infinity;
            for (var j = i - k + 1; j <= i; j++) { if (h[j] > hh) hh = h[j]; if (l[j] < ll) ll = l[j]; }
            var vcp = hh - ll <= 0.5 * (peak - low) && vF[i] < vS[i];
            var rng = h[i] - l[i];
            var squat = rng > 0 && (cl[i] - l[i]) / rng * 100 < BASE.squatPct;
            found.push({ i: i, start: peakI, pivot: peak, low: low, no: baseN, weeks: weeks, vcp: vcp, sky: peakSky, squat: squat, bo: 1 });
          }
          restart = true;
        }
      }
      if (restart) {
        peak = h[i]; peakI = i; low = l[i];
        peakSky = isNaN(priorAth[i]) || h[i] >= priorAth[i];
        active = false;
      }
    }
    if (active) {
      var und = !isNaN(prevLow) && low < prevLow;
      found.push({ i: n - 1, start: peakI, pivot: peak, low: low, no: und ? 1 : baseN + 1,
        weeks: (days[n - 1] - days[peakI]) / 7, vcp: false, sky: peakSky, squat: false, bo: 0 });
    }
    found.forEach(function (b) {
      var tags = [];
      if (b.vcp) tags.push('VCP');
      if (b.sky) tags.push('Sky');
      var label = (tags.length ? [tags.join('+')] : []).concat(['B' + b.no, pyRound(b.weeks) + 'w']).join(' · ');
      out.push({ s: c.d[b.start], e: c.d[b.i], i0: b.start, i1: b.i, p: Math.round(b.pivot * 100) / 100,
        l: Math.round(b.low * 100) / 100, t: label, bo: b.bo, sq: b.squat ? 1 : 0 });
    });
    return out;
  }

  /**
   * RS line against an index. c.d / c.c = stock, bench = {d, c} (any length; matched by date,
   * the last known index close carries over a missing day).
   * -> {rsv, rsma, rshi, rslead, rsScore} or null when there is too little overlap.
   */
  function rs(c, bench, interval) {
    var P = TF[interval] || TF['1d'], n = c.c.length;
    if (!bench || !bench.c || !bench.c.length) return null;
    var map = new Map();
    for (var k = 0; k < bench.d.length; k++) map.set(bench.d[k], bench.c[k]);
    var rsv = new Array(n).fill(null), last = null, i, cnt0 = 0;
    for (i = 0; i < n; i++) {
      var b = map.get(c.d[i]);
      if (b) last = b;
      if (last) { rsv[i] = c.c[i] / last * 100; cnt0++; }
    }
    if (cnt0 < 20) return null;
    var L = P.rsMa, H = P.rsHi;
    var rsma = new Array(n).fill(null), rshi = new Array(n).fill(false), rslead = new Array(n).fill(false);
    var sum = 0, cnt = 0;
    for (i = 0; i < n; i++) {
      if (rsv[i] != null) { sum += rsv[i]; cnt++; }
      if (i >= L && rsv[i - L] != null) { sum -= rsv[i - L]; cnt--; }
      if (i >= L - 1 && cnt === L) rsma[i] = sum / L;
      if (i >= H - 1 && rsv[i] != null) {
        var mx = -Infinity, pmx = -Infinity;
        for (var j = i - H + 1; j <= i; j++) { if (rsv[j] != null) mx = Math.max(mx, rsv[j]); pmx = Math.max(pmx, c.c[j]); }
        rshi[i] = rsv[i] >= mx;
        rslead[i] = rshi[i] && c.c[i] < pmx;          // RS at a high, price is not yet
      }
    }
    // RS score: weighted 12-month return (latest quarter counts double), stock minus index
    var benchAt = function (x) { return x >= 0 && rsv[x] ? c.c[x] / rsv[x] * 100 : null; };
    var stockAt = function (x) { return x >= 0 ? c.c[x] : null; };
    var wPerf = function (get, x) {
      var a = get(x), q = P.perf.map(function (o) { return get(x - o); });
      if (a == null || q.some(function (v) { return !v; })) return null;
      return (2 * (a / q[0] - 1) + (a / q[1] - 1) + (a / q[2] - 1) + (a / q[3] - 1)) / 5 * 100;
    };
    var sp = wPerf(stockAt, n - 1), bp = wPerf(benchAt, n - 1);
    return { rsv: rsv, rsma: rsma, rshi: rshi, rslead: rslead, rsScore: sp != null && bp != null ? sp - bp : null };
  }

  /** Volume extras: ma (EMA), hv (2 = highest in a year, 1 = in a quarter), rv (vs the average of the bars before). */
  function volume(v, interval) {
    var P = TF[interval] || TF['1d'], n = v.length, a = 2 / (P.vEma + 1), N = P.vEma;
    var ma = new Array(n).fill(null), hv = new Int8Array(n), rv = new Array(n).fill(null);
    var e = null, sum = 0;
    for (var i = 0; i < n; i++) {
      e = e == null ? v[i] : a * v[i] + (1 - a) * e;
      ma[i] = i >= N - 1 ? e : null;
      if (i >= N) rv[i] = sum / N > 0 ? v[i] / (sum / N) : null;
      sum += v[i];
      if (i >= N) sum -= v[i - N];
      if (v[i] > 0) {
        var isY = i >= P.year - 1, isQ = i >= P.qtr - 1;
        for (var k = 1; k < P.year && (isY || isQ) && i - k >= 0; k++) {
          if (v[i - k] > v[i]) { if (k < P.qtr) isQ = false; isY = false; }
        }
        hv[i] = isY ? 2 : isQ ? 1 : 0;
      }
    }
    return { ma: ma, hv: hv, rv: rv };
  }

  root.FullCalc = { bases: bases, rs: rs, volume: volume, TF: TF, BASE: BASE };
})(typeof globalThis !== 'undefined' ? globalThis : this);
