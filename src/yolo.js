export const SIZE = 256;
export const DISPLAY = .80;
export const THRESHOLD = .85;
export const REQUIRED = 3;

export function overlap(a,b) {
  const w = Math.max(0, Math.min(a.right,b.right)-Math.max(a.left,b.left));
  const h = Math.max(0, Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
  const area = box => (box.right-box.left)*(box.bottom-box.top);
  return w*h / (area(a)+area(b)-w*h || 1);
}

// YOLO11 returns [batch, cx/cy/w/h + class probabilities, boxes].
export function detections({ data, dims }) {
  if (dims.length !== 3 || dims[0] !== 1 || dims[1] !== 15) throw Error('Unexpected character model');
  const stride = dims[2];
  const candidates = [];
  for (let j=0; j<stride; j++) {
    let score=0, index=-1;
    for (let i=0; i<11; i++) {
      const value=data[(4+i)*stride+j];
      if (value>score) { score=value; index=i; }
    }
    if (score<DISPLAY) continue;
    const x=data[j], y=data[j+stride], w=data[j+2*stride], h=data[j+3*stride];
    if (w<8 || h<8) continue;
    candidates.push({index,score,left:x-w/2,top:y-h/2,right:x+w/2,bottom:y+h/2});
  }
  const boxes=[];
  for (const box of candidates.sort((a,b)=>b.score-a.score)) {
    if (!boxes.some(other=>overlap(other,box)>.45)) boxes.push(box);
    if (boxes.length===8) break;
  }
  return boxes;
}

// MindAR positions the video beyond the screen edges to fill its container.
// Fit only the visible area into the square input, preserving its proportions.
export function cameraFrame(video, view) {
  const left=Math.max(video.left,view.left), top=Math.max(video.top,view.top);
  const width=Math.min(video.right,view.right)-left;
  const height=Math.min(video.bottom,view.bottom)-top;
  if (width<=0 || height<=0) return null;
  const scale=SIZE/Math.max(width,height);
  const dx=(SIZE-width*scale)/2, dy=(SIZE-height*scale)/2;
  return {
    draw(ctx, el) {
      const sx=el.videoWidth/video.width, sy=el.videoHeight/video.height;
      ctx.fillStyle='#727272';
      ctx.fillRect(0,0,SIZE,SIZE);
      ctx.drawImage(el,(left-video.left)*sx,(top-video.top)*sy,width*sx,height*sy,
        dx,dy,width*scale,height*scale);
    },
    project(box) {
      const x=v=>left+Math.min(width,Math.max(0,(v-dx)/scale));
      const y=v=>top+Math.min(height,Math.max(0,(v-dy)/scale));
      const rect={left:x(box.left),right:x(box.right),top:y(box.top),bottom:y(box.bottom)};
      const visible=(rect.right-rect.left)*(rect.bottom-rect.top)*scale*scale;
      if (visible < .8*(box.right-box.left)*(box.bottom-box.top)) return null;
      return {...box,...rect};
    },
  };
}

export function advance(prev, box) {
  if (!box || box.score<THRESHOLD) return null;
  const same=prev && prev.index===box.index && overlap(prev,box)>=.25;
  return {...box,hits:same ? prev.hits+1 : 1};
}

// Preserve one missed sample without treating it as a fresh detection.
export function trackFrame(previous, boxes, now, processingMs=0) {
  // Credit only time spent waiting for inference, never a paused camera.
  const credit = Math.min(2400, Math.max(0, processingMs-150));
  const allowance = credit + (previous?.heldCredit ?? 0);
  const prev = previous && now-previous.lastSeen <= 850 + allowance ? previous : null;
  const best = boxes[0];
  const nearby = prev && boxes.find(b => b.index===prev.index && overlap(prev,b)>=.25);
  const box = nearby && nearby.score>=THRESHOLD && best.score-nearby.score<=.05 ? nearby : best;
  const hit = advance(prev,box);
  if (!hit) {
    if (!prev || prev.held || (box && !nearby) || now-prev.lastSeen>550+credit) return null;
    return {...prev,heldCredit:credit,held:true,confirmed:false};
  }
  return {...hit,lastSeen:now,held:false,confirmed:hit.hits>=REQUIRED,box};
}
