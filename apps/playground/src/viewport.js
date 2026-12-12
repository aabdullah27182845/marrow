import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createBlendScene } from './blend-scene.js';
import { createIKScene } from './ik-scene.js';
import { createRetargetScene } from './retarget-scene.js';
import { createRigView } from './rig-view.js';

/**
 * Owns the Three.js renderer and the animation loop. React writes into `settings`; the loop
 * reads it every frame and reports through the callbacks, so per-frame values never go through
 * React state.
 *
 * Clip mode plays the loaded asset. The other modes are demo scenes with their own settings
 * under `settings[mode]`.
 * @param {HTMLCanvasElement} canvas
 * @param {{
 *   onFrame: (time: number, duration: number) => void,
 *   onStatus: (mode: 'ik' | 'blend' | 'retarget', status: any) => void,
 * }} callbacks Called every frame: `onFrame` with the clip clock in clip mode, `onStatus` with
 *   the demo scene's result in the other modes (whether IK reached its target, the state
 *   machine's state, or null for retargeting).
 */
export function createViewport(canvas, { onFrame, onStatus }) {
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
    mode: 'clip',
    playing: true,
    speed: 1,
    loop: true,
    clipIndex: 0,
    showMesh: true,
    showBones: true,
    ik: {
      solver: 'fabrik',
      constraints: 'none',
      iterations: 20,
      weight: 1,
      usePole: true,
      maxAngle: Math.PI,
      animate: false,
    },
    blend: {
      demo: 'two-clip',
      clipA: 'walk',
      clipB: 'run',
      weight: 0.5,
      upperBodyOnly: false,
      speed: 1,
      waveRequests: 0,
    },
    retarget: {
      clip: 'walk',
      naive: false,
      speed: 1,
    },
  };
  let rig = null;
  let asset = null;
  let time = 0;
  let last = performance.now();
  let frame = 0;
  let mode = '';
  const scenes = {
    ik: createIKScene(scene, camera, canvas, controls),
    blend: createBlendScene(scene),
    retarget: createRetargetScene(scene),
  };
  const demoClips = scenes.blend.clipNames;
  const boneMap = scenes.retarget.boneMap;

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
    if (settings.mode !== mode) switchMode(settings.mode);

    const demo = scenes[mode];
    if (demo) {
      const own = settings[mode];
      own.showMesh = settings.showMesh;
      own.showBones = settings.showBones;
      onStatus(mode, demo.update(own, dt));
    } else {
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
    }
    resize();
    controls.update();
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(tick);

  /** @param {string} next */
  function switchMode(next) {
    mode = next;
    for (const [name, demo] of Object.entries(scenes)) demo.setActive(name === mode);
    if (rig) rig.group.visible = mode === 'clip';
    const bounds = scenes[mode] ? scenes[mode].bounds : rig?.bounds;
    if (bounds) frameBounds(bounds);
  }

  /** Points the camera at `bounds` from the front right. */
  function frameBounds(bounds) {
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3()).length() || 1;
    controls.target.copy(center);
    camera.position.copy(center).add(new THREE.Vector3(0.8, 0.5, 1).multiplyScalar(size * 1.1));
    camera.near = size / 100;
    camera.far = size * 100;
    camera.updateProjectionMatrix();
  }

  /** Shows a loaded asset in clip mode and frames the camera on it. */
  function setAsset(next) {
    if (rig) {
      scene.remove(rig.group);
      rig.dispose();
    }
    asset = next;
    rig = createRigView(next);
    scene.add(rig.group);
    time = 0;
    rig.group.visible = mode === 'clip';
    if (mode === 'clip') frameBounds(rig.bounds);
  }

  /** @param {number} t Seconds. */
  function seek(t) {
    time = t;
  }

  function dispose() {
    cancelAnimationFrame(frame);
    rig?.dispose();
    for (const demo of Object.values(scenes)) demo.dispose();
    controls.dispose();
    renderer.dispose();
  }

  return { settings, demoClips, boneMap, setAsset, seek, dispose };
}
