/* NSE indices the charts can open, by the names Upstox uses. Loaded by the pages (IndexNames) and by /api/candles.
 * find() takes the usual spellings: "NIFTY 50", "NIFTY50", "NIFTY", "BANKNIFTY", "Nifty Smallcap 250", "MIDCAP150". */
(function (root) {
  "use strict";
  const NAMES = [
    "Nifty 50", "Nifty Next 50", "Nifty 100", "Nifty 200", "Nifty 500", "NIFTY MIDCAP 100", "NIFTY MIDCAP 150",
    "Nifty Midcap 50", "NIFTY MID SELECT", "NIFTY SMLCAP 100", "NIFTY SMLCAP 250", "NIFTY SMLCAP 50",
    "NIFTY MICROCAP250", "NIFTY MIDSML 400", "NIFTY LARGEMID250", "NIFTY TOTAL MKT", "NIFTY500 MULTICAP",
    "Nifty500 LMS Eql", "Nifty FPI 150", "Nifty Auto", "Nifty Bank", "Nifty Fin Service", "Nifty FMCG", "Nifty IT",
    "Nifty Media", "Nifty Metal", "Nifty Pharma", "Nifty PSU Bank", "Nifty Pvt Bank", "Nifty Realty",
    "NIFTY HEALTHCARE", "NIFTY CONSR DURBL", "NIFTY OIL AND GAS", "Nifty Energy", "Nifty Infra",
    "Nifty Commodities", "Nifty PSE", "Nifty CPSE", "Nifty Consumption", "Nifty Chemicals", "Nifty Capital Mkt",
    "Nifty Ind Defence", "Nifty Cement", "NIFTY IND DIGITAL", "NIFTY INDIA MFG", "Nifty Ind Tourism",
    "Nifty Housing", "Nifty CoreHousing", "Nifty Corp MAATR", "Nifty EV", "Nifty InfraLog", "Nifty Internet",
    "Nifty IPO", "Nifty MNC", "Nifty Mobility", "Nifty Multi Infra", "Nifty Multi Mfg", "Nifty New Consump",
    "Nifty NonCyc Cons", "Nifty RailwaysPSU", "Nifty REITs Realty", "Nifty Rural", "Nifty Serv Sector",
    "Nifty Trans Logis", "Nifty Waves", "NiftyConglomerate", "Nifty MS Fin Serv", "Nifty MS IT Telcm",
    "Nifty MS Ind Cons", "Nifty MidSml Hlth", "Nifty500 Health", "Nifty FinSerExBnk", "Nifty FinSrv25 50",
    "Nifty Tata 25 Cap", "Nifty SME Emerge", "Nifty Shariah 25", "NIFTY Alpha 50", "NIFTY AlphaLowVol",
    "Nifty AQL 30", "Nifty AQLV 30", "Nifty Div Opps 50", "Nifty GrowSect 15", "Nifty HighBeta 50",
    "Nifty Low Vol 50", "NIFTY M150 QLTY50", "Nifty Mid Liq 15", "Nifty Multi MQ 50", "Nifty Qlty LV 30",
    "Nifty Sml250 Q50", "Nifty TMMQ 50", "Nifty Top 10 EW", "Nifty Top 15 EW", "Nifty Top 20 EW",
    "NIFTY100 EQL Wgt", "NIFTY100 LowVol30", "NIFTY100 Qualty30", "Nifty100 Alpha 30", "Nifty100 Liq 15",
    "Nifty200 Alpha 30", "NIFTY200 QUALTY30", "Nifty200 Value 30", "Nifty200Momentm30", "NIFTY50 EQL Wgt",
    "Nifty50 Value 20", "Nifty500 EW", "Nifty500 LowVol50", "Nifty500 MQVLv50", "Nifty500 Qlty50",
    "Nifty500 Value 50", "Nifty500Momentm50", "NiftyM150Momntm50", "NiftyMS400 MQ 100", "NiftySml250MQ 100",
    "Nifty500 Flexicap",
  ];
  const ALIAS = { NIFTY: "NIFTY50", BANKNIFTY: "NIFTYBANK", FINNIFTY: "NIFTYFINSERVICE", MIDCPNIFTY: "NIFTYMIDSELECT", NIFTYJR: "NIFTYNEXT50",
    NIFTYMIDCAPSELECT: "NIFTYMIDSELECT", NIFTYPRIVATEBANK: "NIFTYPVTBANK", NIFTYFINANCIALSERVICES: "NIFTYFINSERVICE", NIFTYTOTALMARKET: "NIFTYTOTALMKT",
    NIFTYCONSUMERDURABLES: "NIFTYCONSRDURBL", NIFTYINDIADEFENCE: "NIFTYINDDEFENCE", NIFTYMICROCAP: "NIFTYMICROCAP250" };
  const SHORT = { NIFTYMIDCAP150: "MIDCAP150", NIFTYSMALLCAP250: "SMALLCAP250" };   // the names the RS line's benchmarks already use
  function norm(s) {
    let k = String(s || "").toUpperCase().replace(/^NSE:/, "").replace(/[^A-Z0-9]/g, "").replace("SMLCAP", "SMALLCAP");
    if (/^(MIDCAP|SMALLCAP|MICROCAP)\d+$/.test(k)) k = "NIFTY" + k;
    return ALIAS[k] || k;
  }
  // key: the symbol used in links and saved drawings; name: Upstox's; label: for reading
  const MAP = new Map(NAMES.map((name) => {
    const n = norm(name);
    return [n, { key: SHORT[n] || n, name, label: name.replace(/smlcap/i, "Smallcap").replace(/midcap/i, "Midcap").replace(/^NIFTY(?=[ \d])/, "Nifty") }];
  }));
  const find = (s) => MAP.get(norm(s)) || null;
  /** Matches for a search box, best first: score 0 exact, 1 starts with, 3 a word starts with, 5 inside. */
  function search(q, max) {
    const up = String(q || "").trim().toUpperCase(), k = norm(up), out = [];
    if (k.length < 2) return out;
    for (const [n, x] of MAP) {
      const score = n === k ? 0 : n.startsWith(k) || n.replace("SMALLCAP", "SMLCAP").startsWith(k) ? 1
        : x.label.toUpperCase().split(" ").some((w) => w.startsWith(up)) ? 3 : k.length >= 3 && n.includes(k) ? 5 : 9;
      if (score < 9) out.push({ ...x, score });
    }
    return out.sort((a, b) => a.score - b.score || a.key.length - b.key.length).slice(0, max || 8);
  }
  const api = { find, search, all: [...MAP.values()] };
  if (typeof module === "object" && module.exports) module.exports = api; else root.IndexNames = api;
})(typeof window === "object" ? window : globalThis);
