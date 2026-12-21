"""Extract frozen MobileNet features from the pinned PlantVillage color release."""
import hashlib
import io
import json
from pathlib import Path

import numpy as np
import onnxruntime as ort
import pyarrow.parquet as pq
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/ml/pv"
SHARDS = [
    (402081654, "4e0a2bd97e4b405c251663fcb36edb7b7021a4227fdaf0935d06d3c2d0ec6c98"),
    (453035280, "bd11d930577c9fdb1def088ff87f24b39e81b688ed6dc0a2fa23ed7b1f89b078"),
]


def shard(i):
    combined = DATA / "combined.parquet"
    return combined if i == 1 and combined.exists() else DATA / f"{i}.parquet"


def verify():
    for i, (size, digest) in enumerate(SHARDS):
        with shard(i).open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                raise ValueError(f"Bad shard {i}")


def extract():
    verify()
    options = ort.SessionOptions()
    options.log_severity_level = 3
    options.intra_op_num_threads = 5
    net = ort.InferenceSession(str(ROOT / "backend/rice_pilot/rice-features.onnx"), options)
    mean = np.array([.485, .456, .406], dtype="f")
    std = np.array([.229, .224, .225], dtype="f")
    for i in range(len(SHARDS)):
        reader = pq.ParquetFile(shard(i))
        for j in range(reader.num_row_groups):
            dest = DATA / f"features-{i}-{j:04}.npz"
            if not dest.exists():
                vectors, meta = [], []
                for part in reader.iter_batches(batch_size=16, row_groups=[j]):
                    rgb = []
                    for row in part.to_pylist():
                        image = Image.open(io.BytesIO(row.pop("image")["bytes"])).convert("RGB")
                        row["digest"] = hashlib.sha256(image.tobytes()).hexdigest()
                        meta.append(row)
                        rgb.append(np.asarray(image.resize((224, 224), Image.Resampling.BICUBIC)))
                    x = (np.asarray(rgb, dtype="f") / 255 - mean) / std
                    vectors.append(net.run(None, {net.get_inputs()[0].name: x.transpose(0, 3, 1, 2)})[0])
                np.savez(dest, x=np.concatenate(vectors), meta=json.dumps(meta))
                print(dest.name, len(meta), flush=True)


if __name__ == "__main__":
    extract()

