"""Run from v2. Compare exported detectors on the same unseen examples."""
import sys,json
from pathlib import Path
import numpy as np
import cv2,onnxruntime as ort
root=Path(__file__).resolve().parents[1]
classes=json.loads(Path('dataset/classes.json').read_text())
for key,path in classes.items():
    assert path == json.loads((root/f'src/config/edited/{key}.json').read_text('utf8'))['model']
    assert (root/'public'/path).is_file()
for model in sys.argv[1:]:
    net=ort.InferenceSession(model)
    assert list(__import__('ast').literal_eval(net.get_modelmeta().custom_metadata_map['names']).values()) == list(classes)
    print(model)
    for key in ['negative','empty',*range(11)]:
        rows=[]
        for f in sorted(Path('dataset/images/test').glob(f'{key}_*.jpg')):
            im=cv2.imread(str(f))[:,:,::-1].transpose(2,0,1)[None].astype('float32')/255
            raw=net.run(None,{'images':im})[0][0]
            i,j=np.unravel_index(raw[4:].argmax(),raw[4:].shape)
            score=raw[4+i,j]
            box=raw[:4,j]/256
            ok=False
            if i==key:
                label=np.loadtxt(Path('dataset/labels/test')/(f.stem+'.txt'))[1:]
                overlap=np.maximum(0,np.minimum(box[:2]+box[2:]/2,label[:2]+label[2:]/2)-np.maximum(box[:2]-box[2:]/2,label[:2]-label[2:]/2)).prod()
                ok=overlap/(box[2:].prod()+label[2:].prod()-overlap)>=.5
            rows.append((score,ok,i,f.name))
        print(key,len(rows),'above .01/.70/.75/.85',*[sum(s>=t for s,*_ in rows) for t in (.01,.70,.75,.85)],'correct@.85',sum(s>=.85 and ok for s,ok,*_ in rows),'max',max(rows))
