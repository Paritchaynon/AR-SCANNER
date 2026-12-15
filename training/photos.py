"""Use COCO128 under ./coco128 and the bundled scikit-image example data."""
import sys, random
from pathlib import Path
import numpy as np
import cv2

def load_photos():
    data = Path(sys.prefix)/'Lib/site-packages/skimage/data'
    photos = sorted(Path('coco128/images/train2017').glob('*.jpg'))
    assert len(photos)==128
    faces = np.load(data/'lfw_subset.npy')[:100]
    splits = {}
    for name,a,b,c,d in [('train',0,96,0,75),('val',96,108,75,80),('test',108,128,80,100)]:
        items = [cv2.imread(str(p))[:,:,::-1] for p in photos[a:b]]
        if name=='test':
            items += [cv2.imread(str(data/p))[:,:,::-1] for p in ['astronaut.png','camera.png','chelsea.png','coffee.png','brick.png','coins.png','grass.png','rocket.jpg']]
            items += [items[20][54:192,158:296], cv2.imread(str(data.parents[1]/'matplotlib/mpl-data/sample_data/grace_hopper.jpg'))[:,:,::-1]]
        items += [cv2.cvtColor((x*255).astype('uint8'),cv2.COLOR_GRAY2RGB) for x in faces[c:d]]
        splits[name] = items
    return splits

def crop(img,zoom=1):
    h,w = img.shape[:2]
    s = int(min(h,w)*zoom)
    x,y = (w-s)//2,(h-s)//2
    return cv2.resize(img[y:y+s,x:x+s],(256,256))

def negatives(out,photos):
    for split,items in photos.items():
        for i,img in enumerate(items):
            for j,z in enumerate([1,.65] if split=='train' else [1]):
                stem = f'negative_{i}_{j}'
                pic = crop(img,z)
                cv2.imwrite(str(out/f'images/{split}/{stem}.jpg'),pic[:,:,::-1])
                (out/f'labels/{split}/{stem}.txt').write_text('')
