"""Fit two reject-aware classifiers. Select parameters using validation rows only."""
from refine_features import CACHE, LABELS, DATA
import numpy as np
import json, sys

def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-8)

def fit(crop):
    names=[crop+"base",crop+"extra"]
    rows=np.vstack([np.load(CACHE/(n+".npz"))["rows"] for n in names])
    labels=rows[:,2].astype(int)
    split=rows[:,3]
    def features(net):
        return np.vstack([np.load(CACHE/(n+"-"+net+".npy")) for n in names])
    d=features("dino")
    m=unit(features("mobile"))
    f=[unit(d[:,:384]),unit(d[:,384:]),m]
    base=np.where(np.isin(split,["train","val","test"]))[0]
    tr=np.flatnonzero(split=="train")
    val=np.flatnonzero(split=="val")
    extra=np.flatnonzero(split=="newtrain")
    newtest=np.flatnonzero(split=="newtest")
    # Exclude visually near-identical added rows across splits.
    extra=extra[(m[extra]@m[np.r_[base,newtest]].T).max(1)<.985]
    newtest=newtest[(m[newtest]@m[base].T).max(1)<.985]
    train=np.r_[tr,extra]
    assert set(labels[train])==set(range(6)) and not set(train)&set(val)
    best=None
    for mix in ((.4,.4,.2),(.25,.25,.5),(.7,.2,.1),(.1,.7,.2)):
        x=np.concatenate([a*np.float32(np.sqrt(b)) for a,b in zip(f,mix)],axis=1)
        ref=x[train]
        sim=x[val]@ref.T
        gram=ref@ref.T
        for power in [2,4]:
            for ridge in [.03,.2]:
                w=np.linalg.solve(gram**power+ridge*np.eye(len(train)),np.eye(6)[labels[train]]).astype(np.float32)
                logits=sim**power@w
                def norm(t):
                    z=np.exp((logits-logits.max(1,keepdims=True))/t)
                    return z/z.sum(1,keepdims=True)
                def loss(t):
                    return -np.log(norm(t)[np.arange(len(val)),labels[val]].clip(1e-9)).mean()
                temp=min(np.arange(.035,.301,.005),key=loss)
                p=norm(temp)
                correct=p.argmax(1)==labels[val]
                criterion=loss(temp)+.5*(1-correct.mean())
                if best is None or criterion<best[0]:
                    best=(criterion,dict(ref=ref,weights=w,temp=temp,power=power,mix=mix,classes=LABELS[crop]),float(correct.mean()),float(loss(temp)))
    _,params,accuracy,nll=best
    folder=CACHE/crop
    folder.mkdir(exist_ok=True)
    np.savez(folder/"head.npz",**params)
    for part,ids in [("added",extra),("external",newtest)]:
        (folder/(part+".json")).write_text(json.dumps(rows[ids].tolist()))
    metrics=dict(crop=crop,train=len(train),added=len(extra),val=len(val),validation_accuracy=accuracy,loss=nll,
                 temperature=float(params["temp"]),power=params["power"],mix=params["mix"],external=len(newtest))
    print(metrics,flush=True)
    (folder/"fit.json").write_text(json.dumps(metrics,indent=2))

if __name__=="__main__":
    for crop in sys.argv[1:]:
        fit(crop)
