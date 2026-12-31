/* Daily and weekly side by side: a second chart of the same stock beside the main one, daily on the left.
 * Zooming and moving are separate; the crosshair marks the same date on both, and drawings show on both.
 * The drawing tools and settings belong to the main chart; "Draw here" on the other one moves them over.
 * The page owns the data: it calls set() with the other timeframe's candles. The same file is used in TradeSync,
 * StockLens and India Base Scanner. */
(() => {
  "use strict";
  const NAME = { "1d": "Daily", "1wk": "Weekly" };
  /** o: {Chart, main (the chart on screen), iv (its timeframe), wrap, stage, readout, sig, box, opts (for the second chart), onSwap} */
  window.DualChart = function (o) {
    const wk = o.iv === "1wk", other = wk ? "1d" : "1wk", main = o.main, doc = document;
    const mk = (tag, cls, text) => { const e = doc.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
    const cap1 = mk("div", "tc-cap"), cap2 = mk("div", "tc-cap"), stage2 = mk("div", "tc-stage tc-stage2"), cv2 = mk("canvas", "tc-canvas");
    const ro2 = mk("div", "tc-readout"), swap = mk("button", "tc-btn tc-swap", "Draw here"), msg = mk("div", "tc-nodata"), spot = doc.createComment("readout");
    swap.type = "button"; swap.title = `Move the drawing tools and settings to the ${NAME[other].toLowerCase()} chart`;
    swap.addEventListener("click", (e) => { e.stopPropagation(); o.onSwap(other); });
    cv2.tabIndex = 0; cv2.setAttribute("role", "img"); cv2.setAttribute("aria-label", `${NAME[other]} chart. Scroll to zoom, drag to move, double-click to reset.`);
    msg.hidden = true; msg.setAttribute("role", "status");
    // the price line of each chart sits above it
    o.readout.replaceWith(spot);
    cap1.append(mk("b", "tc-cap-tf", NAME[o.iv]), o.readout);
    cap2.append(mk("b", "tc-cap-tf", NAME[other]), ro2, swap);
    o.stage.prepend(cap1); stage2.append(cap2, cv2, msg); o.stage.after(stage2);
    o.wrap.classList.add("tc-dual"); o.wrap.classList.toggle("tc-wk", wk);
    // the numbers box over the left chart, the signal boxes over the right one
    const homes = [[o.box, wk ? stage2 : o.stage], [o.sig, wk ? o.stage : stage2]].filter(([el]) => el).map(([el, to]) => {
      const h = { el, parent: el.parentNode, next: el.nextSibling };
      if (el.parentNode !== to) to.append(el);
      return h;
    });
    const chart = new o.Chart(cv2, Object.assign({ readout: ro2 }, o.opts));
    chart.panes = main.panes;
    if (window.TCDraw) {
      chart.drawLayer = new window.TCDraw.Layer(chart, null, { view: true });
      if (main.drawLayer) main.drawLayer.onSave = () => chart.drawLayer.reload(main.drawLayer);
    }
    const link = (a, b) => { a.onHover = (d) => { b.panes = a.panes; b.follow(d); }; };
    link(main, chart); link(chart, main);
    const place = () => { if (main.drawLayer) main.drawLayer.placeFloat(); };
    place();
    return {
      chart, iv: other,
      alive: () => cv2.isConnected && main.cv.isConnected,
      set(data, keep) { msg.hidden = true; chart.setData(data, keep); if (main.drawLayer) chart.drawLayer.reload(main.drawLayer); },
      fail(title, text) {
        chart.clear(); msg.textContent = "";
        const b = mk("b", "", title), s = mk("small", "", text); msg.append(b, s); msg.hidden = !title;
      },
      /** the panes were reset on the main chart */
      panes() { chart.panes = main.panes; chart.draw(); },
      close() {
        main.onHover = null; if (main.drawLayer) main.drawLayer.onSave = null;
        homes.forEach((h) => { if (h.el.parentNode !== h.parent) h.parent.insertBefore(h.el, h.next && h.next.parentNode === h.parent ? h.next : h.parent.firstChild); });
        if (spot.parentNode) spot.replaceWith(o.readout);
        cap1.remove(); stage2.remove();
        o.wrap.classList.remove("tc-dual", "tc-wk");
        place();
      },
    };
  };
})();
