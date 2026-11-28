"""Check that pine/momentum_breakout_swing.pine trades like the research.

Replays the indicator's bar-by-bar state machine (signal on a closed bar,
entry at the next open, 3 ATR stop, optional booking at +R and break-even,
5 ATR trailing exit on a close from the 2nd day, 250-day cap, one trade at a
time) and compares every trade with research/exit_study.collect for the
three exit styles.

    python research/pine_logic_check.py
"""
import os
import pickle
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import exit_study as X  # noqa: E402
import search_strategies as S  # noqa: E402

STYLES = {  # (book fraction, book at R, break-even at R) as in the indicator
    "Balanced": (0.33, 1.5, 1.5),
    "High win": (0.5, 1.0, 1.0),
    "Max profit": (0.0, 0.0, 0.0),
}


def pine_replay(p, book_frac, book_R, be_R, stop_mult=3.0, trail_mult=5.0, be_buf=0.003, max_hold=250):
    o, h, l, c, atr = p["o"], p["h"], p["l"], p["c"], p["atr"]
    setup = p["E"][X.ENTRY] & p["liquid"]
    for f in X.FILTERS:
        setup = setup & p["F"][f]
    in_pos = pending = False
    exit_bar, trades = -1, []
    for i in range(len(c)):
        first = False
        exit_sig = False
        if pending:
            pending, in_pos, first = False, True, True
            entry, risk = o[i], stop_mult * sig_atr
            stop = entry - risk
            target = entry + book_R * risk if book_frac > 0 else None
            hh, mfe, rem, realized = h[i], 0.0, 1.0, 0.0
            booked, at_be, entry_bar = book_frac <= 0, False, i
        if in_pos:
            if not first:
                hh = max(hh, h[i])
            mfe = max(mfe, (h[i] - entry) / risk)
            if l[i] <= stop:
                px = stop if first else min(o[i], stop)
                realized += rem * px / entry
                rem, exit_sig = 0.0, True
            else:
                if not booked and h[i] >= target:
                    px = target if first else max(o[i], target)
                    realized += book_frac * px / entry
                    rem -= book_frac
                    booked = True
                if be_R > 0 and mfe >= be_R and not at_be:
                    stop = max(stop, entry * (1 + be_buf))
                    at_be = True
                trail = max(hh - trail_mult * atr[i], stop)
                if not first and c[i] < trail:
                    realized += rem * c[i] / entry
                    rem, exit_sig = 0.0, True
                elif i - entry_bar >= max_hold:
                    realized += rem * c[i] / entry
                    rem, exit_sig = 0.0, True
            if exit_sig:
                trades.append((p["dates"][sig_bar], p["dates"][i], round(realized - 1 - S.COST, 6)))
                in_pos, exit_bar = False, i
        if setup[i] and not in_pos and not pending and i > exit_bar:
            pending, sig_atr, sig_bar = True, atr[i], i
    return trades


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (S.prepare(df, bench, bench) for df in D["stocks"].values()) if p is not None]
    for name, (bf, bR, beR) in STYLES.items():
        cfg = dict(stop=3.0, be_R=beR, part_frac=bf, part_R=bR, trail=5.0, tight_R=0, trail2=0)
        ref = {(pd.Timestamp(t["sig"]), pd.Timestamp(preps[t["stock"]]["dates"][t["j"]]), round(t["ret"], 6)) for t in X.collect(preps, cfg)}
        rep = set()
        for p in preps:
            for a, x, r in pine_replay(p, bf, bR, beR):
                rep.add((pd.Timestamp(a), pd.Timestamp(x), r))
        print(f"{name:10s} research {len(ref)}  indicator replay {len(rep)}  identical {len(ref & rep)}")
        if ref != rep:
            print("   only research:", sorted(ref - rep)[:3])
            print("   only replay:  ", sorted(rep - ref)[:3])


if __name__ == "__main__":
    main()
