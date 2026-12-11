import * as THREE from 'three';
import { createBiped } from './biped.js';
import { createBipedClips } from './biped-clips.js';
import { createBlendDemo } from './blend-demo.js';
import { createRigView } from './rig-view.js';

/**
 * The blending demos on a procedural biped. `update` returns a status object, reused every
 * frame, describing the state machine.
 * @param {THREE.Scene} scene
 */
export function createBlendScene(scene) {
  const { skeleton, meshes } = createBiped();
  const clips = createBipedClips();
  const rig = createRigView({ skeletons: [skeleton], meshes, clips: [] });
  const demo = createBlendDemo(skeleton, clips, rig.pose);
  scene.add(rig.group);
  const status = { state: '', previous: '', weight: 1 };

  /**
   * @param {import('./blend-demo.js').BlendSettings & { showMesh: boolean, showBones: boolean }} settings
   * @param {number} dt
   */
  function update(settings, dt) {
    demo.update(settings, dt);
    rig.draw();
    rig.setVisibility(settings.showMesh, settings.showBones);
    status.state = demo.machine.state;
    status.previous = demo.machine.previousState ?? '';
    status.weight = demo.machine.fadeWeight;
    return status;
  }

  /** @param {boolean} on */
  function setActive(on) {
    rig.group.visible = on;
  }

  function dispose() {
    scene.remove(rig.group);
    rig.dispose();
  }

  const bounds = new THREE.Box3(new THREE.Vector3(-0.6, 0, -0.6), new THREE.Vector3(0.6, 1.9, 0.6));
  return { clipNames: Object.keys(clips), bounds, update, setActive, dispose };
}
