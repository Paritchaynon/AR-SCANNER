import test from 'node:test';
import assert from 'node:assert/strict';
import {detections, advance, trackFrame, cameraFrame, THRESHOLD, REQUIRED} from '../src/yolo.js';

test('suppress weak scores and duplicate boxes across classes',()=>{
  const data=new Float32Array(15*4);
  data.set([64,65,172,210, 64,65,172,210, 40,40,22,38, 40,40,22,38]);
  data[4*4]=.90;
  data[6*4+1]=.80;
  data[7*4+2]=.59;
  data[14*4+3]=.95;
  const boxes=detections({dims:[1,15,4],data});
  assert.deepEqual(boxes.map(b=>b.index),[10,0]);
  assert.equal(boxes[1].left,44);
});

test('consecutive hits require the same class and location',()=>{
  const box={left:30,right:90,top:50,bottom:90,score:THRESHOLD,index:2};
  let streak=null;
  for (let n=1;n<=REQUIRED;n++) {
    streak=advance(streak,box);
    assert.equal(streak.hits,n);
  }
  assert.equal(advance(streak,{...box,index:1}).hits,1);
  assert.equal(advance(streak,{...box,left:200,right:260}).hits,1);
  assert.equal(advance(streak,{...box,score:THRESHOLD-.01}),null);
  assert.equal(advance(streak,null),null);
});

test('map padded portrait coordinates back to the visible camera',()=>{
  const video={left:-128,top:0,right:384,bottom:512,width:512,height:512};
  const frame=cameraFrame(video,{left:0,top:0,right:256,bottom:512});
  let args;
  frame.draw({fillRect(){},drawImage(...values){args=values.slice(1)}},{videoWidth:1024,videoHeight:1024});
  assert.deepEqual(args,[256,0,512,1024,64,0,128,256]);
  assert.deepEqual(frame.project({left:80,top:60,right:160,bottom:160}),{left:32,top:120,right:192,bottom:320});
  assert.equal(frame.project({left:10,top:60,right:40,bottom:160}),null);
});

const subject={index:0,left:0,right:100,top:0,bottom:100,score:.92};
test('hand shake and one blurred sample preserve genuine hits only',()=>{
  const first=trackFrame(null,[subject],0);
  const second=trackFrame(first,[{...subject,left:50,right:150}],250);
  assert.equal(second.hits,2);
  for (const boxes of [[],[{...subject,score:.82}]]) {
    const pause=trackFrame(second,boxes,510);
    assert.equal(pause.hits,2);
    assert.equal(pause.confirmed,false);
    const third=trackFrame(pause,[subject],800);
    assert.ok(third.confirmed);
    assert.equal(trackFrame(third,[],1060).confirmed,false);
    assert.equal(trackFrame(pause,[],800),null);
    assert.equal(trackFrame(pause,[subject],1200).hits,1);
    assert.equal(trackFrame(pause,[{...subject,index:1}],800).hits,1);
    assert.equal(trackFrame(pause,[{...subject,left:180,right:280}],800).hits,1);
  }
});
test('a small score lead from a second object does not steal focus',()=>{
  const first=trackFrame(null,[subject],0);
  const rival={...subject,index:1,left:180,right:280,score:.95};
  assert.equal(trackFrame(first,[rival,subject],250).index,0);
  assert.equal(trackFrame(first,[{...rival,score:.99},subject],250).index,1);
});
