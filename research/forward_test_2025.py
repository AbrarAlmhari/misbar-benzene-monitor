"""
MISBAR AI - forward test: train on 2024, test on 2025 (REAL data only)
======================================================================

The strictest test we can run on public data: the model is trained on all
of 2024 and then scored on every hour of 2025, a year it never saw. This is
how it would be used in reality (learn from the past, warn about the future).

Data: EPA AirData pre-generated hourly files, site 48-201-1039
(Houston Deer Park #2, operated by TCEQ), 2024 and 2025. The 2025 file was
built from hourly_VOCS / WIND / TEMP / RH_DP _2025.zip (AirData, as of
2026-06-25) with prepare_epa_community.py. Nothing is simulated.

Everything that is "learned" (model weights, the spike threshold = 95th
percentile of benzene) comes from 2024 only.

Run:  python forward_test_2025.py
"""
from __future__ import annotations

import json
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import roc_auc_score, average_precision_score

from real_data_model import features, future_max, recall_at_far, FAR, SEED

FILES = {2024: "data/epa_deerpark_2024.csv", 2025: "data/epa_deerpark_2025.csv"}


def load_both() -> pd.DataFrame:
    parts = [pd.read_csv(p, parse_dates=["timestamp_local"]) for p in FILES.values()]
    d = pd.concat(parts).set_index("timestamp_local").sort_index()
    d = d[~d.index.duplicated()]
    d = d.reindex(pd.date_range("2024-01-01", "2025-12-31 23:00", freq="h"))
    d.index.name = "time"
    return d


def scores(y, s):
    return {"ROC_AUC": round(roc_auc_score(y, s), 3),
            "PR_AUC": round(average_precision_score(y, s), 3),
            f"recall_at_{int(FAR*100)}pct_false_alarms": round(recall_at_far(y, s)[0], 3)}


def clf():
    return HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_leaf_nodes=31,
                                          l2_regularization=1.0, random_state=SEED)


def main():
    d = load_both()
    f = features(d)                      # past-only features, computed across the year boundary
    b = d["benzene_ppb"]
    yr = d.index.year
    # training rows must not see 2025: their target window must end in 2024
    tr_base = (yr == 2024) & (d.index <= pd.Timestamp("2024-12-30 23:00"))
    te_base = yr == 2025
    thr = float(np.nanpercentile(b[yr == 2024], 95))   # from 2024 only

    res = {"data": "REAL - EPA AirData hourly, site 48-201-1039 Houston Deer Park #2; "
                   "train 2024, test 2025",
           "spike_threshold_ppb_from_2024": round(thr, 3),
           "benzene_hours": {"2024": int(b[yr == 2024].notna().sum()),
                             "2025": int(b[yr == 2025].notna().sum())},
           "share_of_2025_hours_above_2024_threshold": round(float((b[yr == 2025] > thr).mean()), 3)}

    # A. new episode from a quiet state
    res["new_episode_warning"] = {}
    quiet = (f["benzene_max6"] < thr) & (f["benzene"] < thr)
    for H in (3, 6, 12):
        fm = future_max(b, H, max(1, H // 2))
        y = (fm > thr).astype(float).where(fm.notna())
        m_tr, m_te = tr_base & quiet & y.notna(), te_base & quiet & y.notna()
        c = clf().fit(f[m_tr], y[m_tr])
        yv = y[m_te].values.astype(int)
        res["new_episode_warning"][f"{H}h"] = {
            "quiet_hours_scored_2025": int(m_te.sum()),
            "new_episode_rate": round(float(yv.mean()), 3),
            "AI": scores(yv, c.predict_proba(f[m_te])[:, 1]),
            "baseline: benzene now": scores(yv, f.loc[m_te, "benzene"].values)}

    # A2. any spike within 24 h
    fm = future_max(b, 24, 12)
    y = (fm > thr).astype(float).where(fm.notna())
    m_tr, m_te = tr_base & y.notna() & f["benzene"].notna(), te_base & y.notna() & f["benzene"].notna()
    c = clf().fit(f[m_tr], y[m_tr])
    yv = y[m_te].values.astype(int)
    res["any_spike_within_24h"] = {
        "spike_rate": round(float(yv.mean()), 3),
        "AI": scores(yv, c.predict_proba(f[m_te])[:, 1]),
        "baseline: benzene now": scores(yv, f.loc[m_te, "benzene"].values),
        "baseline: max benzene last 24 h": scores(
            yv, f.loc[m_te, "benzene_max24"].fillna(f.loc[m_te, "benzene"]).values)}

    # B. 6 h level forecast
    fut6 = b.shift(-6)
    r_tr = tr_base & fut6.notna() & f["benzene"].notna()
    r_te = te_base & fut6.notna() & f["benzene"].notna()
    reg = HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, random_state=SEED)
    reg.fit(f[r_tr], np.log1p(fut6[r_tr]))
    R = pd.DataFrame({"truth": fut6[r_te], "ai": np.expm1(reg.predict(f[r_te])),
                      "persistence": f.loc[r_te, "benzene"],
                      "same_hour_yesterday": b.shift(18)[r_te]}).dropna()
    mae = lambda col: round(float((R[col] - R["truth"]).abs().mean()), 4)
    res["forecast_6h_MAE_ppb"] = {"AI": mae("ai"), "persistence": mae("persistence"),
                                  "same_hour_yesterday": mae("same_hour_yesterday")}

    # C. does the fingerprint repeat in 2025? (descriptive, threshold from 2024)
    d25 = d[yr == 2025]
    spike = d25["benzene_ppb"] > thr
    wd = d25["wind_dir_deg"]
    sector = pd.cut(wd % 360, bins=[0, 45, 90, 135, 180, 225, 270, 315, 360],
                    labels=["N-NE", "NE-E", "E-SE", "SE-S", "S-SW", "SW-W", "W-NW", "NW-N"],
                    include_lowest=True)
    share = lambda m: sector[m].value_counts(normalize=True).round(3).to_dict()
    ratio = d25["benzene_ppb"] / d25["toluene_ppb"].replace(0, np.nan)
    north = sector.isin(["NW-N", "N-NE"])
    res["fingerprint_2025"] = {
        "wind_sector_share_all_hours": share(wd.notna()),
        "wind_sector_share_spike_hours": share(spike & wd.notna()),
        "share_from_NW_to_NE_all_hours": round(float(north[wd.notna()].mean()), 3),
        "share_from_NW_to_NE_spike_hours": round(float(north[spike & wd.notna()].mean()), 3),
        "benzene_toluene_ratio_median_normal": round(float(ratio[~spike].median()), 2),
        "benzene_toluene_ratio_median_spikes": round(float(ratio[spike].median()), 2)}

    # data note: share of exact zeros (changed between years)
    res["data_note"] = {"share_benzene_exactly_zero": {
        "2024": round(float((b[yr == 2024] == 0).mean()), 3),
        "2025": round(float((b[yr == 2025] == 0).mean()), 3)}}

    json.dump(res, open("results/forward_test_2025.json", "w"), indent=2, ensure_ascii=False)
    print(json.dumps(res, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
