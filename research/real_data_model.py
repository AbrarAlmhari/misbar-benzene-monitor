"""
MISBAR AI on REAL data only
===========================

Data: EPA AirData pre-generated hourly files, site 48-201-1039 (Deer Park,
Texas), 2024: hourly benzene and toluene (auto-GC, ppb) with wind,
temperature and humidity. Deer Park sits next to the Houston Ship Channel
petrochemical complex. Nothing in this script is simulated.

Questions answered on the real data
-----------------------------------
A. Early warning of a NEW episode: benzene is quiet now (below the site's
   95th percentile for the last 6 h); will it rise above it within the
   next 3 / 6 / 12 h?  (threshold computed on the training months only)
A2. Any spike within 24 h, quiet or not (reported too: here the AI does
   NOT beat the simple "benzene now" baseline, and we say so).
B. Short forecast: benzene level 6 h ahead.
C. Fingerprint: do the spikes look industrial (wind direction and the
   benzene/toluene ratio)?

Testing: 4 folds, one calendar quarter held out each time, with a 24 h gap
on both sides so no information leaks across the boundary. Every score is
on hours the model never trained on. Baselines are always reported.

Run:  python real_data_model.py      (about 1 minute)
"""

from __future__ import annotations

import json
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import roc_auc_score, average_precision_score

DATA = "data/epa_deerpark_2024.csv"
HORIZON = 24          # hours ahead for the early warning
FORECAST_H = 6        # hours ahead for the level forecast
FAR = 0.05            # false-alarm rate used to compare methods
SEED = 0


def load() -> pd.DataFrame:
    d = pd.read_csv(DATA, parse_dates=["timestamp_local"])
    d = d.set_index("timestamp_local").sort_index()
    full = pd.date_range("2024-01-01", "2024-12-31 23:00", freq="h")
    d = d.reindex(full)                       # missing hours stay NaN
    d.index.name = "time"
    return d


