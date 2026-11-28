"""Check that pine/momentum_setups.pine trades like the research: the
indicator's bar-by-bar engine replayed on the combined Q / EP / VCP / 52W
signals, compared trade for trade with combo_portfolio.collect_mask, for the
three exit styles.

    python research/pine_setups_check.py
"""
import os
import pickle
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import combo_portfolio as C  # noqa: E402
import entry_study as E  # noqa: E402
import pine_logic_check as PL  # noqa: E402
import search_strategies as S  # noqa: E402


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (E.prep(df, bench) for df in D["stocks"].values()) if p is not None]
    masks, tags = [], []
    for p in preps:
        m = np.zeros(len(p["c"]), bool)
        for part in C.SETUPS.values():
            m |= p["E"][part]
        masks.append(m)
        tags.append(np.array([""] * len(m), dtype=object))
    for name, (bf, bR, beR) in PL.STYLES.items():
        cfg = dict(stop=3.0, be_R=beR, part_frac=bf, part_R=bR, trail=5.0, tight_R=0, trail2=0)
        ref = {(si, pd.Timestamp(t["sig"]), round(t["ret"], 6)) for si, t in
               ((t["stock"], t) for t in C.collect_mask(preps, masks, cfg, tags))}
        rep = set()
        for si, p in enumerate(preps):
            q = dict(p)
            q["E"] = {"combined": masks[si]}
            q["liquid"] = np.ones(len(p["c"]), bool)
            old_entry, old_filters = PL.X.ENTRY, PL.X.FILTERS
            PL.X.ENTRY, PL.X.FILTERS = "combined", ()
            try:
                for a, x, r in PL.pine_replay(q, bf, bR, beR):
                    rep.add((si, pd.Timestamp(a), r))
            finally:
                PL.X.ENTRY, PL.X.FILTERS = old_entry, old_filters
        print(f"{name:10s} research {len(ref)}  indicator replay {len(rep)}  identical {len(ref & rep)}")


if __name__ == "__main__":
    main()
