"""One-year-ahead district yield backtests. All inputs are lagged ICRISAT yields."""
import csv
import hashlib
import json
from collections import defaultdict
from pathlib import Path
import sys
import numpy as np

SOURCE = "20f5e67301d2cdf5dc2a29493d4469e11fbf65052e232fa6b0ae39c6ebf4b011"
CROPS = {"Rice":"RICE", "Maize":"MAIZE", "Groundnut":"GROUNDNUT",
         "Bengal Gram":"CHICKPEA", "Cotton":"COTTON"}
DISTRICTS = {"S.P.S. Nellore":"SPSR Nellore", "Ananthapur":"Anantapur",
             "Kadapa YSR":"Kadapa"}
ROOT = Path(__file__).resolve().parents[1]


def records(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE:
        raise ValueError("Check source snapshot and units")
    series = defaultdict(dict)
    with path.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            for crop, name in CROPS.items():
                y = float(row[f"{name} YIELD (Kg per ha)"] or 0)
                area = float(row[f"{name} AREA (1000 ha)"] or 0)
                if not (area > 0 and np.isfinite(y) and y > 0):
                    continue
                key = (row["State Name"], row["Dist Code"], row["Dist Name"], crop)
                year = int(row["Year"])
                if year in series[key]:
                    raise ValueError("Duplicate district, crop and year")
                series[key][year] = y
    return series


def features(series, year):
    history = [series[y] for y in sorted(series) if y < year]
    if len(history) < 5 or year-1 not in series:
        return None
    return [history[-1], np.mean(history[-3:]), np.mean(history[-5:]),
            np.median(history), np.mean(history), np.std(history[-5:])]


def fit(x, y, penalty):
    means, scales = x.mean(axis=0), x.std(axis=0)
    scales[scales == 0] = 1
    z = (x-means)/scales
    beta = np.linalg.solve(z.T@z+penalty*np.eye(x.shape[1]), z.T@(y-y.mean()))/scales
    return np.r_[y.mean()-means@beta, beta]


def predict(x, weights):
    return np.maximum(0, weights[0]+x@weights[1:])


def scores(y, pred):
    return {"mae": round(float(np.mean(abs(y-pred))), 2),
            "rmse": round(float(np.sqrt(np.mean((y-pred)**2))), 2)}


def train(path):
    data = records(path)
    report, results = {}, defaultdict(dict)
    for crop in CROPS:
        rows = [(state, district, year, features(series, year), value)
                for (state, _, district, name), series in data.items() if name == crop
                for year, value in series.items() if features(series, year) is not None]
        x = np.array([r[3] for r in rows])
        y = np.array([r[4] for r in rows])
        year = np.array([r[2] for r in rows])
        ap = np.array([r[0] == "Andhra Pradesh" for r in rows])
        train, val, test = year <= 2011, (year >= 2012) & (year <= 2014), year >= 2015
        candidates = {}
        for penalty in [1, 10, 100, 1000]:
            pred = predict(x[val], fit(x[train], y[train], penalty))
            candidates[penalty] = scores(y[val], pred)["mae"]
        penalty = min(candidates, key=candidates.get)
        weights = fit(x[~test], y[~test], penalty)
        pred = predict(x, weights)
        stats = {"training":int(sum(train)), "validation":int(sum(val)),
                 "validation_mae":candidates, "penalty":penalty,
                 "weights":weights.tolist()}
        for label, mask in [("national", test), ("ap", test & ap)]:
            stats[label] = {"n":int(sum(mask)), "ridge":scores(y[mask],pred[mask]),
                            "median":scores(y[mask],x[mask,3]),
                            "previous":scores(y[mask],x[mask,0])}
        report[crop] = stats
        print(crop, stats["ap"])
        for i in np.flatnonzero(test & ap):
            district = DISTRICTS.get(rows[i][1],rows[i][1])
            results[district].setdefault(crop, {})[int(year[i])] = {
                "estimate":round(float(x[i,0] if crop == "Bengal Gram" else pred[i])),
                "actual":round(float(y[i]))}
    for file, obj in [(ROOT/"ml/district-yield.json", report),
                      (ROOT/"frontend/src/app/ap-yield.json", results)]:
        file.write_text(json.dumps(obj,indent=2,allow_nan=False)+"\n",encoding="utf8")


if __name__ == "__main__":
    train(Path(sys.argv[1]))

