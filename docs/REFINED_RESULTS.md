# Crop Doctor · December pilot comparison

The two new classifiers use the original upload tests, plus a second set from the new sources. Each upload ran through the authenticated API using temporary accounts. The farmer supplies the crop. Data from separate farms in the target region is still needed. Repeated use of this benchmark for development means these scores do not replace a blind field trial.

## Same photos before and after

| Crop | Version | Photos | Correct | Wrong | Withheld | Quality rejection | Correct per attempt | Match coverage | Accuracy among matches |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chilli | Original | 104 | 48 | 3 | 53 | 0 | 46.2% | 49.0% | 94.1% |
| Chilli | Updated | 104 | 65 | 3 | 36 | 0 | 62.5% | 65.4% | 95.6% |
| Groundnut | Original | 305 | 215 | 11 | 79 | 0 | 70.5% | 74.1% | 95.1% |
| Groundnut | Updated | 305 | 262 | 7 | 36 | 0 | 85.9% | 88.2% | 97.4% |
| Five crops | Updated | 1589 | 1307 | 30 | 246 | 6 | 82.3% | 84.1% | 97.8% |

The five-crop row includes the previous tomato, maize and cotton results. Rice is evaluated separately. Chilli's highest-scoring label was correct on 91 of 104 photos both times. More correct answers passed the confidence checks. Groundnut improved from 258 to 285 correct highest-scoring labels out of 305. Neither figure includes the effect of refusal. The comparison above includes it.

**Where caution matters most**. Four groundnut early leaf spot photos and one chilli mite or thrips case resembled healthy examples in the updated tests. The app can still falsely reassure farmers. Check more leaves and take another photo if damage remains visible. Never choose a spray or dose from a score.

## Additional images from new sources

| Crop | Ground truth | Photos | Correct matches | Wrong matches | Withheld | Quality rejection |
|---|---|---:|---:|---:|---:|---:|
| Chilli | healthy | 32 | 28 | 0 | 2 | 2 |
| Chilli | unsupported | 32 | 0 | 0 | 32 | 0 |
| Groundnut | healthy | 32 | 32 | 0 | 0 | 0 |
| Groundnut | rust | 24 | 24 | 0 | 0 | 0 |
| Groundnut | unsupported | 32 | 0 | 1 | 31 | 0 |

Unsupported cases should be withheld. One unsupported groundnut photo matched healthy examples. Chilli cutouts were limited to one per source photograph. Groundnut images have no verified farm grouping. This is a separate image split from the same sources used to extend training, not an independent geography or season evaluation.

## Per-label outcomes
| Crop | Label | Photos | Correct | Wrong | Withheld | Quality rejection | Correct per attempt | Match coverage | Accuracy among matches |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chilli | cercospora | 30 | 22 | 1 | 7 | 0 | 73.3% | 76.7% | 95.7% |
| Chilli | healthy | 13 | 3 | 1 | 9 | 0 | 23.1% | 30.8% | 75.0% |
| Chilli | mites thrips | 21 | 8 | 1 | 12 | 0 | 38.1% | 42.9% | 88.9% |
| Chilli | nutrient stress | 20 | 13 | 0 | 7 | 0 | 65.0% | 65.0% | 100.0% |
| Chilli | powdery mildew | 20 | 19 | 0 | 1 | 0 | 95.0% | 95.0% | 100.0% |
| Groundnut | early leaf spot | 52 | 33 | 5 | 14 | 0 | 63.5% | 73.1% | 86.8% |
| Groundnut | healthy | 52 | 37 | 2 | 13 | 0 | 71.2% | 75.0% | 94.9% |
| Groundnut | late leaf spot | 104 | 102 | 0 | 2 | 0 | 98.1% | 98.1% | 100.0% |
| Groundnut | nutrient stress | 52 | 48 | 0 | 4 | 0 | 92.3% | 92.3% | 100.0% |
| Groundnut | rust | 45 | 42 | 0 | 3 | 0 | 93.3% | 93.3% | 100.0% |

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
