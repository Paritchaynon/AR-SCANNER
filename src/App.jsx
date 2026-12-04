import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Scan, X, Maximize2, RotateCcw, Sparkles } from 'lucide-react';
import './guardianField';
import 'mind-ar/dist/mindar-image-aframe.prod.js';
import './App.css';
import { targetsConfig, scanTargets } from './config/targetsConfig';
import IntroBookModal from './components/IntroBookModal';
import CharacterDetailModal from './components/CharacterDetailModal';
import cardFrameImg from './assets/hud/card-frame.png';
import linesImg from './assets/hud/lines.png';

// MindAR runs a synchronous tracking pass for every target during startup.
// Targets with the same tracking tensor dimensions share the compiled kernels.
window.MINDAR.IMAGE.Controller.prototype.dummyRun = async function warmScanner(video) {
  const input = this.inputLoader.loadInput(video);
  try {
    this.cropDetector.detect(input);
    const sizes = new Set();
    const frames = this.tracker.trackingKeyframeList;
    for (const [index, frame] of frames.entries()) {
      const size = frame.width + 'x' + frame.height;
      if (sizes.has(size)) continue;
      sizes.add(size);
      await new Promise(resolve => requestAnimationFrame(resolve));
      this.tracker.track(input, [[1,1,1,1], [1,1,1,1], [1,1,1,1]], index);
    }
  } finally {
    input.dispose();
  }
};

const mobileScanner = window.matchMedia('(pointer: coarse)').matches;
const targetFile = mobileScanner ? 'scanner-mobile.mind' : 'scanner-targets.mind';

const motes = Array.from({ length: 32 }, (_, i) => {
  const angle = i * 2.4;
  const spread = 26 + (i % 7) * 8;
  return {
    '--fan-x': `${Math.cos(angle) * spread}px`,
    '--fan-y': `${Math.sin(angle) * spread - 20}px`,
    '--delay': `${(i % 8) * 38}ms`,
    '--dur': `${1080 + (i % 3) * 85}ms`,
    '--size': `${3 + i % 4}px`,
  };
});

function projectedOrigin(anchor, stage) {
  const { canvas, camera } = anchor.sceneEl;
  if (!canvas || !camera || !stage || !anchor.object3D.visible) return null;
  const point = new window.AFRAME.THREE.Vector3(0, 0, .24);
  anchor.object3D.localToWorld(point).project(camera);
  if (![point.x, point.y, point.z].every(Number.isFinite) || Math.abs(point.z) > 1) return null;
  const view = canvas.getBoundingClientRect();
  const bounds = stage.getBoundingClientRect();
  return {
    '--origin-x': `${view.left + (1 + point.x) * view.width / 2 - bounds.left - bounds.width / 2}px`,
    '--origin-y': `${view.top + (1 - point.y) * view.height / 2 - bounds.top - bounds.height / 2}px`,
  };
}

