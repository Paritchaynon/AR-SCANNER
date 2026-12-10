import { useEffect, useState } from 'react';

export default function CameraControls({ video, thai }) {
  const track = video.srcObject?.getVideoTracks()[0];
  const caps = track?.getCapabilities?.() || {};
  const range = caps.zoom;
  const min = range?.min, max = range?.max, step = range?.step;
  const [notice, setNotice] = useState('');
  const [point, setPoint] = useState(null);
  const modes = caps.focusMode || [];
  const mode = ['single-shot', 'continuous'].find(value => modes.includes(value));
  const canPoint = !!navigator.mediaDevices?.getSupportedConstraints?.().pointsOfInterest && !!track && (!modes.length || !!mode);

  useEffect(() => {
    if (!canPoint) return;
    let active = true;
    let pending = false;
    const surface = video.parentElement;
    async function focus(event) {
      if (pending || track.readyState !== 'live') return;
      const rect = video.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      pending = true;
      try {
        await track.applyConstraints({ advanced: [{ pointsOfInterest: [{ x, y }], ...(mode && { focusMode: mode }) }] });
        if (!active) return;
        const applied = track.getSettings().pointsOfInterest?.[0];
        if (!applied || Math.abs(applied.x - x) > 0.03 || Math.abs(applied.y - y) > 0.03) throw Error();
        setNotice('');
        setPoint({ x: event.clientX, y: event.clientY });
      } catch {
        if (active) setNotice(thai ? 'กล้องไม่ยืนยันจุดโฟกัส' : 'Camera could not confirm the focus point');
      } finally {
        pending = false;
      }
    }
    surface.addEventListener('click', focus);
    return () => { active = false; surface.removeEventListener('click', focus); };
  }, [canPoint, mode, track, video, thai]);

  useEffect(() => {
    if (!point && !notice) return;
    const timer = setTimeout(() => { setPoint(null); setNotice(''); }, notice ? 2400 : 750);
    return () => clearTimeout(timer);
  }, [point, notice]);

  useEffect(() => {
    if (!(max > min)) return;
    const surface = video.parentElement;
    let initialDistance = 0, initialZoom = 1;
    let latest = null, applying = false, active = true;
    function distance(touches) {
      return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    }
    async function applyLatest() {
      if (applying) return;
      applying = true;
      try {
        while (active && latest !== null && track.readyState === 'live') {
          const value = latest;
          latest = null;
          await track.applyConstraints({ advanced: [{ zoom: value }] });
        }
      } catch {
        if (active) setNotice(thai ? 'กล้องปรับซูมไม่ได้' : 'Camera could not change zoom');
      } finally { applying = false; }
    }
    function start(event) {
      if (event.touches.length !== 2) { initialDistance = 0; return; }
      event.preventDefault();
      initialDistance = distance(event.touches);
      initialZoom = track.getSettings().zoom ?? min;
    }
    function move(event) {
      if (!initialDistance || event.touches.length !== 2) return;
      event.preventDefault();
      const raw = initialZoom * distance(event.touches) / initialDistance;
      latest = Math.min(max, Math.max(min, step ? min + Math.round((raw - min) / step) * step : raw));
      applyLatest();
    }
    function end(event) {
      if (initialDistance && event.cancelable) event.preventDefault();
      initialDistance = 0;
    }
    const listeners = { touchstart:start, touchmove:move, touchend:end, touchcancel:end };
    for (const [type, handler] of Object.entries(listeners)) surface.addEventListener(type, handler, { passive:false });
    return () => {
      active = false;
      for (const [type, handler] of Object.entries(listeners)) surface.removeEventListener(type, handler);
    };
  }, [video, track, min, max, step, thai]);

  return <>
    {(notice || canPoint) && <small role="status" style={{ position: 'absolute', right: 16, top: 'calc(4rem + env(safe-area-inset-top))', pointerEvents: 'none', background: '#211e19cc', color: 'white', padding: '4px 8px', borderRadius: 8 }}>
      {notice || (thai ? 'แตะภาพเพื่อโฟกัส' : 'Tap to focus')}
    </small>}
    {point && <span aria-hidden="true" style={{ position: 'fixed', left: point.x, top: point.y, transform: 'translate(-50%, -50%)', width: 40, height: 40, border: '2px solid #f9db80', borderRadius: 8, pointerEvents: 'none' }} />}
  </>;
}
