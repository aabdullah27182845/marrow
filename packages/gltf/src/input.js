// @ts-check

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

/**
 * What `loadGLTF` accepts:
 * - an `ArrayBuffer` or typed array holding a `.glb` file or `.gltf` JSON text,
 * - `.gltf` JSON as a string or a parsed object,
 * - `{ json, buffers }`, where `json` is any of the above and `buffers[i]` supplies the bytes of
 *   `json.buffers[i]` when it points to an external file.
 * @typedef {ArrayBuffer | ArrayBufferView | string | object} GLTFInput
 */

/**
 * @typedef {object} ParsedInput
 * @property {any} json The glTF JSON document.
 * @property {Uint8Array | undefined} bin The GLB binary chunk, if any.
 * @property {ArrayLike<ArrayBuffer | ArrayBufferView | undefined>} external
 */

/**
 * @param {ArrayBuffer | ArrayBufferView} data
 * @returns {Uint8Array}
 */
function toBytes(data) {
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/**
 * Splits a GLB container into its JSON document and binary chunk.
 * @param {Uint8Array} bytes
 * @returns {{ json: any, bin: Uint8Array | undefined }}
 */
export function parseGLB(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) {
    throw new Error('loadGLTF: not a GLB file (bad magic number)');
  }
  const version = view.getUint32(4, true);
  if (version !== 2) throw new Error(`loadGLTF: unsupported GLB version ${version}`);
  const length = Math.min(view.getUint32(8, true), bytes.byteLength);
  let json;
  let bin;
  for (let offset = 12; offset + 8 <= length;) {
    const chunkLength = view.getUint32(offset, true);
    const chunkType = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + chunkLength > length) throw new Error('loadGLTF: GLB chunk runs past the file end');
    const data = bytes.subarray(start, start + chunkLength);
    if (chunkType === CHUNK_JSON && json === undefined) {
      json = JSON.parse(new TextDecoder().decode(data));
    } else if (chunkType === CHUNK_BIN && bin === undefined) {
      bin = data;
    }
    offset = start + chunkLength;
  }
  if (json === undefined) throw new Error('loadGLTF: GLB file has no JSON chunk');
  return { json, bin };
}

/**
 * @param {ArrayBuffer | ArrayBufferView | string | object} data
 * @returns {{ json: any, bin: Uint8Array | undefined }}
 */
function parseDocument(data) {
  if (typeof data === 'string') return { json: JSON.parse(data), bin: undefined };
  if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
    const bytes = toBytes(data);
    const isGLB =
      bytes.byteLength >= 4 &&
      new DataView(bytes.buffer, bytes.byteOffset, 4).getUint32(0, true) === GLB_MAGIC;
    if (isGLB) return parseGLB(bytes);
    return { json: JSON.parse(new TextDecoder().decode(bytes)), bin: undefined };
  }
  return { json: data, bin: undefined };
}

/**
 * Normalises every accepted input form into a JSON document plus binary sources.
 * @param {GLTFInput} input
 * @returns {ParsedInput}
 */
export function parseInput(input) {
  if (input === null || input === undefined) throw new Error('loadGLTF: no input given');
  const wrapped =
    typeof input === 'object' && !ArrayBuffer.isView(input) && 'json' in input
      ? /** @type {{ json: any, buffers?: any[] }} */ (input)
      : undefined;
  const { json, bin } = parseDocument(wrapped ? wrapped.json : input);
  const version = json?.asset?.version;
  if (typeof version !== 'string' || !version.startsWith('2.')) {
    throw new Error(`loadGLTF: only glTF 2.x is supported, got asset.version ${version}`);
  }
  return { json, bin, external: wrapped?.buffers ?? [] };
}

/**
 * Decodes a base64 `data:` URI into bytes.
 * @param {string} uri
 * @returns {Uint8Array}
 */
export function decodeDataUri(uri) {
  const comma = uri.indexOf(',');
  if (comma < 0 || !uri.slice(0, comma).endsWith(';base64')) {
    throw new Error('loadGLTF: only base64 data URIs are supported');
  }
  const text = atob(uri.slice(comma + 1));
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes;
}

/**
 * Resolves the bytes of every `json.buffers` entry.
 * @param {ParsedInput} parsed
 * @returns {Uint8Array[]}
 */
export function resolveBuffers({ json, bin, external }) {
  return (json.buffers ?? []).map((buffer, i) => {
    let bytes;
    if (buffer.uri === undefined) {
      if (i !== 0 || !bin) throw new Error(`loadGLTF: buffers[${i}] has no uri and no GLB data`);
      bytes = bin;
    } else if (buffer.uri.startsWith('data:')) {
      bytes = decodeDataUri(buffer.uri);
    } else if (external[i]) {
      bytes = toBytes(/** @type {ArrayBuffer | ArrayBufferView} */ (external[i]));
    } else {
      throw new Error(
        `loadGLTF: buffers[${i}] points to the external file "${buffer.uri}". ` +
          `Pass its bytes as { json, buffers: [...] }.`,
      );
    }
    if (bytes.byteLength < buffer.byteLength) {
      throw new Error(
        `loadGLTF: buffers[${i}] needs ${buffer.byteLength} bytes, got ${bytes.byteLength}`,
      );
    }
    return bytes;
  });
}
