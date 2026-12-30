"""Tests for splits.py's parsing of NSE's corporate actions list."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from splits import factor, merge, parse_rows  # noqa: E402

SPLIT = "Face Value Split (Sub-Division) - From Rs {}/- Per Share To {} {}/- Per Share"
for sub, want in [
    ("Bonus 1:1", 0.5), ("Bonus 3:1", 0.25), ("Bonus issue 1:10", 10 / 11), ("Bonus Ncrps 4:1", 1), ("Bonus Debentures 1:1", 1),
    (SPLIT.format(10, "Rs", 2), 0.2), (SPLIT.format(5, "Re", 1), 0.2), ("Dividend - Rs 5 Per Share", 1),
    ("Consolidation Of Shares From Re 1/- Per Share To Rs 10/- Per Share", 10), ("Rights 1:4 @ Premium Rs 90/-", 1), ("Demerger", 1),
    ("Bonus 3:1/ " + SPLIT.format(10, "Rs", 2), 0.05),
]:
    assert abs(factor(sub) - want) < 1e-9, (sub, factor(sub), want)
print("PASS bonus, split and consolidation ratios; dividends, rights, bonus debentures ignored")

two = [{"symbol": "BOSCHLTD", "subject": "Bonus 3:1", "exDate": "23-Dec-2026"},
       {"symbol": "BOSCHLTD", "subject": SPLIT.format(10, "Rs", 2), "exDate": "23-Dec-2026"}]
got = parse_rows(two + two + [{"symbol": "BAD", "subject": "Bonus 1:1", "exDate": "-"}])
assert list(got) == ["BOSCHLTD"] and abs(got["BOSCHLTD"]["2026-12-23"] - 0.05) < 1e-12, got
print("PASS split and bonus on one day multiplied once")

m = merge({"OLD": [["2026-11-27", 0.4]], "MOVED": [["2026-12-20", 0.5]]}, {"MOVED": {"2026-12-28": 0.5}}, "2026-12-01")
assert m == {"MOVED": [["2026-12-28", 0.5]], "OLD": [["2026-11-27", 0.4]]}, m
print("PASS merge keeps old dates and follows a postponed one")
