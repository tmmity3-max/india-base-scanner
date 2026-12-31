/* Daily and weekly side by side: a second chart of the same stock beside the main one, daily on the left.
 * Zooming and moving are separate; the crosshair marks the same date on both, and drawings show on both.
 * As on TradingView, a click selects a chart: the drawing tools, zoom, range and price scale buttons then work on that one.
 * The page owns the data: it calls set() with the other timeframe's candles. The same file is used in TradeSync,
 * StockLens and India Base Scanner. */
(() => {
  "use strict";
  /** A bar that is dragged (or moved with the arrow keys) to resize a chart; double-click goes back to the normal size.
   *  o: {size() now, set(px), save(), reset(), across (true: left and right), scroller() for the height bar} */
  window.ChartGrip = function (el, o) {
    const at = (e) => (o.across ? e.clientX : e.clientY);
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add("dragging");
      let y = at(e), last = y, frame = 0;
      const step = () => {                                  // at the bottom of the screen the page scrolls along, so the chart can grow past it
        frame = 0;
        const sc = o.scroller(), end = Math.min(innerHeight, sc === document.scrollingElement ? innerHeight : sc.getBoundingClientRect().bottom);
        if (y < end - 16) return;
        o.set(o.size() + 10); sc.scrollTop += 10; frame = requestAnimationFrame(step);
      };
      const move = (ev) => {
        y = at(ev);
        if (y === last) return;
        if (!frame) o.set(o.size() + y - last);
        last = y;
        if (!o.across && !frame) frame = requestAnimationFrame(step);
      };
      const up = () => {
        cancelAnimationFrame(frame); el.classList.remove("dragging");
        ["pointermove", "pointerup", "pointercancel"].forEach((t, i) => el.removeEventListener(t, i ? up : move));
        o.save();
      };
      ["pointermove", "pointerup", "pointercancel"].forEach((t, i) => el.addEventListener(t, i ? up : move));
    });
    el.addEventListener("dblclick", () => o.reset());
    el.addEventListener("keydown", (e) => {
      const d = (o.across ? { ArrowLeft: -40, ArrowRight: 40 } : { ArrowUp: -40, ArrowDown: 40 })[e.key];
      if (!d) return;
      e.preventDefault(); e.stopPropagation(); o.set(o.size() + d); o.save();
    });
  };
  const NAME = { "1d": "Daily", "1wk": "Weekly" };
  /** o: {Chart, main (the chart on screen), iv (its timeframe), wrap, stage, readout, sig, box, opts (for the second chart), onSelect(timeframe)} */
  window.DualChart = function (o) {
    const wk = o.iv === "1wk", other = wk ? "1d" : "1wk", main = o.main, doc = document;
    const mk = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
    const cap1 = mk("div", "tc-cap"), cap2 = mk("div", "tc-cap"), stage2 = mk("div", "tc-stage tc-stage2"), cv2 = mk("canvas", "tc-canvas"), grip = mk("div", "tc-vgrip");
    const ro2 = mk("div", "tc-readout"), msg = mk("div", "tc-nodata"), spot = doc.createComment("readout");
    cv2.tabIndex = 0; cv2.setAttribute("role", "img"); cv2.setAttribute("aria-label", `${NAME[other]} chart. Scroll to zoom, drag to move, double-click to reset.`);
    msg.hidden = true; msg.setAttribute("role", "status");
    // the price line of each chart sits above it
    o.readout.replaceWith(spot);
    cap1.append(mk("b", "tc-cap-tf", NAME[o.iv]), o.readout);
    cap2.append(mk("b", "tc-cap-tf", NAME[other]), ro2);
    o.stage.prepend(cap1); stage2.append(cap2, cv2, msg); o.stage.after(grip, stage2);
    o.wrap.classList.add("tc-dual"); o.wrap.classList.toggle("tc-wk", wk);
    // the bar between the charts shares the width: --tc-l is the left chart's part, out of 2
    const left = wk ? stage2 : o.stage, both = () => o.stage.offsetWidth + stage2.offsetWidth;
    const share = (v) => { if (v) o.wrap.style.setProperty("--tc-l", Math.min(1.5, Math.max(0.5, v)).toFixed(3)); else o.wrap.style.removeProperty("--tc-l"); };
    const keep = (v) => { try { v ? localStorage.setItem("tc-dual-left", v) : localStorage.removeItem("tc-dual-left"); } catch (e) { /* private window */ } };
    try { share(+localStorage.getItem("tc-dual-left")); } catch (e) { /* private window */ }
    grip.tabIndex = 0; grip.title = "Drag to make one chart wider. Double-click: equal";
    grip.setAttribute("role", "separator"); grip.setAttribute("aria-orientation", "vertical"); grip.setAttribute("aria-label", "Width of the two charts");
    window.ChartGrip(grip, { across: true, size: () => left.offsetWidth, set: (px) => share((px / both()) * 2),
      save: () => keep(o.wrap.style.getPropertyValue("--tc-l")), reset: () => { share(0); keep(""); } });
    // the numbers box over the left chart, the signal boxes over the right one
    const homes = [[o.box, wk ? stage2 : o.stage], [o.sig, wk ? o.stage : stage2]].filter(([el]) => el).map(([el, to]) => {
      const h = { el, parent: el.parentNode, next: el.nextSibling };
      if (el.parentNode !== to) to.append(el);
      return h;
    });
    const chart = new o.Chart(cv2, Object.assign({ readout: ro2 }, o.opts));
    chart.panes = main.panes;
    if (main.log) chart.setLog(true);
    const layer = main.drawLayer, copy = layer ? new window.TCDraw.Layer(chart, null, { view: true }) : null;   // the tools; the drawings shown on the chart not selected
    if (layer) { chart.drawLayer = copy; layer.onSave = () => copy.reload(layer); }
    let active = main;
    const scale = main.onScale;                             // the Auto and Log buttons show the selected chart's
    main.onScale = (s) => { if (active === main && scale) scale(s); };
    chart.onScale = (s) => { if (active === chart && scale) scale(s); };
    const select = (c) => {
      if (c !== active) {
        active = c;
        if (layer) layer.swapWith(copy);
        c.emit();
        if (o.onSelect) o.onSelect(c === main ? o.iv : other);
      }
      [[o.stage, main], [stage2, chart]].forEach(([el, k]) => { el.classList.toggle("is-active", k === c); el.setAttribute("aria-current", String(k === c)); });
    };
    // before the chart itself sees the press, so a tool picked earlier draws on the chart that was pressed
    const pick1 = () => select(main), pick2 = () => select(chart);
    ["pointerdown", "focusin"].forEach((t) => { o.stage.addEventListener(t, pick1, true); stage2.addEventListener(t, pick2, true); });
    select(main);
    const link = (a, b) => { a.onHover = (d) => { b.panes = a.panes; b.follow(d); }; };
    link(main, chart); link(chart, main);
    return {
      chart, iv: other,
      /** the selected chart and its timeframe */
      get active() { return active; },
      get activeIv() { return active === main ? o.iv : other; },
      alive: () => cv2.isConnected && main.cv.isConnected,
      set(data, keep) { msg.hidden = true; chart.setData(data, keep); if (layer) copy.reload(layer); },
      fail(title, text) {
        chart.clear(); msg.textContent = "";
        const b = mk("b", "", title), s = mk("small", "", text); msg.append(b, s); msg.hidden = !title;
      },
      /** the panes were reset on the main chart */
      panes() { chart.panes = main.panes; chart.draw(); },
      close() {
        select(main); main.onHover = null; main.onScale = scale; if (layer) layer.onSave = null;
        ["pointerdown", "focusin"].forEach((t) => o.stage.removeEventListener(t, pick1, true));
        o.stage.classList.remove("is-active"); o.stage.removeAttribute("aria-current");
        homes.forEach((h) => { if (h.el.parentNode !== h.parent) h.parent.insertBefore(h.el, h.next && h.next.parentNode === h.parent ? h.next : h.parent.firstChild); });
        if (spot.parentNode) spot.replaceWith(o.readout);
        cap1.remove(); stage2.remove(); grip.remove(); share(0);
        o.wrap.classList.remove("tc-dual", "tc-wk");
      },
    };
  };
})();
