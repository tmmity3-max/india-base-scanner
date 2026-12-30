"""Quarterly results for the strip under the charts:
earnings per share, sales, profit after tax (PAT), operating margin and debt to assets.

Source: the companies' quarterly result filings on NSE. Two lists hold them: "integrated filings" from the March
2025 quarter on, and the older financial-results list before that. Each filing links to an XBRL file (100-200 KB).
Consolidated figures are used when the company files them, else standalone ones.

Writes one small file per stock, <dir>/SYMBOL.json, newest quarter first, 12 quarters (8 to show and the 4
before them, for the change on a year earlier):
    {"s": "KRISHANA", "q": [{"d": "2026-09-30", "f": "2026-11-14T17:51", "c": 0, "eps": 2.52, "sales": 702.54,
                             "opm": 18.1, "pat": 77.86, "da": 54.6}, ...]}
f: when it was filed; c: 1 consolidated, 0 standalone; sales and pat in Rs crore; EPS as filed, not adjusted for later
splits; b: 1 for a bank (sales = total income, opm = profit before provisions as % of it);
i: 1 for an insurer (sales = net premium, no opm);
pat: before the minority share; da: debt as % of total assets, only in quarters filed with a balance sheet (March and
September as a rule) and not for banks and insurers.

A run first reads new and revised filings of the stocks on file, then reads again those stored without pat, then adds
stocks not on file yet, those on today's screens first, then the largest, until it has downloaded --max XBRL files; the
rest follow in later runs. .github/workflows/results.yml runs it every evening and publishes <dir> as the `results`
branch, which the website reads.

    python scripts/results.py --dir out/results --scan out [--max 1500] [--symbols TCS,INFY]
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import time
from pathlib import Path
from urllib.parse import quote

import requests

AGENT = {"User-Agent": "India-Base-Scanner-data-updater/1.0", "Accept": "application/json, text/plain, */*"}
KEEP_Q = 12
RECENT_DAYS = 60
API = "https://www.nseindia.com/api/"
NEW = API + "integrated-filing-results?type=Integrated%20Filing-%20Financials&size=5000&page=1"
OLD = API + "corporates-financial-results?index=equities&period=Quarterly"


def quarter_end(d: dt.date) -> bool:
    return d.month in (3, 6, 9, 12) and (d + dt.timedelta(days=1)).day == 1


def windows(a: dt.date, b: dt.date, days: int = 30):
    while a <= b:
        e = min(b, a + dt.timedelta(days=days - 1))
        yield a, e
        a = e + dt.timedelta(days=1)


def _when(s: str) -> str:
    """"14-Nov-2026 17:51:03" or "15-Jan-2025 19:14" -> "2026-11-14T17:51" """
    s = s.strip()
    return dt.datetime.strptime(s[:17], "%d-%b-%Y %H:%M").isoformat(timespec="minutes")


def parse_list(rows: list[dict]) -> list[dict]:
    """Rows of either list -> [{"s", "d", "f", "c", "xbrl"}], quarter ends with an XBRL file only."""
    out = []
    for r in rows or []:
        x = str(r.get("xbrl") or "")
        try:
            d = dt.datetime.strptime((r.get("qe_Date") or r.get("toDate")).strip().title(), "%d-%b-%Y").date()
            f = _when(r.get("broadcast_Date") or r.get("filingDate"))
        except (AttributeError, ValueError):
            continue
        if not x.startswith("http") or not x.endswith(".xml") or not quarter_end(d):
            continue
        out.append({"s": (r.get("symbol") or "").strip(), "d": d.isoformat(), "f": f,
                    "c": int((r.get("consolidated") or "").strip() == "Consolidated"), "xbrl": x})
    return out


def pick(found: list[dict], keep: int = KEEP_Q) -> list[dict]:
    """One stock's filings -> the one to use for each of the `keep` newest quarters: consolidated when the newest
    quarter has it, the last revision, newest quarter first."""
    if not found:
        return []
    last = max(f["d"] for f in found)
    want = max(f["c"] for f in found if f["d"] == last)
    best: dict[str, dict] = {}
    for f in found:
        b = best.get(f["d"])
        if b is None or (f["c"] == want, f["f"]) > (b["c"] == want, b["f"]):
            best[f["d"]] = f
    return sorted(best.values(), key=lambda f: f["d"], reverse=True)[:keep]


DEBT = ("DebtSecurities", "Borrowings", "Deposits", "SubordinatedLiabilities")  # finance companies


def parse_xbrl(xml: str) -> dict | None:
    """The quarter's figures of one filing -> {"eps", "sales", "opm", "pat"[, "da"][, "b" or "i"]}, or None when it has none."""
    end = ""
    ctx = re.search(r'<(?:\w+:)?context id="OneD">(.*?)</(?:\w+:)?context>', xml, re.S)
    if ctx:
        days = [dt.date.fromisoformat(d) for d in re.findall(r"(?:start|end)Date>\s*(\d{4}-\d{2}-\d{2})", ctx.group(1))]
        days = sorted(days)
        if len(days) >= 2 and not 80 <= (days[-1] - days[0]).days <= 100:
            return None  # not a quarter's figures
        end = days[-1].isoformat() if days else ""

    def val(*tags: str, ctx: str = "OneD") -> float | None:
        for t in tags:
            m = re.search(r"<[\w-]+:" + t + rf'\s[^>]*contextRef="{ctx}"[^>]*>\s*([-+0-9.eE]+)\s*<', xml)
            if m:
                try:
                    return float(m.group(1))
                except ValueError:
                    pass
        return None

    eps = val("BasicEarningsLossPerShareFromContinuingAndDiscontinuedOperations", "BasicEarningsPerShareAfterExtraordinaryItems",
              "BasicEarningsLossPerShareFromContinuingOperations", "BasicEarningsPerShareBeforeExtraordinaryItems",
              r"Basic\w*EPSAfterExtraordinaryItems\w*")  # the last one: insurers
    pat = val("ProfitLossForPeriod", "ProfitLossForThePeriod", "ProfitLossAfterTaxAndExtraordinaryItems", "ProfitLossAfterTax")
    pat = None if pat is None else round(pat / 1e7, 2)
    profit = val("OperatingProfitBeforeProvisionAndContingencies")  # only banks file it
    bank = profit is not None
    premium = val("NetPremiumIncome", "PremiumEarned")  # life, general insurers
    if premium is not None:
        return {"eps": eps, "sales": round(premium / 1e7, 2), "opm": None, "pat": pat, "i": 1}
    if bank:
        sales = val("Income")
    else:
        sales, cost = val("RevenueFromOperations"), val("Expenses")
        profit = None if sales is None or cost is None else (
            sales - cost + (val("FinanceCosts") or 0) + (val("DepreciationDepletionAndAmortisationExpense") or 0))
    if eps is None and sales is None and pat is None:
        return None
    out = {"eps": eps, "sales": None if sales is None else round(sales / 1e7, 2),
           "opm": round(profit / sales * 100, 1) if sales and sales > 0 and profit is not None else None, "pat": pat}
    if out["opm"] is not None and abs(out["opm"]) > 999:
        out["opm"] = None
    if bank:
        return {**out, "b": 1}
    # debt to assets, from a balance sheet of the quarter's last day
    day = re.search(r'<(?:\w+:)?context id="OneI">.*?instant>\s*(\d{4}-\d{2}-\d{2})', xml, re.S)
    assets = val("Assets", ctx="OneI") if day and day.group(1) == end else None
    parts = [val(t, ctx="OneI") for t in ("BorrowingsCurrent", "BorrowingsNoncurrent")]
    if parts == [None, None]:
        parts = [val(t, ctx="OneI") for t in DEBT]
    debt = [p for p in parts if p is not None]
    if assets and assets > 0 and debt and 0 <= sum(debt) <= assets * 2:
        out["da"] = round(sum(debt) / assets * 100, 1)
    return out


