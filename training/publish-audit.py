"""Run from v3 after both reports are available."""
from pathlib import Path
import json,shutil,hashlib
from PIL import Image,ImageDraw,ImageFont
project=Path(__file__).resolve().parents[1]
import sys
model=Path(sys.argv[1])
dim='lowlight' in str(model)
old=json.loads(Path('improved.json' if dim else 'baseline.json').read_text('utf8'))
audit=json.loads(Path('dim.json' if dim else 'candidate.json').read_text('utf8'))
extra=json.loads(Path('adapt.json').read_text())['counts'] if dim or 'photos' in str(model) else {}
assert hashlib.sha256(model.read_bytes()).hexdigest()==audit['sha256']
assert json.loads((project/'src/config/yoloClasses.json').read_text())==json.loads(Path('frames/classes.json').read_text())
dest=project/'src/assets/yolo-audit'
dest.mkdir(exist_ok=True)
sheet=Image.new('RGB',(1210,1645),'#18252b')
draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('arial.ttf',16)
for x,title in [(16,'Class / GLB'),(160,'Still poses'),(680,'Animation samples (static views for 8 and 9)')]:
    draw.text((x,15),title,'#ffdc9e',font=font)
for row,prior in zip(audit['rows'],old['rows']):
    i=row['index']
    assert row['model']==prior['model']
    row['extra']=3*extra.get(str(i),0)
    if dim:row['dim']=len(list(Path('lowlight/images/train').glob(f'dim_{i}_*.jpg')))
    row['previous']=prior['hits']
    row['portrait']=json.loads(Path(str(model)+'.portrait.json').read_text())[i]
    row['oldPortrait']=json.loads(Path('runs/photos/weights/best.onnx.portrait.json' if dim else '../v2/runs/refined/weights/best.onnx.portrait.json').read_text())[i]
    name=json.loads((project/f'src/config/edited/target_{i}.json').read_text('utf8'))['th']['name'].split('(')[-1].strip(')')
    y=55+i*144
    for l,t in enumerate([str(i),name,row['sha256'][:10]]):
        draw.text((15,y+24+23*l),t,'#ffdc9e' if l==0 else '#ffffff',font=font)
    for k,example in enumerate(row['examples']):
        f=Path('dataset/images/train')/f"{i}_{example['n']}.jpg"
        shutil.copyfile(f,dest/f.name)
        sheet.paste(Image.open(f).resize((124,124)),(160+130*k,y))
sheet.save('Khamlanna-training.jpg',quality=94)
(project/'src/config/yoloAudit.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2),'utf8')
shutil.copyfile(model,project/'public/characters.onnx')
