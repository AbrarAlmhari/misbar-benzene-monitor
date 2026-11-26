"""
MISBAR - build the community (ambient) dataset from EPA AirData hourly files
===========================================================================

Turns EPA's pre-generated hourly files into one MISBAR-ready CSV for ONE
monitoring site: benzene + toluene (ppb), their detection limits and QA
qualifiers, plus wind, temperature and humidity at the same hour.

Download from https://aqs.epa.gov/aqsweb/airdata/download_files.html
(same year for all four; do NOT unzip):
    hourly_VOCS_<year>.zip     benzene 45201, toluene 45202 (+ other VOCs)
    hourly_WIND_<year>.zip     61103 wind speed, 61104 wind direction (resultant)
    hourly_TEMP_<year>.zip     62101 outdoor temperature
    hourly_RH_DP_<year>.zip    62201 relative humidity

Step 1 - list sites that have hourly benzene AND toluene (and which have weather):
    python prepare_epa_community.py sites --vocs hourly_VOCS_2024.zip --wind hourly_WIND_2024.zip --temp hourly_TEMP_2024.zip --rh hourly_RH_DP_2024.zip

Step 2 - build the CSV for the site you pick (id = state-county-site from step 1,
         written SS-CCC-NNNN; the id below only shows the format):
    python prepare_epa_community.py build --site 48-201-1039 --vocs hourly_VOCS_2024.zip --wind hourly_WIND_2024.zip --temp hourly_TEMP_2024.zip --rh hourly_RH_DP_2024.zip --out data/community_epa_48-201-1039_2024.csv

Every row is real public monitoring data: source_type = "public_monitoring_epa".
"""

from __future__ import annotations

import argparse

import numpy as np
import pandas as pd

BENZENE, TOLUENE = 45201, 45202
WIND_SPEED, WIND_DIR, TEMP, RH = 61103, 61104, 62101, 62201
CARBONS = {BENZENE: 6, TOLUENE: 7}            # ppbC -> ppb
MOL_WT = {BENZENE: 78.11, TOLUENE: 92.14}      # ug/m3 -> ppb at 25 C
USECOLS = ["State Code", "County Code", "Site Num", "Parameter Code", "POC",
           "Latitude", "Longitude", "Date Local", "Time Local",
           "Sample Measurement", "Units of Measure", "MDL", "Qualifier"]
CHUNK = 1_000_000


def site_key(df: pd.DataFrame) -> pd.Series:
    return (df["State Code"].astype(str).str.zfill(2) + "-"
            + df["County Code"].astype(str).str.zfill(3) + "-"
            + df["Site Num"].astype(str).str.zfill(4))


def read_filtered(path: str, params: set[int], sites: set[str] | None = None) -> pd.DataFrame:
    """Stream a big zipped EPA file and keep only the wanted parameters/sites."""
    keep = []
    for chunk in pd.read_csv(path, usecols=USECOLS, chunksize=CHUNK,
                             dtype={"State Code": str, "County Code": str, "Site Num": str,
                                    "Qualifier": str}, low_memory=False):
        chunk = chunk[chunk["Parameter Code"].isin(params)]
        if chunk.empty:
            continue
        chunk = chunk.assign(site_id=site_key(chunk))
        if sites is not None:
            chunk = chunk[chunk["site_id"].isin(sites)]
        keep.append(chunk)
    if not keep:
        return pd.DataFrame(columns=USECOLS + ["site_id"])
    return pd.concat(keep, ignore_index=True)


# ---------------------------------------------------------------- unit handling
def to_ppb(value: pd.Series, units: pd.Series, param: int) -> pd.Series:
    u = units.str.lower()
    out = pd.Series(np.nan, index=value.index)
    ppbc = u.str.contains("carbon")
    ppb = u.str.contains("parts per billion") & ~ppbc
    ugm3 = u.str.contains("micrograms")
    out[ppbc] = value[ppbc] / CARBONS[param]
    out[ppb] = value[ppb]
    out[ugm3] = value[ugm3] * 24.45 / MOL_WT[param]
    unknown = ~(ppbc | ppb | ugm3)
    if unknown.any():
        print(f"  warning: {int(unknown.sum())} rows of {param} in unknown units "
              f"{sorted(units[unknown].unique())} were dropped")
    return out


def temp_to_c(value: pd.Series, units: pd.Series) -> pd.Series:
    f = units.str.lower().str.contains("fahrenheit")
    return value.where(~f, (value - 32) * 5 / 9)


def wind_to_ms(value: pd.Series, units: pd.Series) -> pd.Series:
    u = units.str.lower()
    out = value.copy()
    out[u.str.contains("knot")] = value * 0.514444
    out[u.str.contains("miles per hour")] = value * 0.44704
    return out


def best_poc(df: pd.DataFrame) -> pd.DataFrame:
    """Several instruments (POCs) can measure the same thing - keep the most complete."""
    if df.empty:
        return df
    poc = df.groupby("POC").size().idxmax()
    return df[df["POC"] == poc]


