"""Continue from the first pass, increasing exposure to thin or small objects."""
from pathlib import Path
import shutil
from ultralytics import YOLO

if __name__=='__main__':
    base=Path('dataset')
    for i in [5,9]:
        for j in range(72):
            for folder,ext in [('images','jpg'),('labels','txt')]:
                path=base/folder/'train'/f'{i}_{j}.{ext}'
                shutil.copyfile(path,path.with_name('repeat_'+path.name))
    model=YOLO('runs/characters/weights/best.pt')
    model.train(data='dataset/data.yaml',imgsz=256,epochs=9,batch=32,device=0,workers=0,
                amp=False,cache='ram',plots=False,mosaic=0,close_mosaic=0,scale=.21,
                optimizer='AdamW',lr0=.00032,warmup_epochs=.5,warmup_bias_lr=.00032,
                project=str(Path.cwd()/'runs'),name='refined')
    YOLO(model.trainer.best).export(format='onnx',imgsz=256,opset=17,simplify=False)