function App({ simulation = false }) {
  const anchors = simulation ? targetsConfig : scanTargets;
  const { t, i18n } = useTranslation();
  
  // App Intro Modal State
  const [scannerError, setScannerError] = useState(false);
  const [introOpening, setIntroOpening] = useState(false);
  const [showIntroModal, setShowIntroModal] = useState(!simulation);
  const [hasStartedApp, setHasStartedApp] = useState(simulation);

  // States to manage the AR scan & hologram particle flow
  const [isTracking, setIsTracking] = useState(false);
  const [activeTarget, setActiveTarget] = useState(null);
  const [arEffectTargetId, setArEffectTargetId] = useState(null);
  const [captureOrigin, setCaptureOrigin] = useState(null);
  const captureStage = useRef(null);
  const hudLines = useRef(null);
  const scene = useRef(null);
  const [showCharacterModal, setShowCharacterModal] = useState(false);
  const targetRefs = useRef([]);
  const detectionLocked = useRef(false);
  const revealTimer = useRef(null);

  const toggleLanguage = () => {
    const newLang = i18n.language === 'en' ? 'th' : 'en';
    i18n.changeLanguage(newLang);
  };

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.() ||
      document.documentElement.webkitRequestFullscreen?.();
    } else {
      document.exitFullscreen?.() ||
      document.webkitExitFullscreen?.();
    }
  };

  const handleCloseCharacterModal = () => {
    setShowCharacterModal(false);
    setArEffectTargetId(null);
    if (simulation && activeTarget?.id) {
      targetRefs.current
        .find(el => el?.dataset.previewTarget === activeTarget.id)
        ?.dispatchEvent(new Event('targetLost'));
    }
    detectionLocked.current = false;
  };

  const handleCloseIntro = () => {
    setShowIntroModal(false);
    setHasStartedApp(true);
  };

  useEffect(() => {
    if (!hasStartedApp) return;
    const cleanups = targetRefs.current.flatMap((el, index) => {
      if (!el) return [];
      const target = anchors[index];
      let lastOrigin = null;
      function found() {
        if (document.hidden) return;
        setIsTracking(true);
        if (detectionLocked.current) return;
        detectionLocked.current = true;
        lastOrigin = null;
        setActiveTarget({ ...target.data, id: target.id, image: target.data.image });
        setArEffectTargetId(target.id);
        revealTimer.current = setTimeout(() => {
          setCaptureOrigin(projectedOrigin(el, captureStage.current) || lastOrigin || {});
        }, 900);
      }
      const lost = () => {
        lastOrigin = projectedOrigin(el, captureStage.current) || lastOrigin;
        setIsTracking(false);
      };
      el.addEventListener('targetFound', found);
      el.addEventListener('targetLost', lost);
      if (el.object3D?.visible && el.components?.['mindar-image-target']?.invisibleMatrix) found();
      return [() => {
        el.removeEventListener('targetFound', found);
        el.removeEventListener('targetLost', lost);
      }];
    });
    return () => {
      cleanups.forEach(cleanup => cleanup());
      clearTimeout(revealTimer.current);
    };
  }, [hasStartedApp, anchors]);

  useEffect(() => {
    if (!captureOrigin) return;
    // The final mote lands at 1516 ms. Hold the collected light briefly before revealing the card.
    const reveal = setTimeout(() => setShowCharacterModal(true), 1540);
    const timer = setTimeout(() => {
      setArEffectTargetId(null);
      setCaptureOrigin(null);
    }, 1740);
    return () => { clearTimeout(reveal); clearTimeout(timer); };
  }, [captureOrigin]);

  useLayoutEffect(() => {
    if (simulation || !hasStartedApp) return;
    const el = scene.current;
    let ready = false;
    let suspended = false;
    let watchdog;
    const system = () => el.systems?.['mindar-image-system'];
    function suspend() {
      clearTimeout(watchdog);
      suspended = true;
      if (ready) system().pause();
    }
    function resume() {
      if (!ready || !suspended || document.hidden) return;
      suspended = false;
      const ar = system();
      const video = ar.video;
      function requestRecovery() {
        if (document.hidden || !ready) return;
        ready = false;
        setScannerError(true);
      }
      if (video.srcObject?.getVideoTracks()[0]?.readyState !== 'live') {
        requestRecovery();
        return;
      }
      const previousTime = video.currentTime;
      ar.unpause();
      watchdog = setTimeout(() => {
        if (video.paused || video.currentTime === previousTime) requestRecovery();
      }, 1200);
    }
    function onReady() {
      ready = true;
      if (document.hidden) queueMicrotask(suspend);
      else suspended = false;
    }
    const visibility = () => document.hidden ? suspend() : resume();
    const onError = () => setScannerError(true);
    el.addEventListener('arError', onError);
    el.addEventListener('webglcontextlost', onError, true);
    el.addEventListener('arReady', onReady);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', suspend);
    window.addEventListener('pageshow', resume);
    return () => {
      clearTimeout(watchdog);
      el.removeEventListener('arError', onError);
      el.removeEventListener('webglcontextlost', onError, true);
      el.removeEventListener('arReady', onReady);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', suspend);
      window.removeEventListener('pageshow', resume);
    };
  }, [simulation, hasStartedApp]);

  // Gyroscope / Pointer tracking for subtle line motion
  useEffect(() => {
    let animId;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const handleOrientation = (e) => {
      if (e.gamma !== null && e.beta !== null) {
        const clampedGamma = Math.max(-45, Math.min(45, e.gamma));
        const clampedBeta = Math.max(-45, Math.min(45, e.beta - 45));
        targetX = (clampedGamma / 45) * 16;
        targetY = (clampedBeta / 45) * 16;
      }
    };

    const handleMouseMove = (e) => {
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      targetX = ((e.clientX - centerX) / centerX) * 16;
      targetY = ((e.clientY - centerY) / centerY) * 16;
    };

    const updateMotion = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      if (hudLines.current) hudLines.current.style.transform =
        `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
      animId = requestAnimationFrame(updateMotion);
    };

    window.addEventListener('deviceorientation', handleOrientation);
    window.addEventListener('mousemove', handleMouseMove);
    animId = requestAnimationFrame(updateMotion);

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div className="app-container">
      
      {/* Intro Book Modal (Opens on launch, flips like a book to reveal app) */}
      <IntroBookModal 
        isOpen={showIntroModal} 
        onStart={() => setIntroOpening(true)}
        onClose={handleCloseIntro} 
      />

      {/* Lanna Cultural HUD Overlay Frame (Responsive) */}
      <div className={`hud-frame-container ${isTracking ? 'tracking' : ''} ${showCharacterModal ? 'panel-open' : ''}`}>
        <img 
          src={cardFrameImg} 
          alt="Lanna AR Frame" 
          className={`hud-frame-img ${(introOpening || hasStartedApp) ? 'hud-dissolve' : ''}`} 
        />
        
        <img 
          src={linesImg} 
          alt="Lanna Lines" 
          className={`hud-lines-img hud-lines-glow ${(introOpening || hasStartedApp) ? 'hud-dissolve' : ''}`} 
          ref={hudLines}
        />

        <div className="hud-corner-glow"></div>
      </div>

      {/* Lanna Borders */}
      <div className="lanna-top-ornament"></div>
      <div className="lanna-bottom-border"></div>

      {/* UI Overlay */}
      <div className="ui-layer">
        <header className="header">
          <div className="header-actions">
            <button className="fullscreen-btn" onClick={handleFullscreen} aria-label="Fullscreen">
              <Maximize2 size={16} />
            </button>
            <button className="lang-toggle" onClick={toggleLanguage}>
              <Globe size={15} />
              {i18n.language === 'en' ? 'EN' : 'TH'}
            </button>
          </div>
        </header>

        {arEffectTargetId && (
          <div className="hologram-scan-stage" ref={captureStage} style={captureOrigin || undefined}>
            {captureOrigin ? <>
              <div className="capture-flight" aria-hidden="true">
                {motes.map((style, i) => <i key={i} className="stream-particle" style={style} />)}
              </div>
              <div className="capture-core" aria-hidden="true" />
            </> : <div className="world-scan-status">
              <div className="hologram-status-banner"><Sparkles size={15} />{t('hologramFound')}</div>
            </div>}
          </div>
        )}
      </div>

      {/* Center the scanner against the app viewport, independent of safe-area padding. */}
      <div className="scan-layer">
        <div className="scanning-wrapper" aria-hidden={showCharacterModal || !!arEffectTargetId}>
          <div className="scan-viewfinder">
            <div className="corner top-left"></div>
            <div className="corner top-right"></div>
            <div className="corner bottom-left"></div>
            <div className="corner bottom-right"></div>
            <div className="scan-laser"></div>
          </div>
          <p className="scan-instruction-text">{t('scanInstruction')}</p>
        </div>
      </div>

      {/* Character Detail Modal (Rich info: Name, Concept, Inspiration, Story, Colors) */}
      {showCharacterModal && activeTarget && (
        <CharacterDetailModal 
          character={activeTarget}
          onClose={handleCloseCharacterModal}
        />
      )}

      {/* AR Scene with Multi-target Support & 2D Hologram in 3D space */}
      {scannerError && <div className="scanner-recovery" role="alert">
        <p>{t('scannerInterrupted')}</p>
        <button onClick={() => window.location.reload()}>{t('scannerRetry')}</button>
      </div>}
      {hasStartedApp && <div className="ar-container">
        <a-scene ref={scene} embedded="" loading-screen="enabled: false"
          mindar-image={simulation ? undefined : `imageTargetSrc: ${import.meta.env.BASE_URL}${targetFile}; autoStart: true; uiLoading: no; uiScanning: no`}
          color-space="sRGB"
          renderer={mobileScanner ? "alpha: true; antialias: false; maxCanvasWidth: 960; maxCanvasHeight: 960" : "alpha: true; colorManagement: true"}
          vr-mode-ui="enabled: false"
          xr-mode-ui="enabled: false"
          device-orientation-permission-ui="enabled: false"
        >


          <a-camera wasd-controls="enabled: false" position="0 0 0" look-controls="enabled: false"></a-camera>

          {anchors.map((target, idx) => (
            <a-entity 
              key={target.scanIndex ?? target.id}
              data-preview-target={simulation ? target.id : undefined}
              position={simulation ? "0 0 -2" : undefined}
              mindar-image-target={simulation ? undefined : `targetIndex: ${target.scanIndex}`}
              ref={el => targetRefs.current[idx] = el}
            >
              {arEffectTargetId === target.id && <a-entity guardian-field={captureOrigin ? "capturing: true" : "capturing: false"} />}
            </a-entity>
          ))}
        </a-scene>
      </div>}

      {/* Landscape Lock Overlay */}
      <div className="landscape-overlay">
        <RotateCcw className="rotate-icon" size={48} />
        <p>{t('rotateDevice')}</p>
      </div>
    </div>
  );
}

export default App;
