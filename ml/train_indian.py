"""Train the India field photo head. Reserve near duplicates as groups."""
import json
import hashlib
from collections import Counter
import numpy as np
from scipy.sparse.csgraph import connected_components
from threadpoolctl import threadpool_limits

from indian_features import DATA, MODELS, ROOT, records
from train_village import fit_until_plateau, probabilities


def split_groups(x, rows):
    # Connected components prevent chains of near duplicates crossing splits.
    _, group = connected_components(x @ x.T >= .975, directed=False)
    rng = np.random.default_rng(124)
    split = np.full(len(rows), -1)
    groups = np.unique(group)
    rng.shuffle(groups)
    counts = Counter()
    totals = Counter(r["class"] for r in rows)
    for key in groups:
        ids = np.flatnonzero(group == key)
        label = rows[ids[0]]["class"]
        fraction = counts[label] / totals[label]
        split[ids] = 3 if fraction < .18 else 2 if fraction < .27 else 1 if fraction < .36 else 0
        counts.update(rows[i]["class"] for i in ids)
    assert (split >= 0).all()
    return split


def train():
    rows, vectors, seen = [], [], set()
    for crop in ("Blackgram", "Sugarcane"):
        with np.load(DATA / f"{crop}.npz") as batch:
            for r, v in zip(json.loads(str(batch["meta"])), batch["x"], strict=True):
                if r["sha"] in seen:
                    continue
                seen.add(r["sha"])
                r["class"] = crop + "___" + r["label"]
                rows.append(r)
                vectors.append(v)
    x = np.array(vectors)
    names, y = np.unique([r["class"] for r in rows], return_inverse=True)
    assert len(names) == 10
    with threadpool_limits(limits=4):
        split = split_groups(x, rows)
        train_ids, val, cal, test = [np.flatnonzero(split == i) for i in range(4)]
        assert all(len(set(y[ids])) == len(names) for ids in (train_ids, val, cal, test))
        (w1, w2, b1, b2), history = fit_until_plateau(x, y, train_ids, val, np.arange(len(names)))
        w1 *= 10
        logits = np.maximum(x @ w1 + b1, 0) @ w2 + b2

    def loss(t):
        p = probabilities(logits[cal], t)
        return -np.log(np.maximum(p[np.arange(len(cal)), y[cal]], 1e-15)).mean()
    temp = min([i / 20 for i in range(10, 61)], key=loss)
    p = probabilities(logits[test], temp)
    hits = p.argmax(1) == y[test]
    report = dict(train=len(train_ids), validation=len(val), calibration=len(cal),
                  test=len(test), correct=int(hits.sum()), convergence=history,
                  temperature=temp, classes={})
    for j, label in enumerate(names):
        actual = y[test] == j
        report["classes"][label] = dict(train=int((y[train_ids]==j).sum()),
            test=int(actual.sum()), correct=int(hits[actual].sum()))
    print(report)
    manifest = {}
    for crop in ("Blackgram", "Sugarcane"):
        held = {rows[i]["row"]:rows[i]["label"] for i in test if rows[i]["crop"]==crop}
        for i, (label, raw) in enumerate(records(crop)):
            if i in held:
                assert held[i] == label
                file = f"{crop}-{i}.jpg"
                (DATA / file).write_bytes(raw)
                manifest[file] = [crop, label]
    assert len(manifest) == len(test)
    (DATA / "test.json").write_text(json.dumps(manifest))
    with (DATA / "sugarcane.zip").open("rb") as archive:
        report["archive_sha256"] = hashlib.file_digest(archive,"sha256").hexdigest()
    (ROOT / "ml/indian-results.json").write_text(json.dumps(report,indent=2)+"\n")
    np.savez_compressed(MODELS / "indian.npz",w1=w1,b1=b1,w2=w2,b2=b2)
    (ROOT / "frontend/server/indian-labels.json").write_text(json.dumps(
        {"classes":names.tolist(),"temperature":temp},indent=2)+"\n")


if __name__ == "__main__":
    train()
