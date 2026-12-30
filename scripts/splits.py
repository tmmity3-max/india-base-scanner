"""Split, bonus and consolidation ex-dates with their price factor, for the charts, the daily scan and the
quarterly results table.

Prices use them where a source has not adjusted its history yet (web/api/_adjust.js, india_base_scanner.py); the table
puts the earnings per share of old quarters on today's share count (web/results.js). Source: NSE's corporate
actions list. web/market/splits-old.json holds the ex-dates from January 2024 until this list begins; it does not change.
Output: <dir>/_splits.json, {"date": "YYYY-MM-DD", "rows": {"BOSCHLTD": [["2026-12-23", 0.05]], ...}}

    python scripts/splits.py --dir out/results
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import time
from pathlib import Path

import requests

from results import AGENT, windows

URL = "https://www.nseindia.com/api/corporates-corporateActions?index=equities&from_date={a:%d-%m-%Y}&to_date={b:%d-%m-%Y}"
START = dt.date(2026, 11, 25)          # the list begins here; price sources have adjusted for earlier ones
BACK, AHEAD = 60, 45

BONUS = re.compile(r"bonus[^0-9]{0,40}?(\d+)\s*:\s*(\d+)", re.I)
NOT_SHARES = re.compile(r"debenture|ncd|preference|ncrps|warrant", re.I)
AMT = r"(?:rs\.?|re\.?|inr|₹)\s*\.?\s*(\d+(?:\.\d+)?)"
FACE = re.compile(r"(?:split|sub-?\s?division|consolidat).*?from\s*" + AMT + r".*?\bto\s*" + AMT, re.I)


def factor(subject: str) -> float:
    """What a price before the ex-date is multiplied by (1.0 when the subject changes nothing)."""
    f = 1.0
    m = BONUS.search(subject)
    if m and not NOT_SHARES.search(subject):
        new, held = int(m[1]), int(m[2])          # 3:1 = 3 new shares for every 1 held
        if new and held:
            f *= held / (new + held)
    m = FACE.search(subject)
    if m and float(m[1]) > 0 and float(m[2]) > 0:
        f *= float(m[2]) / float(m[1])
    return f


def parse_rows(rows: list[dict]) -> dict[str, dict[str, float]]:
    """{symbol: {ex-date ISO: factor}}; a split and a bonus on the same day are multiplied, a repeated row is not."""
    seen, out = set(), {}
    for r in rows:
        if not isinstance(r, dict):
            continue
        sub = " ".join(str(r.get("subject") or "").split())
        sym, d = str(r.get("symbol") or "").strip().upper(), str(r.get("exDate") or "").strip()
        f = factor(sub)
        try:
            iso = dt.datetime.strptime(d, "%d-%b-%Y").date().isoformat()
        except ValueError:
            continue
        if not sym or f == 1.0 or (sym, iso, round(f, 8)) in seen:
            continue
        seen.add((sym, iso, round(f, 8)))
        day = out.setdefault(sym, {})
        day[iso] = day.get(iso, 1.0) * f
    return out


def fetch_rows(a: dt.date, b: dt.date, log=print, what: str = "Splits") -> list[dict] | None:
    """NSE's corporate actions with an ex-date from a to b."""
    s, found = requests.Session(), []
    s.headers.update(AGENT)
    for x, y in windows(a, b):
        rows = None
        for k in range(3):
            try:
                r = s.get(URL.format(a=x, b=y), timeout=40)
                if r.status_code == 200:
                    rows = r.json()
                    break
            except Exception:  # noqa: BLE001 - retried below
                pass
            time.sleep(2 * (k + 1))
        if not isinstance(rows, list):
            log(f"{what}: NSE corporate actions {x} to {y} unavailable")
            return None
        found += rows
        time.sleep(0.8)
    return found


def merge(old: dict[str, list], new: dict[str, dict[str, float]], start: str) -> dict[str, list]:
    """Rows from `start` on come from the new list (a postponed ex-date moves); earlier ones are kept."""
    out = {}
    for s in sorted(set(old) | set(new)):
        d = {x: f for x, f in old.get(s, []) if x < start}
        d.update({x: round(f, 8) for x, f in new.get(s, {}).items()})
        if d:
            out[s] = [[x, d[x]] for x in sorted(d)]
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", type=Path, required=True)
    OUT, today = ap.parse_args().dir / "_splits.json", dt.date.today()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(OUT.read_text(encoding="utf-8")).get("rows", {}) if OUT.exists() else {}
    start = max(START, today - dt.timedelta(days=BACK)) if old else START
    rows = fetch_rows(start, today + dt.timedelta(days=AHEAD), what="Splits")
    if rows is None:
        print("Splits: NSE unavailable, file left as it was")
        return 0
    out = merge(old, parse_rows(rows), start.isoformat())
    OUT.write_text(json.dumps({"date": today.isoformat(), "rows": out}, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Splits: {sum(map(len, out.values()))} ex-dates for {len(out)} stocks")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
