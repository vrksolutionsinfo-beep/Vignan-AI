# Crop Doctor and farm assistant validation

## What the app can do

The local web pilot adds apple, cherry, grape, peach, bell pepper, potato and strawberry to the previous rice, cotton, chilli, groundnut, maize and tomato pilots. The seven additions have both healthy and symptomatic examples and bilingual guidance. Only a subset of the 38 classifier outputs are exposed. Single-condition crops could produce misleading reassurance. Existing maize and tomato pilots retain their original heads. See [earlier field model tests](FIELD_CROP_RESULTS.md).

A farmer selects a crop and supplies one to three photos. A possible match includes symptoms to compare, nonchemical steps and a field reference for each disease. The app checks image quality, rejects a predicted crop mismatch, requires a score of 0.90 for the new head and suppresses conflicting photos. Scores are model outputs and may be wrong. Uncertain results offer another photo and self-checks. Sharing with an officer is optional. The local heads run on the server, so a phone still needs a connection to that server. Existing production release controls remain in place. Commercial use of some earlier models has licensing restrictions.

## Training and testing

The [PlantVillage mirror](https://huggingface.co/datasets/geraldmc/plantvillage-full/tree/f808f2706d3ce50ce14652d2b6863d3cc30cf9c4) contains 54,304 color photos. Both Parquet SHA-256 hashes matched the mirror. The loader removed 21 duplicate decoded RGB images before splitting. No farmer photos, synthetic augmentations or private profiles were used.

The seeded split assigned whole leaf IDs within each class to separate groups, replacing the mirror's default split to meet the training target. The source lacks reliable leaf grouping for 17,778 rows. Other views of a leaf may still cross splits. An independent reload of the exported weights reproduced the counts and verified that no decoded photo digest or provided leaf ID crossed partitions. The top prediction matched 1,681 of 1,721 held-out images with a reported leaf group and 805 of 826 without one. No independent test on Andhra Pradesh farms has been performed.

A 192-unit ReLU classifier was trained with Adam on frozen MobileNetV2 image features. All 24 planned epochs completed. The optimizer reached its iteration limit before convergence. Calibration used 780 separate images to select a softmax temperature of 1.35. The test set was excluded from fitting and calibration.

| Evaluation | Count |
|---|---:|
| Training images | 50,956 |
| Held-out top label correct across 38 classes | 2,486 / 2,547 |
| At or above 0.90 before upload processing | 2,355 / 2,547 |
| Correct among those above threshold | 2,347 / 2,355 |
| Held-out web pipeline checks across seven added crops | 878 |
| Correct matches | 821 |
| Incorrect matches | 2 |
| No match | 55 |

The [app replay](../ml/village-replay.json) used actual upload cleaning, JPEG recompression, resize, inference and crop filtering. Both incorrect results confused grape black rot and Esca. Check fruit and vine symptoms as well as leaves. The replay also rejected mismatched crops and conflicting potato photos. It checked bilingual guidance fields and references for coverage. Photo labels cannot validate intervention outcomes, chemical safety or Telugu translation quality. The first steps need local agronomic review before wider deployment. Guidance links are embedded in [the card catalog](../frontend/server/village.mjs). See [per-class results](../ml/village-results.json).

## Reproduction

Use Python 3.12 with numpy 2.5.5, Pillow 13.0.0, onnxruntime 1.32.0, pyarrow 26.0.1, scikit-learn 1.10.0 and threadpoolctl 3.6.0. Use a fresh data/ml/pv folder for a clean extraction. The current workspace also supports a checksum-verified reassembled second shard called combined.parquet.

```powershell
New-Item -ItemType Directory -Force data/ml/pv
$base="https://huggingface.co/datasets/geraldmc/plantvillage-full/resolve/f808f2706d3ce50ce14652d2b6863d3cc30cf9c4/data"
0,1 | ForEach-Object { curl.exe -fLsS --retry 3 "$base/train-0000$_-of-00002.parquet" -o "data/ml/pv/$_.parquet" }
.venv/Scripts/python.exe ml/extract_village.py
.venv/Scripts/python.exe ml/train_village.py
.venv/Scripts/python.exe ml/check_village.py
Set-Location frontend
node tests/replay-village.mjs
```

## Farm assistant

English and Telugu intent rules read only the authenticated farmer's records. The assistant can retrieve farm details, scan guidance, calendar tasks, district yield history, current forecasts and recent district Agmarknet prices. It uses the same seasonal ranking as the Crops screen. It cannot answer unrestricted questions. No external language model or inference keys are involved. Weather and price freshness still depend on upstream availability. Supabase and account settings remain separate.

The [historical area and yield models](PORTAL.md) support comparisons. The seasonal ranking combines crop eligibility, profile water and soil, historical district area share, and available current weather and price signals. It is a heuristic score out of 100. The 2012–14 area ranking evaluation does not measure profit, crop suitability or exact sowing dates. Summer comparisons use the catalog without historical season shares. Future season comparisons omit current conditions. The calendar uses India time and broad season boundaries. Confirm village-specific planting windows before acting.
