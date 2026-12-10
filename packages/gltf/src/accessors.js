// @ts-check

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

/** Component type: [byte size, DataView getter, divisor for normalised values]. */
const COMPONENT_TYPES = {
  5120: [1, 'getInt8', 127],
  5121: [1, 'getUint8', 255],
  5122: [2, 'getInt16', 32767],
  5123: [2, 'getUint16', 65535],
  5125: [4, 'getUint32', 0],
  5126: [4, 'getFloat32', 0],
};

/**
 * @typedef {Float32Array | Uint16Array | Uint32Array} OutArray
 * @typedef {Float32ArrayConstructor | Uint16ArrayConstructor | Uint32ArrayConstructor} OutType
 */

/**
 * Reads an accessor into a new tightly packed typed array. Handles byte strides and offsets.
 * Normalised integers become floats in `[-1, 1]` or `[0, 1]` when reading into a
 * `Float32Array`.
 * @param {any} json
 * @param {Uint8Array[]} buffers
 * @param {number} index
 * @param {OutType} [OutType=Float32Array]
 * @returns {OutArray}
 */
export function readAccessor(json, buffers, index, OutType = Float32Array) {
  const accessor = json.accessors?.[index];
  if (!accessor) throw new Error(`loadGLTF: accessor ${index} does not exist`);
  if (accessor.sparse) {
    throw new Error(`loadGLTF: accessor ${index} is sparse, which is not supported yet`);
  }
  const comps = COMPONENTS[accessor.type];
  const info = COMPONENT_TYPES[accessor.componentType];
  if (!comps || !info) {
    throw new Error(
      `loadGLTF: accessor ${index} has unsupported type ${accessor.type}/${accessor.componentType}`,
    );
  }
  const [size, getter, divisor] = info;
  const count = accessor.count;
  const out = new OutType(count * comps);
  if (accessor.bufferView === undefined) return out;

  const view = json.bufferViews[accessor.bufferView];
  const bytes = buffers[view.buffer];
  const stride = view.byteStride ?? comps * size;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const end = start + (count - 1) * stride + comps * size;
  if (count > 0 && end > (view.byteOffset ?? 0) + view.byteLength) {
    throw new Error(`loadGLTF: accessor ${index} reads past the end of its buffer view`);
  }
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const normalize = accessor.normalized === true && OutType === Float32Array && divisor > 0;
  for (let i = 0, o = 0; i < count; i++) {
    const at = start + i * stride;
    for (let c = 0; c < comps; c++, o++) {
      const value = data[getter](at + c * size, true);
      out[o] = normalize ? Math.max(value / divisor, -1) : value;
    }
  }
  return out;
}
