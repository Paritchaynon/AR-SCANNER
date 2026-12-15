# Khamlanna animated model training

Run in a new v3 workspace next to v2. Provide coco128/images/train2017 and the previous best.pt in ../v2/runs/refined/weights. The older pipeline below describes how that checkpoint was made.

1. Run capture.py and open http://127.0.0.1:5214/ in a WebGL browser. It uses the app's Three.js and GLTFLoader. Stop the local server after completion. Expect 240 transparent PNGs per character and frame metadata.
2. Run compose.py then fit-poses.py. Each group of 12 views has 10 train, one validation and one test image. Animated characters have 100 training views of each type. The first clip is weighted more heavily because the app plays it. Two characters have no clips.
3. From the project root run node training/mind-audit.mjs with the absolute v3/mind path. This records cross-owner duplicates using the first tracking level. Rerun after replacing .mind files.
4. Run adapt.py in v3 to train on balanced cropped references and record their hashes for exclusion. In v3 run audit-poses.py with the old and new ONNX paths separately, specifying baseline.json and candidate.json respectively as the second argument. Run portrait.py once with both ONNX paths to produce the per-class portrait comparisons. Check the reports before running publish-audit.py with the chosen ONNX path as argument to install weights, audit and samples. mindHits is a separate YOLO probe on grayscale targets, not a MindAR performance metric.
5. To fine-tune on small subjects in dim scenes, keep the photos checkpoint report as improved.json, run lowlight.py from v3, then pair-check.py with the photos and lowlight ONNX paths. Run audit-poses.py on the chosen candidate with output dim.json. Run portrait.py on both checkpoints before publish-audit.py. The new training set reuses training poses only.
6. Run node --test training/yolo.test.mjs training/scanDecision.test.mjs and npm run build. Use ?dev to compare detectors. Rebuild the audit when the linked GLBs change.

# Khamlanna detector

Run render.py, train.py and refine.py in that order from a separate working folder on Windows, with yolo11n.pt and the expanded COCO128 dataset (coco128/images/train2017). The renderer reads the project's current edited GLB assignments. Packages used include ultralytics 8.3.203, PyTorch with CUDA, OpenCV, moderngl, trimesh, Pillow, scipy, scikit-image 0.25.2, matplotlib, ONNX and ONNX Runtime.

* Training uses 72 views per character, 342 negative crops from 96 COCO128 images and 75 LFW faces, and 88 synthetic negatives.
* The refinement pass repeats the views for classes 5 and 9 once each. Use a clean working folder for a new run. extra.py takes ONNX paths and tests additional photo crops and solid backgrounds.
* Validation and test use separate views and photo partitions. The 50 test negatives include 20 COCO128 scenes, 20 LFW faces, 8 scikit-image examples, one cropped astronaut face and a matplotlib portrait. Some crops share a source. These are offline tests, not field accuracy.
* Run evaluate.py with exported ONNX paths as arguments. It checks class order and reports top predictions at multiple thresholds. Correct positive detections require the right class and at least 50% intersection over union with the annotated rectangle.
* After checking results, copy the best ONNX to public/characters.onnx and dataset/classes.json to src/config/yoloClasses.json together. Bump the model URL cache key. Run check.py in the working folder, then node --test training/yolo.test.mjs and npm run build from the app root.
* samples.py takes an output PNG path and compares dataset/ and v2/dataset/ from their common parent. The registry thumbnails are for comparison only. Labels come from the linked GLB files.

Sources: https://github.com/ultralytics/assets/releases/download/v0.0.0/coco128.zip and bundled scikit-image and matplotlib sample data. Training photos are not included in the web build.
