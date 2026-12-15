"""Run inside v3 after adapt.py. Use train views only and keep the original dataset unchanged."""
import random, json, shutil
from pathlib import Path
import cv2, numpy as np
from photos import load_photos,crop

def prepare():
    photos=load_photos()['train']
    out=Path('lowlight').resolve()
    shutil.copytree('dataset',out,ignore=shutil.ignore_patterns('*.cache'))
    random.seed(210)
    data=json.loads((out/'data.yaml').read_text())
    data['path']=out.as_posix()
    (out/'data.yaml').write_text(json.dumps(data))
    rng=np.random.default_rng(210)
    for i in range(11):
        for n in range(260 if i in (0,1) else 60):
            j=(n%200)//10*12+n%10
            assert j%12<10
            img=cv2.imread(f'frames/{i}_{j}.png',-1)
            x,y,w,h=cv2.boundingRect(img[:,:,3].copy())
            size=random.uniform(44,154)
            tw,th=round(size*w/max(w,h)),round(size*h/max(w,h))
            obj=cv2.resize(img[y:y+h,x:x+w],(tw,th),interpolation=cv2.INTER_AREA)
            pic=crop(random.choice(photos),random.uniform(.65,1))[:,:,::-1].astype(float)
            pic=pic*random.uniform(.25,.75)+rng.uniform(4,40,(1,1,3))
            pad=random.choice([0,42,48,50])
            a=random.randint(pad,256-tw-pad)
            b=random.randint(6,250-th)
            roi=pic[b:b+th,a:a+tw]
            alpha=obj[:,:,3:4]/255
            color=obj[:,:,:3].astype(float)*random.uniform(.42,1)+rng.uniform(5,38,(1,1,3))
            roi[:]=alpha*color+(1-alpha)*roi
            pic=cv2.GaussianBlur(pic,(5,5),random.uniform(.45,1.4))
            pic+=rng.normal(0,random.uniform(0,4),pic.shape)
            pic=np.clip(pic,0,255).astype('uint8')
            if pad:pic[:,:pad]=pic[:,-pad:]=114
            key=f'dim_{i}_{n}'
            cv2.imwrite(str(out/f'images/train/{key}.jpg'),pic)
            (out/f'labels/train/{key}.txt').write_text(f'{i} {(a+tw/2)/256} {(b+th/2)/256} {tw/256} {th/256}')

if __name__=='__main__':
    prepare()
    from ultralytics import YOLO
    net=YOLO('runs/photos/weights/best.pt')
    net.train(data='lowlight/data.yaml',imgsz=256,epochs=5,batch=48,device=0,workers=0,
              amp=False,cache='ram',plots=False,mosaic=0,close_mosaic=0,scale=.10,
              optimizer='AdamW',lr0=.00023,warmup_epochs=.5,warmup_bias_lr=.00023,
              project=str(Path.cwd()/'runs'),name='lowlight')
    for p in [net.trainer.last,net.trainer.best]:
        YOLO(p).export(format='onnx',imgsz=256,opset=17,simplify=False)
