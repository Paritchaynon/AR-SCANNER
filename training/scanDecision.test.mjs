import test from 'node:test';
import assert from 'node:assert/strict';
import {createScanDecision} from '../src/scanDecision.js';

const botan={id:'target_0',scanIndex:9,data:{name:'Botan'}};
const cat={id:'target_1',scanIndex:31,data:{name:'Ruangkham'}};
function setup(mode='both') {
  let time=0, task;
  const results=[],messages=[];
  const decision=createScanDecision({mode,now:()=>time,
    open:(target,source)=>results.push([target.id,source]),notify:text=>messages.push(text),
    schedule:(fn,delay)=>{task={fn,end:time+delay};return task;},
    cancel:id=>{if(id===task)task=null;}});
  return {...decision,results,messages,tick(ms){time+=ms;if(task && time>=task.end)task.fn();}};
}

for(const order of ['mind-first','yolo-first']){
  test('Botan #9 vs 96.9% Ruangkham: '+order,()=>{
    const s=setup();
    if(order==='mind-first')s.found(botan);
    s.yolo(cat,.969);
    s.tick(250);
    if(order==='yolo-first')s.found(botan);
    s.yolo(cat,.969);
    s.tick(300);
    if(order==='yolo-first')s.tick(250);
    assert.deepEqual(s.results,[['target_0','MindAR #9']]);
    assert.equal(s.messages.length,1);
  });
}
test('lost or ambiguous reference cannot beat genuine Ruangkham',()=>{
  const s=setup();
  s.found(botan);s.tick(300);s.lost(botan);s.tick(400);
  s.found({...botan,conflict:true});
  s.yolo(cat,.96);s.tick(510);s.yolo(cat,.99);
  assert.deepEqual(s.results.map(x=>x[0]),['target_1']);
});
test('no stale delayed match after the image disappears or the tab hides',()=>{
  const s=setup();
  s.yolo(cat,.9);s.tick(300);s.yolo(null);s.tick(300);s.yolo(cat,.9);
  s.found(botan);s.reset();s.tick(2000);
  assert.equal(s.results.length,0);
});
test('both detectors agree without waiting',()=>{
  const s=setup();s.found(cat);s.yolo(cat,.99);s.tick(900);
  assert.deepEqual(s.results,[['target_1','YOLO 99% + MindAR #31']]);
});
test('closing while Botan is still visible does not reopen it as Ruangkham',()=>{
  const s=setup();
  s.found(botan);s.tick(600);
  s.yolo(cat,.99);s.tick(600);s.yolo(cat,.99);
  assert.equal(s.results.length,1);
  s.lost(botan);s.yolo(cat,.99);s.tick(600);s.yolo(cat,.99);
  assert.deepEqual(s.results.map(x=>x[0]),['target_0','target_1']);
});
test('isolated diagnostic modes retain their independent results',()=>{
  for(const [mode,id] of [['watch',null],['yolo','target_1'],['mind','target_0']]){
    const s=setup(mode);s.found(botan);s.yolo(cat,.969);s.tick(1000);
    assert.deepEqual(s.results.map(x=>x[0]),id?[id]:[]);
  }
});

import {trackFrame, REQUIRED} from '../src/yolo.js';
const box={index:0,left:0,right:100,top:0,bottom:100,score:.91};
test('slow inference with one miss reaches the combined information gate',()=>{
  for(const ms of [750,1300,2400]){
    const s=setup();
    let prev, now=0;
    for(const boxes of [[box],[],[box],[box],[box]]){
      assert.equal(s.results.length,0);
      now+=ms+220;
      s.tick(ms+220);
      prev=trackFrame(prev,boxes,now,ms);
      if(!prev?.held)s.yolo(prev?.confirmed?botan:null,box.score,prev?.hits>REQUIRED);
    }
    assert.deepEqual(s.results.map(x=>x[0]),[botan.id]);
  }
});
test('camera stalls and repeat misses still reset slow tracking',()=>{
  const first=trackFrame(null,[box],0,1200);
  assert.equal(trackFrame(first,[box],2600,1200).hits,1);
  const pause=trackFrame(first,[],1420,1200);
  assert.equal(trackFrame(pause,[],2840,1200),null);
  assert.equal(trackFrame(pause,[{...box,index:1}],2840,1200).hits,1);
});

test('YOLO passes the latest screen box to the lantern in every opening path',()=>{
  for(const mode of ['yolo','both','agree']){
    let opened,t=0;
    const s=createScanDecision({mode:mode==='agree'?'both':mode,open:(...args)=>opened=args,now:()=>t});
    if(mode==='agree')s.found(botan);
    if(mode==='both'){s.yolo(botan,.9,false,{...box,left:30});t=600;}
    s.yolo(botan,.92,true,box);
    assert.equal(opened[3],box);
  }
});
