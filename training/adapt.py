"""Fine tune on a balanced subset of unambiguous monochrome reference views."""
import cv2,numpy as np,json,random,hashlib
from pathlib import Path
from ultralytics import YOLO

def make():
    random.seed(84)
    root=Path('dataset')
    eligible={}
    excluded=set()
    seen=set()
    for f in sorted(Path('mind').glob('*.pgm')):
        i,k,n=map(int,f.stem.split('_'))
        im=cv2.imread(str(f),0).squeeze()
        if im.shape!=(256,455) or n%5==0:continue
        bg=int(np.median(im[0]))
        if bg not in (0,255):continue
        x,y,w,h=cv2.boundingRect((np.abs(im.astype(float)-bg)>14).astype('uint8'))
        if min(w,h)<12 or x<2 or y<2 or x+w>453 or y+h>254:continue
        digest=hashlib.sha256(f.read_bytes()).hexdigest()
        if digest in seen:continue
        seen.add(digest)
        eligible.setdefault(i,[]).append((f,bg,im[y:y+h,x:x+w]))
    counts={}
    for i,items in eligible.items():
        random.shuffle(items)
        for f,bg,obj in items[:24]:
            excluded.add(hashlib.sha256(f.read_bytes()).hexdigest())
            counts[i]=counts.get(i,0)+1
            for j in range(3):
                pic=np.full((256,256),bg,np.uint8)
                h,w=obj.shape
                scale=random.uniform(54,112) if j==0 else random.uniform(112,222)
                w,h=round(w*scale/max(w,h)),round(h*scale/max(w,h))
                left=random.randint(0,256-w)
                top=random.randint(0,256-h)
                pic[top:top+h,left:left+w]=cv2.resize(obj,(w,h))
                if j==0:pic[:48]=pic[-48:]=114
                if j==0 and (top<48 or top+h>208):
                    pic[:]=bg
                    pic[top:top+h,left:left+w]=cv2.resize(obj,(w,h))
                pic=np.clip(pic.astype(float)*random.uniform(.7,1.1)+random.randint(0,18),0,255).astype('uint8')
                stem=f'mind_{f.stem}_{j}'
                cv2.imwrite(str(root/f'images/train/{stem}.jpg'),pic)
                (root/f'labels/train/{stem}.txt').write_text(f'{i} {(left+w/2)/256} {(top+h/2)/256} {w/256} {h/256}')
    assert len(counts)>=7,counts
    Path('adapt.json').write_text(json.dumps({'exclude':list(excluded),'counts':counts}))
    print(counts,flush=True)

if __name__=='__main__':
    make()
    net=YOLO('runs/poses/weights/best.pt')
    net.train(data='dataset/data.yaml',imgsz=256,epochs=5,batch=48,device=0,workers=0,
              amp=False,cache='ram',plots=False,mosaic=0,close_mosaic=0,scale=.12,
              optimizer='AdamW',lr0=.00024,warmup_epochs=.5,warmup_bias_lr=.00024,
              project=str(Path.cwd()/'runs'),name='photos')
    for checkpoint in {net.trainer.best,net.trainer.last}:
        YOLO(checkpoint).export(format='onnx',imgsz=256,opset=17,simplify=False)
