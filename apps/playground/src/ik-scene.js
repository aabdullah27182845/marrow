import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { createIKDemo } from './ik-demo.js';
import { createRigView } from './rig-view.js';
import { createTentacle } from './tentacle.js';

const REACHED = 0x6fdc8c;
const MISSED = 0xff7b72;
const POLE = 0x6cb6ff;

/**
 * The IK demo: a procedural tentacle, a draggable target and pole, and the solver from `settings`
 * applied every frame. Dragging a gizmo pauses camera orbiting.
 * @param {THREE.Scene} scene
 * @param {THREE.Camera} camera
 * @param {HTMLElement} dom
 * @param {{ enabled: boolean }} orbit
 */
export function createIKScene(scene, camera, dom, orbit) {
  const tentacle = createTentacle();
  const rig = createRigView(tentacle);
  const demo = createIKDemo(tentacle.skeletons[0], rig.pose);
  const group = new THREE.Group();
  group.add(rig.group);
  scene.add(group);

  const target = marker(0xffb347, 0.07);
  target.position.set(0.9, 1.6, 0.4);
  const pole = marker(POLE, 0.05);
  pole.position.set(0, 1.2, 1.5);
  group.add(target, pole);

  const gizmos = [target, pole].map((object) => {
    const controls = new TransformControls(camera, dom);
    controls.setSize(0.7);
    controls.attach(object);
    controls.addEventListener('dragging-changed', (e) => {
      orbit.enabled = !e.value;
    });
    scene.add(controls.getHelper());
    return controls;
  });
  const [targetGizmo, poleGizmo] = gizmos;

  let clock = 0;
  let active = true;

  /**
   * Solves and redraws. Returns whether the target was reached.
   * @param {import('./ik-demo.js').IKSettings & { animate: boolean, showMesh: boolean, showBones: boolean }} settings
   * @param {number} dt Seconds since the last frame.
   */
  function update(settings, dt) {
    if (settings.animate && !targetGizmo.dragging) {
      clock += dt;
      target.position.set(
        Math.sin(clock * 0.9) * 1.3,
        1.3 + Math.sin(clock * 1.7) * 0.8,
        Math.cos(clock * 0.6) * 1.1,
      );
    }
    const usePole = settings.solver === 'two-bone' && settings.usePole;
    pole.visible = usePole;
    setGizmo(poleGizmo, active && usePole);

    demo.target[0] = target.position.x;
    demo.target[1] = target.position.y;
    demo.target[2] = target.position.z;
    demo.pole[0] = pole.position.x;
    demo.pole[1] = pole.position.y;
    demo.pole[2] = pole.position.z;
    const reached = demo.solve(settings);

    rig.draw();
    rig.setVisibility(settings.showMesh, settings.showBones);
    target.material.color.setHex(reached ? REACHED : MISSED);
    target.material.emissive.setHex(reached ? REACHED : MISSED);
    return reached;
  }

  /** @param {boolean} on */
  function setActive(on) {
    active = on;
    group.visible = on;
    setGizmo(targetGizmo, on);
    if (!on) setGizmo(poleGizmo, false);
  }

  function dispose() {
    for (const controls of gizmos) {
      scene.remove(controls.getHelper());
      controls.dispose();
    }
    scene.remove(group);
    rig.dispose();
  }

  const bounds = new THREE.Box3(
    new THREE.Vector3(-0.8, 0, -0.8),
    new THREE.Vector3(0.8, tentacle.length, 0.8),
  );
  return { bounds, update, setActive, dispose };
}

/** @param {TransformControls} controls @param {boolean} on */
function setGizmo(controls, on) {
  controls.enabled = on;
  controls.getHelper().visible = on;
}

function marker(color, radius) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 24, 16),
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.4,
      emissive: color,
      emissiveIntensity: 0.25,
    }),
  );
}
