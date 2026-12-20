"""Download pinned public inputs. Existing verified files are reused."""
import hashlib
import json
from pathlib import Path
import requests

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data/ml"


def fetch(name, source):
    url = source["url"]
    if not url.startswith("https://huggingface.co/datasets/") or not name.isalnum():
        raise ValueError("Unexpected dataset URL or filename")
    dest = DATA / f"{name}.parquet"
    if dest.exists():
        with dest.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() == source["sha256"]:
                print("Verified", name)
                return
        raise ValueError(f"Checksum mismatch at {dest}. Preserve or move the file before retrying.")
    temp = dest.with_suffix(".partial")
    digest = hashlib.sha256()
    with requests.get(url, stream=True, timeout=(20, 210)) as r:
        r.raise_for_status()
        with temp.open("wb") as stream:
            for part in r.iter_content(262144):
                digest.update(part)
                stream.write(part)
    if digest.hexdigest() != source["sha256"] or temp.stat().st_size != source["size"]:
        raise ValueError(f"Incomplete or unexpected download for {name}")
    temp.rename(dest)
    print("Downloaded", name)


if __name__ == "__main__":
    DATA.mkdir(parents=True, exist_ok=True)
    for name, source in json.loads((HERE / "field_sources.json").read_text()).items():
        fetch(name, source)

