import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const root=new URL('../',import.meta.url);
const html=fs.readFileSync(new URL('Home_Among_the_Gums_3D.html',root),'utf8');
const a=html.indexOf('<script>')+8,b=html.indexOf('</script>',a);
const code=html.slice(a,b);const context=vm.createContext({console,performance,setTimeout,clearTimeout,TextDecoder,TextEncoder,URL,Blob,fetch});
vm.runInContext(code,context,{timeout:10000});
assert.equal(typeof context.Gums3D.open3D,'function');assert.equal(typeof context.Gums3D.openRiding,'function');
const assets=context.GUMS_ASSET_URLS;assert.ok(Object.keys(assets).length>=18);assert.ok(!Object.keys(assets).includes('sonic_rangers_tree_pack.glb'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const [n,url] of Object.entries(assets)){const data=Buffer.from(url.split(',')[1],'base64');assert.equal(sha(data),sha(fs.readFileSync(new URL('public/assets/'+n,root))),n);}
console.log('PASS portable single-file module executes and all '+Object.keys(assets).length+' GLBs match original bytes.');

