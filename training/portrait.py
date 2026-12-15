"""Measure recognition on simulated portrait frames with the same padding as the scanner."""
from pathlib import Path
import sys,json
import cv2,numpy as np,onnxruntime as ort
for path in sys.argv[1:]:
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=3
    net=ort.InferenceSession(path,opts)
    wrong=[]
    hits=miss=0
    by_class=[]
    for i in range(11):
        start=hits
        for j in range(11,240,12):
            img=cv2.imread(f'dataset/images/test/{i}_{j}.jpg')
            frame=np.full((256,256,3),114,np.uint8)
            frame[48:208,48:208]=cv2.resize(img,(160,160))
            p=net.run(None,{'images':frame[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255})[0][0,4:].max(1)
            if p.max()<.85:miss+=1
            elif p.argmax()==i:hits+=1
            else:wrong.append((i,j,int(p.argmax())))
        by_class.append(dict(hits=hits-start,wrong=[p for c,j,p in wrong if c==i]))
    Path(path+'.portrait.json').write_text(json.dumps(by_class))
    print(path,hits,miss,wrong)
