"""Pick clearly labelled successful held-out examples for walkthroughs only."""
from pathlib import Path
import sys, time, json
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"backend"))
import rice, field_crops
from growth import clean, quality
from fastapi import HTTPException

folder = ROOT/"backend/rice_pilot"
dest = ROOT/"docs/crop-examples"
dest.mkdir(exist_ok=True)
examples = {}
for crop,target in [("Chilli","cercospora"), ("Cotton","bacterial_blight"),
                    ("Maize","common_rust"), ("Tomato","early_blight"),
                    ("Groundnut","early_leaf_spot")]:
    base = ROOT/"data/ml"/crop
    for attempt in range(200):
        if (base/"test.json").exists():
            break
        time.sleep(3)
    cards=field_crops.CARDS[crop]
    tests=json.loads((base/"test.json").read_text())
    for i,row in sorted(enumerate(tests),key=lambda x:x[1]["actual"]!=target):
        if row["actual"] in ("healthy","nutrient_stress"): continue
        data=(base/f"{i}.jpg").read_bytes()
        try:
            im=clean(data)
        except HTTPException:
            continue
        if quality(im):
            continue
        probs=rice.predict(folder,[im],crop,cards)
        if probs and list(cards)[probs.index(max(probs))]==row["actual"]:
            path=dest/(crop+"-"+row["actual"]+(".png" if data.startswith(b"\x89PNG") else ".jpg"))
            path.write_bytes(data)
            examples[crop]=dict(**row,image=path.name,name=cards[row["actual"]][0])
            print(crop,examples[crop],flush=True)
            break
    assert crop in examples
(dest/"examples.json").write_text(json.dumps(examples,indent=2))

