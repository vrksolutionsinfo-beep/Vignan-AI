"""Install the evaluated candidate bundle for local use. Run after reviewing held-out outcomes."""
from refine_features import CACHE, OUT, DATA, DINO_SHA, verify, LABELS
from pathlib import Path
import shutil
import numpy as np

def install():
    verify(DATA/"dino.onnx",DINO_SHA)
    for crop in ["Chilli","Groundnut"]:
        with np.load(CACHE/crop/"head.npz",allow_pickle=False) as head:
            assert head["classes"].tolist()==LABELS[crop]
            assert head["weights"].shape==(len(head["ref"]),len(LABELS[crop])+1)
            assert head["ref"].shape[1]==2048 and np.isfinite(head["weights"]).all()
    for source,target in [(DATA/"dino.onnx",OUT/"dino-small.onnx")]+[
            (CACHE/c/"head.npz",OUT/(c.lower()+"-v2.npz")) for c in ("Chilli","Groundnut")]:
        temp=target.with_suffix(".installing")
        shutil.copyfile(source,temp)
        temp.replace(target)
        print(target.name,target.stat().st_size)
if __name__=="__main__":
    install()
