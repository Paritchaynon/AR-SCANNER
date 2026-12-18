import { REQUIRED } from './yolo.js';

// One group follows the live detection. A lost group finishes fading at its last position.
export function createGathering(layer) {
  let active, expiry;
  const fades = new Set();
  function release(confirmed = false) {
    clearTimeout(expiry);
    if (!active) return;
    const group = active;
    active = null;
    group.classList.add(confirmed ? 'collected' : 'scattered');
    const timer = setTimeout(() => {
      group.remove();
      fades.delete(timer);
    }, 420);
    fades.add(timer);
  }
  function update(box, processingMs) {
    if (!box || box.hits === 1) release();
    if (!box) return;
    const x = (box.left + box.right)/2;
    const y = (box.top + box.bottom)/2;
    const radius = Math.min(150,Math.max(46,Math.min(box.right-box.left,box.bottom-box.top)*.56));
    if (!active) {
      active = document.createElement('div');
      active.className = 'scan-motes';
      for (let i=0; i<26; i++) {
        const dot = document.createElement('i');
        const angle = i*2.39996;
        const size = 2 + i%4;
        dot.style.cssText = '--a:'+angle+'rad;--d:'+(1.15+(i%7)*.105)+';--s:'+size+'px;--delay:'+((i%6)*14)+'ms';
        active.append(dot);
      }
      active.style.left = x+'px';
      active.style.top = y+'px';
      active.style.setProperty('--radius',radius+'px');
      layer.append(active);
      // Establish the outer positions before starting the first transition.
      void active.offsetWidth;
    }
    active.style.left = x+'px';
    active.style.top = y+'px';
    active.style.setProperty('--radius',radius+'px');
    active.dataset.stage = String(Math.min(REQUIRED,box.hits));
    extend(processingMs);
  }
  function extend(processingMs=0) {
    if (!active) return;
    clearTimeout(expiry);
    expiry = setTimeout(() => release(), Math.min(3250, Math.max(1100, processingMs+700)));
  }
  return {update,extend,release,dispose(){
    clearTimeout(expiry);
    fades.forEach(clearTimeout);
    fades.clear();
    active = null;
    layer.replaceChildren();
  }};
}
