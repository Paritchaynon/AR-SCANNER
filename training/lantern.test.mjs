import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {placeLantern} from '../src/placeLantern.js';
test('lantern projects to the detected point on cropped portrait and landscape views',()=>{
  for (const [w,h] of [[390,844],[800,400]]) {
    globalThis.innerWidth=w;
    globalThis.innerHeight=h;
    const view={width:w+200,height:h+60,left:-100,top:-30};
    const cam=new PerspectiveCamera(60,view.width/view.height,.01,100);
    cam.setViewOffset(view.width,view.height,12,6,view.width,view.height);
    const pos=new Vector3(), scale=new Vector3(), point={x:w*.32,y:h*.64};
    placeLantern(pos,scale,cam.projectionMatrix.elements,view,point);
    const c=new Vector3(0,.045,.26).multiply(scale).add(pos).project(cam);
    assert.ok(Math.abs(c.z)<1 && scale.x>0);
    assert.ok(Math.abs((1+c.x)*view.width/2+view.left-point.x)<.01);
    assert.ok(Math.abs((1-c.y)*view.height/2+view.top-point.y)<.01);
  }
});
