# Crop Doctor training (own model, no external AI service)

Order of work, per crop:

1. Collect photos. Public sets give a start (check each licence, keep credit in docs/DATA_SOURCES.md).
   Real Andhra Pradesh field photos labelled by officers matter most: in the app, officers answer photos
   in "Photo reviews" with "Add to training data". Admin > Crop Doctor models > "Export dataset manifest"
   writes `data/artifacts/datasets/manifest-DATE.csv` (path, crop, label, group, source).
2. `python ml/prepare_dataset.py manifest.csv --out data/ml/rice` splits by `group` (farm/village), never by image,
   removes near-duplicates and keeps a field-only test set.
3. `pip install torch torchvision onnx` then `python ml/train.py data/ml/rice --crop rice --out data/models/rice-v1.onnx`
   (MobileNetV3-Large, ImageNet weights downloaded once at training time).
4. `python ml/evaluate.py` prints accuracy, per-class recall, test counts and calibration error (ECE), plus the
   temperature to use. Only these measured numbers may be typed into the admin "Register a trained model" form.
5. In the admin screen the release gate decides. If it fails, the crop stays in officer-review mode.
