import { describe, expect, it } from 'vitest';
import { loadGLTF } from '@marrowjs/gltf';
import { encodeGLB } from '../scripts/gltf-writer.js';
import { buildTentacle } from '../scripts/tentacle.js';

const base64 = (bytes) => Buffer.from(bytes).toString('base64');
const dataUri = (bytes) => `data:application/octet-stream;base64,${base64(bytes)}`;

/** A minimal document with one buffer, optionally holding float data. */
function doc(extra = {}, floats = new Float32Array(0)) {
  const bytes = new Uint8Array(floats.buffer);
  return {
    asset: { version: '2.0' },
    buffers: [{ uri: dataUri(bytes), byteLength: bytes.byteLength }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bytes.byteLength }],
    ...extra,
  };
}

describe('loadGLTF input handling', () => {
  it('returns empty collections for a document with no content', () => {
    expect(loadGLTF({ asset: { version: '2.0' } })).toEqual({
      skeletons: [],
      clips: [],
      meshes: [],
      skins: [],
    });
  });

  it('reads a GLB stored in the middle of a larger buffer', () => {
    const { json, bin } = buildTentacle();
    const glb = encodeGLB(json, bin);
    const big = new Uint8Array(glb.byteLength + 64);
    big.set(glb, 32);
    expect(loadGLTF(big.subarray(32, 32 + glb.byteLength)).skeletons[0].boneCount).toBe(4);
  });

  it.each([
    ['no input', undefined, /no input given/],
    [
      'glTF 1.0',
      { asset: { version: '1.0' } },
      /only glTF 2.x is supported, got asset.version 1.0/,
    ],
    ['a missing asset', {}, /only glTF 2.x/],
    [
      'bad GLB version',
      Uint8Array.from([0x67, 0x6c, 0x54, 0x46, 1, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      /unsupported GLB version 1/,
    ],
    [
      'a GLB without JSON',
      Uint8Array.from([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      /no JSON chunk/,
    ],
    [
      'a truncated GLB chunk',
      Uint8Array.from([
        0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 20, 0, 0, 0, 99, 0, 0, 0, 0x4a, 0x53, 0x4f, 0x4e,
      ]),
      /chunk runs past/,
    ],
    [
      'an external buffer that was not supplied',
      doc({ buffers: [{ uri: 'a.bin', byteLength: 4 }] }),
      /external file "a.bin"/,
    ],
    [
      'a buffer without uri outside a GLB',
      doc({ buffers: [{ byteLength: 4 }] }),
      /buffers\[0\] has no uri/,
    ],
    [
      'a short buffer',
      doc({ buffers: [{ uri: dataUri(new Uint8Array(2)), byteLength: 4 }] }),
      /needs 4 bytes, got 2/,
    ],
    [
      'a non-base64 data URI',
      doc({ buffers: [{ uri: 'data:text/plain,abc', byteLength: 0 }] }),
      /only base64 data URIs/,
    ],
  ])('rejects %s', (_label, input, message) => {
    expect(() => loadGLTF(input)).toThrow(message);
  });
});

describe('loadGLTF accessors', () => {
  const animated = (accessor, values) =>
    doc(
      {
        accessors: [
          { bufferView: 0, componentType: 5126, type: 'SCALAR', count: 1 },
          {
            bufferView: 0,
            byteOffset: 4,
            componentType: 5126,
            type: 'VEC3',
            count: 1,
            ...accessor,
          },
        ],
        nodes: [{ name: 'a' }],
        animations: [
          {
            samplers: [{ input: 0, output: 1 }],
            channels: [{ sampler: 0, target: { node: 0, path: 'scale' } }],
          },
        ],
      },
      values,
    );

  it('reads accessors without a buffer view as zeros', () => {
    const result = loadGLTF(animated({ bufferView: undefined }, new Float32Array([0, 1, 2, 3])));
    expect(Array.from(result.clips[0].tracks[0].values)).toEqual([0, 0, 0]);
    expect(result.clips[0].name).toBe('animation_0');
  });

  it.each([
    ['sparse accessors', { sparse: { count: 1 } }, /accessor 1 is sparse/],
    ['unknown component types', { componentType: 1234 }, /unsupported type VEC3\/1234/],
    ['reads past the buffer view', { count: 2 }, /reads past the end/],
  ])('rejects %s', (_label, accessor, message) => {
    expect(() => loadGLTF(animated(accessor, new Float32Array([0, 1, 2, 3])))).toThrow(message);
  });

  it('rejects a missing accessor and an unknown interpolation', () => {
    const missing = animated({}, new Float32Array([0, 1, 2, 3]));
    missing.animations[0].samplers[0].output = 7;
    expect(() => loadGLTF(missing)).toThrow(/accessor 7 does not exist/);
    const badInterp = animated({}, new Float32Array([0, 1, 2, 3]));
    badInterp.animations[0].samplers[0].interpolation = 'SMOOTH';
    expect(() => loadGLTF(badInterp)).toThrow(/unknown interpolation "SMOOTH"/);
    const badSampler = animated({}, new Float32Array([0, 1, 2, 3]));
    badSampler.animations[0].channels[0].sampler = 3;
    expect(() => loadGLTF(badSampler)).toThrow(/missing sampler/);
  });

  it('skips weights channels and channels without a node', () => {
    const d = animated({}, new Float32Array([0, 1, 2, 3]));
    d.animations[0].channels.push(
      { sampler: 0, target: { node: 0, path: 'weights' } },
      { sampler: 0, target: { path: 'scale' } },
    );
    expect(loadGLTF(d).clips[0].tracks).toHaveLength(1);
  });
});

describe('loadGLTF nodes and skins', () => {
  const identity = [0, 0, 0, 1];
  const skinned = (nodes, skin) => loadGLTF({ asset: { version: '2.0' }, nodes, skins: [skin] });

  it('names unnamed nodes and makes repeated names unique', () => {
    const { skeletons } = skinned(
      [
        { children: [1] },
        { name: 'bone', children: [2] },
        { name: 'bone', children: [3] },
        { name: 'bone_2' },
      ],
      { joints: [0, 1, 2, 3] },
    );
    expect(skeletons[0].names).toEqual(['node_0', 'bone', 'bone_2', 'bone_2_3']);
  });

  it('defaults inverse bind matrices to identity and skips non-joint ancestors', () => {
    const { skeletons, skins } = skinned(
      [
        { name: 'Armature', children: [1], rotation: [0, 0, 1, 0] },
        { name: 'hip', children: [2] },
        { name: 'spacer', children: [3] },
        { name: 'knee', rotation: identity },
      ],
      { joints: [3, 1] },
    );
    const [sk] = skeletons;
    expect(sk.names).toEqual(['hip', 'knee']);
    expect(Array.from(sk.parents)).toEqual([-1, 0]);
    expect(Array.from(sk.inverseBind.subarray(16, 32))).toEqual([
      1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    ]);
    expect(skins[0].name).toBe('skin_0');
  });

  it('rejects skins without joints and nodes with two parents', () => {
    expect(() => skinned([{}], { joints: [] })).toThrow(/skin 0 has no joints/);
    expect(() => skinned([{ children: [2] }, { children: [2] }, {}], { joints: [2] })).toThrow(
      /node 2 has two parents/,
    );
  });
});

describe('loadGLTF meshes', () => {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const meshDoc = (attributes) =>
    doc(
      {
        accessors: [{ bufferView: 0, componentType: 5126, type: 'VEC3', count: 3 }],
        meshes: [{ primitives: [{ attributes, mode: 0 }] }],
      },
      positions,
    );

  it('reads unskinned meshes with only positions', () => {
    const [mesh] = loadGLTF(meshDoc({ POSITION: 0 })).meshes;
    expect(mesh).toMatchObject({ name: 'mesh_0', skin: -1 });
    expect(mesh.primitives[0].mode).toBe(0);
    expect(Array.from(mesh.primitives[0].positions)).toEqual(Array.from(positions));
    expect(mesh.primitives[0].normals).toBeUndefined();
  });

  it('rejects a primitive without positions', () => {
    expect(() => loadGLTF(meshDoc({ NORMAL: 0 }))).toThrow(/mesh 0 has no POSITION/);
  });
});