def hourly(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["timestamp_local"] = pd.to_datetime(df["Date Local"] + " " + df["Time Local"])
    return df


# ---------------------------------------------------------------- commands
def cmd_sites(a):
    v = read_filtered(a.vocs, {BENZENE, TOLUENE})
    counts = v.pivot_table(index="site_id", columns="Parameter Code",
                           values="Sample Measurement", aggfunc="count").fillna(0)
    counts = counts.rename(columns={BENZENE: "benzene_hours", TOLUENE: "toluene_hours"})
    counts = counts[(counts.get("benzene_hours", 0) > 0) & (counts.get("toluene_hours", 0) > 0)]
    info = v.groupby("site_id")[["Latitude", "Longitude"]].first()
    out = counts.join(info)
    sites = set(out.index)
    for name, path, params in (("wind", a.wind, {WIND_SPEED, WIND_DIR}),
                               ("temp", a.temp, {TEMP}), ("rh", a.rh, {RH})):
        if path:
            m = read_filtered(path, params, sites)
            out[f"has_{name}"] = out.index.isin(set(m["site_id"]))
    out = out.sort_values("benzene_hours", ascending=False)
    print(out.to_string())
    out.to_csv(a.out or "epa_btex_sites.csv")
    print(f"\n{len(out)} sites with hourly benzene + toluene -> {a.out or 'epa_btex_sites.csv'}")


def cmd_build(a):
    sites = {a.site}
    v = hourly(read_filtered(a.vocs, {BENZENE, TOLUENE}, sites))
    if v.empty:
        raise SystemExit(f"No hourly benzene/toluene for site {a.site}. Run the 'sites' step first.")
    lat, lon = v["Latitude"].iloc[0], v["Longitude"].iloc[0]
    frames = []
    for param, name in ((BENZENE, "benzene"), (TOLUENE, "toluene")):
        p = best_poc(v[v["Parameter Code"] == param])
        frames.append(pd.DataFrame({
            "timestamp_local": p["timestamp_local"].values,
            f"{name}_ppb": to_ppb(p["Sample Measurement"], p["Units of Measure"], param).values,
            f"{name}_mdl_ppb": to_ppb(p["MDL"], p["Units of Measure"], param).values,
            f"{name}_qualifier": p["Qualifier"].values,
        }).groupby("timestamp_local").first())
    df = frames[0].join(frames[1], how="outer")

    met_specs = ((a.wind, WIND_SPEED, "wind_speed_m_s", wind_to_ms),
                 (a.wind, WIND_DIR, "wind_dir_deg", None),
                 (a.temp, TEMP, "temperature_C", temp_to_c),
                 (a.rh, RH, "rh_percent", None))
    cache = {}
    for path, param, col, conv in met_specs:
        if not path:
            continue
        if path not in cache:
            cache[path] = hourly(read_filtered(path, {WIND_SPEED, WIND_DIR, TEMP, RH}, sites))
        m = best_poc(cache[path][cache[path]["Parameter Code"] == param])
        if m.empty:
            print(f"  note: site has no {col}")
            continue
        val = m["Sample Measurement"]
        if conv is not None:
            val = conv(val, m["Units of Measure"])
        df = df.join(pd.Series(val.values, index=m["timestamp_local"].values, name=col)
                     .groupby(level=0).first(), how="left")

    df = df.sort_index()
    df.index.name = "timestamp_local"
    df = df.reset_index()
    df.insert(1, "site_id", a.site)
    df["latitude"], df["longitude"] = lat, lon
    df["benzene_below_mdl"] = df["benzene_ppb"] < df["benzene_mdl_ppb"]
    df["toluene_below_mdl"] = df["toluene_ppb"] < df["toluene_mdl_ppb"]
    df["source_type"] = "public_monitoring_epa"
    num = df.select_dtypes("number").columns.drop(["latitude", "longitude"])
    df[num] = df[num].round(3)
    df.to_csv(a.out, index=False)

    n = len(df)
    print(f"wrote {n:,} hourly rows -> {a.out}")
    for c in ["benzene_ppb", "toluene_ppb", "wind_speed_m_s", "wind_dir_deg",
              "temperature_C", "rh_percent"]:
        if c in df:
            print(f"  {c:16s} coverage {df[c].notna().mean():6.1%}   median {df[c].median():8.2f}")
    print(f"  benzene below MDL: {df['benzene_below_mdl'].mean():.1%}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("sites", "build"):
        s = sub.add_parser(name)
        s.add_argument("--vocs", required=True)
        s.add_argument("--wind")
        s.add_argument("--temp")
        s.add_argument("--rh")
        s.add_argument("--out")
        if name == "build":
            s.add_argument("--site", required=True)
    a = ap.parse_args()
    if a.cmd == "build" and not a.out:
        a.out = f"community_epa_{a.site}.csv"
    {"sites": cmd_sites, "build": cmd_build}[a.cmd](a)
