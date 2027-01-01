import fs from 'node:fs';import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createGltfLoader} from '../dist/glb-loader.js';
import {LOCATIONS,RIDE_ASSETS} from '../dist/world3d.js';
globalThis.self=globalThis;
// Node has no GPU bitmap decoder; validate embedded texture payload availability, geometry and native Three.js scene parsing.
globalThis.createImageBitmap=async blob=>{const b=await blob.arrayBuffer();assert.ok(b.byteLength>8);return {width:1,height:1,close(){}};};
const names=[...new Set([...LOCATIONS.flatMap(p=>p.models.map(m=>m[0])),...RIDE_ASSETS])];
const loader=createGltfLoader();
for(const file of names){
 const bytes=fs.readFileSync(new URL('../public/assets/'+file,import.meta.url));assert.equal(bytes.readUInt32LE(0),0x46546c67);assert.equal(bytes.length,bytes.readUInt32LE(8));
 const result=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let meshes=0;result.scene.traverse(o=>{if(o.isMesh)meshes++});const bounds=new T.Box3().setFromObject(result.scene);const size=bounds.getSize(new T.Vector3());
 assert.ok(meshes>0&&size.toArray().every(Number.isFinite)&&Math.max(size.x,size.z)>.0001);
 console.log(file,meshes,'meshes', size.toArray().map(v=>v.toFixed(2)).join(' × '));
}
console.log('PASS: all '+names.length+' uniquely referenced models parsed with the bundled Three.js loader (geometry and embedded texture payloads; no GPU validation).');
