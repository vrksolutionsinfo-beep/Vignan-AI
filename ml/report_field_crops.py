"""Generate metrics from real held-out HTTP evaluation logs."""
from pathlib import Path
from collections import Counter
import json
root = Path(__file__).resolve().parents[1]
data = root / "data/ml"
rows = []
labels = []
errors = Counter()
total = Counter()
for crop in ("Tomato","Chilli","Cotton","Groundnut","Maize"):
    folder = data/crop
    info = json.loads((folder/"metrics.json").read_text())
    summary = json.loads((folder/"summary.json").read_text())
    counts = Counter(summary["total"])
    assert sum(counts.values()) == info["test"]
    outcomes = json.loads((folder/"endpoint.json").read_text())
    assert Counter(r["outcome"] for r in outcomes) == counts
    errors.update((crop,r["actual"],r["predicted"]) for r in outcomes if r["outcome"]=="incorrect")
    counts.update({"train":info["train"],"test":info["test"],"validation":info["val"],"top1":info["top1"]})
    total.update(counts)
    rows.append((crop, counts))
    for label, result in summary["labels"].items():
        labels.append((crop,label,Counter(result)))
report = """# Crop Doctor · five-crop pilot results

The local app selects a classifier from the farmer's crop entry. Each classifier compares a photo with learned patterns and returns a possible match with English and Telugu field guidance. No API key or officer is needed for a prediction. Every training and test photo came from the [listed public datasets](../backend/rice_pilot/NOTICE.md).

## Held-out upload results

Correct and wrong count matches returned by the API. Uncertain means the app withheld a prediction. Quality counts files rejected before inference. Coverage is the share of attempts that received a match. Accuracy among matches excludes both types of refusal.

| Crop | Tested | Correct | Wrong | Uncertain | Quality | Coverage | Accuracy among matches | Correct per attempt |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
"""
for crop,c in rows+[("All five",total)]:
    n=c["test"]
    ok=c["correct"]
    matched = ok + c["incorrect"]
    report += f'| {crop} | {n} | {ok} | {c["incorrect"]} | {c["abstain"]} | {c["quality"]} | {matched/n:.1%} | {ok/matched:.1%} | {ok/n:.1%} |\n'
report += """
These are image-level results on public datasets. They do not establish performance on new Andhra Pradesh farms, where camera, lighting, background, plant variety and coexisting problems can differ. The crop input is supplied by the user. An unrelated plant can still receive an incorrect high score. A healthy match cannot rule out disease. Single-leaf photos are particularly weak for confirming wilt, viral disease and nutrient stress.

## Which matches were wrong?

The first priority for new field testing is false reassurance in groundnut. The result screen warns about missed early leaf spot and nutrient stress. For maize, compare lesion shapes before acting. Chilli needs more examples across healthy leaves and different types of stress. The score thresholds were left unchanged after this review.

| Crop | Dataset label | Returned label | Count |
|---|---|---|---:|
"""
for (crop,actual,predicted),count in errors.most_common():
    report += f'| {crop} | {actual.replace("_"," ")} | {predicted.replace("_"," ")} | {count} |\n'
report += """
## Training and validation

| Crop | Train | Validation | Test | Top label correct before upload filters |
|---|---:|---:|---:|---:|
"""
for crop,c in rows+[("All five",total)]:
    report += f'| {crop} | {c["train"]} | {c["validation"]} | {c["test"]} | {c["top1"]/c["test"]:.1%} |\n'
report += """
The shared MobileNetV2 feature extractor is frozen. Separate quadratic kernel classifiers learn crop-specific labels. The pipeline uses bounded, class-stratified samples of original photos and a fixed seed. PlantVillage training and test partitions remain separate. Other sources use image splits. Duplicate resized pixels are removed and high-similarity embeddings are excluded across evaluation partitions. Missing farm identifiers prevent guarantees of plant or farm independence. Validation tunes temperature. The examples below were deliberately chosen from successful held-out cases. They should only illustrate the app.

## Demo images

"""
examples=json.loads((root/"docs/crop-examples/examples.json").read_text())
for crop,d in examples.items():
    report+=f'- [{crop} · {d["name"]}](crop-examples/{d["image"]})\n'
report+="""
Choose the matching crop before uploading each photo. Check the visual clues, then read the guidance. When the app withholds a result, take a clearer close-up of the same leaf in daylight. Never choose a pesticide or dose from the score.

## By true label

| Crop | Label | Correct | Wrong | Uncertain | Quality |
|---|---|---:|---:|---:|---:|
"""
for crop,label,c in labels:
    report+=f'| {crop} | {label.replace("_"," ")} | {c["correct"]} | {c["incorrect"]} | {c["abstain"]} | {c["quality"]} |\n'
report+="""
## Reproduce in a separate checkout

Use the backend requirements plus pyarrow. From v2 run the commands in order. Training replaces the local prototype weights, so keep a copy of the evaluated bundle before running it. Input revisions, licences and SHA-256 digests are in ml/field_sources.json.

```powershell
python ml/fetch_field_crops.py
python ml/train_field_crops.py Chilli Cotton Groundnut Maize Tomato
python ml/check_field_uploads.py
python ml/select_demo_examples.py
python ml/report_field_crops.py
```

The first run downloads about 1.74 GB. Local demo screening is disabled in production. Use the existing model release workflow only after independent testing, including wrong-crop, healthy, unknown and field-stress cases. Validate bilingual guidance with local agronomists. Check the cotton noncommercial restriction and PlantVillage attribution terms before distributing weights or photos.
"""
(root/"docs/FIELD_CROP_RESULTS.md").write_text(report,encoding="utf-8")
print(report.split("These are")[0])

