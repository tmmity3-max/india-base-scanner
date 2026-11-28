"""VCP (Minervini), Qullamaggie breakout and Episodic Pivot (Pradeep Bonde)
entries, each with variations and several exit styles, compared with the
52W Momentum Breakout on Nifty Midcap 150 + Smallcap 250 stocks.

Every rule is decided on a daily CLOSE and entered at the NEXT open, so it
can be drawn by a non-repainting TradingView script. Ranked on 2011-2019,
checked on 2020 onwards. Costs 0.3% round trip. Today's index members only
(survivorship bias).

    python research/entry_study.py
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

START, SPLIT, COST, MAX_HOLD = S.START, S.SPLIT, S.COST, 250


def prep(df, bench):
    df = df[["Open", "High", "Low", "Close", "Volume"]].dropna()
    df = df[(df["Close"] > 0) & (df["High"] >= df["Low"]) & (df["Open"] > 0)]
    if len(df) < 400:
        return None
    o, h, l, c, v = (df[k] for k in ("Open", "High", "Low", "Close", "Volume"))
    idx = df.index
    tr = pd.concat([h - l, (h - c.shift()).abs(), (l - c.shift()).abs()], axis=1).max(axis=1)
    atr = S.wilder(tr, 14)
    sma = {k: c.rolling(k).mean() for k in (50, 150, 200)}
    ema = {k: c.ewm(span=k, adjust=False).mean() for k in (10, 20)}
    vavg = v.shift(1).rolling(50).mean()
    m = bench.reindex(idx).ffill()
    mkt = (m > m.rolling(200).mean()).fillna(False)
    tt = ((c > sma[50]) & (sma[50] > sma[150]) & (sma[150] > sma[200]) & (sma[200] > sma[200].shift(20))).fillna(False)
    adr = ((h / l - 1) * 100).rolling(20).mean()
    hh = lambda n, lag=1: h.shift(lag).rolling(n).max()     # noqa: E731
    ll = lambda n, lag=1: l.shift(lag).rolling(n).min()     # noqa: E731
    depth = lambda n, lag=1: (hh(n, lag) - ll(n, lag)) / hh(n, lag)   # noqa: E731  pullback depth of a window
    liquid = (((c * v).rolling(50).mean() / 1e7) >= 1.0) & (c >= 50) & (idx >= START)
    hi52 = h.rolling(252).max()

    def first(x):
        x = x.fillna(False)
        return x & ~x.shift(1, fill_value=False)

    E = {}
    # --- 52W Momentum Breakout (reference) ---
    E["52W breakout (reference)"] = first(c > hh(252)) & tt & mkt
    # --- VCP: three windows, each shallower than the one before, volume drying up, breakout of the last window ---
    for last_max in (0.10, 0.15):
        d1, d2, d3 = depth(20, 31), depth(15, 11), depth(10, 1)          # older -> newer contractions
        contracting = (d3 < d2) & (d2 < d1) & (d3 <= last_max) & (d1 <= 0.35)
        dry = v.shift(1).rolling(10).mean() < vavg
        base = tt & contracting & dry & (c >= 0.75 * hi52)
        for vol_x in (1.0, 1.5):
            sig = base & (c > hh(10)) & (v >= vol_x * vavg)
            E[f"VCP last<= {int(last_max*100)}%, vol>={vol_x}x"] = first(sig)
            E[f"VCP last<= {int(last_max*100)}%, vol>={vol_x}x + mkt"] = first(sig) & mkt
    # --- Qullamaggie breakout: big prior move, tight flag riding the 10/20 EMA, breakout of the flag on volume ---
    for move in (0.3, 0.5):
        prior = c.shift(10) / l.shift(10).rolling(50).min() - 1 >= move      # up >= move% in the ~2 months before the flag
        for flag_n, flag_d in ((10, 0.12), (15, 0.15), (20, 0.20)):
            flag = (depth(flag_n) <= flag_d) & (ll(flag_n) >= ema[20].shift(1) * 0.97) & (ema[10] > ema[20])
            for adr_min in (0, 4.0):
                sig = prior & flag & (c > hh(flag_n)) & (v >= 1.5 * vavg) & (adr >= adr_min)
                name = f"Qullamaggie move>={int(move*100)}%, flag {flag_n}d<={int(flag_d*100)}%" + (f", ADR>={adr_min:g}" if adr_min else "")
                E[name] = first(sig)
                E[name + " + mkt"] = first(sig) & mkt
    # --- Episodic Pivot: gap up on heavy volume, strong close; optionally a neglected stock before ---
    gap = o / c.shift(1) - 1
    neglected = (c.shift(1) / c.shift(64) - 1).abs() <= 0.15                 # went nowhere in the 3 months before
    for gmin in (0.04, 0.08):
        for vx in (3.0, 5.0):
            sig = (gap >= gmin) & (v >= vx * vavg) & (c >= o) & ((c - l) >= 0.5 * (h - l))
            nm = f"EP gap>={int(gmin*100)}%, vol>={vx:g}x"
            E[nm] = sig.fillna(False)
            E[nm + " + neglected"] = (sig & neglected).fillna(False)
            E[nm + " + mkt"] = (sig & mkt).fillna(False)
            E[nm + " + above 200 SMA"] = (sig & (c > sma[200])).fillna(False)
    return {"o": o.to_numpy(), "h": h.to_numpy(), "l": l.to_numpy(), "c": c.to_numpy(), "atr": atr.to_numpy(),
            "ema10": ema[10].to_numpy(), "ema20": ema[20].to_numpy(), "sma50": sma[50].to_numpy(),
            "dates": idx.to_numpy(), "liquid": liquid.to_numpy(),
            "E": {k: (x & liquid).to_numpy(bool) for k, x in E.items()}}


# exit styles: stop (ATR multiple or "lod" = the signal day's low), booking (fraction, at R or after N days),
# break-even once booked / at R, trailing exit (ATR multiple or a moving average on a close)
EXITS = {
    "Max profit: 3ATR stop, 5ATR trail": dict(stop=3.0, book=0, book_R=0, book_days=0, be_R=0, trail=("atr", 5.0)),
    "Balanced: 1/3 at 1.5R, BE, 5ATR trail": dict(stop=3.0, book=0.33, book_R=1.5, book_days=0, be_R=1.5, trail=("atr", 5.0)),
    "Qullamaggie: LOD stop, 1/3 after 3 days, BE, 10 EMA": dict(stop="lod", book=0.33, book_R=0, book_days=3, be_R=-1, trail=("ma", "ema10")),
    "Qullamaggie: LOD stop, 1/3 after 5 days, BE, 20 EMA": dict(stop="lod", book=0.33, book_R=0, book_days=5, be_R=-1, trail=("ma", "ema20")),
    "LOD stop, 1/3 at 2R, BE, 20 EMA": dict(stop="lod", book=0.33, book_R=2.0, book_days=0, be_R=-1, trail=("ma", "ema20")),
    "LOD stop, 50 SMA close": dict(stop="lod", book=0, book_R=0, book_days=0, be_R=0, trail=("ma", "sma50")),
}


def run_trade(p, i, x):
    o, h, l, c, atr = p["o"], p["h"], p["l"], p["c"], p["atr"]
    n = len(c)
    e = i + 1
    if e >= n:
        return None
    entry = o[e]
    if x["stop"] == "lod":
        stop = min(l[i], entry * 0.995)
        if entry <= l[i]:
            stop = entry - atr[i]              # opened below the signal day's low: use 1 ATR instead
    else:
        stop = entry - x["stop"] * atr[i]
    risk = entry - stop
    if not (entry > 0 and risk > 0):
        return None
    rem, realized, hh, mfe = 1.0, 0.0, h[e], 0.0
    booked = x["book"] <= 0
    last = min(n - 1, e + MAX_HOLD)
    j = None
    for k in range(e, last + 1):
        if k > e:
            hh = max(hh, h[k])
        mfe = max(mfe, (h[k] - entry) / risk)
        if l[k] <= stop:
            px = stop if k == e else min(o[k], stop)
            realized += rem * px / entry
            rem, j = 0.0, k
            break
        if not booked:
            if x["book_R"] and h[k] >= entry + x["book_R"] * risk:
                px = entry + x["book_R"] * risk if k == e else max(o[k], entry + x["book_R"] * risk)
                realized += x["book"] * px / entry
                rem -= x["book"]
                booked = True
            elif x["book_days"] and k - e + 1 >= x["book_days"] and c[k] > entry:   # sell part at the close of day N, if in profit
                realized += x["book"] * c[k] / entry
                rem -= x["book"]
                booked = True
        if (x["be_R"] > 0 and mfe >= x["be_R"]) or (x["be_R"] == -1 and booked and x["book"] > 0):
            stop = max(stop, entry * (1 + COST))
        if x["trail"][0] == "atr":
            ref = max(hh - x["trail"][1] * atr[k], stop)
        else:
            ref = p[x["trail"][1]][k]
        if k > e and c[k] < ref:
            realized += rem * c[k] / entry
            rem, j = 0.0, k
            break
    if rem > 0:
        if last == n - 1 and last < e + MAX_HOLD:
            return None
        realized += rem * c[last] / entry
        j = last
    ret = realized - 1 - COST
    return j, ret, ret * entry / risk, risk / entry


def collect(preps, entry, x):
    out = []
    for si, p in enumerate(preps):
        free = 0
        for i in np.flatnonzero(p["E"][entry]):
            if i < free:
                continue
            t = run_trade(p, i, x)
            if t is None:
                free = len(p["c"])
                continue
            j, r, R, rp = t
            out.append({"stock": si, "i": i, "e": i + 1, "j": j, "sig": p["dates"][i], "ret": r, "R": R, "risk_pct": rp})
            free = j + 1
    return out


def summ(rows):
    if not rows:
        return {"n": 0}
    r = np.array([t["ret"] for t in rows])
    R = np.array([t["R"] for t in rows])
    w, lo = r[r > 0].sum(), -r[r <= 0].sum()
    return {"n": len(rows), "win": round(100 * float((r > 0).mean()), 1), "avg": round(100 * float(r.mean()), 2),
            "pf": round(float(w / lo), 2) if lo > 0 else 99.0, "eR": round(float(R.mean()), 3)}


def main():
    with open(S.DATA, "rb") as fh:
        D = pickle.load(fh)
    bench = D["bench"]["NIFTY500"]
    preps = [p for p in (prep(df, bench) for df in D["stocks"].values()) if p is not None]
    entries = list(preps[0]["E"])
    print(f"{len(preps)} stocks, {len(entries)} entries x {len(EXITS)} exits")
    rows = []
    for en in entries:
        for xn, x in EXITS.items():
            tr = collect(preps, en, x)
            ins = [t for t in tr if pd.Timestamp(t["sig"]) < SPLIT]
            oos = [t for t in tr if pd.Timestamp(t["sig"]) >= SPLIT]
            a, b = summ(ins), summ(oos)
            yrs = pd.Series([t["R"] for t in ins], index=[pd.Timestamp(t["sig"]).year for t in ins]).groupby(level=0).mean() if ins else pd.Series(dtype=float)
            rows.append({"entry": en, "exit": xn, **{f"is_{k}": v for k, v in a.items()}, **{f"oos_{k}": v for k, v in b.items()},
                         "is_pos_years": int((yrs > 0).sum())})
        print("  done:", en)
    res = pd.DataFrame(rows)
    res.to_csv(os.path.join(S.OUT, "entry_study.csv"), index=False)


if __name__ == "__main__":
    main()
