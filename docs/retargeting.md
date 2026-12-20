# Retargeting

Retargeting plays an animation made for one skeleton on another: a different height, different limb lengths, different bone names, or bones whose rest rotations point another way. `@marrowjs/anim` does it in two steps.

```js
import { autoBoneMap, createRetargeter, sampleClip } from '@marrowjs/anim';
import { createPose, resetToBind } from '@marrowjs/core';

const boneMap = autoBoneMap(source, target); // { hips: 'mixamorig:Hips', ... }
const retarget = createRetargeter(source, target, boneMap);
const sourcePose = createPose(source);
const targetPose = createPose(target);

function frame(time) {
  resetToBind(source, sourcePose);
  sampleClip(walk, source, time, sourcePose);
  retarget.apply(sourcePose, targetPose); // writes every target bone
}
```

## How it works

**Rotations transfer in world space.** For each mapped bone, the retargeter measures how far the source bone has turned in the world from its bind pose and turns the target bone by the same amount from its own bind pose. In quaternions, `targetWorld = sourceWorld * inverse(sourceBindWorld) * targetBindWorld`, and the local rotation follows from the target parent's world rotation. Copying local rotations instead only works when both rigs orient every bone identically. When one rig points its bones' local +Y along the bone (as Mixamo and Blender exports do) and the other doesn't, copied rotations bend limbs around the wrong axes. The playground's "Copy rotations directly" toggle shows this.

**Translations keep the target's proportions.** Bones other than the roots keep their own bind translations, so the target's limbs keep their own lengths. A root is a mapped bone with no mapped ancestor, usually the hips. Roots also receive the source root's movement away from its bind position, rotated into the target's frame and scaled by the ratio of the two roots' bind offsets. A character whose hips stand twice as high moves twice as far and bobs twice as much. If the source root sits at the origin (offset zero), the ratio falls back to the ratio of the two skeletons' summed bone lengths.

**Scales transfer as ratios**: a source bone at 1.2 times its bind scale puts its target at 1.2 times the target's bind scale.

**Unmapped target bones** get their bind transform. Unmapped source bones are ignored, but their rotation still reaches mapped descendants through world space.

`apply` allocates nothing and costs about 6 µs for a 60-bone skeleton on a desktop CPU.

## Automatic bone mapping

`autoBoneMap(source, target)` matches bones by what their names describe. `canonicalBone(name)` reduces a name to a body part such as `left.upperarm`, `hips` or `left.index.2`:

- It drops namespaces (`mixamorig:`) and exporter words such as `DEF`, `ORG`, `Bip01`, `jnt` and `bone`.
- It splits camelCase, digits and separators, and reads sides from `Left`, `L`, `_l` and similar.
- It knows common synonyms: `UpLeg` and `thigh`, `Leg` and `shin`, `ForeArm` and `lowerarm`, `clavicle` and `shoulder`.

Spine bones (`spine`, `chest`, `upperchest`, `torso`, `abdomen`) are matched as a chain ordered by depth. The first and last bones of each chain pair up first, then the middles in proportion, so a three-bone spine maps onto a two-bone spine as bottom to bottom and top to top. When several bones describe the same part, the one nearest the root wins. Bones that match nothing are left out of the map.

The map is a plain object, so it can be edited before it's passed to `createRetargeter`.

## Known limitations

- **Both bind poses must be the same stance.** Rotations transfer relative to each bind pose, so a T-pose source on an A-pose target keeps the arms about 45° apart for the whole clip. Put both rigs in the same stance first, or correct the target's bind rotations.
- **Uniform proportions only.** Root motion scales by a single ratio. A character with much longer legs but the same torso moves its hips by the leg ratio, which is usually right, but nothing adjusts stride or arm swing to the new proportions.
- **No foot or hand contact.** Feet that were planted in the source can slide or sink on the target, especially when legs change length a lot or bones are unmapped. Fixing this needs IK (for example `solveTwoBone` from `@marrowjs/ik`) run after `apply`.
- **Only roots translate.** Animated translations on non-root bones (stretchy limbs, facial bones) are replaced by the target's bind translations.
- **Non-uniform scale and shear** in bind poses aren't accounted for. Scales transfer per axis as ratios, which is only exact for uniform scale.
- **Twist distribution differs.** When the target has twist bones or extra spine bones the source lacks, they stay at bind while their mapped neighbours take the whole rotation.
- **Name heuristics can guess wrong.** `autoBoneMap` recognises Mixamo, Unreal, Blender (`DEF-upper_arm.L`) and most generic humanoid names. Helper bones such as `thigh_twist_01_l` read as the part they belong to and lose to the shallower main bone, which is usually what you want. Unusual or non-English names may map wrongly or not at all, so check the map for rigs you haven't tried before.
- **One source bone per target bone.** The map goes from source names to target names, so each source bone drives at most one target bone, and two source bones mapped to the same target bone is an error.

Design notes are in [ADR 0011](./adr/0011-retargeting.md).
