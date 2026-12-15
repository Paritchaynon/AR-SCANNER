"""Composite captured Three.js frames into labelled photos and screen views."""
from pathlib import Path
import json, random
import cv2,numpy as np
from photos import load_photos, crop, negatives

random.seed(943)
photos=load_photos()
frames=Path('frames')
classes=json.loads((frames/'classes.json').read_text())
out=Path('dataset').resolve()
for split in photos:
    for d in ['images','labels']:
        (out/d/split).mkdir(parents=True,exist_ok=True)
negatives(out,photos)
def screen(split):
    mode=random.randrange(10)
    if mode<5:
        return crop(random.choice(photos[split]),random.uniform(.65,1))
    color=random.choice([(0,0,0),(245,245,245),(22,25,33),(50,12,10),(136,132,113)])
    return np.full((256,256,3),color,np.uint8)

for i,key in enumerate(classes):
    rows=json.loads((frames/f'{i}.json').read_text('utf8'))
    assert len(rows)==240
    for j,row in enumerate(rows):
        split=['train']*10+['val','test']
        split=split[j%12]
        im=cv2.imread(str(frames/f'{i}_{j}.png'),-1)
        x,y,w,h=cv2.boundingRect(im[:,:,3].copy())
        assert min(w,h)>0,(i,j)
        obj=im[y:y+h,x:x+w]
        if random.random()<.48:
            obj=cv2.flip(obj,1)
        pad=random.randint(34,59) if random.random()<.38 else 0
        scale=min(random.uniform(86,239)/max(w,h),(252-2*pad)/w)
        tw,th=round(w*scale),round(h*scale)
        obj=cv2.resize(obj,(tw,th),interpolation=cv2.INTER_AREA)
        a=random.randint(pad,256-tw-pad)
        b=random.randint(0,256-th)
        pic=screen(split)
        alpha=obj[:,:,3:4]/255
        roi=pic[b:b+th,a:a+tw]
        roi[:]=alpha*obj[:,:,2::-1]+(1-alpha)*roi
        pic=np.clip(pic.astype(float)*random.uniform(.67,1.09)+random.uniform(-5,27),0,255).astype('uint8')
        if random.random()<.16: pic=cv2.cvtColor(cv2.cvtColor(pic,cv2.COLOR_RGB2GRAY),cv2.COLOR_GRAY2RGB)
        if random.random()<.48: pic=cv2.GaussianBlur(pic,(5,5),random.uniform(.4,1.35))
        if pad: pic[:,:pad]=pic[:,-pad:]=114
        name=f'{i}_{j}'
        label=f'{i} {(a+tw/2)/256} {(b+th/2)/256} {tw/256} {th/256}'
        cv2.imwrite(str(out/f'images/{split}/{name}.jpg'),pic[:,:,::-1])
        (out/f'labels/{split}/{name}.txt').write_text(label)
    print(key,sum(bool(r['clip']) for j,r in enumerate(rows) if j%12<10),flush=True)
(out/'data.yaml').write_text(json.dumps(dict(path=out.as_posix(),train='images/train',val='images/val',names=list(classes))))
(out/'classes.json').write_text(json.dumps(classes,indent=2))
