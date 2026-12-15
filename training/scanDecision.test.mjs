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