def features(d: pd.DataFrame) -> pd.DataFrame:
    """Only information available at time t (current and past hours)."""
    b, t = d["benzene_ppb"], d["toluene_ppb"]
    f = pd.DataFrame(index=d.index)
    f["benzene"], f["toluene"] = b, t
    for L in (1, 2, 3, 6, 12, 24):
        f[f"benzene_lag{L}"] = b.shift(L)
        f[f"toluene_lag{L}"] = t.shift(L)
    for w in (6, 24):
        f[f"benzene_mean{w}"] = b.rolling(w, min_periods=w // 2).mean()
        f[f"benzene_max{w}"] = b.rolling(w, min_periods=w // 2).max()
        f[f"toluene_max{w}"] = t.rolling(w, min_periods=w // 2).max()
    f["benzene_change3"] = b - b.shift(3)
    f["bt_ratio"] = b / (t + 0.05)
    f["bt_ratio_med6"] = f["bt_ratio"].rolling(6, min_periods=3).median()
    wd = np.deg2rad(d["wind_dir_deg"])
    f["wind_speed"] = d["wind_speed_m_s"]
    f["wind_sin"], f["wind_cos"] = np.sin(wd), np.cos(wd)
    f["wind_speed_mean6"] = d["wind_speed_m_s"].rolling(6, min_periods=3).mean()
    f["temperature"], f["rh"] = d["temperature_C"], d["rh_percent"]
    hr = d.index.hour
    f["hour_sin"], f["hour_cos"] = np.sin(2 * np.pi * hr / 24), np.cos(2 * np.pi * hr / 24)
    f["dow"] = d.index.dayofweek
    return f


def future_max(b: pd.Series, h: int, min_obs: int) -> pd.Series:
    """max of benzene over (t, t+h]; NaN if fewer than min_obs hours observed."""
    rev = b[::-1]
    mx = rev.rolling(h, min_periods=min_obs).max()[::-1].shift(-1)
    return mx


def folds(index: pd.DatetimeIndex):
    for q in (1, 2, 3, 4):
        test = index.quarter == q
        start, end = index[test].min(), index[test].max()
        gap = pd.Timedelta(hours=HORIZON)
        train = (~test) & ((index < start - gap) | (index > end + gap))
        yield q, train, test


def recall_at_far(y, score, far=FAR):
    """Threshold set so that `far` of the non-spike hours raise an alarm."""
    neg = np.sort(score[y == 0])
    thr = neg[int(np.ceil((1 - far) * len(neg))) - 1]
    return float((score[y == 1] > thr).mean()), float(thr)


def main():
    d = load()
    f = features(d)
    b = d["benzene_ppb"]
    fmax = future_max(b, HORIZON, HORIZON // 2)
    fut6 = b.shift(-FORECAST_H)

    oof = pd.DataFrame(index=d.index, columns=["y", "ai", "persist", "max24", "thr"], dtype=float)
    reg_rows = []
    per_fold = []
    for q, tr, te in folds(d.index):
        thr = float(np.nanpercentile(b[tr], 95))           # training months only
        y = (fmax > thr).astype(float).where(fmax.notna())
        ok_tr = tr & y.notna() & f["benzene"].notna()
        ok_te = te & y.notna() & f["benzene"].notna()
        clf = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05,
                                             max_leaf_nodes=31, l2_regularization=1.0,
                                             random_state=SEED)
        clf.fit(f[ok_tr], y[ok_tr])
        p = clf.predict_proba(f[ok_te])[:, 1]
        oof.loc[ok_te, "y"] = y[ok_te]
        oof.loc[ok_te, "ai"] = p
        oof.loc[ok_te, "persist"] = f.loc[ok_te, "benzene"]
        oof.loc[ok_te, "max24"] = f.loc[ok_te, "benzene_max24"].fillna(f.loc[ok_te, "benzene"])
        oof.loc[ok_te, "thr"] = thr
        yy = y[ok_te].values
        per_fold.append({"quarter": q, "spike_threshold_ppb": round(thr, 3),
                         "test_hours": int(ok_te.sum()), "spike_rate": round(float(yy.mean()), 3),
                         "AI_ROC_AUC": round(roc_auc_score(yy, p), 3),
                         "AI_PR_AUC": round(average_precision_score(yy, p), 3),
                         "persistence_ROC_AUC": round(roc_auc_score(yy, oof.loc[ok_te, "persist"]), 3)})

        # B. 6-h level forecast (log scale, back-transformed)
        r_tr = tr & fut6.notna() & f["benzene"].notna()
        r_te = te & fut6.notna() & f["benzene"].notna()
        reg = HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, random_state=SEED)
        reg.fit(f[r_tr], np.log1p(fut6[r_tr]))
        pr = np.expm1(reg.predict(f[r_te]))
        reg_rows.append(pd.DataFrame({"truth": fut6[r_te], "ai": pr,
                                      "persistence": f.loc[r_te, "benzene"],
                                      "same_hour_yesterday": b.shift(24 - FORECAST_H)[r_te]}))

    o = oof.dropna(subset=["y", "ai"])
    y = o["y"].values.astype(int)
    res = {"data": "REAL - EPA AirData hourly, site 48-201-1039 Deer Park TX, 2024",
           "hours_with_benzene": int(b.notna().sum()), "hours_scored": int(len(o)),
           "spike_rate": round(float(y.mean()), 3), "folds": per_fold}

    # A. early warning, pooled out-of-fold
    ew = {}
    for name in ("ai", "persist", "max24"):
        s = o[name].values.astype(float)
        rec, thr = recall_at_far(y, s)
        ew[name] = {"ROC_AUC": round(roc_auc_score(y, s), 3),
                    "PR_AUC": round(average_precision_score(y, s), 3),
                    f"recall_at_{int(FAR*100)}pct_false_alarms": round(rec, 3)}
        if name == "ai":
            ai_thr = thr
    res["any_spike_within_24h"] = {"AI (gradient boosting)": ew["ai"],
                                "baseline: benzene now": ew["persist"],
                                "baseline: max benzene last 24 h": ew["max24"]}

    # lead time: spike onsets (first spike hour after >= 24 h below threshold)
    bb = b.reindex(o.index)
    above = (b > oof["thr"]).astype(float)
    onsets = []
    run_below = 0
    for t0, v in above.items():
        if v == 1 and run_below >= 24:
            onsets.append(t0)
        run_below = run_below + 1 if v == 0 else 0
    warned, leads = 0, []
    for t0 in onsets:
        win = o.loc[t0 - pd.Timedelta(hours=24): t0 - pd.Timedelta(hours=1), "ai"]
        hit = win[win > ai_thr]
        if len(hit):
            warned += 1
            leads.append((t0 - hit.index[0]).total_seconds() / 3600)
    res["spike_onsets"] = {"count": len(onsets), "warned_1_to_24h_before": warned,
                           "share_warned": round(warned / len(onsets), 3) if onsets else None,
                           "median_lead_hours": float(np.median(leads)) if leads else None}

    # A. new-episode warning from a quiet state, 3 / 6 / 12 h
    res["new_episode_warning"] = {}
    for H in (3, 6, 12):
        fm = future_max(b, H, max(1, H // 2))
        rows = []
        for q, tr, te in folds(d.index):
            thr = float(np.nanpercentile(b[tr], 95))
            quiet = (f["benzene_max6"] < thr) & (f["benzene"] < thr)
            yq = (fm > thr).astype(float).where(fm.notna())
            m_tr, m_te = tr & quiet & yq.notna(), te & quiet & yq.notna()
            c = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05,
                                               l2_regularization=1.0, random_state=SEED)
            c.fit(f[m_tr], yq[m_tr])
            rows.append(pd.DataFrame({"y": yq[m_te], "ai": c.predict_proba(f[m_te])[:, 1],
                                      "now": f.loc[m_te, "benzene"]}))
        Q = pd.concat(rows)
        yv = Q["y"].values.astype(int)
        out = {"quiet_hours_scored": int(len(Q)), "new_episode_rate": round(float(yv.mean()), 3)}
        for name, lab in (("ai", "AI"), ("now", "baseline: benzene now")):
            sc = Q[name].values.astype(float)
            out[lab] = {"ROC_AUC": round(roc_auc_score(yv, sc), 3),
                        "PR_AUC": round(average_precision_score(yv, sc), 3),
                        f"recall_at_{int(FAR*100)}pct_false_alarms": round(recall_at_far(yv, sc)[0], 3)}
        res["new_episode_warning"][f"{H}h"] = out

    # B. forecast
    R = pd.concat(reg_rows).dropna()
    mae = lambda c: round(float((R[c] - R["truth"]).abs().mean()), 4)
    res["forecast_6h_MAE_ppb"] = {"AI": mae("ai"), "persistence": mae("persistence"),
                                  "same_hour_yesterday": mae("same_hour_yesterday")}

    # C. fingerprint (descriptive, whole year, real readings)
    thr_all = float(np.nanpercentile(b, 95))
    spike = b > thr_all
    wd = d["wind_dir_deg"]
    sector = pd.cut(wd % 360, bins=[0, 45, 90, 135, 180, 225, 270, 315, 360],
                    labels=["N-NE", "NE-E", "E-SE", "SE-S", "S-SW", "SW-W", "W-NW", "NW-N"],
                    include_lowest=True)
    share = lambda m: (sector[m].value_counts(normalize=True).round(3).to_dict())
    ratio = d["benzene_ppb"] / d["toluene_ppb"].replace(0, np.nan)
    res["fingerprint"] = {
        "spike_threshold_ppb_whole_year": round(thr_all, 3),
        "wind_sector_share_all_hours": share(wd.notna()),
        "wind_sector_share_spike_hours": share(spike & wd.notna()),
        "benzene_toluene_ratio_median_normal": round(float(ratio[~spike].median()), 2),
        "benzene_toluene_ratio_median_spikes": round(float(ratio[spike].median()), 2),
    }
    json.dump(res, open("results/real_data_results.json", "w"), indent=2, ensure_ascii=False)
    o.to_csv("results/early_warning_oof.csv")
    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    import os
    os.makedirs("results", exist_ok=True)
    main()
