import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('Home_Among_the_Gums_3D.html',root),'utf8');
const a=html.indexOf('<script>')+8,b=html.indexOf('</script>',a);
const code=html.slice(a,b);const context=vm.createContext({console,performance,setTimeout,clearTimeout,TextDecoder,TextEncoder,URL,Blob,fetch});
vm.runInContext(code,context,{timeout:10000});
assert.equal(typeof context.Gums3D.open3D,'function');assert.equal(typeof context.Gums3D.openRiding,'function');
const assets=context.GUMS_ASSET_URLS;assert.ok(Object.keys(assets).length>=18);assert.ok(!Object.keys(assets).includes('sonic_rangers_tree_pack.glb'));
assert.ok(Object.keys(assets).includes('arabian-horse.glb'));
assert.ok(Object.keys(assets).includes('seaside_fishermen_diorama.glb'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const [n,url] of Object.entries(assets)){const data=Buffer.from(url.split(',')[1],'base64');assert.equal(sha(data),sha(fs.readFileSync(new URL('public/assets/'+n,root))),n);}
const draco=context.GUMS_DRACO;assert.ok(draco,'Draco decoder must be embedded for offline compressed models');
assert.equal(sha(Buffer.from(draco['draco_decoder.wasm'],'base64')),sha(fs.readFileSync(new URL('public/vendor/libs/draco/gltf/draco_decoder.wasm',root))),'embedded Draco WASM');
assert.equal(draco['draco_wasm_wrapper.js'],fs.readFileSync(new URL('public/vendor/libs/draco/gltf/draco_wasm_wrapper.js',root),'utf8'),'embedded Draco wrapper');
const compressed=Object.keys(assets).filter(n=>{const d=Buffer.from(assets[n].split(',')[1],'base64');const len=d.readUInt32LE(12);return JSON.parse(d.subarray(20,20+len).toString('utf8')).extensionsUsed?.includes('KHR_draco_mesh_compression');});
console.log('PASS portable single-file module executes, all '+Object.keys(assets).length+' GLBs match public/assets bytes ('+compressed.length+' Draco-compressed) and the Draco decoder is embedded.');
