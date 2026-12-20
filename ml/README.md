# Crop Doctor training (own model, no external AI service)

For the local hackathon models see [five-crop training and evaluation](../docs/FIELD_CROP_RESULTS.md) and [rice training](../docs/RICE_PILOT.md). They have a separate training path.

## Production release workflow by crop

1. Collect photos. Public sets give a start (check each licence, keep credit in docs/DATA_SOURCES.md).
   Real Andhra Pradesh field photos labelled by officers matter most: in the app, officers answer photos
   in "Photo reviews" with "Add to training data". Admin > Crop Doctor models > "Export dataset manifest"
   writes `data/artifacts/datasets/manifest-DATE.csv` (path, crop, label, group, source).
2. `python ml/prepare_dataset.py manifest.csv --crop Rice --out data/ml/rice` splits by `group` (farm/village), never by image,
   removes exact file duplicates and checks group separation. Supply field-only data, remove near-duplicates separately and include healthy and other training examples.
3. `pip install torch torchvision onnx` then `python ml/train.py data/ml/rice --crop rice --out data/models/rice-v1.onnx`
   (MobileNetV3-Large, ImageNet weights downloaded once at training time).
4. `python ml/evaluate.py data/ml/rice data/models/rice-v1.onnx` prints accuracy, per-class recall, test counts and calibration error (ECE), plus the
   supplied temperature. Fit it on validation data only. Only these measured numbers may be typed into the admin "Register a trained model" form.
5. In the admin screen the release gate decides. If it fails, farmers can use the symptom guide and optionally ask for review.
