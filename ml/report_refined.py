"""Generate a paired report and preserve the original protocol and its error counts."""
from pathlib import Path
from collections import Counter
import json

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"data/ml"
def read(file):
    return json.loads(file.read_text(encoding="utf8"))

body="""# Crop Doctor · December pilot comparison

The two new classifiers use the original upload tests, plus a second set from the new sources. Each upload ran through the authenticated API using temporary accounts. The farmer supplies the crop. Data from separate farms in the target region is still needed. Repeated use of this benchmark for development means these scores do not replace a blind field trial.

## Same photos before and after

| Crop | Version | Photos | Correct | Wrong | Withheld | Quality rejection | Correct per attempt | Match coverage | Accuracy among matches |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
"""
def results(crop,version,records):
    counts=Counter(x["outcome"] for x in records)
    n=len(records)
    correct=counts["correct"]
    matched=correct+counts["incorrect"]
    return f'| {crop} | {version} | {n} | {correct} | {counts["incorrect"]} | {counts["abstain"]} | {counts["quality"]} | {correct/n:.1%} | {matched/n:.1%} | {correct/matched:.1%} |\n'

secondary=""
detail=""
allrows=[]
for crop in ("Chilli","Groundnut","Tomato","Maize","Cotton"):
    orig=read(DATA/crop/"endpoint.json")
    if crop not in ("Chilli","Groundnut"):
        allrows+=orig
        continue
    folder=DATA/"refine"/crop
    new=read(folder/"test-results.json")
    key=lambda r:(r["file"],r["row"],r["actual"])
    assert list(map(key,orig))==list(map(key,new))
    allrows+=new
    body+=results(crop,"Original",orig)+results(crop,"Updated",new)
    for label in sorted(set(r["actual"] for r in new)):
        detail+=results(crop,label.replace("_"," "),[r for r in new if r["actual"]==label])
    external=read(folder/"external-results.json")
    for label in sorted(set(r["actual"] for r in external)):
        group=[r for r in external if r["actual"]==label]
        c=Counter(r["outcome"] for r in group)
        secondary+=f'| {crop} | {label} | {len(group)} | {c["correct"]} | {c["incorrect"]} | {c["abstain"]} | {c["quality"]} |\n'
body+=results("Five crops","Updated",allrows)
body+="""
The five-crop row includes the previous tomato, maize and cotton results. Rice is evaluated separately. Chilli's highest-scoring label was correct on 91 of 104 photos both times. More correct answers passed the confidence checks. Groundnut improved from 258 to 285 correct highest-scoring labels out of 305. Neither figure includes the effect of refusal. The comparison above includes it.

**Where caution matters most**. Four groundnut early leaf spot photos and one chilli mite or thrips case resembled healthy examples in the updated tests. The app can still falsely reassure farmers. Check more leaves and take another photo if damage remains visible. Never choose a spray or dose from a score.

## Additional images from new sources

| Crop | Ground truth | Photos | Correct matches | Wrong matches | Withheld | Quality rejection |
|---|---|---:|---:|---:|---:|---:|
"""+secondary+"""
Unsupported cases should be withheld. One unsupported groundnut photo matched healthy examples. Chilli cutouts were limited to one per source photograph. Groundnut images have no verified farm grouping. This is a separate image split from the same sources used to extend training, not an independent geography or season evaluation.

## Per-label outcomes
| Crop | Label | Photos | Correct | Wrong | Withheld | Quality rejection | Correct per attempt | Match coverage | Accuracy among matches |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
"""+detail+"""
## Method and reproduction

The [original five-crop pipeline](FIELD_CROP_RESULTS.md) supplies train, validation and test IDs. The update added 256 chilli and 349 groundnut training examples after checking the added images for near duplicates across partitions. Healthy and rust labels map only where compatible. Pepper flood stress and viral symptoms, groundnut rosette and Alternaria are rejection examples. Generic leaf spot was excluded because early and late leaf spot cannot be distinguished from its label. See the [sources and licences](../backend/rice_pilot/NOTICE.md).

Frozen DINOv2-S class and mean patch embeddings are combined with MobileNetV2 features. A kernel classifier learns the five supported labels and a rejection class for each crop. The original validation partitions select feature weights, kernel parameters and temperature. The minimum match score remains 0.80 and minimum similarity remains 0.55. An unsupported top class, inconsistent views or poor quality leads to no diagnosis. Results depend on image quality, cropping and crop choice.

From v2 in a separate checkout, install backend requirements and pyarrow. Use the following commands to recreate candidates. The original training command writes development weights. The final installer is for a reviewed local pilot only. Restart the API after changing a bundle.

```powershell
python ml/fetch_refined.py
python ml/train_field_crops.py Chilli Groundnut
python ml/refine_features.py prepare Chillibase Chilliextra Groundnutbase Groundnutextra
python ml/refine_features.py mobile Chillibase Chilliextra Groundnutbase Groundnutextra
python ml/refine_features.py dino Chillibase Chilliextra Groundnutbase Groundnutextra
python ml/refine_heads.py Chilli Groundnut
python ml/check_refined.py Chilli Groundnut
python ml/install_refined.py
```

Use a clean data/ml/refine cache for a fresh experiment. The report generator also needs the original five endpoint logs before installing the update. Data and logs are local and excluded from Git. The default demo bundle contains model weights and needs no training downloads. Production keeps the separate model approval process.
"""
(ROOT/"docs/REFINED_RESULTS.md").write_text(body,encoding="utf8")
print(body[:1210])
