import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const {rolldown}=process.env.GUMS_ROLLDOWN_MODULE?await import(pathToFileURL(process.env.GUMS_ROLLDOWN_MODULE)):await import('rolldown');
const bundle=await rolldown({input:path.join(root,'dist/world3d.js'),platform:'browser',treeshake:true});
const {output}=await bundle.generate({format:'iife',name:'Gums3D',minify:true});
let js=output.find(x=>x.type==='chunk').code;
const {LOCATIONS,RIDE_ASSETS}=await import(pathToFileURL(path.join(root,'dist/world3d.js')));
const names=[...new Set([...LOCATIONS.flatMap(l=>l.models.map(m=>m[0])),...RIDE_ASSETS])];const data={};
for(const n of names)data[n]='data:model/gltf-binary;base64,'+fs.readFileSync(path.join(root,'public/assets',n)).toString('base64');
// Draco decoder (WASM + wrapper) embedded so compressed models decode offline from file:// with no fetches.
const dracoDir=path.join(root,'public/vendor/libs/draco/gltf');
const draco={'draco_wasm_wrapper.js':fs.readFileSync(path.join(dracoDir,'draco_wasm_wrapper.js'),'utf8'),'draco_decoder.wasm':fs.readFileSync(path.join(dracoDir,'draco_decoder.wasm')).toString('base64')};
let html=fs.readFileSync(path.join(root,'Home_Among_the_Gums.html'),'utf8');const marker='<script type="module">';
if(!html.includes(marker))throw Error('missing module marker');
const esc=s=>s.replace(/<\/script/gi,'<\\/script');
const license=fs.readFileSync(path.join(root,'public/vendor/LICENSE'),'utf8').replaceAll('-->','-- >');
const register=fs.readFileSync(path.join(root,'ASSET-REGISTER.md'),'utf8').replaceAll('-->','-- >');
const script='<!--\n'+license+'\n'+register+'\n-->\n<script>globalThis.GUMS_ASSET_URLS='+JSON.stringify(data)+';globalThis.GUMS_DRACO='+esc(JSON.stringify(draco))+';\n'+esc(js)+'\n;globalThis.Gums3D=Gums3D;</script>\n';
html=html.replace(marker,()=>script+marker);
fs.writeFileSync(path.join(root,'Home_Among_the_Gums_3D.html'),html);
console.log('Portable file:',html.length,'characters ('+(Buffer.byteLength(html)/1e6).toFixed(1)+' MB); '+names.length+' models; IIFE JS '+js.length+' chars; Draco decoder embedded');
new Function(js);
const main=html.slice(html.indexOf(marker)+marker.length,html.indexOf('</script>',html.indexOf(marker)));
new Function(main);
console.log('Both embedded scripts passed syntax checks.');

