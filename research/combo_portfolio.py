"""Portfolio test: each setup alone (52W breakout, VCP, Qullamaggie, Episodic
Pivot) and combined (any of them; same-day priority Qullamaggie > EP > VCP > 52W),
with the Max-profit and Balanced exits. Daily-valued, max 10 positions, 1% risk
per trade, at most 20% in one stock, no borrowing.

    python research/combo_portfolio.py
"""
import json
import os
import pickle
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import entry_study as E  # noqa: E402
import exit_portfolio as P  # noqa: E402
import exit_study as X  # noqa: E402
import search_strategies as S  # noqa: E402

SETUPS = {
    "Qullamaggie": "Qullamaggie move>=30%, flag 15d<=15% + mkt",
    "EP": "EP gap>=4%, vol>=3x + above 200 SMA",
    "VCP": "VCP last<= 10%, vol>=1.0x + mkt",
    "52W": "52W breakout (reference)",
}
EXITS = {
    "Max profit": dict(stop=3.0, be_R=0, part_frac=0, part_R=0, trail=5.0, tight_R=0, trail2=0),
    "Balanced": dict(stop=3.0, be_R=1.5, part_frac=0.33, part_R=1.5, trail=5.0, tight_R=0, trail2=0),
}


def collect_mask(preps, masks, cfg, tags):
    """Trades from a combined signal mask per stock (one position per stock at a time)."""
    rows = []
    for si, p in enumerate(preps):
        free = 0
        m = masks[si]
        for i in np.flatnonzero(m):
            if i < free:
                continue
            t = X.run_trade(p, i, cfg)
            if t is None:
                free = len(p["c"])
                continue
            t.update(stock=si, sig=p["dates"][i], tag=tags[si][i])
            rows.append(t)
            free = t["j"] + 1
    return rows


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (E.prep(df, bench) for df in D["stocks"].values()) if p is not None]
    days = bench[bench.index >= "2011-01-01"].index
    out = {}
    variants = {k: [k] for k in SETUPS} | {"Combined: Q + EP + VCP + 52W": list(SETUPS), "Combined: Q + VCP + 52W": ["Qullamaggie", "VCP", "52W"]}
    for xn, cfg in EXITS.items():
        for vn, parts in variants.items():
            masks, tags = [], []
            for p in preps:
                m = np.zeros(len(p["c"]), bool)
                tg = np.array([""] * len(p["c"]), dtype=object)
                for part in reversed(parts):             # earlier names win the tag on the same bar
                    sm = p["E"][SETUPS[part]]
                    m |= sm
                    tg[sm] = part
                masks.append(m)
                tags.append(tg)
            tr = collect_mask(preps, masks, cfg, tags)
            ins = [t for t in tr if pd.Timestamp(t["sig"]) < S.SPLIT]
            oos = [t for t in tr if pd.Timestamp(t["sig"]) >= S.SPLIT]
            port = P.portfolio(tr, preps, days)
            key = f"{vn} | {xn}"
            out[key] = {"is": X.summarize(ins), "oos": X.summarize(oos), "portfolio": port}
            print(f"{key:48s} trades {len(tr):5d} | IS win {out[key]['is']['win']:5.1f} pf {out[key]['is']['pf']:4.2f} | "
                  f"OOS win {out[key]['oos']['win']:5.1f} pf {out[key]['oos']['pf']:4.2f} | CAGR {port['cagr_pct']:5.1f}% maxDD {port['max_dd_pct']:6.1f}% losing yrs {port['losing_years']}")
    with open(os.path.join(S.OUT, "combo_portfolio.json"), "w") as fh:
        json.dump(out, fh, indent=1, default=str)


if __name__ == "__main__":
    main()
