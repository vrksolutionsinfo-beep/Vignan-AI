# Crop Doctor | Local rice screening

## Try it

From v2, run the API with the project's Python environment and start the rebuilt Next app. A running server that loaded old code needs a restart. On the farmer account choose Crop Doctor and enter Rice, Paddy or వరి. Upload a single close-up of an affected leaf. For multiple views, use the same leaf. No cloud API, officer, scheduling job or registration is required in development.

The two labelled demonstration photos in backend/rice_pilot come from the held-out Bangladesh images. They were selected because the model matched them, so they demonstrate functionality only. Use unseen photos to judge generalization. In the result screen compare signs, read nonchemical actions in English or Telugu and schedule a recheck. Review is optional and separate from training consent. Withheld predictions have no hidden officer queue.

The local classifier is enabled only outside APP_ENV=production. Set RICE_PILOT=0 to disable it. The ordinary active model takes priority. A database registration for Rice without activation can also block the pilot. Pilot predictions are excluded from automatic outbreak aggregation. No production gate was changed and no metrics were entered into the production registry.

## What was measured

The classifier uses MobileNetV2 pooled image embeddings and a regularized quadratic kernel classifier trained on labelled rice photos. A validation subset determined the score temperature. An upload must pass the existing resolution, brightness and texture checks, a coarse colour check, a reference-similarity floor of 0.55 and a model score of at least 0.80. Multiple views must agree. A match score is not the probability of an actual field diagnosis.

The inputs were 773 Bangladesh and 120 UCI images. The training script removes duplicate resized pixels and excludes very close embeddings across partitions. It used 612 training, 84 validation and 169 test images. Splitting was stratified by label and source. The split lacks farm identifiers and cannot exclude similar scenes from the same farm. Do not describe it as independent Andhra Pradesh validation.

| True class | Tested | Correct matches | Wrong matches | No result including quality failures |
|---|---:|---:|---:|---:|
| Bacterial leaf blight | 29 | 16 | 0 | 13 |
| Brown spot | 43 | 23 | 2 | 18 |
| Healthy | 20 | 15 | 0 | 5 |
| Leaf blast | 26 | 14 | 1 | 11 |
| Leaf scald | 21 | 5 | 0 | 16 |
| Narrow brown spot | 22 | 12 | 1 | 9 |
| Leaf smut | 8 | 5 | 0 | 3 |
| **Total** | **169** | **90** | **4** | **75** |

The unfiltered classifier ranked 141/169 correctly (83.4%). The complete authenticated multipart endpoint returned 94/169 matches (55.6% coverage), 90/94 correct among returned matches (95.7%) and 90/169 correct across all attempts (53.3%). It withheld 66 and rejected 9 on quality. The 95.7% number alone would misrepresent the system. Leaf scald coverage is especially poor. Other plants, unusual camera angles, pests, nutrient deficiencies, mixed disease and non-leaf images may produce incorrect matches. No claim of chemical safety, local validation or guaranteed savings is supported.

## Requirements from the team

1. **Current rice demo** No keys or training data needed. Retain both model files, attribution and licence in backend/rice_pilot. Confirm the running API exposes GET /api/doctor/coverage after login.
2. **Production rice validation** Collect at least 100 independent test images per disease class, plus healthy, wrong crop and other stress cases. For six diseases that is at least 600 diseased test images, separate from training and validation. Include multiple farms, seasons, cameras, backgrounds, varieties and stages. Preserve an untouched farm-held-out evaluation set. Measure false reassurance, abstention and calibration on the independent set before real use.
3. **Other crops** Provide a prioritized crop and disease list, permission to train and redistribute, JPEG/PNG/WebP images with an anonymized CSV (path,crop,label,group,source), plus a separate metadata file for variety, stage, district, date, verification method and consent. Group by farm or village. Include healthy plants, look-alikes and images outside the model scope. A handful of photos can test UX, not prove accuracy. Uploading photos for ordinary use does not grant training rights.
4. **Advice** Supply reviewed local extension references in English and Telugu per crop, stage and label. Include symptoms, look-alikes, immediate field practices, precautions, recheck interval and source date. Do not infer chemical doses from image labels. No officer needs to handle individual predictions.
5. **Other services** A data.gov.in key for the Agmarknet resource, SMTP sender credentials and Web Push VAPID configuration are independent of image analysis. District warnings, reservoir and groundwater levels need provider access, station mapping, timestamps and implementation. Store secrets server-side, never in chat or public frontend variables.

## Reproduction

Run ml/train_rice_pilot.py with the backend requirements plus onnx and pyarrow. It expects data/models/mobilenetv2-12.onnx from the [ONNX model zoo](https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet), data/ml/rice-bd.parquet from the [AgML dataset](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd/tree/5c95947033c83bba8a5944abff5b235e924596b0/data) and data/ml/uci-rice.zip from [UCI](https://archive.ics.uci.edu/dataset/486/rice). It writes candidates to data/models. Only copy reviewed candidates to backend/rice_pilot. Run ml/check_rice_uploads.py to evaluate the deployed pair in temporary storage against the generated split. Test cases use actual pixels and do not read the file name to predict a label.

An earlier four-class candidate was rejected after matching only 1/40 UCI bacterial blight examples at a 0.90 threshold. The UCI source was therefore known during model selection. Reserve a truly independent local set for final reporting. See [service audit](SERVICE_AUDIT.md) and [demo plan](FIELD_DEMO.md).

