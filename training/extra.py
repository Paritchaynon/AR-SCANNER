"""Probe additional photo crops and solid backgrounds independently of training."""
from pathlib import Path
import sys
import cv2, numpy as np, onnxruntime as ort
assets=Path(sys.prefix)/'Lib/site-packages/ultralytics/assets'
images=[]
for path in sorted(assets.glob('*.jpg')):
    image=cv2.imread(str(path))
    h,w=image.shape[:2]
    for z in (1,.6,.3):
        side=int(min(h,w)*z)
        for offset in (0,.5,1):
            x,y=int(offset*(w-side)),int(offset*(h-side))
            images.append((path.stem,z,offset,cv2.resize(image[y:y+side,x:x+side],(256,256))))
for color in [(0,0,0),(255,255,255),(114,114,114),(70,140,190)]:
    images.append(('flat',1,0,np.full((256,256,3),color,dtype='uint8')))
for model in sys.argv[1:]:
    net=ort.InferenceSession(model)
    scores=[]
    for key,z,offset,pic in images:
        p=net.run(None,{'images':pic[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255})[0][0,4:]
        scores.append((float(p.max()),key,z,offset))
    print(model,len(scores),'over .70',sum(s>=.70 for s,*_ in scores),'over .85',sum(s>=.85 for s,*_ in scores),'max',max(scores))
