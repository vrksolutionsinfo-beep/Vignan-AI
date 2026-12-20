"""Extract aligned features for the unchanged splits and additional public photos."""
import hashlib, io, json, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageOps
import pyarrow.parquet as pq
import onnxruntime as ort
from train_field_crops import DATA, OUT, ROOT, LABELS, FILES

CACHE=DATA/"refine"
CACHE.mkdir(exist_ok=True)
DINO_SHA="f22797eabf810a75e41de68d378541ebea372122b25c4ce3ef25ff618250c20a"
SOURCES={**json.loads((ROOT/"ml/field_sources.json").read_text()),
         **json.loads((ROOT/"ml/extra_sources.json").read_text())}

def verify(path,sha):
    with path.open("rb") as f:
        if hashlib.file_digest(f,"sha256").hexdigest()!=sha:
            raise ValueError(path)

def prepare(crop, extra):
    path=CACHE/(crop+("extra" if extra else "base")+".npz")
    if path.exists(): return
    rng=np.random.default_rng(730)
    selected={}
    for split in ("train","val","test"):
        for row in json.loads((DATA/crop/(split+".json")).read_text()):
            selected[row["file"],row["row"]]=(LABELS[crop].index(row["actual"]),split)
    files=FILES[crop]
    if extra: files=[n for n in SOURCES if n.startswith("pepper" if crop=="Chilli" else "sasmal")]
    picks=[]
    seen=set()
    for name in files:
        f=DATA/(name+".parquet")
        while not f.exists(): time.sleep(3)
        verify(f,SOURCES[name]["sha256"])
        meta=pq.read_table(f,columns=["label"]+(["source_photo"] if name.startswith("pepper") else [])).to_pylist()
        for i in rng.permutation(len(meta)):
            row=meta[i]
            if not extra:
                if (name,i) in selected:
                    label,split=selected[name,i]
                    picks.append((name,int(i),label,split))
                continue
            if "source_photo" in row:
                if row["source_photo"] in seen: continue
                seen.add(row["source_photo"])
                label=[1,5,5][row["label"]]
            else:
                label=[5,1,None,5,4][row["label"]]
                if label is None:continue
            picks.append((name,int(i),label,"external"))
    if extra:
        # One cutout per source photo for peppers. Class 5 is reject-only.
        picks=[p for label in [1,4,5] for p in
               [picks[j] for j in rng.permutation(len(picks)) if picks[j][2]==label][:160]]
        picks=[(*p[:3],"newtest" if i%5==0 else "newtrain") for i,p in enumerate(picks)]
    else: assert len(picks)==len(selected)
    lookup={(p[0],p[1]):k for k,p in enumerate(picks)}
    pics=np.empty((len(picks),224,224,3),np.uint8)
    count=0
    for name in files:
        start=0
        for batch in pq.ParquetFile(DATA/(name+".parquet")).iter_batches(24,columns=["image"]):
            for i,arr in enumerate(batch.column(0)):
                idx=lookup.get((name,start+i))
                if idx is None:continue
                im=Image.open(io.BytesIO(arr.as_py()["bytes"]))
                im=ImageOps.exif_transpose(im).convert("RGB")
                im.thumbnail((1600,1600))
                pics[idx]=im.resize((224,224))
                count+=1
            start+=len(batch)
    assert count==len(picks)
    np.savez(path,pics=pics,rows=np.array(picks))
    print(path,len(picks),flush=True)

def encode(name,net):
    src=CACHE/(name+".npz")
    dest=CACHE/(name+"-"+net+".npy")
    if dest.exists():return
    model=DATA/"dino.onnx" if net=="dino" else OUT/"rice-features.onnx"
    if net=="dino":verify(model,DINO_SHA)
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=3
    s=ort.InferenceSession(str(model),opts,providers=["CPUExecutionProvider"])
    pics=np.load(src)["pics"]
    result=[]
    begin=time.time()
    for i in range(0,len(pics),6):
        a=pics[i:i+6].astype(np.float32)/255
        x=((a-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32)
        z=s.run(None,{s.get_inputs()[0].name:x.transpose(0,3,1,2)})[0]
        if net=="dino":
            if z.ndim==3:z=np.concatenate([z[:,0],z[:,1:].mean(1)],axis=1)
        result.extend(z)
        if i%300==0:print(name,net,i,z.shape,round(time.time()-begin,1),flush=True)
    np.save(dest,np.array(result))
    print(dest,len(result),round(time.time()-begin,1),flush=True)

if __name__=="__main__":
    import sys
    for name in sys.argv[2:]:
        if sys.argv[1]=="prepare":
            prepare(name.removesuffix("base").removesuffix("extra"),name.endswith("extra"))
        else: encode(name,sys.argv[1])
