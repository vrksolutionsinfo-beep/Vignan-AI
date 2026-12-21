"""Fit a district-season categorical model to historical area shares.
Usage: python ml/train_ap_planner.py path/to/data.csv
Source and interpretation are in docs/PORTAL.md.
"""
import csv
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

SOURCE = "c9beeb902939a0f555da61405426a171e8c7529a575ecb64e4b52687cd42832d"
CROPS = {
    "Rice": "Rice", "Groundnut": "Groundnut", "Maize": "Maize",
    "Cotton(lint)": "Cotton", "Gram": "Bengal Gram", "Onion": "Onion",
    "Dry chillies": "Chilli", "Tomato": "Tomato",
}


def read_records(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCE:
        raise ValueError("Unexpected snapshot. Review schema and provenance before retraining.")
    groups = defaultdict(lambda: defaultdict(Counter))
    with path.open(encoding="utf8", newline="") as file:
        for row in csv.DictReader(file):
            season, crop = row["Season"].strip(), row["Crop"].strip()
            if row["State_Name"] != "Andhra Pradesh" or season not in ("Kharif", "Rabi"):
                continue
            if crop not in CROPS or float(row["Area"]) <= 0:
                continue
            district = row["District_Name"].title().replace("Visakhapatanam", "Visakhapatnam").replace("Spsr", "SPSR")
            year = int(row["Crop_Year"])
            group = groups[district, season][year]
            if CROPS[crop] in group:
                raise ValueError("Duplicate record")
            group[CROPS[crop]] = float(row["Area"])
    return groups


def fit(years, end):
    # Weighted maximum-likelihood estimate. Each year contributes a distribution,
    # so large-area years cannot overwhelm the smaller years.
    counts = Counter()
    for year, areas in years.items():
        if year > end:
            continue
        weight = 0.5 ** ((end - year) / 5)
        for crop, area in areas.items():
            counts[crop] += weight * area / sum(areas.values())
    return [(name, round(100 * n / sum(counts.values()), 1)) for name, n in counts.most_common(3)]


def train(path):
    groups = read_records(path)
    model = defaultdict(dict)
    hits = tests = baseline = 0
    for (district, season), years in sorted(groups.items()):
        ranks = fit(years, 2011)
        if not ranks:
            raise ValueError("Missing training data")
        for year, areas in years.items():
            if year >= 2012:
                actual = areas.most_common(1)[0][0]
                tests += 1
                hits += actual == ranks[0][0]
                baseline += actual == "Rice"
        model[district][season] = fit(years, 2014)
    if len(model) != 13 or tests != 78:
        raise ValueError("Unexpected coverage")
    print(f"2012-2014 top area crop: {hits}/{tests}, always rice: {baseline}/{tests}")
    out = Path(__file__).resolve().parents[1] / "frontend/src/app/ap-planner.json"
    out.write_text(json.dumps(model, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    train(Path(sys.argv[1]))

