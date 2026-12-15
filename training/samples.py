from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
import json,sys
root=Path(__file__).resolve().parents[1]
db=json.loads((root/'src/config/character_database.json').read_text('utf8'))
out=Image.new('RGB',(800,1620),'#18252b')
d=ImageDraw.Draw(out)
font=ImageFont.truetype('arial.ttf',15)
for x,label in zip([15,160,320,480,640],['ID / Name','Registry','Old train','New train A','New train B']):
    d.text((x,15),label,'#f9d687',font=font)
for i in range(11):
    row=db[f'target_{i}']
    row.update(json.loads((root/f'src/config/edited/target_{i}.json').read_text('utf8'))['th'])
    y=48+142*i
    d.text((10,y+34),f'{i:02d}','#f9d687',font=font)
    d.text((10,y+63),row['name'].split('(')[-1].strip(')'),'white',font=font)
    out.paste(ImageOps.contain(Image.open(root/row['image'][1:]),(134,134)),(153,y))
    for k,(folder,j) in enumerate([('dataset',0),('v2/dataset',0),('v2/dataset',5)]):
        pic=Path(folder)/f'images/train/{i}_{j}.jpg'
        if not pic.exists(): continue
        box=(Path(folder)/f'labels/train/{i}_{j}.txt').read_text().split()
        assert int(box[0])==i
        a,b,w,h=[float(n)*134 for n in box[1:]]
        x=310+160*k
        out.paste(Image.open(pic).resize((134,134)),(x,y))
        d.rectangle([x+a-w/2,y+b-h/2,x+a+w/2,y+b+h/2],outline='#66ffc4',width=2)
out.save(sys.argv[1])
