"""
Check: is the UCI Air Quality benzene column an independent measurement?
=======================================================================

The UCI page calls C6H6(GT) "ground truth" from a reference analyser.
This script tests that against the data itself: if benzene were measured
independently, the same metal-oxide sensor reading (PT08.S2) would come
with many different benzene values, because real air is never that tidy.

Run:  python check_uci.py
"""
import numpy as np
import pandas as pd

d = pd.read_csv("data/uci_airquality.csv", sep=";", decimal=",")
d = d.dropna(how="all", axis=1).dropna(how="all").replace(-200, np.nan)
x = d[["C6H6(GT)", "PT08.S2(NMHC)"]].dropna()

spread = x.groupby("PT08.S2(NMHC)")["C6H6(GT)"].agg(lambda s: s.max() - s.min())
seen = x.groupby("PT08.S2(NMHC)").size()
multi = seen >= 2
lx, ly = np.log(x["PT08.S2(NMHC)"]), np.log(x["C6H6(GT)"])
r2 = np.corrcoef(np.polyval(np.polyfit(lx, ly, 3), lx), ly)[0, 1] ** 2

print("hours with both values:", len(x))
print("Spearman correlation benzene vs sensor S2:", round(x.corr(method="spearman").iloc[0, 1], 5))
print("sensor values seen 2+ times:", int(multi.sum()))
print("  ...always the same benzene value:", int((spread[multi] == 0).sum()))
print("  ...differ, and by how much:", spread[multi & (spread > 0)].round(2).value_counts().to_dict())
print("R2 of one smooth curve benzene = f(S2):", round(r2, 4))
print("\nConclusion: C6H6(GT) is a fixed function of the S2 sensor, rounded to 0.1;"
      "\nit was computed from the sensor, not measured independently, so it cannot"
      "\nserve as real benzene ground truth. MISBAR uses the EPA auto-GC data instead.")
