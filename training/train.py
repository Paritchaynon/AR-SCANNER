from ultralytics import YOLO
from pathlib import Path


if __name__ == '__main__':
    net = YOLO('yolo11n.pt')
    net.train(data='dataset/data.yaml',imgsz=256,epochs=20,batch=32,device=0,workers=0,
              amp=False,cache='ram',plots=False,mosaic=.18,close_mosaic=4,scale=.25,
              optimizer='AdamW',lr0=.0015,project=str(Path.cwd()/'runs'),name='characters')
    best = YOLO(net.trainer.best)
    model = best.export(format='onnx',imgsz=256,opset=17,simplify=False)
