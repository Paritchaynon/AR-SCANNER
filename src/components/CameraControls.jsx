import { useEffect, useState } from 'react';

export default function CameraControls({ video, thai }) {
  const track = video.srcObject?.getVideoTracks()[0];
  const caps = track?.getCapabilities?.() || {};
  const range = caps.zoom;
  const [zoom, setZoom] = useState(() => track?.getSettings().zoom);
  const [busy, setBusy] = useState(false);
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

  async function changeZoom(value) {
    setBusy(true);
    try {
      await track.applyConstraints({ advanced: [{ zoom: value }] });
      const actual = track.getSettings().zoom;
      if (!Number.isFinite(actual) || Math.abs(actual - value) > (range.step || 0.01) / 2) throw Error();
      setZoom(actual);
      setNotice('');
    } catch {
      setNotice(thai ? 'กล้องปรับซูมไม่ได้' : 'Camera could not change zoom');
    } finally {
      setBusy(false);
    }
  }

  return <>
    {range?.max > range?.min && Number.isFinite(zoom) && <label className="lang-toggle">
      {thai ? 'ซูม' : 'Zoom'} {Number(zoom.toFixed(2))}×
      <input aria-label={thai ? 'ซูมกล้อง' : 'Camera zoom'} type="range" style={{ width: '5rem' }}
        min={range.min} max={range.max} step={range.step || 'any'} value={zoom} disabled={busy}
        onChange={event => changeZoom(Number(event.target.value))} />
    </label>}
    {(notice || canPoint) && <small role="status" style={{ position: 'absolute', right: 16, top: 'calc(4rem + env(safe-area-inset-top))', pointerEvents: 'none', background: '#211e19cc', color: 'white', padding: '4px 8px', borderRadius: 8 }}>
      {notice || (thai ? 'แตะภาพเพื่อโฟกัส' : 'Tap to focus')}
    </small>}
    {point && <span aria-hidden="true" style={{ position: 'fixed', left: point.x, top: point.y, transform: 'translate(-50%, -50%)', width: 40, height: 40, border: '2px solid #f9db80', borderRadius: 8, pointerEvents: 'none' }} />}
  </>;
}
