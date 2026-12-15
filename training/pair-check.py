"""Probe the two easily confused classes at camera distances on held-out views."""
from pathlib import Path
import cv2,numpy as np,sys
import onnxruntime as ort

def samples():
    for c in (0,1):
        for j in range(11,240,12):
            im=cv2.imread(f'frames/{c}_{j}.png',-1)
            x,y,w,h=cv2.boundingRect(im[:,:,3].copy())
            for size in [45,75,115]:
                pic=cv2.imread(f'dataset/images/test/negative_{(j//12+size)%20}_0.jpg')
                pic=np.clip(pic*.48+[20,22,12],0,255).astype('uint8')
                tw,th=round(size*w/max(w,h)),round(size*h/max(w,h))
                obj=cv2.resize(im[y:y+h,x:x+w],(tw,th),interpolation=cv2.INTER_AREA)
                a=obj[:,:,3:4]/255
                left,top=128-tw//2,128-th//2
                roi=pic[top:top+th,left:left+tw]
                roi[:]=a*(obj[:,:,:3]*.66+28)+(1-a)*roi
                pic=cv2.GaussianBlur(pic,(5,5),1.1)
                pic[:,:48]=pic[:,-48:]=114
                yield c,j,size,pic

def predict(pic):
    raw=net.run(None,{'images':pic[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255})[0][0]
    i,j=np.unravel_index(raw[4:].argmax(),raw[4:].shape)
    return int(i),float(raw[4+i,j]),raw[:4,j]

for path in sys.argv[1:]:
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=3
    net=ort.InferenceSession(path,opts)
    stats=np.zeros((2,3),int)
    for c,j,size,pic in samples():
        i,s,box=predict(pic)
        if s<.85:stats[c,2]+=1
        elif i==c:stats[c,0]+=1
        else:
            stats[c,1]+=1
            print(c,j,size,'wrong',i,round(s,3))
    print(path,stats)
