"""Exit study for the 52W Momentum Breakout entry: can we take profit, win more
often and give back less, without wrecking the edge?

Exits tested on the same signals (52-week-high close + trend template +
NIFTY 500 above its 200-day SMA, entry next open):
  - initial stop 2 or 3 ATR
  - break-even: once the trade has been up BE x R (high), the stop moves to entry
  - partial profit: sell a fraction at +T x R (limit, filled when the high reaches it)
  - trailing exit on a close below highest-high-since-entry - k x ATR, tightened
    to k2 x ATR once the trade has been up A x R
Chosen on 2011-2019, checked on 2020 onwards. Costs 0.3% round trip.

    python research/exit_study.py
"""
import itertools
import json
import os
import pickle
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import search_strategies as S  # noqa: E402

ENTRY = "52w high breakout"
FILTERS = ("trend template", "Nifty500 > 200 SMA")


def run_trade(p, i, cfg):
    """Bar-by-bar trade from a signal on bar i, mirroring what an indicator can do on closed bars.
    Returns dict with exit bar, blended return, R, MFE (in R) and the list of fills."""
    o, h, l, c, atr = p["o"], p["h"], p["l"], p["c"], p["atr"]
    n = len(c)
    e = i + 1
    if e >= n:
        return None
    entry = o[e]
    risk = cfg["stop"] * atr[i]
    if not (entry > 0 and risk > 0):
        return None
    stop = entry - risk
    remaining, realized = 1.0, 0.0          # fraction still held, sum of fraction x price / entry already sold
    hh, mfe_R = h[e], 0.0
    part_done = cfg["part_frac"] == 0
    fills = []
    last = min(n - 1, e + S.MAX_HOLD)
    for k in range(e, last + 1):
        if k > e:
            hh = max(hh, h[k])
        mfe_R = max(mfe_R, (h[k] - entry) / risk)
        # 1) stop (initial or break-even), checked first like the research engine
        if l[k] <= stop:
            px = stop if k == e else min(o[k], stop)
            realized += remaining * px / entry
            fills.append((k, remaining, px))
            remaining = 0.0
            break
        # 2) partial profit at the target (limit order: fills at the target, or the open if it gaps above)
        if not part_done and h[k] >= entry + cfg["part_R"] * risk:
            px = max(o[k], entry + cfg["part_R"] * risk) if k > e else entry + cfg["part_R"] * risk
            realized += cfg["part_frac"] * px / entry
            fills.append((k, cfg["part_frac"], px))
            remaining -= cfg["part_frac"]
            part_done = True
        # 3) move the stop to break-even once the trade has been up BE x R
        if cfg["be_R"] and mfe_R >= cfg["be_R"]:
            stop = max(stop, entry * (1 + S.COST))
        # 4) trailing exit on a close, from the 2nd day
        kmult = cfg["trail2"] if cfg["tight_R"] and mfe_R >= cfg["tight_R"] else cfg["trail"]
        trail = max(hh - kmult * atr[k], stop)
        if k > e and c[k] < trail:
            realized += remaining * c[k] / entry
            fills.append((k, remaining, c[k]))
            remaining = 0.0
            break
    if remaining > 0:
        if last == n - 1 and last < e + S.MAX_HOLD:
            return None                      # still open at the end of the data
        realized += remaining * c[last] / entry
        fills.append((last, remaining, c[last]))
    j = fills[-1][0]
    ret = realized - 1 - S.COST
    return {"e": e, "j": j, "ret": ret, "R": ret * entry / risk, "mfe_R": mfe_R, "fills": fills, "entry": entry, "risk_pct": risk / entry}


def collect(preps, cfg):
    rows = []
    for si, p in enumerate(preps):
        mask = p["E"][ENTRY] & p["liquid"]
        for f in FILTERS:
            mask = mask & p["F"][f]
        free = 0
        for i in np.flatnonzero(mask):
            if i < free:
                continue
            t = run_trade(p, i, cfg)
            if t is None:
                free = len(p["c"])           # an open trade blocks later signals, like the indicator
                continue
            t.update(stock=si, sig=p["dates"][i])
            rows.append(t)
            free = t["j"] + 1
    return rows


def summarize(rows):
    if not rows:
        return {"n": 0}
    r = np.array([t["ret"] for t in rows])
    R = np.array([t["R"] for t in rows])
    mfe = np.array([t["mfe_R"] for t in rows])
    w, lo = r[r > 0].sum(), -r[r <= 0].sum()
    gave_back = float(np.mean((mfe >= 2) & (R <= 0)) * 100)            # reached +2R, ended at a loss
    return {"n": len(rows), "win": round(100 * float((r > 0).mean()), 1), "avg": round(100 * float(r.mean()), 2),
            "pf": round(w / lo, 2) if lo > 0 else 99.0, "eR": round(float(R.mean()), 3),
            "big_win_pct": round(100 * float((R >= 3).mean()), 1),
            "gave_back_2R_to_loss_pct": round(gave_back, 1),
            "kept_of_peak_pct": round(100 * float(np.mean(np.clip(R, -5, None)) / max(float(np.mean(mfe)), 1e-9)), 1)}


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (S.prepare(df, bench, bench) for df in D["stocks"].values()) if p is not None]
    grid = {
        "stop": [2.0, 3.0],
        "be_R": [0, 1.0, 1.5, 2.0],
        "part": [(0, 0), (0.33, 2.0), (0.5, 2.0), (0.33, 3.0), (0.5, 3.0)],
        "trail": [5.0, 4.0, 3.0],
        "tight": [(0, 0), (3.0, 3.0), (4.0, 2.5)],
    }
    rows = []
    for stop, be, (pf_, pR), trail, (tR, t2) in itertools.product(*grid.values()):
        if tR and t2 >= trail:
            continue
        cfg = {"stop": stop, "be_R": be, "part_frac": pf_, "part_R": pR, "trail": trail, "tight_R": tR, "trail2": t2}
        tr = collect(preps, cfg)
        ins = [t for t in tr if pd.Timestamp(t["sig"]) < S.SPLIT]
        oos = [t for t in tr if pd.Timestamp(t["sig"]) >= S.SPLIT]
        si, so = summarize(ins), summarize(oos)
        name = (f"stop {stop:g}ATR" + (f", BE at {be:g}R" if be else "") + (f", sell {int(pf_*100)}% at {pR:g}R" if pf_ else "")
                + f", trail {trail:g}ATR" + (f"->{t2:g}ATR after {tR:g}R" if tR else ""))
        rows.append({"exit": name, **cfg, **{f"is_{k}": v for k, v in si.items()}, **{f"oos_{k}": v for k, v in so.items()}})
        print(f"{name:62s} IS win {si['win']:5.1f} pf {si['pf']:4.2f} eR {si['eR']:+.3f} gaveback {si['gave_back_2R_to_loss_pct']:4.1f} | "
              f"OOS win {so['win']:5.1f} pf {so['pf']:4.2f} eR {so['eR']:+.3f}")
    res = pd.DataFrame(rows)
    res.to_csv(os.path.join(S.OUT, "exit_study.csv"), index=False)


if __name__ == "__main__":
    main()
