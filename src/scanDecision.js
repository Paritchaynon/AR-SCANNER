// MindAR has one live anchor (maxTrack=1). Never use historical Dev readings as evidence.
export function createScanDecision({mode,open,notify,now=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}) {
  let anchor, timer, candidate, shownAnchor;
  function reset() {
    cancel(timer);
    timer=undefined;
    anchor=null;
    shownAnchor=null;
    candidate=null;
  }
  function accept(target,source,origin,box) {
    const live=anchor;
    reset();
    shownAnchor=live;
    open(target,source,origin,box);
  }
  function found(target,origin) {
    if (mode==='watch' || mode==='yolo' || target.conflict) return;
    cancel(timer);
    shownAnchor=null;
    anchor=target;
    const source='MindAR #'+target.scanIndex;
    if (mode==='mind') return accept(target,source,origin);
    // Give short-lived image matches time to disappear and keep a continuous anchor authoritative.
    timer=schedule(()=>{
      if (anchor!==target) return;
      const disagree=candidate && candidate.id!==target.id;
      if (disagree) notify('ภาพเป้าหมายตรงกับ '+target.data.name+' · YOLO ทาย '+candidate.name);
      accept(target,source,origin);
    },550);
  }
  function lost(target) {
    if (anchor===target || shownAnchor===target) reset();
  }
  function yolo(target,score,continuous=false,box) {
    if (!target) {candidate=null;return;}
    // Closing a character while the same image is still visible must not reopen it as another class.
    if (shownAnchor || mode==='mind' || mode==='watch') return;
    const source='YOLO '+Math.floor(score*1000)/10+'%';
    if (mode==='yolo') return accept(target,source,null,box);
    if (anchor?.id===target.id) return accept(target,source+' + MindAR #'+anchor.scanIndex,null,box);
    const t=now();
    if (!candidate || candidate.id!==target.id || (!continuous && t-candidate.last>850)) {
      candidate={id:target.id,name:target.data.name,start:t,last:t};
    }
    candidate.last=t;
    if (anchor) return;
    // Recheck on a fresh frame. A timeout alone cannot confirm an object that has left the camera.
    if (t-candidate.start>=500) accept(target,source,null,box);
  }
  return {found,lost,yolo,reset};
}
