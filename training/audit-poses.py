"""Run in v3 after compose.py. Give an ONNX path and a report filename."""
import ast,hashlib,json,sys
from pathlib import Path
import cv2,numpy as np,onnxruntime as ort

project=Path(__file__).resolve().parents[1]
model=Path(sys.argv[1])
names=json.loads(Path('frames/classes.json').read_text())
options=ort.SessionOptions()
options.intra_op_num_threads=3
net=ort.InferenceSession(str(model),options)
order=ast.literal_eval(net.get_modelmeta().custom_metadata_map['names'])
assert [order[i] for i in range(11)]==list(names)
def predict(im):
    raw=net.run(None,{'images':im[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255})[0][0]
    i,j=np.unravel_index(raw[4:].argmax(),raw[4:].shape)
    return int(i),float(raw[4+i,j]),raw[:4,j]/256

def match(a,b):
    inter=np.prod(np.maximum(0,np.minimum(a[:2]+a[2:]/2,b[:2]+b[2:]/2)-np.maximum(a[:2]-a[2:]/2,b[:2]-b[2:]/2)))
    return inter/(np.prod(a[2:])+np.prod(b[2:])-inter)>=.5

report={'sha256':hashlib.sha256(model.read_bytes()).hexdigest(),'rows':[]}
adapt=json.loads(Path('adapt.json').read_text()) if Path('adapt.json').exists() else dict(exclude=[],counts={})
for i,(key,path) in enumerate(names.items()):
    sha=hashlib.sha256((project/'public'/path).read_bytes()).hexdigest()
    edit=json.loads((project/f'src/config/edited/{key}.json').read_text('utf8'))
    assert path==edit['model'] and sha==Path(path).stem
    frames=json.loads(Path(f'frames/{i}.json').read_text('utf8'))
    row=dict(index=i,id=key,model=path,sha256=sha,still=0,moving=0,clips={},minPitch=90,maxPitch=-90,
             hits=0,wrong=[],misses=0,examples=[],mindHits=0,mindCount=0,mindWrong=[])
    for j,frame in enumerate(frames):
        split=['train']*10+['val','test']
        split=split[j%12]
        label=np.loadtxt(f'dataset/labels/{split}/{i}_{j}.txt')
        assert label[0]==i and np.all(label[1:]>0) and np.all(label[1:]<=1)
        if split=='train':
            row['minPitch']=min(row['minPitch'],round(frame['pitch'],1))
            row['maxPitch']=max(row['maxPitch'],round(frame['pitch'],1))
            if frame['clip']:
                row['moving']+=1
                row['clips'][frame['clip']]=row['clips'].get(frame['clip'],0)+1
            else:row['still']+=1
            if j in [0,1,2,3,5,6,7,8]:
                row['examples'].append(dict(n=j,clip=frame['clip'],time=round(frame['time'],2),yaw=round(frame['yaw']),pitch=round(frame['pitch'])))
        if split=='test':
            pred,score,box=predict(cv2.imread(f'dataset/images/test/{i}_{j}.jpg'))
            if score<.85:row['misses']+=1
            elif pred==i and match(label[1:],box):row['hits']+=1
            else:row['wrong'].append(pred)
    for f in Path('mind').glob(f'{i}_*.pgm'):
        if hashlib.sha256(f.read_bytes()).hexdigest() in adapt['exclude']:continue
        img=cv2.imread(str(f))
        h,w=img.shape[:2]
        r=256/max(w,h)
        w,h=round(w*r),round(h*r)
        pic=np.full((256,256,3),114,np.uint8)
        x,y=(256-w)//2,(256-h)//2
        pic[y:y+h,x:x+w]=cv2.resize(img,(w,h))
        pred,score,_=predict(pic)
        row['mindCount']+=1
        if score>=.85:
            if pred==i:row['mindHits']+=1
            else:row['mindWrong'].append(pred)
    print(i,row['hits'],row['wrong'],row['misses'],'mind',row['mindHits'],row['mindCount'],row['mindWrong'],flush=True)
    report['rows'].append(row)
negative=[predict(cv2.imread(str(p)))[1] for p in Path('dataset/images/test').glob('negative*')]
report.update(negativeCount=len(negative),falseHits=sum(s>=.85 for s in negative))
print('negative',len(negative),max(negative),report['falseHits'])
Path(sys.argv[2]).write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
