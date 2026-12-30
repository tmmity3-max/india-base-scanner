"""Demerger ex-dates for the charts and the daily scan.

Yahoo's and Upstox's price history is adjusted for splits and bonuses but not for demergers, so on a demerger's ex-date
the parent's chart drops by the value of the business that left (VEDL on 30 Apr 2026, for example). web/api/_adjust.js
and india_base_scanner.py scale every bar before the ex-date by the ex-day gap; they need the dates, which come from
NSE's corporate actions list (subject "Demerger").

Output: <dir>/_demergers.json, {"date": "YYYY-MM-DD", "rows": {"VEDL": ["2026-04-30"], ...}}. Each run reads the last
--days days and keeps everything already found; a new file starts from the copy in web/market.

    python scripts/demergers.py --dir out/results
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
from pathlib import Path

from splits import fetch_rows

COPY = Path(__file__).resolve().parents[1] / "web" / "market" / "demergers.json"
DEMERGER = re.compile(r"de-?merg|spin[\s-]?off", re.I)


def parse_rows(rows: list[dict]) -> dict[str, set[str]]:
    """{symbol: {ex-date ISO}} for the demerger rows of NSE's corporate actions list."""
    out: dict[str, set[str]] = {}
    for r in rows:
        if not isinstance(r, dict) or not DEMERGER.search(str(r.get("subject") or "")):
            continue
        sym, d = str(r.get("symbol") or "").strip().upper(), str(r.get("exDate") or "").strip()
        try:
            iso = dt.datetime.strptime(d, "%d-%b-%Y").date().isoformat()
        except ValueError:
            continue
        if sym:
            out.setdefault(sym, set()).add(iso)
    return out


def merge(old: dict[str, list[str]], new: dict[str, set[str]]) -> dict[str, list[str]]:
    return {s: sorted(set(old.get(s, [])) | new.get(s, set())) for s in sorted(set(old) | set(new))}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", type=Path, required=True)
    ap.add_argument("--days", type=int, default=120, help="days back to read")
    a = ap.parse_args()
    out, today = a.dir / "_demergers.json", dt.date.today()
    out.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads((out if out.exists() else COPY).read_text(encoding="utf-8"))["rows"]
    rows = fetch_rows(today - dt.timedelta(days=a.days), today + dt.timedelta(days=30), what="Demergers")   # announced ones too
    if rows is None:
        print("Demergers: NSE unavailable, file left as it was")
        return 0
    new = merge(old, parse_rows(rows))
    out.write_text(json.dumps({"date": today.isoformat(), "rows": new}, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Demergers: {sum(map(len, new.values()))} ex-dates for {len(new)} stocks")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
