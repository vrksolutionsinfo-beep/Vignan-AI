# Crop Doctor · five-crop pilot results

The local app selects a classifier from the farmer's crop entry. Each classifier compares a photo with learned patterns and returns a possible match with English and Telugu field guidance. No API key or officer is needed for a prediction. Every training and test photo came from the [listed public datasets](../backend/rice_pilot/NOTICE.md).

This page preserves the original baseline. See [updated chilli and groundnut results](REFINED_RESULTS.md) for the installed version.

## Held-out upload results

Correct and wrong count matches returned by the API. Uncertain means the app withheld a prediction. Quality counts files rejected before inference. Coverage is the share of attempts that received a match. Accuracy among matches excludes both types of refusal.

| Crop | Tested | Correct | Wrong | Uncertain | Quality | Coverage | Accuracy among matches | Correct per attempt |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Tomato | 700 | 554 | 9 | 131 | 6 | 80.4% | 98.4% | 79.1% |
| Chilli | 104 | 48 | 3 | 53 | 0 | 49.0% | 94.1% | 46.2% |
| Cotton | 200 | 177 | 1 | 22 | 0 | 89.0% | 99.4% | 88.5% |
| Groundnut | 305 | 215 | 11 | 79 | 0 | 74.1% | 95.1% | 70.5% |
| Maize | 280 | 249 | 10 | 21 | 0 | 92.5% | 96.1% | 88.9% |
| All five | 1589 | 1243 | 34 | 306 | 6 | 80.4% | 97.3% | 78.2% |

These are image-level results on public datasets. They do not establish performance on new Andhra Pradesh farms, where camera, lighting, background, plant variety and coexisting problems can differ. The crop input is supplied by the user. An unrelated plant can still receive an incorrect high score. A healthy match cannot rule out disease. Single-leaf photos are particularly weak for confirming wilt, viral disease and nutrient stress.

## Which matches were wrong?

The first priority for new field testing is false reassurance in groundnut. The result screen warns about missed early leaf spot and nutrient stress. For maize, compare lesion shapes before acting. Chilli needs more examples across healthy leaves and different types of stress. The score thresholds were left unchanged after this review.

| Crop | Dataset label | Returned label | Count |
|---|---|---|---:|
| Maize | northern leaf blight | gray leaf spot | 8 |
| Groundnut | early leaf spot | healthy | 5 |
| Tomato | early blight | septoria | 3 |
| Tomato | septoria | mosaic | 2 |
| Groundnut | healthy | early leaf spot | 2 |
| Maize | gray leaf spot | northern leaf blight | 2 |
| Tomato | bacterial spot | early blight | 1 |
| Tomato | late blight | early blight | 1 |
| Tomato | septoria | late blight | 1 |
| Tomato | target spot | septoria | 1 |
| Chilli | cercospora | nutrient stress | 1 |
| Chilli | healthy | mites thrips | 1 |
| Chilli | healthy | cercospora | 1 |
| Cotton | bacterial blight | verticillium wilt | 1 |
| Groundnut | early leaf spot | nutrient stress | 1 |
| Groundnut | nutrient stress | healthy | 1 |
| Groundnut | rust | early leaf spot | 1 |
| Groundnut | rust | nutrient stress | 1 |

## Training and validation

| Crop | Train | Validation | Test | Top label correct before upload filters |
|---|---:|---:|---:|---:|
| Tomato | 1300 | 250 | 700 | 91.9% |
| Chilli | 358 | 69 | 104 | 87.5% |
| Cotton | 680 | 128 | 200 | 97.5% |
| Groundnut | 1020 | 201 | 305 | 84.6% |
| Maize | 520 | 100 | 280 | 92.1% |
| All five | 3878 | 748 | 1589 | 90.9% |

The shared MobileNetV2 feature extractor is frozen. Separate quadratic kernel classifiers learn crop-specific labels. The pipeline uses bounded, class-stratified samples of original photos and a fixed seed. PlantVillage training and test partitions remain separate. Other sources use image splits. Duplicate resized pixels are removed and high-similarity embeddings are excluded across evaluation partitions. Missing farm identifiers prevent guarantees of plant or farm independence. Validation tunes temperature. The examples below were deliberately chosen from successful held-out cases. They should only illustrate the app.

## Demo images

- [Chilli · Cercospora leaf spot](crop-examples/Chilli-cercospora.jpg)
- [Cotton · Bacterial blight](crop-examples/Cotton-bacterial_blight.jpg)
- [Maize · Common rust](crop-examples/Maize-common_rust.jpg)
- [Tomato · Early blight](crop-examples/Tomato-early_blight.jpg)
- [Groundnut · Early leaf spot](crop-examples/Groundnut-early_leaf_spot.jpg)

Choose the matching crop before uploading each photo. Check the visual clues, then read the guidance. When the app withholds a result, take a clearer close-up of the same leaf in daylight. Never choose a pesticide or dose from the score.

## By true label

| Crop | Label | Correct | Wrong | Uncertain | Quality |
|---|---|---:|---:|---:|---:|
| Tomato | bacterial spot | 59 | 1 | 10 | 0 |
| Tomato | early blight | 47 | 3 | 20 | 0 |
| Tomato | late blight | 50 | 1 | 13 | 6 |
| Tomato | leaf mold | 54 | 0 | 16 | 0 |
| Tomato | septoria | 52 | 3 | 15 | 0 |
| Tomato | spider mites | 52 | 0 | 18 | 0 |
| Tomato | target spot | 47 | 1 | 22 | 0 |
| Tomato | yellow leaf curl | 64 | 0 | 6 | 0 |
| Tomato | mosaic | 66 | 0 | 4 | 0 |
| Tomato | healthy | 63 | 0 | 7 | 0 |
| Chilli | cercospora | 15 | 1 | 14 | 0 |
| Chilli | healthy | 3 | 2 | 8 | 0 |
| Chilli | mites thrips | 8 | 0 | 13 | 0 |
| Chilli | nutrient stress | 6 | 0 | 14 | 0 |
| Chilli | powdery mildew | 16 | 0 | 4 | 0 |
| Cotton | alternaria | 26 | 0 | 8 | 0 |
| Cotton | bacterial blight | 29 | 1 | 6 | 0 |
| Cotton | fusarium wilt | 45 | 0 | 5 | 0 |
| Cotton | healthy | 32 | 0 | 0 | 0 |
| Cotton | verticillium wilt | 45 | 0 | 3 | 0 |
| Groundnut | early leaf spot | 18 | 6 | 28 | 0 |
| Groundnut | healthy | 32 | 2 | 18 | 0 |
| Groundnut | late leaf spot | 98 | 0 | 6 | 0 |
| Groundnut | nutrient stress | 37 | 1 | 14 | 0 |
| Groundnut | rust | 30 | 2 | 13 | 0 |
| Maize | gray leaf spot | 58 | 2 | 10 | 0 |
| Maize | common rust | 69 | 0 | 1 | 0 |
| Maize | northern leaf blight | 53 | 8 | 9 | 0 |
| Maize | healthy | 69 | 0 | 1 | 0 |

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
