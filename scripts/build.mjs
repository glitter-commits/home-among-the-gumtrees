import { stripTypeScriptTypes } from 'node:module';
import { readFile, writeFile, mkdir, copyFile, cp } from 'node:fs/promises';
import { resolve } from 'node:path';
const root=resolve(import.meta.dirname,'..');
await mkdir(resolve(root,'dist'),{recursive:true});
for(const name of ['simulation','world','profile','profile-ui','main']){
  const source=await readFile(resolve(root,`src/${name}.ts`),'utf8');
  const compiled=stripTypeScriptTypes(source,{mode:'strip'}).replace(/from '(\.\/?[^']+)\.ts'/g,"from '$1.js'").replace(/from '(\.\/?[^']+)(?<!\.js)'/g,"from '$1.js'");
  await writeFile(resolve(root,`dist/${name}.js`),compiled);
}
for(const n of ['world3d','open-world','riding','ride-physics','horse-rig','ride-landscape','arabian-rig','ride-motion','glb-loader','horse-systems','horse-audio','field-guide','bush-audio','bush-scenery']) await copyFile(resolve(root,'src/'+n+'.js'),resolve(root,'dist/'+n+'.js'));
await cp(resolve(root,'public/assets'),resolve(root,'dist/assets'),{recursive:true});
await cp(resolve(root,'public/vendor'),resolve(root,'dist/vendor'),{recursive:true});
const baseCSS=await readFile(resolve(root,'src/style.css'),'utf8');
const darkCSS=await readFile(resolve(root,'src/dark.css'),'utf8');
const combinedCSS=baseCSS+'\n'+darkCSS;
await writeFile(resolve(root,'dist/style.css'),combinedCSS);
await copyFile(resolve(root,'public/favicon.svg'),resolve(root,'dist/favicon.svg'));
let html=await readFile(resolve(root,'index.html'),'utf8');
html=html.replace('<script type="module" src="/src/main.ts"></script>','<script type="module" src="./main.js"></script>').replace('</head>','<link rel="stylesheet" href="./style.css"></head>').replace('href="/favicon.svg"','href="./favicon.svg"');
await writeFile(resolve(root,'dist/index.html'),html);
const embedded=[];
for(const name of ['simulation','world','profile','profile-ui','main']){
  const js=await readFile(resolve(root,`dist/${name}.js`),'utf8');
  embedded.push(js.replace(/^import .*?;\s*$/gm,'').replace(/^export /gm,''));
}
const css=combinedCSS.replace(/^@import[^\r\n]*(?:\r?\n|$)/,'');
const favicon=await readFile(resolve(root,'public/favicon.svg'),'utf8');
const standalone=html.replace('<link rel="stylesheet" href="./style.css">',()=>`<style>${css}</style>`)
  .replace('href="./favicon.svg"',`href="data:image/svg+xml,${encodeURIComponent(favicon)}"`)
  .replace('<script type="module" src="./main.js"></script>',()=>`<script type="module">${embedded.join('\n')}</script>`);
await writeFile(resolve(root,'Home_Among_the_Gums.html'),standalone);
console.log('Built 3D browser game: dist/index.html plus classic offline HTML');