def todo(picked: list[dict], have: list[dict]) -> list[dict]:
    """The picked filings not on file yet, or filed again, or now on the other basis."""
    old = {q["d"]: q for q in have}
    return [f for f in picked if f["d"] not in old or f["f"] > old[f["d"]]["f"] or f["c"] > old[f["d"]]["c"]]


def merge(have: list[dict], new: list[dict], keep: int = KEEP_Q) -> list[dict]:
    by = {q["d"]: q for q in have} | {q["d"]: q for q in new}
    return sorted(by.values(), key=lambda q: q["d"], reverse=True)[:keep]


class Nse:
    def __init__(self, pause: float):
        self.s, self.pause, self.files, self.fails = requests.Session(), pause, 0, 0
        self.s.headers.update(AGENT)

    def _get(self, url: str):
        time.sleep(self.pause)
        try:
            r = self.s.get(url, timeout=60)
            if r.status_code == 200:
                self.fails = 0
                return r
            print(f"  ! {r.status_code} {url[:150]}")
        except Exception as e:  # noqa: BLE001
            print(f"  ! {url[:150]}: {e}")
        self.fails += 1
        if self.fails >= 8:
            raise SystemExit("NSE stopped answering; what was read is saved, the rest waits for the next run")
        return None

    def rows(self, url: str) -> list[dict] | None:
        r = self._get(url)
        try:
            j = r.json() if r else None
        except ValueError:
            return None
        return j.get("data") if isinstance(j, dict) else j

    def read(self, filings: list[dict]) -> tuple[list[dict], bool]:
        """-> (quarters read, whether every file was delivered)."""
        out, ok = [], True
        for f in filings:
            r = self._get(f["xbrl"])
            self.files += 1
            if not r:
                ok = False
                continue
            v = parse_xbrl(r.content.decode("utf-8", "replace"))
            if v:
                out.append({"d": f["d"], "f": f["f"], "c": f["c"], **v})
        return out, ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=int, default=1500, help="most XBRL files to download in this run")
    ap.add_argument("--pause", type=float, default=0.3, help="seconds between requests")
    ap.add_argument("--symbols", help="only these stocks, comma separated")
    ap.add_argument("--dir", type=Path, required=True, help="the result files")
    ap.add_argument("--scan", type=Path, required=True, help="the daily scan's files: symbols.json, latest.json, fundamentals_cache.json")
    a = ap.parse_args()

    today, OUT = dt.date.today(), a.dir
    listed = [r[0] for r in json.loads((a.scan / "symbols.json").read_text(encoding="utf-8"))]
    OUT.mkdir(parents=True, exist_ok=True)
    have = {f.stem: json.loads(f.read_text())["q"] for f in OUT.glob("*.json") if not f.name.startswith("_")}
    nse = Nse(a.pause)

    def save(sym: str, q: list[dict]):
        have[sym] = q
        (OUT / f"{sym}.json").write_text(json.dumps({"s": sym, "q": q}, separators=(",", ":")))

    def filings(sym: str) -> list[dict] | None:
        new_l, old_l = nse.rows(f"{NEW}&symbol={quote(sym)}"), nse.rows(f"{OLD}&symbol={quote(sym)}")
        return None if new_l is None or old_l is None else pick(parse_list(new_l) + parse_list(old_l))

    updated = added = again = 0
    if have and not a.symbols:  # new and revised filings of the stocks on file
        found: dict[str, list[dict]] = {}
        for x, y in windows(today - dt.timedelta(days=RECENT_DAYS), today, 10):
            for f in parse_list(nse.rows(f"{NEW}&index=equities&from_date={x:%d-%m-%Y}&to_date={y:%d-%m-%Y}") or []):
                if f["s"] in have:
                    found.setdefault(f["s"], []).append(f)
        for sym, fs in found.items():
            work = todo(pick(fs), have[sym])
            if work and nse.files < a.max:
                new, _ = nse.read(work)
                if new:
                    save(sym, merge(have[sym], new))
                    updated += 1
    for sym in sorted(s for s, q in have.items() if any("pat" not in x for x in q)):  # stored before pat was read
        if a.symbols or nse.files >= a.max:
            break
        fs = filings(sym)
        if fs is None:
            continue
        new, ok = nse.read([f for f in fs if any(x["d"] == f["d"] and "pat" not in x for x in have[sym])])
        q = merge(have[sym], new)
        save(sym, [{**x, "pat": x.get("pat")} for x in q] if ok else q)
        again += 1

    caps = a.scan / "fundamentals_cache.json"
    mc = {k: v.get("market_cap_cr") or 0 for k, v in json.loads(caps.read_text(encoding="utf-8")).items()} if caps.exists() else {}
    day = a.scan / "latest.json"
    shown = {r["symbol"] for rows in json.loads(day.read_text(encoding="utf-8"))["screens"].values() for r in rows} if day.exists() else set()
    names = a.symbols.split(",") if a.symbols else sorted((s for s in listed if s not in have), key=lambda s: (s not in shown, -mc.get(s, 0)))
    for sym in names:
        if nse.files >= a.max:
            break
        fs = filings(sym)
        if fs is None:
            continue  # tried again in the next run
        q, ok = nse.read(fs)
        if ok:
            save(sym, q)
            added += 1
    left = sum(s not in have for s in listed)
    (OUT / "_meta.json").write_text(json.dumps({"date": today.isoformat(), "backlog": left, "source": "NSE quarterly results filings (XBRL)"}, separators=(",", ":")))
    print(f"Results: {nse.files} filings read; {updated} stocks updated, {again} read again, {added} added, {len(have)} on file, {left} left for later runs")


if __name__ == "__main__":
    main()
