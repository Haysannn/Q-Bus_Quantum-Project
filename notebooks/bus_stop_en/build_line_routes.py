import json
import time
from pathlib import Path

import geopandas as gpd
import pandas as pd
import requests

LINES = ["1", "2", "3", "4", "5B", "8", "12", "13"]
OSRM = "https://router.project-osrm.org/route/v1/driving/"
OUT = Path(__file__).resolve().parents[2] / "frontend" / "src" / "data" / "bus_lines.geojson"

def clean_line(cat):
    parts = cat.replace("Bus Line ", "").split()
    return "".join(parts) if parts[0] == "5" else parts[0]

def merge_pairs(stops):
    merged = []
    for _, s in stops.iterrows():
        if merged and merged[-1]["name"] == s["name"]:
            m = merged[-1]
            m["lon"] = (m["lon"] + s.geometry.x) / 2
            m["lat"] = (m["lat"] + s.geometry.y) / 2
        else:
            merged.append({"name": s["name"], "lon": s.geometry.x, "lat": s.geometry.y})
    return merged

def road_path(points):
    coords = ";".join(f"{p['lon']:.6f},{p['lat']:.6f}" for p in points)
    params = {"overview": "full", "geometries": "geojson", "continue_straight": "true"}
    res = requests.get(OSRM + coords, params=params, timeout=60,
                       headers={"User-Agent": "qbus-student-project"})
    res.raise_for_status()
    data = res.json()
    if data.get("code") != "Ok":
        raise RuntimeError(data.get("message", data.get("code")))
    route = data["routes"][0]
    return [[round(x, 5), round(y, 5)] for x, y in route["geometry"]["coordinates"]]

def dist_m(a, b):
    return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5 * 111_000

def length_m(path):
    return sum(dist_m(a, b) for a, b in zip(path, path[1:]))

def cut_detours(path, close=25, max_loop=1500):
    out = []
    for p in path:
        if out:
            walked = dist_m(out[-1], p)
            for j in range(len(out) - 2, -1, -1):
                walked += dist_m(out[j], out[j + 1])
                if walked > max_loop:
                    break
                if dist_m(out[j], p) < close and walked > 3 * close:
                    del out[j + 1:]
                    break
        out.append(p)
    return out

def main():
    stops = gpd.read_file(Path(__file__).with_name("bus_stop_en.shp"))
    stops["line"] = stops["category"].apply(clean_line)
    stops = stops[stops["line"].isin(LINES)].copy()
    stops["geometry"] = stops.geometry.centroid
    stops = stops.to_crs(4326)
    stops["n"] = stops["stop_numbe"].astype(int)

    features = []
    for cat, group in stops.groupby("category"):
        group = group.sort_values("n")
        line = clean_line(cat)
        variant = cat.replace("Bus Line ", "")

        if variant == "12":
            path_stops = group[group["n"] % 2 == 1]
            path_stops = pd.concat([path_stops, path_stops.iloc[[0]]])
        else:
            path_stops = group

        points = merge_pairs(path_stops)
        raw = road_path(points)
        path = cut_detours(raw)
        metres = length_m(path)
        straight = length_m([[p["lon"], p["lat"]] for p in points])
        print(f"{variant:>5}: {len(group)} stops, {length_m(raw) / 1000:.1f} km from OSRM, "
              f"{metres / 1000:.1f} km after cutting detours, {straight / 1000:.1f} km straight")

        features.append({
            "type": "Feature",
            "properties": {"kind": "route", "line": line, "variant": variant, "km": round(metres / 1000, 1)},
            "geometry": {"type": "LineString", "coordinates": path},
        })
        for _, s in group.iterrows():
            features.append({
                "type": "Feature",
                "properties": {"kind": "stop", "line": line, "variant": variant,
                               "number": int(s["n"]), "name": s["name"]},
                "geometry": {"type": "Point",
                             "coordinates": [round(s.geometry.x, 6), round(s.geometry.y, 6)]},
            })
        time.sleep(1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"type": "FeatureCollection", "features": features}), encoding="utf-8")
    print("saved", OUT)

if __name__ == "__main__":
    main()
