// Minimal glTF writing helpers for the fixture script. Not part of the published package.

/** Accumulates 4-byte-aligned buffer views and accessors into a glTF document. */
export class BinWriter {
  constructor(json) {
    this.json = json;
    this.parts = [];
    this.length = 0;
  }

  view(typed, { byteStride, target } = {}) {
    const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const view = { buffer: 0, byteOffset: this.length, byteLength: bytes.byteLength };
    if (byteStride) view.byteStride = byteStride;
    if (target) view.target = target;
    this.parts.push(bytes);
    this.length += bytes.byteLength;
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) {
      this.parts.push(new Uint8Array(pad));
      this.length += pad;
    }
    return this.json.bufferViews.push(view) - 1;
  }

  accessor(bufferView, componentType, type, count, extra = {}) {
    return this.json.accessors.push({ bufferView, componentType, type, count, ...extra }) - 1;
  }

  bytes() {
    const out = new Uint8Array(this.length);
    let offset = 0;
    for (const part of this.parts) {
      out.set(part, offset);
      offset += part.byteLength;
    }
    return out;
  }
}

/** Packs glTF JSON and a binary buffer into a GLB container. */
export function encodeGLB(json, bin) {
  const text = new TextEncoder().encode(JSON.stringify(json));
  const jsonLength = Math.ceil(text.byteLength / 4) * 4;
  const binLength = Math.ceil(bin.byteLength / 4) * 4;
  const total = 12 + 8 + jsonLength + 8 + binLength;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.fill(0x20, 20, 20 + jsonLength);
  out.set(text, 20);
  const binStart = 20 + jsonLength;
  view.setUint32(binStart, binLength, true);
  view.setUint32(binStart + 4, 0x004e4942, true);
  out.set(bin, binStart + 8);
  return out;
}

/** Returns the glTF JSON with the binary buffer embedded as a base64 data URI. */
export function embedBuffer(json, bin) {
  const copy = structuredClone(json);
  copy.buffers[0].uri = `data:application/octet-stream;base64,${Buffer.from(bin).toString('base64')}`;
  return copy;
}
