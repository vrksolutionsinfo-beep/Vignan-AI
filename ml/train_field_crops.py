"""Build local pilot heads from checksum-verified original images. Run from v2."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import time
import numpy as np
import onnxruntime as ort
import pyarrow.parquet as pq
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/ml"
OUT = ROOT / "backend/rice_pilot"
LABELS = {
    "Chilli": ["cercospora","healthy","mites_thrips","nutrient_stress","powdery_mildew"],
    "Cotton": ["alternaria","bacterial_blight","fusarium_wilt","healthy","verticillium_wilt"],
    "Groundnut": ["early_leaf_spot","healthy","late_leaf_spot","nutrient_stress","rust"],
    "Maize": ["gray_leaf_spot","common_rust","northern_leaf_blight","healthy"],
    "Tomato": ["bacterial_spot","early_blight","late_blight","leaf_mold","septoria","spider_mites",
               "target_spot","yellow_leaf_curl","mosaic","healthy"],
}
FILES = {"Chilli":["chilli0"],"Cotton":["cotton0"],"Groundnut":["nuts0","nuts1"],
         "Maize":["trainpv0","trainpv1","pv0"],"Tomato":["trainpv0","trainpv1","pv0"]}
OFFSET = {"Maize":7,"Tomato":28}


def load_images(crop, rng):
    """Sample by class before decoding. Keep publisher test rows separate."""
    result = []
    for name in FILES[crop]:
        path = DATA / (name+".parquet")
        labels = np.asarray(pq.read_table(path,columns=["label"])["label"])-OFFSET.get(crop,0)
        selected = set()
        for c in range(len(LABELS[crop])):
            indices = np.flatnonzero(labels==c)
            cap = 70 if name=="pv0" else 155 if name.startswith("trainpv") else 260
            selected.update(rng.permutation(indices)[:cap])
        start=0
        for batch in pq.ParquetFile(path).iter_batches(128,columns=["image"]):
            for i in range(start,start+len(batch)):
                if i in selected:
                    raw=batch.column(0)[i-start].as_py()["bytes"]
                    result.append((name,i,int(labels[i]),raw))
            start+=len(batch)
    return result


def extract(session,rows):
    images, kept, seen, vectors = [], [], set(), []
    def encode():
        a=np.stack(images).astype(np.float32)/255
        a=((a-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32)
        z=session.run(None,{"input":a.transpose(0,3,1,2)})[0]
        vectors.extend(z/np.maximum(np.linalg.norm(z,axis=1,keepdims=True),1e-8))
        images.clear()
    for row in rows:
        im=ImageOps.exif_transpose(Image.open(io.BytesIO(row[-1]))).convert("RGB")
        im.thumbnail((1600,1600))
        tiny=im.resize((224,224))
        digest=hashlib.sha256(tiny.tobytes()).digest()
        if digest in seen:
            continue
        seen.add(digest)
        kept.append(row)
        images.append(np.asarray(tiny))
        if len(images)==12:
            encode()
    if images:
        encode()
    return np.array(vectors),kept


def train(crop, session):
    rng=np.random.default_rng(2026)
    classes=LABELS[crop]
    rows=load_images(crop,rng)
    print(crop,"sample",len(rows),flush=True)
    x,rows=extract(session,rows)
    labels=np.array([r[2] for r in rows])
    supplied=np.array([r[0]=="pv0" for r in rows])
    train,val,test=[],[],[]
    for c in range(len(classes)):
        ind=rng.permutation(np.where((labels==c)&~supplied)[0])
        if crop in OFFSET:
            test.extend(np.where((labels==c)&supplied)[0])
        else:
            cut=len(ind)//5
            test.extend(ind[:cut])
            ind=ind[cut:]
        split=len(ind)//6
        val.extend(ind[:split])
        train.extend(ind[split:])
    val=np.asarray(val)[(x[val]@x[train].T).max(1)<.985].tolist()
    test=np.asarray(test)[(x[test]@x[train+val].T).max(1)<.985].tolist()
    for partition in [train,val,test]:
        if len(set(labels[partition]))!=len(classes):
            raise ValueError(f"{crop}: missing classes {np.bincount(labels[partition])}")
    ref=x[train]
    weights=np.linalg.solve((ref@ref.T)**2+.08*np.eye(len(train)),
                            np.eye(len(classes))[labels[train]]).astype(np.float32)
    def scores(ids):
        sim=x[ids]@ref.T
        return sim**2@weights,sim.max(1)
    def normalize(logits,t):
        p=np.exp((logits-logits.max(1,keepdims=True))/t)
        return p/p.sum(1,keepdims=True)
    vs,_=scores(val)
    def loss(t):
        return -np.log(normalize(vs,t)[np.arange(len(val)),labels[val]].clip(1e-10)).mean()
    temp=min(np.linspace(.03,.35,65),key=loss)
    ts,sim=scores(test)
    p=normalize(ts,temp)
    accepted=(p.max(1)>=.80)&(sim>=.55)
    correct=p.argmax(1)==labels[test]
    metrics=dict(crop=crop,train=len(train),val=len(val),test=len(test),
                 top1=int(correct.sum()),accepted=int(accepted.sum()),
                 correct=int((accepted&correct).sum()),temperature=float(temp))
    print(metrics,flush=True)
    dest=DATA/crop
    dest.mkdir(exist_ok=True)
    for k,i in enumerate(test):
        (dest/f"{k}.jpg").write_bytes(rows[i][-1])
    for key,ids in [("train",train),("val",val),("test",test)]:
        (dest/(key+".json")).write_text(json.dumps([dict(file=rows[i][0],row=rows[i][1],
                    actual=classes[labels[i]]) for i in ids],indent=1))
    (dest/"metrics.json").write_text(json.dumps(metrics,indent=1))
    np.savez(OUT/(crop.lower()+"-head.npz"),ref=ref,weights=weights,temp=temp,classes=classes)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("crops",nargs="+",choices=list(LABELS))
    parser.add_argument("--wait",action="store_true")
    args=parser.parse_args()
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=2
    opts.log_severity_level=3
    session=ort.InferenceSession(str(OUT/"rice-features.onnx"),opts,providers=["CPUExecutionProvider"])
    until=time.monotonic()+1800
    expected=json.loads((ROOT/"ml/field_sources.json").read_text())
    pending=args.crops.copy()
    while pending:
        for crop in pending.copy():
            paths=[DATA/(f+".parquet") for f in FILES[crop]]
            if any(not f.exists() or f.stat().st_size!=expected[f.stem]["size"] for f in paths):
                if args.wait and time.monotonic()<until:
                    continue
                raise ValueError(f"{crop}: missing or incomplete downloads")
            for f in paths:
                with f.open("rb") as stream:
                    if hashlib.file_digest(stream,"sha256").hexdigest()!=expected[f.stem]["sha256"]:
                        raise ValueError(f"Checksum mismatch: {f}")
            train(crop,session)
            pending.remove(crop)
        if pending:
            time.sleep(5)

