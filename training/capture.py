"""Local-only render collector. Run from the new dataset workspace."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import json,re,hashlib
project=Path(__file__).resolve().parents[1]
root=Path.cwd()/'frames'
root.mkdir(exist_ok=True)
files={'/':Path(__file__).with_name('capture.html')}
for name in ['build/three.module.js','build/three.core.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js','examples/jsm/utils/SkeletonUtils.js']:
    files['/'+name]=project/'node_modules/three'/name
classes={}
for i in range(11):
    key=f'target_{i}'
    model=json.loads((project/f'src/config/edited/{key}.json').read_text('utf8'))['model']
    classes[key]=model
    path=project/'public'/model
    assert hashlib.sha256(path.read_bytes()).hexdigest()==path.stem
    files[f'/{i}.glb']=path
(root/'classes.json').write_text(json.dumps(classes,indent=2))
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        if self.path not in files: return self.send_error(404)
        file=files[self.path]
        content=file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type',{'.js':'text/javascript','.html':'text/html'}.get(file.suffix,'model/gltf-binary'))
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        self.wfile.write(content)
    def do_POST(self):
        if self.headers.get('Origin')!='http://127.0.0.1:5214' or not re.fullmatch(r'/(10|[0-9])(_[0-9]{1,3}\.png|\.json)',self.path):
            return self.send_error(403)
        n=int(self.headers['Content-Length'])
        if n>1000000:return self.send_error(413)
        data=self.rfile.read(n)
        (root/self.path[1:]).write_bytes(data)
        self.send_response(204)
        self.end_headers()
ThreadingHTTPServer(('127.0.0.1',5214),Handler).serve_forever()
