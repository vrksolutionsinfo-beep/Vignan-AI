"""Measure a model on the held-out test split. Prints exactly what the admin form needs."""
import argparse, json, math
from pathlib import Path
from prepare_dataset import crop_split


def ece(conf, correct, bins=10):
    total, err = len(conf), 0.0
    for b in range(bins):
        lo, hi = b / bins, (b + 1) / bins
        pick = [i for i, c in enumerate(conf) if lo < c <= hi or (b == 0 and c == 0)]
        if pick:
            err += len(pick) / total * abs(sum(correct[i] for i in pick) / len(pick) - sum(conf[i] for i in pick) / len(pick))
    return err


def main():
    import numpy as np, onnxruntime as ort
    from PIL import Image

    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("model")
    ap.add_argument("--temperature", type=float, default=1.0)
    a = ap.parse_args()
    meta = json.load(open(a.model + ".json"))
    classes, size = meta["classes"], meta["size"]
    if not 0 < a.temperature <= 10:
        ap.error("temperature must be in (0, 10]")
    test = crop_split(json.load(open(Path(a.data) / "split.json")), meta["crop"])["test"]
    s = ort.InferenceSession(a.model, providers=["CPUExecutionProvider"])
    mean, std = np.array([0.485, 0.456, 0.406], "float32"), np.array([0.229, 0.224, 0.225], "float32")
    conf, correct, per, seen = [], [], {c: [0, 0] for c in classes}, {c: 0 for c in classes}
    for r in test:
        x = (np.asarray(Image.open(r["file"]).convert("RGB").resize((size, size)), "float32") / 255 - mean) / std
        out = s.run(None, {"x": x.transpose(2, 0, 1)[None].astype("float32")})[0][0] / a.temperature
        p = np.exp(out - out.max()); p /= p.sum()
        top = int(p.argmax())
        ok = classes[top] == r["label"]
        conf.append(float(p[top])); correct.append(int(ok))
        seen[r["label"]] += 1; per[r["label"]][0] += ok; per[r["label"]][1] += 1
    print(json.dumps({"top1": round(sum(correct) / max(len(correct), 1), 4), "ece": round(ece(conf, correct), 4),
                      "recall": {c: round(v[0] / v[1], 3) for c, v in per.items() if v[1]}, "test_counts": {c: n for c, n in seen.items() if n}, "temperature": a.temperature}, indent=1))


if __name__ == "__main__":
    main()
