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


def test_split_excludes_other_crops_and_rejects_farm_leakage():
    import pytest
    split = {k: [{"crop":"Paddy","group":k}, {"crop":"tomato","group":k}]
             for k in ("train","val","test")}
    assert all(len(rows)==1 for rows in prep.crop_split(split,"వరి").values())
    split["test"][0]["group"]="train"
    with pytest.raises(ValueError, match="overlapping"):
        prep.crop_split(split,"rice")
