import json, random, moderngl, trimesh, cv2
import numpy as np
from pathlib import Path
from scipy.spatial.transform import Rotation
from PIL import Image
from photos import load_photos, crop, negatives
photos = load_photos()

root = Path(__file__).resolve().parents[1]
out = Path.cwd() / 'dataset'
random.seed(27)
rng = np.random.default_rng(27)
ctx = moderngl.create_standalone_context()
ctx.enable(moderngl.DEPTH_TEST)
fb = ctx.simple_framebuffer((448,448),components=4)
fb.use()
prog = ctx.program(vertex_shader="""#version 330
in vec3 pos, norm;
in vec2 uv;
uniform mat3 rot;
out vec2 coord;
out float shade;
void main(){
 gl_Position=vec4(rot*pos*vec3(1,1,-1),1);
 coord=uv;
 shade=.58+.46*max(0.,dot(rot*norm,normalize(vec3(-.4,.8,1))));
}""",fragment_shader="""#version 330
uniform sampler2D tex;
uniform vec3 tint, glow;
in vec2 coord;
in float shade;
out vec4 color;
void main(){
 vec4 c=texture(tex,coord);
 if(c.a<.35)discard;
 color=vec4(c.rgb*tint*shade+glow,1);
}""")

def meshes(scene):
    for node in scene.graph.nodes_geometry:
        matrix,key = scene.graph[node]
        g = scene.geometry[key].copy().apply_transform(matrix)
        if not isinstance(g,trimesh.Trimesh): continue
        mat = getattr(g.visual,'material',None)
        img = getattr(mat,'baseColorTexture',None)
        if img is None: img = Image.new('RGBA',(1,1),'white')
        img = img.convert('RGBA').transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        tex = ctx.texture(img.size,4,img.tobytes())
        tex.build_mipmaps()
        tint = getattr(mat,'baseColorFactor',None)
        uv = getattr(g.visual,'uv',None)
        if uv is None: uv = np.zeros((len(g.vertices),2))
        vertices = np.c_[(g.vertices-scene.bounds.mean(0))*1.95/scene.scale,g.vertex_normals,uv]
        buf = ctx.buffer(vertices.astype('f4'))
        idx = ctx.buffer(g.faces.astype('i4'))
        vao = ctx.vertex_array(prog,[(buf,'3f 3f 2f','pos','norm','uv')],idx)
        emission = getattr(mat,'emissiveFactor',None)
        glow = (0.,0.,0.) if emission is None or getattr(mat,'emissiveTexture',None) is not None else tuple(emission*.42)
        yield vao,tex,glow,getattr(mat,'doubleSided',True),(1.,1.,1.) if tint is None else tuple((tint[:3]/255.)**.4545),buf,idx

def background():
    if random.random()<.84:
        return crop(random.choice(photos[split]), random.uniform(.6,1))
    pic = cv2.resize(rng.integers(0,256,(4,4,3),dtype=np.uint8),(256,256))
    for _ in range(16):
        cv2.rectangle(pic,tuple(rng.integers(256,size=2).tolist()),tuple(rng.integers(256,size=2).tolist()),rng.integers(256,size=3).tolist(),-1)
    return cv2.GaussianBlur(pic,(9,9),random.uniform(.5,4))

names = {}
for i in range(11):
    name = f'target_{i}'
    path = json.loads((root/f'src/config/edited/{name}.json').read_text('utf8'))['model']
    names[name] = path
    parts = list(meshes(trimesh.load(root/'public'/path)))
    print(name,len(parts),flush=True)
    for j in range(96):
        split = 'train' if j<72 else 'val' if j<84 else 'test'
        for d in ['images','labels']: (out/d/split).mkdir(exist_ok=True,parents=True)
        fb.clear()
        rot = Rotation.from_euler('yxz',[j*137.508,random.uniform(-22,58),random.uniform(-12,12)],degrees=True)
        prog['rot'].write(rot.as_matrix().T.astype('f4').tobytes())
        for vao,tex,glow,double,tint,*_ in parts:
            (ctx.disable if double else ctx.enable)(moderngl.CULL_FACE)
            prog['glow'].value = glow
            tex.use()
            prog['tint'].value = tint
            vao.render()
        im = np.frombuffer(fb.read(components=4),np.uint8).reshape(448,448,4)[::-1]
        x,y,w,h = cv2.boundingRect(im[:,:,3].copy())
        ratio = random.uniform(84,232)/max(w,h)
        w2,h2 = round(w*ratio),round(h*ratio)
        obj = cv2.resize(im[y:y+h,x:x+w],(w2,h2),interpolation=cv2.INTER_AREA)
        pic = background()
        obj[:,:,:3] = np.clip(obj[:,:,:3].astype(float)*random.uniform(.78,1.32)+random.uniform(-8,16),0,255)
        a,b = random.randint(0,256-w2),random.randint(0,256-h2)
        tile = pic[b:b+h2,a:a+w2]
        tile[obj[:,:,3]>100] = obj[:,:,:3][obj[:,:,3]>100]
        if random.random()<.45: pic=cv2.GaussianBlur(pic,(5,5),random.uniform(.4,1.6))
        label = f'{i} {(a+w2/2)/256} {(b+h2/2)/256} {w2/256} {h2/256}'
        for key,frame,txt in [(f'{i}_{j}',pic,label)]+([(f'empty_{i}_{j}',background(),'')] if j%10==0 else []):
            cv2.imwrite(str(out/f'images/{split}/{key}.jpg'),frame[:,:,::-1])
            (out/f'labels/{split}/{key}.txt').write_text(txt)
    for vao,tex,_,_,_,buf,idx in parts:
        for resource in [vao,tex,buf,idx]: resource.release()
negatives(out,photos)
(out/'data.yaml').write_text(json.dumps(dict(path=out.as_posix(),train='images/train',val='images/val',names=list(names))))
(out/'classes.json').write_text(json.dumps(names,indent=2))
