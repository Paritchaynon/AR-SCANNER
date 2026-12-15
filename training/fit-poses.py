from pathlib import Path
from ultralytics import YOLO
if __name__=='__main__':
    net=YOLO('../v2/runs/refined/weights/best.pt')
    net.train(data='dataset/data.yaml',imgsz=256,epochs=14,batch=48,device=0,workers=0,
              amp=False,cache='ram',plots=False,mosaic=.08,close_mosaic=5,scale=.18,
              optimizer='AdamW',lr0=.0007,warmup_epochs=1,warmup_bias_lr=.0007,
              project=str(Path.cwd()/'runs'),name='poses')
    YOLO(net.trainer.best).export(format='onnx',imgsz=256,opset=17,simplify=False)
