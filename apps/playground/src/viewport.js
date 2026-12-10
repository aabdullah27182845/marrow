import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createRigView } from './rig-view.js';

/**
 * Owns the Three.js renderer and the animation loop. React writes into `settings`; the loop
 * reads it every frame and reports the clock through `onFrame`, so per-frame values never go
 * through React state.
 * @param {HTMLCanvasElement} canvas
 * @param {(time: number, duration: number) => void} onFrame
 */
export function createViewport(canvas, onFrame) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14171c);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2622, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const grid = new THREE.GridHelper(10, 20, 0x3a4250, 0x262b33);
  scene.add(grid);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 200);
  camera.position.set(3, 2.5, 4);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;

  const settings = {
    playing: true,
    speed: 1,
    loop: true,
    clipIndex: 0,
    showMesh: true,
    showBones: true,
  };
  let rig = null;
  let asset = null;
  let time = 0;
  let last = performance.now();
  let frame = 0;

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    }
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const clip = asset?.clips[settings.clipIndex];
    const duration = clip ? clip.duration : 0;
    if (settings.playing && duration > 0) {
      time += dt * settings.speed;
      if (!settings.loop && time > duration) time = duration;
    }
    if (rig) {
      rig.setVisibility(settings.showMesh, settings.showBones);
      rig.update(settings.clipIndex, time, settings.loop);
    }
    onFrame(settings.loop && duration > 0 ? time % duration : time, duration);
    resize();
    controls.update();
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(tick);

  /** Shows a loaded asset and frames the camera on it. */
  function setAsset(next) {
    if (rig) {
      scene.remove(rig.group);
      rig.dispose();
    }
    asset = next;
    rig = createRigView(next);
    scene.add(rig.group);
    time = 0;
    const center = rig.bounds.getCenter(new THREE.Vector3());
    const size = rig.bounds.getSize(new THREE.Vector3()).length() || 1;
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(0.8, 0.5, 1).multiplyScalar(size * 1.1));
    camera.near = size / 100;
    camera.far = size * 100;
    camera.updateProjectionMatrix();
  }

  /** @param {number} t Seconds. */
  function seek(t) {
    time = t;
  }

  function dispose() {
    cancelAnimationFrame(frame);
    rig?.dispose();
    controls.dispose();
    renderer.dispose();
  }

  return { settings, setAsset, seek, dispose };
}
