"""Fetch only public, pinned sources for the chilli and groundnut refinement."""
import requests
from fetch_field_crops import HERE, DATA, fetch
from pathlib import Path
import hashlib,json

MODEL = "https://huggingface.co/onnx-community/dinov2-small/resolve/8b1f705a3a7f6f062f6bdd21986c1583d3ef105d/onnx/model.onnx"
SHA = "f22797eabf810a75e41de68d378541ebea372122b25c4ce3ef25ff618250c20a"

if __name__=="__main__":
    DATA.mkdir(parents=True, exist_ok=True)
    sources=json.loads((HERE/"extra_sources.json").read_text())
    original=json.loads((HERE/"field_sources.json").read_text())
    for name in ["chilli0","nuts0","nuts1"]:
        fetch(name,original[name])
    for name,info in sources.items():
        fetch(name,info)
    dest=DATA/"dino.onnx"
    if not dest.exists():
        r=requests.get(MODEL, timeout=(20,240))
        r.raise_for_status()
        if hashlib.sha256(r.content).hexdigest()!=SHA:
            raise ValueError("Incorrect encoder checksum")
        dest.write_bytes(r.content)
    if hashlib.sha256(dest.read_bytes()).hexdigest()!=SHA:
        raise ValueError("Unexpected existing encoder")
    print("Verified DINOv2-S")
