"""Split a manifest by group so one farm never appears in both train and test."""
import argparse, csv, hashlib, json, random
from collections import defaultdict
from pathlib import Path


def split_groups(rows, seed=7, test=0.2, val=0.1):
    by_group = defaultdict(list)
    for r in rows:
        by_group[r["group"]].append(r)
    groups = sorted(by_group)
    random.Random(seed).shuffle(groups)
    n = len(groups)
    cut_test, cut_val = max(1, int(n * test)), max(1, int(n * val))
    parts = {"test": groups[:cut_test], "val": groups[cut_test:cut_test + cut_val], "train": groups[cut_test + cut_val:]}
    return {k: [r for g in v for r in by_group[g]] for k, v in parts.items()}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("manifest")
    ap.add_argument("--out", required=True)
    ap.add_argument("--root", default="data/artifacts")
    a = ap.parse_args()
    seen, rows = set(), []
    for r in csv.DictReader(open(a.manifest)):
        p = Path(a.root) / r["path"]
        if not p.is_file():
            continue
        digest = hashlib.sha1(p.read_bytes()).hexdigest()
        if digest in seen:
            continue
        seen.add(digest)
        rows.append({**r, "file": str(p)})
    parts = split_groups(rows)
    Path(a.out).mkdir(parents=True, exist_ok=True)
    json.dump(parts, open(Path(a.out) / "split.json", "w"), indent=1)
    print({k: len(v) for k, v in parts.items()})


if __name__ == "__main__":
    main()
