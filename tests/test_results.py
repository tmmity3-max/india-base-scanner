"""python tests/test_results.py (no network)"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from results import merge, parse_list, parse_xbrl, pick, todo  # noqa: E402

X = "https://nsearchives.nseindia.in/a.xml"
rows = [
    {"symbol": "A", "qe_Date": "30-SEP-2026", "broadcast_Date": "14-Nov-2026 17:51:03", "consolidated": "Standalone", "xbrl": X},
    {"symbol": "A", "qe_Date": "30-SEP-2026", "broadcast_Date": "14-Nov-2026 17:55:03", "consolidated": "Consolidated", "xbrl": X},
    {"symbol": "A", "qe_Date": "30-SEP-2026", "broadcast_Date": "20-Nov-2026 10:00:00", "consolidated": "Consolidated", "xbrl": X},
    {"symbol": "A", "toDate": "31-Dec-2024", "filingDate": "15-Jan-2025 19:14", "consolidated": "Non-Consolidated", "xbrl": X},
    {"symbol": "A", "toDate": "31-Dec-2023", "filingDate": "15-Jan-2024 19:14", "consolidated": "Non-Consolidated", "xbrl": "-"},
    {"symbol": "A", "toDate": None, "filingDate": None, "xbrl": X},
]
f = parse_list(rows)
assert len(f) == 4 and f[3] == {"s": "A", "d": "2024-12-31", "f": "2025-01-15T19:14", "c": 0, "xbrl": X}
p = pick(f)
assert [(x["d"], x["c"], x["f"]) for x in p] == [("2026-09-30", 1, "2026-11-20T10:00"), ("2024-12-31", 0, "2025-01-15T19:14")]
print("PASS lists: both layouts, consolidated first, last revision")


def xml(start, **v):
    c = f'<xbrli:context id="OneD"><xbrli:period><xbrli:startDate>{start}</xbrli:startDate><xbrli:endDate>2026-09-30</xbrli:endDate></xbrli:period></xbrli:context>'
    return c + "".join(f'<in-capmkt:{k} contextRef="OneD" unitRef="INR" decimals="0">{x}</in-capmkt:{k}>' for k, x in v.items())


def sheet(day="2026-09-30", **v):
    c = f'<xbrli:context id="OneI"><xbrli:period><xbrli:instant>{day}</xbrli:instant></xbrli:period></xbrli:context>'
    return c + "".join(f'<in-capmkt:{k} contextRef="OneI" unitRef="INR" decimals="0">{x}</in-capmkt:{k}>' for k, x in v.items())


ka = dict(RevenueFromOperations=7025428000, Expenses=6038601000, FinanceCosts=160729000, DepreciationDepletionAndAmortisationExpense=126110000,
          BasicEarningsLossPerShareFromContinuingAndDiscontinuedOperations=2.52, ProfitLossForPeriod=778579000, ProfitLossForPeriodFromContinuingOperations=1)
assert parse_xbrl(xml("2026-07-01", **ka)) == {"eps": 2.52, "sales": 702.54, "opm": 18.1, "pat": 77.86}
assert parse_xbrl(xml("2026-04-01", **ka)) is None  # six months
bank = parse_xbrl(xml("2026-07-01", InterestEarned=900, Income=1000e7, OperatingProfitBeforeProvisionAndContingencies=250e7, BasicEarningsPerShareAfterExtraordinaryItems=13.43, ProfitLossForThePeriod=200e7) + sheet(Assets=100, Borrowings=50))
assert bank == {"eps": 13.43, "sales": 1000.0, "opm": 25.0, "pat": 200.0, "b": 1}  # no debt to assets for a bank
assert parse_xbrl(xml("2026-07-01", InterestEarned=900, **ka)) == {"eps": 2.52, "sales": 702.54, "opm": 18.1, "pat": 77.86}  # a finance company
life = dict(NetPremiumIncome=268776966000, Income=1, BasicAndDilutedEPSAfterExtraordinaryItemsNetOfTaxExpenseForThePeriodNotToBeAnnualized=5.47, ProfitLossAfterTaxAndExtraordinaryItems=5216000000)
assert parse_xbrl(xml("2026-07-01", **life)) == {"eps": 5.47, "sales": 26877.7, "opm": None, "pat": 521.6, "i": 1}
assert parse_xbrl("<html>") is None
q = xml("2026-07-01", **ka)
assert parse_xbrl(q + sheet(Assets=22608137000, BorrowingsNoncurrent=1967087000, BorrowingsCurrent=10367878000))["da"] == 54.6
assert parse_xbrl(q + sheet(Assets=6394425200000, DebtSecurities=2448309500000, Borrowings=1866723900000, Deposits=697537000000, SubordinatedLiabilities=7248200000))["da"] == 78.5
assert "da" not in parse_xbrl(q + sheet("2026-03-31", Assets=100, BorrowingsCurrent=10))  # another day's balance sheet
assert "da" not in parse_xbrl(q + sheet(Assets=100))  # no debt line
print("PASS figures: company, bank, finance company, insurer, not a quarter")

have = [{"d": "2026-09-30", "f": "2026-11-14T17:55", "c": 1, "eps": 1}, {"d": "2024-12-31", "f": "2025-01-15T19:14", "c": 0, "eps": 2}]
assert [x["d"] for x in todo(p, have)] == ["2026-09-30"]
m = merge(have, [{"d": "2026-09-30", "f": "x", "c": 1, "eps": 3}, {"d": "2026-12-31", "f": "x", "c": 1, "eps": 4}], keep=2)
assert [(q["d"], q["eps"]) for q in m] == [("2026-12-31", 4), ("2026-09-30", 3)]
print("PASS only new or revised filings are read again")
