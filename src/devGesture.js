export function listenForDevMode(surface, open) {
  let count = 0, last = -Infinity, start, pair, invalid;
  const points = new Map();
  function handle(event) {
    const {type, touches, changedTouches, timeStamp: now} = event;
    if (type === 'touchstart') {
      if (touches.length === changedTouches.length) {
        points.clear();
        start = now;
        pair = invalid = false;
      }
      for (const t of changedTouches) points.set(t.identifier, [t.clientX,t.clientY]);
      if (points.size > 2 || now-start > 130) invalid = true;
      if (touches.length === 2 && !invalid) {
        pair = true;
        if (event.cancelable) event.preventDefault();
      }
    }
    for (const t of changedTouches) {
      const p = points.get(t.identifier);
      if (!p || Math.hypot(t.clientX-p[0], t.clientY-p[1]) > 12) invalid = true;
    }
    if (type === 'touchcancel') invalid = true;
    if (touches.length) return;
    if (!pair || invalid || now-start > 260) {
      count = 0;
      return;
    }
    count = now-last <= 420 ? count+1 : 1;
    last = now;
    if (count === 3) {
      count = 0;
      open();
    }
  }
  const events = ['touchstart','touchmove','touchend','touchcancel'];
  for (const type of events) surface.addEventListener(type,handle,{capture:true,passive:type!=='touchstart'});
  return () => events.forEach(type => surface.removeEventListener(type,handle,true));
}
