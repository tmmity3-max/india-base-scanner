"""Portfolio test of three exit styles for the 52W Momentum Breakout entry,
valued at every day's close, with partial sells credited on the day they fill.
Max 10 positions, 1% of equity at risk per trade, at most 20% in one stock,
no borrowing.

    python research/exit_portfolio.py
"""
import json
import os
import pickle
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import exit_study as X  # noqa: E402
import search_strategies as S  # noqa: E402

STYLES = {
    "A. Max profit (trail 5 ATR)": dict(stop=3.0, be_R=0, part_frac=0, part_R=0, trail=5.0, tight_R=0, trail2=0),
    "B. Balanced (1/3 at 1.5R, BE at 1.5R)": dict(stop=3.0, be_R=1.5, part_frac=0.33, part_R=1.5, trail=5.0, tight_R=0, trail2=0),
    "C. High win (1/2 at 1R, BE at 1R)": dict(stop=3.0, be_R=1.0, part_frac=0.5, part_R=1.0, trail=5.0, tight_R=0, trail2=0),
}


def portfolio(trades, preps, days, max_pos=10, risk=0.01, max_alloc=0.2):
    closes = [dict(zip(pd.to_datetime(p["dates"]), p["c"])) for p in preps]
    dates = [pd.to_datetime(p["dates"]) for p in preps]
    ev = {}
    for t in trades:
        d0 = dates[t["stock"]][t["e"]]
        t["entry_date"] = d0
        t["fill_dates"] = [(dates[t["stock"]][k], frac, px) for k, frac, px in t["fills"]]
        ev.setdefault(d0, []).append(t)
    cash, pos, curve = 1.0, [], []
    for d in days:
        keep = []
        for p in pos:                                   # fills (partial or final) at today's prices
            for fd, frac, px in p["t"]["fill_dates"]:
                if fd == d:
                    cash += p["alloc"] * frac * px / p["t"]["entry"] * (1 - S.COST / 2)
                    p["rem"] -= frac
            if p["rem"] > 1e-9:
                keep.append(p)
        pos = keep
        eq = cash + sum(p["alloc"] * p["rem"] * p["last"] / p["t"]["entry"] for p in pos)
        for t in sorted(ev.get(d, []), key=lambda x: -x["risk_pct"] * 0):
            if len(pos) >= max_pos or cash <= 0:
                break
            alloc = min(min(max_alloc, risk / max(t["risk_pct"], 1e-6)) * eq, cash)
            cash -= alloc * (1 + S.COST / 2)
            pos.append({"t": t, "alloc": alloc, "rem": 1.0, "last": t["entry"]})
            for fd, frac, px in t["fill_dates"]:        # a stop on the entry day
                if fd == d:
                    cash += alloc * frac * px / t["entry"] * (1 - S.COST / 2)
                    pos[-1]["rem"] -= frac
            if pos[-1]["rem"] <= 1e-9:
                pos.pop()
        for p in pos:
            px = closes[p["t"]["stock"]].get(d)
            if px is not None and np.isfinite(px):
                p["last"] = px
        curve.append((d, cash + sum(p["alloc"] * p["rem"] * p["last"] / p["t"]["entry"] for p in pos)))
    c = pd.Series(dict(curve))
    yrs = (c.index[-1] - c.index[0]).days / 365.25
    y = c.groupby(c.index.year).last()
    yr = y.pct_change()
    yr.iloc[0] = y.iloc[0] / c.iloc[0] - 1
    return {"cagr_pct": round(100 * ((c.iloc[-1] / c.iloc[0]) ** (1 / yrs) - 1), 1),
            "max_dd_pct": round(100 * float((c / c.cummax() - 1).min()), 1),
            "losing_years": int((yr < 0).sum()), "yearly_pct": {int(k): round(100 * v, 1) for k, v in yr.items()}}


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (S.prepare(df, bench, bench) for df in D["stocks"].values()) if p is not None]
    days = bench[bench.index >= "2011-01-01"].index
    out = {}
    for name, cfg in STYLES.items():
        tr = X.collect(preps, cfg)
        out[name] = {"trades": X.summarize(tr), "portfolio": portfolio(tr, preps, days)}
        print(name, out[name]["trades"], {k: v for k, v in out[name]["portfolio"].items() if k != "yearly_pct"})
    with open(os.path.join(S.OUT, "exit_portfolio.json"), "w") as fh:
        json.dump(out, fh, indent=1)
    years = sorted(next(iter(out.values()))["portfolio"]["yearly_pct"])
    print("year " + " | ".join(n[:2] for n in out))
    for yv in years:
        print(yv, " | ".join(f"{out[n]['portfolio']['yearly_pct'].get(yv, float('nan')):6.1f}" for n in out))


if __name__ == "__main__":
    main()
