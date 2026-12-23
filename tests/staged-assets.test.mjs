import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PUBLIC_STAGED_ASSETS } from '../dist/glb-loader.js';

assert.equal(PUBLIC_STAGED_ASSETS.length, 11);
assert.ok(!PUBLIC_STAGED_ASSETS.includes('sonic_rangers_tree_pack.glb'));
assert.ok(!fs.existsSync(new URL('../public/assets/sonic_rangers_tree_pack.glb', import.meta.url)));
for (const file of PUBLIC_STAGED_ASSETS) {
  const bytes = fs.readFileSync(new URL('../public/assets/' + file, import.meta.url));
  assert.equal(bytes.readUInt32LE(0), 0x46546c67);
  assert.equal(bytes.length, bytes.readUInt32LE(8));
}
console.log('PASS: 11 public staged GLBs present; private tree pack excluded.');
