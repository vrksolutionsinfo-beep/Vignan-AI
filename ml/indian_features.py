"""Local field pilot. Keep photos in ignored storage and preserve original row identifiers."""
from pathlib import Path
import hashlib
import io
import json
import sys
import zipfile

import numpy as np
import onnxruntime as ort
import pyarrow.parquet as pq
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/ml/india"
MODELS = ROOT / "backend/rice_pilot"
GRAM = "blackgram_plant_leaf_disease_classification0.parquet"
GRAM_SHA = "67a0d308318acfe3786ecfd32bf48e9d265cc6bea18e641ad4286dfd8395559d"


def records(crop):
    if crop == "Blackgram":
        path = DATA / GRAM
        with path.open("rb") as f:
            assert hashlib.file_digest(f, "sha256").hexdigest() == GRAM_SHA
        labels = ["anthracnose", "healthy", "leaf_crinkle", "powdery_mildew", "yellow_mosaic"]
        for batch in pq.ParquetFile(path).iter_batches(32):
            for row in batch.to_pylist():
                yield labels[row["label"]], row["image"]["bytes"]
    elif crop == "Sugarcane":
        with zipfile.ZipFile(DATA / "sugarcane.zip") as archive:
            labels = {"healthy": "healthy", "redrot": "red_rot", "mosaic": "mosaic",
                      "rust": "rust", "yellow": "yellow_leaf"}
            for name in archive.namelist():
                if name.lower().endswith((".jpg", ".jpeg", ".png")):
                    yield labels[name.split("/")[0].lower()], archive.read(name)
    else:
        raise ValueError(crop)


def norm(x):
    return x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-8)


def extract(crop):
    options = ort.SessionOptions()
    options.intra_op_num_threads = 5
    options.log_severity_level = 3
    nets = [ort.InferenceSession(str(MODELS / file), options)
            for file in ("rice-features.onnx", "dino-small.onnx")]
    mean = np.array([.485, .456, .406], dtype="f")
    std = np.array([.229, .224, .225], dtype="f")
    metadata, features, batch = [], [], []

    def run():
        x = ((np.asarray(batch, dtype="f") / 255 - mean) / std).transpose(0, 3, 1, 2)
        mobile, dino = [net.run(None, {net.get_inputs()[0].name: x})[0] for net in nets]
        features.append(norm(np.concatenate([norm(dino[:, 0]), norm(dino[:, 1:].mean(1)), norm(mobile)], axis=1)))
        batch.clear()

    for i, (label, raw) in enumerate(records(crop)):
        image = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
        digest = hashlib.sha256(image.tobytes()).hexdigest()
        metadata.append({"crop":crop, "label":label, "row":i, "sha":digest})
        batch.append(np.asarray(image.resize((224,224), Image.Resampling.BICUBIC)))
        if len(batch) == 4:
            run()
            if len(metadata) % 200 == 0:
                print(crop, len(metadata), flush=True)
    if batch:
        run()
    np.savez(DATA / f"{crop}.npz", x=np.concatenate(features), meta=json.dumps(metadata))


if __name__ == "__main__":
    extract(sys.argv[1])

