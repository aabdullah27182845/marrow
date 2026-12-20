// Regenerates the tentacle fixtures. Run with `npm run fixtures -w @marrowjs/gltf`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { embedBuffer, encodeGLB } from './gltf-writer.js';
import { buildTentacle } from './tentacle.js';

const here = dirname(fileURLToPath(import.meta.url));
const { json, bin } = buildTentacle();
const glb = encodeGLB(json, bin);
const gltf = `${JSON.stringify(embedBuffer(json, bin))}\n`;

const outputs = [
  [resolve(here, '../test/fixtures/tentacle.glb'), glb],
  [resolve(here, '../test/fixtures/tentacle.gltf'), gltf],
  [resolve(here, '../../../apps/playground/public/tentacle.glb'), glb],
];
for (const [path, data] of outputs) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  process.stdout.write(`wrote ${path}\n`);
}
