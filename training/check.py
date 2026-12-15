"""Run from the same working directory as render.py and train.py."""
from pathlib import Path
import json
import cv2
import numpy as np
import onnxruntime as ort

root = Path(__file__).resolve().parents[1]
net = ort.InferenceSession(str(root/'public/characters.onnx'))
classes = json.loads((root/'src/config/yoloClasses.json').read_text())
assert len(classes) == 11
for i, (name, model) in enumerate(classes.items()):
    assert name == f'target_{i}'
    assert json.loads((root/f'src/config/edited/{name}.json').read_text('utf8'))['model'] == model

for key in [*range(11), 'empty', 'negative']:
    images = list(Path('dataset/images/test').glob(f'{key}_*.jpg'))
    assert images
    hits = wrong = 0
    for file in images:
        pixels = cv2.imread(str(file))[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255
        scores = net.run(None, {'images':pixels})[0][0,4:].max(1)
        if scores.max() >= .85:
            if scores.argmax() == key:
                hits += 1
            else:
                wrong += 1
    print(key, hits, '/', len(images), 'wrong:', wrong)
    assert not wrong and (key in ('empty','negative') or hits > 0)
