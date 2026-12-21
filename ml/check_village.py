"""Audit the exported weights and reproduce held-out counts without fitting."""
import json
import numpy as np

from extract_village import DATA, ROOT, verify
from train_village import partition, probabilities


def check():
    verify()
    model = json.loads((ROOT / "frontend/server/village-labels.json").read_text())
    expected = json.loads((ROOT / "ml/village-results.json").read_text())
    with np.load(ROOT / "backend/rice_pilot/village.npz") as head:
        w1, b1, w2, b2 = (head[k] for k in ("w1", "b1", "w2", "b2"))
    rows, output = [], []
    for path in sorted(DATA.glob("features-*.npz")):
        with np.load(path) as batch:
            rows.extend(json.loads(str(batch["meta"])))
            x = batch["x"]
        x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-8)
        output.append(probabilities(np.maximum(x @ w1 + b1, 0) @ w2 + b2, model["temperature"]))
    split = partition(rows)
    assert len(rows) == 54304
    assert sum(split == 0) == expected["train"] >= 50000
    for key in ("digest", "leaf_id"):
        sets = [{r[key] for r, k in zip(rows, split) if k == j} for j in range(3)]
        assert sum(map(len, sets)) == len(set.union(*sets))
    p = np.concatenate(output)
    hits = np.array(model["classes"])[p.argmax(1)] == [r["class_label"] for r in rows]
    test = split == 2
    assert test.sum() == expected["test"]
    assert hits[test].sum() == expected["correct"]
    assert hits[test & (p.max(1) >= .90)].sum() == expected["accepted_correct"]
    grouped = test & np.array([r["leaf_grouped"] for r in rows])
    print(f"Reported leaf group present: {hits[grouped].sum()}/{grouped.sum()}")
    print(f"Ungrouped: {hits[test & ~grouped].sum()}/{(test & ~grouped).sum()}")


if __name__ == "__main__":
    check()

