import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Focus } from 'lucide-react';
import { createPortal } from 'react-dom';
import './CardPreview.css';

export default function CardPreview({ image, backImage, name, origin, onOpenChange, closeSignal = 0 }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const dialog = useRef(null);
  const lastCloseSignal = useRef(closeSignal);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => {
      dialog.current?.close();
      setOpen(false);
      setClosing(false);
      onOpenChange?.(false);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480);
    return () => clearTimeout(timer);
  }, [closing, onOpenChange]);
  const trigger = useRef(null);
  const destination = useRef(null);
  useLayoutEffect(() => {
    if (!open) return;
    const node = dialog.current;
    if (!node.open) node.showModal();
    function measure() {
      const end = destination.current.getBoundingClientRect();
      const start = (origin?.current || trigger.current).getBoundingClientRect();
      for (const [key, value] of Object.entries({
        left: end.left, top: end.top, dx: start.left - end.left, dy: start.top - end.top
      })) node.style.setProperty('--button-' + key, value + 'px');
    }
    measure();
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => node.classList.add('card-shown'));
    });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [open, origin]);
  useEffect(() => {
    if (closeSignal !== lastCloseSignal.current) {
      lastCloseSignal.current = closeSignal;
      if (open) setClosing(true);
    }
  }, [closeSignal, open]);
  const [rotation, setRotation] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const node = dialog.current;
    const closeOnEscape = event => { event.preventDefault(); setClosing(true); };
    node?.addEventListener('cancel', closeOnEscape);
    return () => node?.removeEventListener('cancel', closeOnEscape);
  }, [open]);

  function pointerDown(event) {
    event.currentTarget.dataset.dragging = "true";
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1) {
      gesture.current = { x: event.clientX, y: event.clientY, rx: rotation.x, ry: rotation.y };
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  }

  function pointerMove(event) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 1 && gesture.current?.x !== undefined) {
      const start = gesture.current;
      setRotation({ x: Math.max(-38, Math.min(38, start.rx - (event.clientY - start.y) * .45)), y: start.ry + (event.clientX - start.x) * .85 });
    } else if (pointers.current.size === 2 && gesture.current?.distance) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(Math.max(.65, Math.min(2.2, gesture.current.zoom * distance / gesture.current.distance)));
    }
  }

  function pointerUp(event) {
    pointers.current.delete(event.pointerId);
    if (!pointers.current.size) delete event.currentTarget.dataset.dragging;
    gesture.current = null;
    if (pointers.current.size === 1) {
      const [point] = pointers.current.values();
      gesture.current = { x: point.x, y: point.y, rx: rotation.x, ry: rotation.y };
    }
  }

  return <>
    <button ref={trigger} className="studio-card-open" type="button" onClick={() => { pointers.current.clear(); gesture.current = null; setClosing(false); setOpen(true); onOpenChange?.(true); setRotation({x:0,y:0}); setZoom(1); }}>
      ดูการ์ด
    </button>
    {open && createPortal(<dialog ref={dialog} className={`card-preview-dialog${closing ? " card-preview-closing" : ""}`} aria-label={`การ์ด ${name}`}>
      <div className="card-preview-backdrop" onClick={event => {if (event.target === event.currentTarget) setClosing(true);}}>
      <div className="card-preview-panel">
        <span ref={destination} className="card-preview-close" aria-hidden="true" />
        <p className="card-preview-title">{name}</p>
        <div className="card-preview-stage" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={event => { event.preventDefault(); setZoom(value => Math.max(.65, Math.min(2.2, value - event.deltaY * .001))); }}>
          <div className="card-preview-arrival">
            <div className="card-preview-object" 
              style={{'--card-zoom': zoom, '--card-rotate-x': `${rotation.x}deg`, '--card-rotate-y': `${rotation.y}deg`}}>
              <div className="card-preview-face card-preview-front"><img src={image} alt={`ด้านหน้าการ์ด ${name}`} draggable="false" /></div>
              <div className="card-preview-face card-preview-reverse" aria-label="ด้านหลังลายการ์ด">{backImage ? <img src={backImage} alt={`ด้านหลังการ์ด ${name}`} draggable="false" /> : <><span className="card-reverse-mark">✦</span><span className="card-reverse-name">{name}</span><span className="card-reverse-mark">✦</span></>}</div>
            </div>
          </div>
        </div>
        <div className="card-preview-controls">
          <button type="button" onClick={() => { setRotation({ x: 0, y: 0 }); setZoom(1); }}><Focus size={17} strokeWidth={1.7} aria-hidden="true" />Recenter</button>
        </div>
        <small className="card-preview-hint">ลากเพื่อหมุน · จีบสองนิ้วหรือใช้ล้อเมาส์เพื่อซูม</small>
      </div>
      </div>
        <button className="char-close-btn card-morph-button" type="button" aria-label="ปิดการ์ด" onClick={() => setClosing(true)}><span className="close-strokes" aria-hidden="true"><i/><i/></span></button>
    </dialog>, document.body)}
  </>;
}
