"""Fit candidates using fixed splits. Test labels never enter model selection."""
from refine_heads import unit, np, CACHE, LABELS, json
import sys


def fit(crop):
    names=[crop+"base",crop+"extra"]
    mirror=crop=="Chilli"
    if not mirror:
        names.append(crop+"more")
    rows=np.vstack([np.load(CACHE/(n+".npz"))["rows"] for n in names])
    y=rows[:,2].astype(int)
    train=np.flatnonzero(rows[:,3]=="train")
    val=np.flatnonzero(rows[:,3]=="val")
    original=np.flatnonzero(np.isin(rows[:,3],["train","val","test"]))
    external=np.flatnonzero(rows[:,3]=="newtest")
    added=np.flatnonzero(np.isin(rows[:,3],["newtrain","more"]))
    def features(net,suffix=""):
        return np.vstack([np.load(CACHE/(n+suffix+"-"+net+".npy")) for n in names])
    m=unit(features("mobile"))
    d=features("dino")
    added=added[(m[added]@m[np.r_[original,external]].T).max(1)<.985]
    # Exclude duplicates within the extended set as well.
    added=added[np.tril(m[added]@m[added].T,-1).max(1)<.985]
    train=np.r_[train,added]
    assert len(set(train)&set(np.r_[val,external,np.flatnonzero(rows[:,3]=="test")]))==0
    if mirror:
        d=(d+features("dino","mirror"))*.5
        m=unit(m+unit(features("mobile","mirror")))
    parts=[unit(d[:,:384]),unit(d[:,384:]),m]
    best=None
    combos=[(.4,.4,.2),(.65,.25,.1),(.2,.65,.15),(.25,.25,.5)]
    for mix in combos:
        x=np.hstack([np.float32(np.sqrt(w))*f for w,f in zip(mix,parts)])
        ref=x[train]
        gram=ref@ref.T
        sv=x[val]@ref.T
        for power in ([2,4] if mirror else [2]):
            for ridge in [.03,.18]:
                W=np.linalg.solve(gram**power+np.float32(ridge)*np.eye(len(train),dtype="f"),np.eye(6,dtype="f")[y[train]])
                logits=sv**power@W
                def scores(t):
                    z=np.exp((logits-logits.max(1,keepdims=True))/t)
                    return z/z.sum(1,keepdims=True)
                def loss(t):
                    return -np.log(scores(t)[np.arange(len(val)),y[val]].clip(1e-8)).mean()
                temp=min(np.arange(.035,.301,.005),key=loss)
                p=scores(temp)
                ok=p.argmax(1)==y[val]
                risk=loss(temp)+.5*(1-ok.mean())
                if best is None or risk<best[0]:
                    best=(risk,dict(ref=ref,weights=W,temp=temp,power=power,mix=mix,mirror=mirror,classes=LABELS[crop]),float(ok.mean()),float(ridge))
    _,params,accuracy,ridge=best
    dest=CACHE/(crop+"3")
    dest.mkdir(exist_ok=True)
    np.savez(dest/"head.npz",**params)
    info=dict(crop=crop,train=len(train),val=len(val),validation_accuracy=accuracy,
              temperature=float(params["temp"]),mix=params["mix"],power=params["power"],ridge=ridge)
    (dest/"fit.json").write_text(json.dumps(info,indent=2))
    (dest/"train.json").write_text(json.dumps(rows[train].tolist()))
    print(info,flush=True)

if __name__=="__main__":
    for c in sys.argv[1:]:
        fit(c)
