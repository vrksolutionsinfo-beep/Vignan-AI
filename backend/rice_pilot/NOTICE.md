# Rice screening prototype

rice-features.onnx is a modified [ONNX Model Zoo MobileNetV2-12](https://github.com/onnx/models/tree/main/validated/vision/classification/mobilenet) under Apache 2.0 (included in LICENSE). Vignan AI removed the output classifier and exported the pooled visual embedding. The original file SHA256 was c0c3f76d93fa3fd6580652a45618618a220fced18babf65774ed169de0432ad5.

rice-head.npz contains a new kernel classifier fitted to image embeddings. Training and evaluation used the following [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) sources.

- Masud, K. I., Zihad, M. Y., Shuvo, M. H., Jannat, M. R., Uddin, J. and Ali, S. (2026). IoT-RiceMobileNet. [Project-AgML Bangladesh collection](https://huggingface.co/datasets/Project-AgML/rice_leaf_disease_classification_bd/tree/5c95947033c83bba8a5944abff5b235e924596b0), [original release](https://doi.org/10.5281/zenodo.21140529). The unmodified sample images bacterial_leaf_blight.jpg and brown_spot.jpg are dataset rows 688 and 391 respectively, renamed for testing. Both were held out from training.
- Shah, J., Prajapati, H. and Dabhi, V. (2017). [Rice Leaf Diseases](https://doi.org/10.24432/C5R013), UCI Machine Learning Repository.

The training pipeline resizes, normalizes, extracts features and combines labels from both collections. No endorsement by the original authors is implied. See docs/RICE_PILOT.md for limitations.


## Additional field crop classifiers and sample image credits

The shared MobileNetV2 feature extractor above also supplies the embeddings for five crop-specific classifier heads. The source files are pinned by revision, size and checksum in ml/field_sources.json. docs/crop-examples/examples.json maps each unmodified demonstration image to the source file and row. The images were renamed. Training used a subset, resized and normalized the images, removed duplicates and fitted new classification weights. No author endorsement is implied.

- Chilli · Aishwarya M P and Padmanabha Reddy (2024), [Chilli dataset v2](https://doi.org/10.17632/tf9dtfz9m6.2), [AgML COLD raw](https://huggingface.co/datasets/Project-AgML/COLD_chili_leaf_disease_classification). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Cotton · Ripon, Gani, Niha, Rahat, Toufiq, Maisha and Ahmed (2025), [Cotton leaf image dataset](https://doi.org/10.17632/t9hgvk2h9p.1), [AgML raw mirror](https://huggingface.co/datasets/Project-AgML/cotton_leaf_disease_classification). Follow the mirror's [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) for this noncommercial prototype. Confirm separate rights before commercial use or replace the cotton inputs and train again.
- Groundnut · Manvikar, Aishwarya and Reddy, Padmanabha (2023), [Groundnut plant leaf images v3](https://doi.org/10.17632/22p2vcbxfk.3), [AgML collection 2](https://huggingface.co/datasets/Project-AgML/groundnut_leaf_disease_classification_2). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Maize and tomato · Hughes and Salathé, [PlantVillage](https://github.com/spMohanty/PlantVillage-Dataset). [BrandonFors mirror](https://huggingface.co/datasets/BrandonFors/Plant-Diseases-PlantVillage-Dataset) lists CC0. The [Mohanty listing](https://huggingface.co/datasets/mohanty/PlantVillage) lists [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Preserve attribution and share-alike terms for derived material where applicable and confirm provenance before distribution.

## December chilli and groundnut refinement

The additional source revisions, file sizes and SHA-256 checksums are in ml/extra_sources.json. Original images were sampled, resized, normalized and converted to features. No images from these additional collections are included in the demo pack. No author endorsement is implied.

- Kim, S.-Y., Song, M., Jeon, W., Choi, S. and Yang, K. (2025). [Chili Pepper BBWV2 and Overwatering Stress Leaf Image Dataset](https://doi.org/10.5281/zenodo.17901489). [AgML mirror](https://huggingface.co/datasets/Project-AgML/chili_pepper_virus_classification), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Healthy cutouts and examples for rejection only.
- Sasmal, B., Das, A., Dhal, K. G., Saheb, B., Abu Khurma, R. and Castillo-Valdivieso, P. A. (2024). [A novel groundnut leaf dataset for detection and classification of groundnut leaf diseases, V2](https://doi.org/10.17632/x6x5jkk873.2). [AgML mirror](https://huggingface.co/datasets/Project-AgML/groundnut_leaf_disease_classification), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- dino-small.onnx is the unmodified [ONNX Community export](https://huggingface.co/onnx-community/dinov2-small/tree/8b1f705a3a7f6f062f6bdd21986c1583d3ef105d) of [Meta DINOv2-S](https://huggingface.co/facebook/dinov2-small), Apache 2.0. See LICENSE. The application uses the output tokens with the earlier MobileNetV2 features. The two new classifier heads are fitted locally.


## Additional PlantVillage screening head

The village.npz classifier uses the same frozen MobileNetV2 encoder above. It was fitted locally to the [PlantVillage color mirror by Gerald McCollam](https://huggingface.co/datasets/geraldmc/plantvillage-full/tree/f808f2706d3ce50ce14652d2b6863d3cc30cf9c4), listed as CC0-1.0 by its publisher. Original research by Mohanty, Hughes and Salathé (2016), [Using Deep Learning for Image-Based Plant Disease Detection](https://doi.org/10.3389/fpls.2016.01419). See [validation notes](../../docs/CROP_DOCTOR.md) for grouping limitations and intended use.
