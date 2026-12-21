"""Train a 38-class local head, with independent leaf groups for calibration and testing."""
import json
from collections import defaultdict

import numpy as np
import pyarrow.parquet as pq
from sklearn.neural_network import MLPClassifier
from threadpoolctl import threadpool_limits

from extract_village import DATA, ROOT, verify, shard


def partition(rows):
    # Split by leaf after dropping identical decoded photos, including re-encodings.
    keep = {}
    groups = defaultdict(lambda: defaultdict(list))
    for i, r in enumerate(rows):
        digest = r["digest"]
        if digest in keep:
            continue
        keep[digest] = i
        groups[r["class_label"]][r["leaf_id"]].append(i)
    rng = np.random.default_rng(731)
    split = np.full(len(rows), -1)
    for label in sorted(groups):
        leaves = list(groups[label].values())
        rng.shuffle(leaves)
        n = sum(map(len, leaves))
        count = 0
        for leaf in leaves:
            split[leaf] = 2 if count < .045*n else 1 if count < .06*n else 0
            count += len(leaf)
    assert (split == 0).sum() >= 50_000
    return split


def probabilities(logits, temperature):
    exp = np.exp((logits - logits.max(axis=1, keepdims=True)) / temperature)
    return exp / exp.sum(axis=1, keepdims=True)


def demos(rows, split):
    # Keep the test photos local for replaying the app's actual JPEG preprocessing.
    offset = 0
    out = DATA / "test"
    out.mkdir(exist_ok=True)
    for i in range(2):
        for batch in pq.ParquetFile(shard(i)).iter_batches(256):
            for row in batch.to_pylist():
                if split[offset] == 2:
                    assert row["leaf_id"] == rows[offset]["leaf_id"]
                    (out / f"{offset}.jpg").write_bytes(row["image"]["bytes"])
                offset += 1
    (DATA / "test.json").write_text(json.dumps({
        str(i): rows[i]["class_label"] for i in np.flatnonzero(split == 2)
    }))


def fit_until_plateau(x, y, train_ids, validation, classes):
    # Select by validation cross-entropy, never by the reporting/test set.
    net = MLPClassifier(hidden_layer_sizes=(192,), alpha=.001, batch_size=512,
                        learning_rate_init=.002, random_state=731, shuffle=False)
    rng = np.random.default_rng(731)
    losses = []
    best = float("inf")
    for epoch in range(1, 151):
        order = rng.permutation(train_ids)
        net.partial_fit(x[order] * 10, y[order], classes=classes)
        prob = net.predict_proba(x[validation] * 10)
        loss = float(-np.log(np.maximum(1e-15, prob[np.arange(len(validation)), y[validation]])).mean())
        losses.append(loss)
        print(epoch, round(loss, 6), flush=True)
        if loss < best - .001:
            best, saved = loss, epoch
            weights = [a.copy() for a in (*net.coefs_, *net.intercepts_)]
        elif epoch - saved >= 8:
            return weights, dict(best_epoch=saved, stopped_epoch=epoch,
                                 patience=8, min_delta=.001, validation_nll=losses)
    raise RuntimeError("No plateau reached. Preserve the previous model.")


def train():
    verify()
    features, rows = [], []
    paths = [DATA / f"features-{i}-{j:04}.npz" for i in range(2)
             for j in range(pq.ParquetFile(shard(i)).num_row_groups)]
    for path in paths:
        with np.load(path) as part:
            features.append(part["x"])
            rows.extend(json.loads(str(part["meta"])))
    assert len(rows) == 54304
    x = np.concatenate(features)
    del features
    x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-8)
    names, y = np.unique([r["class_label"] for r in rows], return_inverse=True)
    assert len(names) == 38
    split = partition(rows)
    train_ids, cal, test = [np.flatnonzero(split == j) for j in range(3)]
    print("train/cal/test", len(train_ids), len(cal), len(test), flush=True)
    # Keep calibration leaf groups separate from the early-stopping groups.
    rng = np.random.default_rng(164)
    ids = sorted(set(rows[i]["leaf_id"] for i in cal))
    rng.shuffle(ids)
    chosen = set(ids[:len(ids)//2])
    is_stop = np.array([rows[i]["leaf_id"] in chosen for i in cal])
    val, cal = cal[is_stop], cal[~is_stop]
    with threadpool_limits(limits=4):
        (w1, w2, b1, b2), convergence = fit_until_plateau(x, y, train_ids, val, np.arange(len(names)))
        w1 = w1 * 10
        logits = np.maximum(x @ w1 + b1, 0) @ w2 + b2
    def loss(t):
        p = probabilities(logits[cal], t)
        return -np.log(np.maximum(1e-15, p[np.arange(len(cal)), y[cal]])).mean()
    temperature = min([i/20 for i in range(10, 61)], key=loss)
    p = probabilities(logits[test], temperature)
    pred, truth = p.argmax(1), y[test]
    accepted = p.max(1) >= .90
    report = dict(train=len(train_ids), validation=len(val), convergence=convergence, calibration=len(cal), test=len(test),
                  duplicate_images=int((split < 0).sum()),
                  ungrouped=sum(not r["leaf_grouped"] for r in rows),
                  correct=int((pred == truth).sum()), accepted=int(accepted.sum()),
                  accepted_correct=int(((pred == truth) & accepted).sum()), temperature=temperature)
    print({k:v for k,v in report.items() if k!="convergence"})
    report["classes"] = {
        name: dict(test=int((truth == j).sum()), correct=int(((truth == j) & (pred == j)).sum()),
                   accepted=int(((pred == j) & accepted).sum()),
                   accepted_correct=int(((pred == j) & (truth == j) & accepted).sum()))
        for j, name in enumerate(names)
    }
    (ROOT / "ml/village-results.json").write_text(json.dumps(report, indent=2)+"\n")
    # Store as float32, input-major, in the same model directory as the frozen encoder.
    target = ROOT / "backend/rice_pilot/village.npz"
    np.savez_compressed(target, w1=w1, b1=b1, w2=w2, b2=b2)
    (ROOT / "frontend/server/village-labels.json").write_text(json.dumps(
        {"classes": names.tolist(), "temperature": temperature}, indent=2)+"\n")
    demos(rows, split)


if __name__ == "__main__":
    train()

