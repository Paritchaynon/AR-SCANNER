import {createGathering} from './gathering';
import './gathering.css';
import { useEffect, useRef, useState } from 'react';
import ScannerWorker from './yolo.worker.js?worker';
import mjs from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url';
import wasm from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
import classes from './config/yoloClasses.json';
import { targetsConfig } from './config/targetsConfig';
import { SIZE, DISPLAY, THRESHOLD, REQUIRED, trackFrame, cameraFrame } from './yolo';

import {debug, gate, traceScan} from './scanDebug';
import {sha256 as modelHash} from './config/yoloAudit.json';
const ids = Object.keys(classes);
const targets = Object.entries(classes).map(([id, file]) =>
  targetsConfig.find(t => t.id === id && t.data.modelFile === file));
const percent = score => Math.floor(score * 1000)/10 + '%';

function DebugBox({ box, confirmed }) {
  const {left,top,right,bottom,index,score} = box;
  const color = confirmed ? '#69ffd0' : '#ffd071';
  const labelWidth = Math.min(208,window.innerWidth-12);
  const labelLeft = Math.max(6,Math.min(left,window.innerWidth-labelWidth-6));
  return <>
    <div data-yolo-box={index} style={{ position:'fixed',left,top,width:right-left,height:bottom-top,
      border:'2px solid '+color,borderRadius:6,boxShadow:'0 0 0 1px #0008' }} />
    <span style={{ position:'fixed',left:labelLeft,top:top>32?top-30:top+3,background:'#151620ed',color,
      padding:'4px 7px',borderRadius:5,maxWidth:labelWidth,fontSize:13,lineHeight:'20px' }}>
      {targets[index].data.name} · {percent(score)}
    </span>
  </>;
}

export default function YoloScanner({ video, locked, onDetect, boxesOnly = false }) {
  const layer = useRef(null);
  const showBoxes = useRef(false);
  useEffect(() => {
    showBoxes.current = boxesOnly;
    if (!boxesOnly && !debug) report(null);
  }, [boxesOnly]);
  const [reading, report] = useState({ status:'กำลังโหลด', boxes:[] });
  useEffect(() => {
    const motes = createGathering(layer.current);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let sentAt, worker, timer, streak, frame, lastTime = -1, generation = 0, sentGeneration, clearTimer;
    function reset() {
      motes.release(locked.current);
      generation++;
      onDetect.current?.(null);
      streak = null;
      if (debug || showBoxes.current) report(null);
    }
    function stop() {
      motes.dispose();
      clearTimeout(timer);
      clearTimeout(clearTimer);
      worker?.terminate();
      document.removeEventListener('visibilitychange', reset);
      window.removeEventListener('resize', reset);
    }
    function fail(error) {
      stop();
      console.warn('YOLO', error);
      if (debug) report({status:'ใช้งานไม่ได้ · ยังใช้ MindAR ได้',boxes:[]});
    }
    function next() {
      timer = setTimeout(scan, 220);
    }
    function scan() {
      if (locked.current) {
        motes.release(true);
        streak = null;
        return next();
      }
      frame = cameraFrame(video.getBoundingClientRect(),video.parentElement.getBoundingClientRect());
      if (!frame || document.hidden || video.paused || video.readyState < 2) {
        reset();
        return next();
      }
      if (video.currentTime === lastTime) {
        if (streak && performance.now()-streak.lastSeen>850+(streak.heldCredit ?? 0)) reset();
        return next();
      }
      try {
        sentAt = performance.now();
        lastTime = video.currentTime;
        frame.draw(ctx,video);
        const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
        sentGeneration = generation;
        worker.postMessage(pixels, [pixels.buffer]);
      } catch (error) { fail(error); }
    }
    try {
      worker = new ScannerWorker();
      document.addEventListener('visibilitychange', reset);
      window.addEventListener('resize', reset);
      worker.onerror = fail;
      worker.onmessage = ({ data }) => {
        if (data.error) return fail(data.error);
        if (data.ready) return scan();
        if (document.hidden || locked.current || sentGeneration !== generation) {
          reset();
          return next();
        }
        if (debug) traceScan('scores', data.scores.map(s=>({id:ids[s.index],score:s.score})));
        const boxes = data.boxes.filter(box=>targets[box.index]).map(frame.project).filter(Boolean);
        const now = performance.now();
        const processingMs = now - sentAt;
        if (processingMs > 3000 || video.paused) {
          reset();
          return next();
        }
        streak = trackFrame(streak, boxes, now, processingMs);
        const best = streak?.box ?? boxes[0];
        const matched = !!streak?.confirmed;
        if (debug || showBoxes.current) {
          const status = streak?.held ? 'รอจับตัวเดิมอีกครั้ง' : !best ? 'ยังไม่พบตัวละคร' : matched ? (gate==='both'?'กำลังเทียบกับ MindAR':'YOLO ผ่านเกณฑ์') :
            streak ? 'กำลังยืนยัน '+streak.hits+'/'+REQUIRED : 'ยังไม่ถึงเกณฑ์';
          report({boxes,status,matched:matched ? best : null});
          clearTimeout(clearTimer);
          clearTimer = setTimeout(()=>report(null),matched ? 900 : 1500);
        }
        // Pause both the comparison and the particles until fresh evidence arrives.
        if (streak?.held) {
          motes.extend(processingMs);
          return next();
        }
        onDetect.current?.(matched ? targets[best.index] : null, best?.score, matched && streak.hits > REQUIRED, matched ? best : null);
        if (locked.current) {
          motes.release(true);
          streak = null;
        } else if (gate !== 'mind') motes.update(streak, processingMs);
        next();
      };
      worker.postMessage({
        debug,
        model: new URL(import.meta.env.BASE_URL + 'characters.onnx?v=' + modelHash.slice(0,16), location.href).href,
        mjs: new URL(mjs, location.href).href,
        wasm: new URL(wasm, location.href).href,
      });
    } catch (error) { fail(error); }
    return stop;
  }, [video, locked, onDetect]);

  return <>
    <div ref={layer} aria-hidden="true" style={{pointerEvents:'none'}} />
    {(debug || boxesOnly) && reading && <div style={{position:'fixed',inset:0,zIndex:9999,pointerEvents:'none'}}>
    {debug && <output style={{position:'absolute',top:'10%',left:'50%',transform:'translateX(-50%)',
      background:'#201821ed',color:'#ffdf99',padding:'7px 12px',borderRadius:12,textAlign:'center',
      fontSize:13,width:'max-content',maxWidth:'95%'}}>
      YOLO · {reading.status}<br/>กรอบ ≥ {percent(DISPLAY)} · เปิด ≥ {percent(THRESHOLD)} × {REQUIRED} ครั้ง
    </output>}
    {reading.boxes.map((box,i)=><DebugBox key={i} box={box} confirmed={box===reading.matched} />)}
    </div>}
  </>;
}
