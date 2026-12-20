"""Run from v2. Frozen ImageNet features and a regularized rice classifier.
Image splits are for prototype evaluation only, never production registration.
"""
from pathlib import Path
import hashlib, io, json, zipfile
import numpy as np
import onnx
import onnxruntime as ort
import pyarrow.parquet as pq
from PIL import Image, ImageOps

models = Path("data/models")
data = Path("data/ml")
classes = ["bacterial_leaf_blight", "brown_spot", "healthy", "leaf_blast",
           "leaf_scald", "narrow_brown_spot", "leaf_smut"]
rng = np.random.default_rng(2026)
model = onnx.load(models / "mobilenetv2-12.onnx")
# Retain the pooled visual features instead of ImageNet class predictions.
del model.graph.node[-1]
del model.graph.output[:]
model.graph.output.append(onnx.helper.make_tensor_value_info("472", onnx.TensorProto.FLOAT, [None,1280]))
opts = ort.SessionOptions()
opts.intra_op_num_threads = 2
session = ort.InferenceSession(model.SerializeToString(), opts, providers=["CPUExecutionProvider"])
rows = [(r["image"]["bytes"],r["label"],"BD") for r in pq.read_table(data / "rice-bd.parquet").to_pylist()]
with zipfile.ZipFile(data / "uci-rice.zip") as z:
    mapping = {"bacterial leaf blight":0,"brown spot":1,"leaf smut":6}
    for n in sorted(z.namelist()):
        if n.lower().endswith(".jpg"):
            rows.append((z.read(n),mapping[n.split("/")[0].lower()],"UCI"))
x, labels, origins, seen, files = [], [], [], set(), []
for i,(raw,label,origin) in enumerate(rows):
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    im.thumbnail((1600,1600))
    tiny = im.resize((224,224))
    key = hashlib.sha256(tiny.tobytes()).hexdigest()
    if key in seen:
        continue
    seen.add(key)
    a = np.asarray(tiny,dtype=np.float32)/255
    a = ((a-[.485,.456,.406])/[.229,.224,.225]).astype(np.float32)
    v = session.run(None,{"input":a.transpose(2,0,1)[None]})[0][0]
    x.append(v / np.linalg.norm(v))
    labels.append(label)
    origins.append(origin)
    files.append(i)
    if i%100==0: print(i,flush=True)
x = np.array(x)
y = np.array(labels)
source = np.array(origins)
train, val, test = [], [], []
for origin in ["BD","UCI"]:
    for c in range(len(classes)):
        ind = rng.permutation(np.where((source==origin)&(y==c))[0])
        n = len(ind)//5
        test.extend(ind[:n])
        val.extend(ind[n:n+n//2])
        train.extend(ind[n+n//2:])
# Exclude near-identical embeddings across partitions.
val = [i for i in val if (x[train]@x[i]).max()<.985]
test = [i for i in test if (x[train+val]@x[i]).max()<.985]
ref = x[train]
weights = np.linalg.solve((ref@ref.T)**2 + .08*np.eye(len(train)),np.eye(len(classes))[y[train]])
def predict(ids,t):
    sim = x[ids]@ref.T
    score = sim**2@weights
    p = np.exp((score-score.max(1,keepdims=True))/t)
    return p/p.sum(1,keepdims=True),sim.max(1)
def loss(t):
    p,_ = predict(val,t)
    return -np.log(p[np.arange(len(val)),y[val]]).mean()
temp = min(np.linspace(.03,.35,65),key=loss)
p,sim = predict(test,temp)
accepted = (p.max(1)>=.8)&(sim>=.55)
correct = p.argmax(1)==y[test]
print("temp",temp,"train/val/test",len(train),len(val),len(test),"overall",correct.sum(),"accepted",accepted.sum(),"right",correct[accepted].sum())
for c,name in enumerate(classes):
    mask = y[test]==c
    print(name,int(mask.sum()),int(correct[mask].sum()),int(accepted[mask].sum()),int((correct&accepted&mask).sum()))
np.savez(models/"rice-head.npz",ref=ref,weights=weights.astype(np.float32),temp=temp,classes=classes)
onnx.save(model,models/"rice-features.onnx")
(data/"rice-test.json").write_text(json.dumps([dict(index=files[j],actual=classes[y[j]],pred=classes[p[k].argmax()],score=float(p[k].max()),similarity=float(sim[k]),accepted=bool(accepted[k])) for k,j in enumerate(test)],indent=1))

