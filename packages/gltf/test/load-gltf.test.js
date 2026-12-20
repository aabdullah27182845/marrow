import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeWorld, createPose } from '@marrowjs/core';
import { sampleClip } from '@marrowjs/anim';
import { loadGLTF } from '@marrowjs/gltf';
import { embedBuffer, encodeGLB } from '../scripts/gltf-writer.js';
import { buildTentacle } from '../scripts/tentacle.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const glbBytes = fixture('tentacle.glb');
const gltfText = fixture('tentacle.gltf').toString('utf8');
const { json, bin, source } = buildTentacle();

describe('fixtures', () => {
  it('match what the generator script produces', () => {
    expect(Buffer.from(encodeGLB(json, bin)).equals(glbBytes)).toBe(true);
    expect(`${JSON.stringify(embedBuffer(json, bin))}\n`).toBe(gltfText);
  });
});

describe('loadGLTF on the tentacle fixture', () => {
  const result = loadGLTF(glbBytes);

  it('loads identically from .glb bytes, an ArrayBuffer, .gltf text, parsed JSON and { json, buffers }', () => {
    const arrayBuffer = glbBytes.buffer.slice(
      glbBytes.byteOffset,
      glbBytes.byteOffset + glbBytes.byteLength,
    );
    const variants = [
      loadGLTF(arrayBuffer),
      loadGLTF(gltfText),
      loadGLTF(new TextEncoder().encode(gltfText)),
      loadGLTF(JSON.parse(gltfText)),
      loadGLTF({
        json: { ...json, buffers: [{ uri: 'tentacle.bin', byteLength: bin.byteLength }] },
        buffers: [bin],
      }),
    ];
    for (const other of variants) {
      expect(other.skeletons[0].names).toEqual(result.skeletons[0].names);
      expect(Array.from(other.skeletons[0].inverseBind)).toEqual(
        Array.from(result.skeletons[0].inverseBind),
      );
      expect(Array.from(other.meshes[0].primitives[0].positions)).toEqual(
        Array.from(result.meshes[0].primitives[0].positions),
      );
      expect(other.clips.map((c) => c.duration)).toEqual(result.clips.map((c) => c.duration));
    }
  });

  it('builds a parent-first skeleton from out-of-order joints', () => {
    const [skeleton] = result.skeletons;
    expect(result.skeletons).toHaveLength(1);
    expect(skeleton.names).toEqual(['Root', 'Mid', 'Tip', 'TipEnd']);
    expect(Array.from(skeleton.parents)).toEqual([-1, 0, 1, 2]);
    expect(Array.from(result.skins[0].jointToBone)).toEqual([2, 0, 3, 1]);
    expect(Array.from(result.skins[0].boneToNode)).toEqual([2, 3, 4, 5]);
    expect(result.skins[0].name).toBe('TentacleRig');
  });

  it('reads bind transforms, including a joint stored as a matrix', () => {
    const [skeleton] = result.skeletons;
    expect(Array.from(skeleton.bindTranslations)).toEqual([0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
    expect(Array.from(skeleton.bindRotations)).toEqual([
      0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1,
    ]);
    expect(Array.from(skeleton.bindScales)).toEqual(new Array(12).fill(1));
  });

  it('reorders inverse bind matrices to bone order', () => {
    const ibm = result.skeletons[0].inverseBind;
    // Source order is [Tip, Root, TipEnd, Mid]; bone order is [Root, Mid, Tip, TipEnd].
    const sourceJointOfBone = [1, 3, 0, 2];
    sourceJointOfBone.forEach((j, bone) => {
      expect(Array.from(ibm.subarray(bone * 16, bone * 16 + 16))).toEqual(
        Array.from(source.ibm.subarray(j * 16, j * 16 + 16)),
      );
    });
  });

  it('reads interleaved positions and normals, indices, and remapped joints', () => {
    const [mesh] = result.meshes;
    expect(mesh.name).toBe('TentacleMesh');
    expect(mesh.skin).toBe(0);
    const p = mesh.primitives[0];
    expect(p.mode).toBe(4);
    const expectedPositions = [];
    const expectedNormals = [];
    for (let v = 0; v < source.count; v++) {
      expectedPositions.push(...source.interleaved.subarray(v * 6, v * 6 + 3));
      expectedNormals.push(...source.interleaved.subarray(v * 6 + 3, v * 6 + 6));
    }
    expect(Array.from(p.positions)).toEqual(expectedPositions);
    expect(Array.from(p.normals)).toEqual(expectedNormals);
    expect(p.indices).toBeInstanceOf(Uint32Array);
    expect(Array.from(p.indices)).toEqual(Array.from(source.indices));
    expect(p.joints).toBeInstanceOf(Uint16Array);
    const jointToBone = [2, 0, 3, 1];
    expect(Array.from(p.joints)).toEqual(Array.from(source.joints, (j) => jointToBone[j]));
    expect(Array.from(p.weights)).toEqual(Array.from(source.weights));
  });

  it('converts every animation channel into a clip track', () => {
    expect(result.clips.map((c) => [c.name, c.duration, c.tracks.length])).toEqual([
      ['Wave', 2, 5],
      ['Curl', 3, 3],
    ]);
    const wave = result.clips[0];
    expect(wave.tracks.map((t) => [t.bone, t.path, t.interpolation])).toEqual([
      ['Root', 'rotation', 'linear'],
      ['Mid', 'rotation', 'cubic'],
      ['Tip', 'rotation', 'linear'],
      ['Root', 'translation', 'step'],
      ['Mid', 'scale', 'linear'],
    ]);
    const tracks = result.clips.flatMap((c) => c.tracks);
    source.tracks.forEach((src, i) => {
      expect(Array.from(tracks[i].times)).toEqual(Array.from(Float32Array.from(src.times)));
      if (src.short) {
        Array.from(src.values).forEach((q, c) => {
          expect(tracks[i].values[c]).toBeCloseTo(Math.max(q / 32767, -1), 7);
        });
      } else {
        expect(Array.from(tracks[i].values)).toEqual(Array.from(src.values));
      }
    });
  });

  it('plays end to end: sampled keyframes equal the stored keyframes exactly', () => {
    const [skeleton] = result.skeletons;
    const wave = result.clips[0];
    const pose = createPose(skeleton);
    const midRotation = wave.tracks[1];
    for (let k = 0; k < midRotation.times.length; k++) {
      sampleClip(wave, skeleton, midRotation.times[k], pose, { loop: false });
      const from = (k * 3 + 1) * 4;
      expect(Array.from(pose.rotations.subarray(4, 8))).toEqual(
        Array.from(midRotation.values.subarray(from, from + 4)),
      );
    }
    const world = computeWorld(skeleton, pose, new Float32Array(64));
    expect(world.every(Number.isFinite)).toBe(true);
  });
});
