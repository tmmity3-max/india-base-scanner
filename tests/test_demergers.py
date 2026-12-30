"""Tests for demergers.py's parsing of NSE's corporate actions list."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from demergers import merge, parse_rows  # noqa: E402

rows = [
    {"symbol": "VEDL", "subject": "Demerger", "exDate": "30-Apr-2026"},
    {"symbol": "ABC", "subject": "Dividend - Rs 5 Per Share", "exDate": "01-May-2026"},
    {"symbol": "XYZ", "subject": "Scheme of Arrangement - De-merger", "exDate": "02-Jun-2026"},
    {"symbol": "BAD", "subject": "Demerger", "exDate": "-"},
    {"symbol": "SIYSIL", "subject": "Scheme Of Arrangement - Bonus Ncrps 4:1", "exDate": "21-Aug-2026"},
]
got = parse_rows(rows)
assert got == {"VEDL": {"2026-04-30"}, "XYZ": {"2026-06-02"}}, got
print("PASS demerger rows picked, dividends / bonus NCRPS / bad dates skipped")

m = merge({"VEDL": ["2026-04-30"], "OLD": ["2020-01-01"]}, {"VEDL": {"2026-04-30"}, "NEW": {"2026-09-01"}})
assert m == {"NEW": ["2026-09-01"], "OLD": ["2020-01-01"], "VEDL": ["2026-04-30"]}, m
print("PASS merge keeps old dates and adds new ones")
