import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

function disposeModel(root) {
  root.traverse(object => {
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.filter(Boolean).forEach(material => {
      Object.values(material).forEach(value => value?.isTexture && value.dispose());
      material.dispose();
    });
  });
}

function getScaleValues(scale) {
  const values = String(scale || '1 1 1').trim().split(/[\s,]+/).map(Number);
  return values.length === 3 && values.every(Number.isFinite) ? values : [1, 1, 1];
}

export default function CharacterTurntable({ portrait, modelUrl, scale, animate = true, speed = 1, onInspect }) {
  const tap = useRef(null);
  const { t } = useTranslation();
  const viewer = useRef(null);
  const mount = useRef(null);
  const resetView = useRef(null);
  const [progress, setProgress] = useState(undefined);
  const [modelState, setModelState] = useState(modelUrl ? 'loading' : 'missing');

  function inspectModel() {
    resetView.current?.();
    onInspect?.();
  }


  useEffect(() => {
    const host = mount.current;
    const dialog = viewer.current;
    resetView.current = null;
    if (!modelUrl) {
      setModelState('missing');
      return undefined;
    }

    setProgress(undefined);
    setModelState('loading');
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setModelState('failed');
      return undefined;
    }

    let disposed = false;
    let loadedScene = null;
    let mixer = null;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.matchMedia('(pointer: coarse)').matches ? 1.25 : 2));
    renderer.setSize(148, 132, false);
    host.appendChild(renderer.domElement);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(32, 148 / 132, .1, 100);
    camera.position.set(0, 1.55, 4.4);
    camera.lookAt(0, 1, 0);
    const model = new T.Group();
    scene.add(model);
    scene.add(new T.HemisphereLight(0xfff4d6, 0xa25861, 2));
    const key = new T.DirectionalLight(0xffefd0, 2.4);
    key.position.set(3, 5, 4);
    scene.add(key);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1, 0);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minDistance = 1.6;
    controls.maxDistance = 7;
    controls.autoRotateSpeed = 2.8;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let returnOrbit = null;
    let resumeAt = 0;
    let hintTimer;
    controls.addEventListener('start', () => {
      clearTimeout(hintTimer);
      dialog.classList.add('is-orbiting');
      resumeAt = Infinity;
    });
    controls.addEventListener('end', () => {
      resumeAt = performance.now() + 2400;
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => dialog.classList.remove('is-orbiting'), 850);
    });

    new GLTFLoader().load(modelUrl, gltf => {
      if (disposed) {
        disposeModel(gltf.scene);
        return;
      }
      loadedScene = gltf.scene;
      if (animate && gltf.animations.length) {
        mixer = new T.AnimationMixer(loadedScene);
        mixer.timeScale = speed;
        mixer.clipAction(gltf.animations[0]).play();
      }
      loadedScene.scale.set(...getScaleValues(scale));
      loadedScene.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(loadedScene);
      const center = bounds.getCenter(new T.Vector3());
      const height = Math.max(bounds.max.y - bounds.min.y, .5);
      loadedScene.position.x -= center.x;
      loadedScene.position.y -= bounds.min.y;
      loadedScene.position.z -= center.z;
      loadedScene.updateMatrixWorld(true);
      model.add(loadedScene);
      controls.target.set(0, height / 2, 0);
      camera.position.set(0, height * .9, Math.max(height * 2.3, 2.5));
      camera.near = Math.max(height / 100, .01);
      camera.far = Math.max(height * 20, 100);
      camera.lookAt(controls.target);
      camera.updateProjectionMatrix();
      controls.minDistance = Math.max(height * .5, .8);
      controls.maxDistance = Math.max(height * 6, 7);
      controls.update();
      const front = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      resetView.current = () => {
        const from = new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
        const angle = front.theta - from.theta;
        returnOrbit = { from, angle: Math.atan2(Math.sin(angle), Math.cos(angle)), front, start: performance.now() };
        resumeAt = returnOrbit.start + 2400;
      };
      dialog.classList.add('is-ready');
      setModelState('ready');
    }, event => {
      if (!disposed && event.total > 0) setProgress(Math.min(1, event.loaded / event.total));
    }, () => {
      if (!disposed) setModelState('failed');
    });

    // Keep the old camera frustum as the central reference and draw its surroundings too.
    const backdrop = host.closest('.char-modal-backdrop');
    function fitCanvas() {
      const width = host.clientWidth, height = host.clientHeight;
      if (!width || !height) return;
      let left = 0, top = 0;
      const stage = dialog.closest('.encounter-stage');
      const expanded = !dialog.closest('[inert]') || stage?.classList.contains('morphing-out');
      if (expanded) {
        for (let el = host; el && el !== backdrop; el = el.offsetParent) {
          left += el.offsetLeft;
          top += el.offsetTop;
        }
      }
      const drawWidth = expanded ? backdrop.clientWidth : width;
      const drawHeight = expanded ? backdrop.clientHeight : height;
      Object.assign(renderer.domElement.style, {
        left: -left + 'px', top: -top + 'px', width: drawWidth + 'px', height: drawHeight + 'px'
      });
      renderer.setSize(drawWidth, drawHeight, false);
      camera.setViewOffset(width, height, -left, -top, drawWidth, drawHeight);
    }
    const resize = new ResizeObserver(fitCanvas);
    resize.observe(host);
    resize.observe(backdrop);
    resize.observe(host.closest('.encounter-card'));
    const stageObserver = new MutationObserver(fitCanvas);
    stageObserver.observe(host.closest('.encounter-stage'), { attributes: true, attributeFilter: ['class'] });
    fitCanvas();
    let last = performance.now();
    renderer.setAnimationLoop(() => {
      const now = performance.now();
      mixer?.update(Math.min(.05, (now - last) / 1000));
      const ramp = Math.min(1, Math.max(0, (now - resumeAt) / 850));
      controls.autoRotate = animate && !motion.matches && ramp > 0;
      controls.autoRotateSpeed = 2.8 * ramp * ramp * (3 - 2 * ramp);
      if (returnOrbit) {
        const { from, angle, front, start } = returnOrbit;
        const progress = motion.matches ? 1 : Math.min(1, (now - start) / 480);
        const ease = progress * progress * (3 - 2 * progress);
        camera.position.setFromSphericalCoords(
          T.MathUtils.lerp(from.radius, front.radius, ease),
          T.MathUtils.lerp(from.phi, front.phi, ease),
          from.theta + angle * ease
        ).add(controls.target);
        camera.lookAt(controls.target);
        if (progress === 1) returnOrbit = null;
      } else {
        controls.update(Math.min(.05, (now - last) / 1000));
      }
      last = now;
      renderer.render(scene, camera);
    });

    return () => {
      disposed = true;
      resize.disconnect();
      stageObserver.disconnect();
      clearTimeout(hintTimer);
      dialog.classList.remove('is-orbiting');
      dialog.classList.remove('is-ready');
      resetView.current = null;
      controls.dispose();
      renderer.setAnimationLoop(null);
      if (loadedScene) disposeModel(loadedScene);
      mixer?.stopAllAction();
      if (mixer && loadedScene) mixer.uncacheRoot(loadedScene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [modelUrl, scale, animate, speed]);

  const statusKey = modelState === 'missing'
    ? 'modelNotAssigned'
    : modelState === 'loading'
      ? 'modelLoading'
      : modelState === 'failed'
        ? 'modelLoadFailed'
        : null;

  return <div className="turntable-viewer" ref={viewer}>
    <div className="character-turntable" data-model-state={modelState} ref={mount}
      onPointerDownCapture={e => {
        tap.current = e.isPrimary && e.button === 0 ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
      }}
      onPointerMoveCapture={e => {
        const start = tap.current;
        if (start && Math.hypot(e.clientX-start.x,e.clientY-start.y) > 8) tap.current = null;
      }}
      onPointerCancel={() => { tap.current = null; }}
      onPointerUpCapture={e => {
        const start = tap.current;
        tap.current = null;
        if (start?.id === e.pointerId && Math.hypot(e.clientX-start.x,e.clientY-start.y) <= 8) inspectModel();
      }}>
      {(!modelUrl || modelState === 'failed') && portrait && <img src={portrait} alt="" />}
      {statusKey && <span className="turntable-status">{t(statusKey)}{modelState === 'loading' && (
        <progress className="model-load-progress" max={1} value={progress} aria-label={t(statusKey)} />
      )}</span>}
    </div>
    <button className="model-spark" onClick={inspectModel} aria-label={t('openCharacterInfo')}><span aria-hidden="true">✦</span></button>
  </div>;
}
