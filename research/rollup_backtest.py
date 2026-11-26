"""
Roll-up on REAL laboratory data
===============================

Data: Valverde et al. (2026), "Combining equilibrium and dynamical models to
describe two-component adsorption in a fixed bed", Journal of Hazardous
Materials 514, 142572. Seven two-component breakthrough tests on activated
carbon, published at github.com/marccalvoschwarzwalder/TwoComponentIsothermData
(copied unchanged in data/valverde2026/).

The two compounds are siloxanes (D4 binds strongly, L2 binds weakly), not
benzene and toluene, but the physics MISBAR relies on is the same: when two
vapours compete for the same carbon, the weakly held one (benzene, like L2)
breaks through first and is then pushed out by the strongly held one
(toluene, like D4), so for a while MORE of it leaves than enters (roll-up).

For each test this script measures, on the real curves:
  * how high the weak compound's outlet/inlet ratio goes
  * when roll-up starts (outlet above inlet by more than 2 x 3.76 %,
    the KAUST sensor's calibration uncertainty)
  * how early MISBAR's yellow rule (first breakthrough above 2 %) fires
    before roll-up, as minutes and as a share of the time to roll-up
  * how long roll-up lasts

Run:  python rollup_backtest.py
"""
import json
import re

import numpy as np

SRC = "data/valverde2026/BreakthroughDataTwoComponents.m"
ROLLUP = 1 + 2 * 0.0376          # outlet/inlet above this = roll-up
EARLY = 0.02                     # yellow: first breakthrough above 2 %


def parse():
    s = open(SRC).read()
    arr = lambda n: [float(x) for x in re.search(n + r"=\[([^\]]*)\]", s).group(1).split(",")]
    def cell(n):
        blk = re.search(n + r"=\{(.*?)\};", s, re.S).group(1)
        return [np.array([float(x) for x in g.split(",")]) for g in re.findall(r"\[([^\]]*)\]", blk)]
    return arr("c1in"), arr("c2in"), cell("c1exp"), cell("c2exp"), cell("texp")


def main():
    c1in, c2in, c1, c2, t = parse()
    tests = []
    for i in range(len(t)):
        T, r = t[i], c2[i] / c2in[i]
        roll = r > ROLLUP
        t_roll = float(T[np.argmax(roll)])
        t_early = float(T[np.argmax(r > EARLY)])
        tests.append({
            "test": i + 1,
            "weak_peak_out_over_in": round(float(r.max()), 2),
            "yellow_first_breakthrough_min": t_early,
            "rollup_start_min": t_roll,
            "warning_lead_min": t_roll - t_early,
            "warning_lead_share_of_time_to_rollup": round((t_roll - t_early) / t_roll, 2),
            "rollup_end_min": float(T[np.where(roll)[0][-1]]),
            "strong_compound_50pct_breakthrough_min": float(T[np.argmax(c1[i] / c1in[i] >= 0.5)]),
        })
    peaks = [x["weak_peak_out_over_in"] for x in tests]
    shares = [x["warning_lead_share_of_time_to_rollup"] for x in tests]
    out = {"data": "REAL - Valverde et al. 2026, J. Hazard. Mater. 514:142572, 7 two-component tests",
           "tests": tests,
           "summary": {"rollup_seen_in": f"{sum(p > ROLLUP for p in peaks)} of {len(peaks)} tests",
                       "weak_peak_out_over_in_range": [min(peaks), max(peaks)],
                       "warning_lead_share_range": [min(shares), max(shares)],
                       "warning_lead_share_median": float(np.median(shares))}}
    json.dump(out, open("results/rollup_real_lab.json", "w"), indent=2)
    print(json.dumps(out["summary"], indent=2))
    for x in tests:
        print(x)


if __name__ == "__main__":
    import os
    os.makedirs("results", exist_ok=True)
    main()
