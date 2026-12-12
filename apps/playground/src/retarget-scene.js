import * as THREE from 'three';
import { createBiped } from './biped.js';
import { createBipedClips } from './biped-clips.js';
import { TARGET_OPTIONS, createRetargetDemo } from './retarget-demo.js';
import { createRigView } from './rig-view.js';

const SPACING = 0.7;

/**
 * Two bipeds side by side: the source plays a clip on the left, the differently proportioned
 * target on the right receives it.
 * @param {THREE.Scene} scene
 */
export function createRetargetScene(scene) {
  const source = createBiped();
  const target = createBiped(TARGET_OPTIONS);
  const clips = createBipedClips();
  const sourceRig = createRigView({
    skeletons: [source.skeleton],
    meshes: source.meshes,
    clips: [],
  });
  const targetRig = createRigView(
    { skeletons: [target.skeleton], meshes: target.meshes, clips: [] },
    { color: 0xc9a6e0 },
  );
  const demo = createRetargetDemo(
    source.skeleton,
    target.skeleton,
    clips,
    sourceRig.pose,
    targetRig.pose,
  );
  sourceRig.group.position.x = -SPACING;
  targetRig.group.position.x = SPACING;
  const group = new THREE.Group();
  group.add(sourceRig.group, targetRig.group);
  scene.add(group);

  /**
   * @param {import('./retarget-demo.js').RetargetSettings & { showMesh: boolean, showBones: boolean }} settings
   * @param {number} dt
   */
  function update(settings, dt) {
    demo.update(settings, dt);
    for (const rig of [sourceRig, targetRig]) {
      rig.draw();
      rig.setVisibility(settings.showMesh, settings.showBones);
    }
    return null;
  }

  /** @param {boolean} on */
  function setActive(on) {
    group.visible = on;
  }

  function dispose() {
    scene.remove(group);
    sourceRig.dispose();
    targetRig.dispose();
  }

  const bounds = new THREE.Box3(new THREE.Vector3(-1.3, 0, -0.6), new THREE.Vector3(1.3, 2.1, 0.6));
  return {
    clipNames: Object.keys(clips),
    boneMap: demo.boneMap,
    bounds,
    update,
    setActive,
    dispose,
  };
}
