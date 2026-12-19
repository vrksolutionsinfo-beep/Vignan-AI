import importlib.util
from pathlib import Path

spec = importlib.util.spec_from_file_location("prep", Path(__file__).resolve().parents[1] / "ml" / "prepare_dataset.py")
prep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prep)


def test_split_never_shares_a_group():
    rows = [{"group": f"farm{i % 10}", "label": "x", "file": str(i)} for i in range(100)]
    parts = prep.split_groups(rows)
    seen = {k: {r["group"] for r in v} for k, v in parts.items()}
    assert not (seen["train"] & seen["test"]) and not (seen["train"] & seen["val"]) and not (seen["val"] & seen["test"])
    assert sum(len(v) for v in parts.values()) == 100 and parts["test"]
