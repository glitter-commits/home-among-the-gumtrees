// ---------------------------------------------------------------------------
// Open-world layout for the town explorer: one continuous terrain with four
// connected zones, roads, a river, building pads, doors into streamed
// interiors, deterministic scatter per chunk, and the time-of-day / weather
// model. Pure data and maths: no Three.js and no DOM, so Node tests can
// import it and check the world without a browser.
// Units are metres. +x is east, -z is north.
// ---------------------------------------------------------------------------

export const WORLD=Object.freeze({half:240,chunk:32,walk:214,seaLevel:-50});
export const CHUNKS_PER_SIDE=Math.round(WORLD.half*2/WORLD.chunk);

// Zones blend into each other: weight is 1 inside .6 r and fades out by 1.6 r.
export const ZONES=Object.freeze([
 {id:'village',name:'Village Square',sub:'Cottage, well, market stall and the general store',x:0,z:0,r:42,weather:'clear'},
 {id:'river',name:'River Crossing',sub:'The old arched bridge over the creek',x:96,z:-8,r:38,weather:'rain'},
 {id:'highlands',name:'Pine Highlands',sub:'Pines, granite and ridge cairns above the valley',x:-104,z:-100,r:62,weather:'mist'},
 {id:'outpost',name:'Vintage Outpost',sub:'A roadside café from another decade',x:64,z:128,r:36,weather:'clear'},
 {id:'cove',name:'Wattle Cove',sub:'Salt air, fishermen and the evening tide',x:168,z:36,r:34,weather:'clear'}
]);

// Roads are polylines. The terrain is smoothed under them and they are painted into the ground colour.
export const ROADS=Object.freeze([
 {id:'river-road',w:2.6,pts:[[6,2],[40,-2],[70,-8],[88,-8],[104,-8],[126,-13],[168,-22]]},
 {id:'ridge-track',w:2.2,pts:[[-4,-6],[-28,-30],[-58,-60],[-84,-80],[-96,-90]]},
 {id:'outpost-road',w:2.6,pts:[[4,8],[18,40],[40,88],[58,120]]},
 {id:'village-lane',w:2.2,pts:[[-26,1],[0,1],[24,1]]},
 {id:'library-lane',w:2,pts:[[0,1],[0,-19]]},
 {id:'summit-path',w:1.6,pts:[[-96,-90],[-108,-108],[-114,-118]]},
 {id:'cove-road',w:2.4,pts:[[126,-13],[148,8],[168,36],[176,52]]}
]);

export const RIVER=Object.freeze({half:4,pts:[[122,-250],[104,-120],[96,-8],[86,70],[110,160],[132,250]]});

// Flat building pads. y is taken from the terrain at the pad centre before flattening.
export const PADS=Object.freeze([
 {id:'plaza',x:0,z:0,r:15},{id:'home',x:-19,z:-5,r:12},{id:'store',x:18,z:-4,r:10},{id:'library',x:0,z:-27,r:8},
 {id:'outpost',x:64,z:128,r:13},{id:'lookout',x:-96,z:-92,r:8},{id:'summit',x:-128,z:-134,r:26}, {id:'paddock',x:-8,z:14,r:7},{id:'cove',x:168,z:36,r:16}
]);

// Procedural building shells (the GLB rooms are cut-away dioramas, so the town needs real outer walls).
// facing is the yaw of the front wall's outward normal: 0 faces +z (south), PI faces -z (north).
export const SHELLS=Object.freeze([
 {id:'store',x:17,z:-6.5,w:9,d:7,h:3.6,facing:0,wall:0xe5d7b8,roof:0x7a5c48,trim:0x5e7a62,sign:'General Store'},
 {id:'library',x:0,z:-28,w:10,d:7.5,h:4.4,facing:0,wall:0xd9cdb5,roof:0x5f5a6e,trim:0x6b4a3a,sign:'Library'},
 {id:'diner',x:64,z:129,w:12,d:7,h:3.4,facing:Math.PI,wall:0xf3e6d0,roof:0xc9737f,trim:0x4fa79f,sign:'Café'}
]);

// Doors into streamed interiors. x,z is the doorstep (outside); room is the LOCATIONS id inside.
// The cottage doors are refined at runtime from the loaded model's bounds.
export const DOORS=Object.freeze([
 {id:'cottage-front',room:'lounge',label:'Living room',x:-20.5,z:-0.6,facing:0,building:'cottage'},
 {id:'cottage-side',room:'kitchen',label:'Kitchen',x:-14.9,z:-5.2,facing:Math.PI/2,building:'cottage'},
 {id:'store',room:'market',label:'General store',x:17,z:-2.4,facing:0,building:'store'},
 {id:'library',room:'library',label:'Library',x:0,z:-23.6,facing:0,building:'library'},
 {id:'diner',room:'cafe',label:'Country café',x:64,z:124.8,facing:Math.PI,building:'diner'}
]);

// Model tuple: [file, x, z, width, rotationY, snap?, scope?]
// Outdoor models are relative to the location's anchor. scope 'room' marks an interior model,
// placed in room space (the old diorama layout) and streamed in when the player nears its door.
export const LOCATIONS=Object.freeze([
 {id:'home',name:'Homestead',category:'Family',sub:'Your cottage and veggie patch',action:'Tend the garden',type:'action',value:'garden',zone:'village',anchor:[-18,-4],hot:[4.5,3.2],models:[['cottage.glb',-2.5,-2,8.0,0],['raised_bed.glb',4.8,-.6,2.8,0],['well.glb',-6,-5.7,1.5,0],['lantern_post.glb',3.2,4.2,.6,0],['little_house_game_ready.glb',-7.6,1.6,6.8,.55],['3d_environment_and_props.glb',7.4,-5.8,5.4,Math.PI],['stylized_mushrooms.glb',-8.4,-5.2,2.6,0],['stylized_nature_diorama.glb',1.2,-12.8,11.5,0]]},
 {id:'kitchen',name:'Kitchen',category:'Family',sub:'Sunday scones and shared meals',action:'Cook together',type:'action',value:'together',zone:'village',interior:true,door:'cottage-side',hot:[0,3.45],models:[['room_kitchen.glb',0,-1.7,11.2,0,null,'room'],['sandwich_assembly.glb',6,2.0,2.3,.9,null,'room']]},
 {id:'lounge',name:'Living room',category:'Family',sub:'A quiet afternoon at home',action:'Put your feet up',type:'action',value:'rest',zone:'village',interior:true,door:'cottage-front',hot:[0,3.45],models:[['room_living.glb',0,-1.4,11.4,0,null,'room']]},
 {id:'market',name:'General store',category:'Town',sub:'Fresh produce and familiar faces',action:'Shop for local treats · $35',type:'visit',value:'market',zone:'village',interior:true,door:'store',anchor:[18,-4],hot:[1.2,3.4],models:[['room_shop.glb',0,-1.8,11.0,0,null,'room'],['market_stall.glb',-6.5,6.2,3.0,.35],['crate.glb',-4.6,8.0,1.0,0],['barrel.glb',6.4,3.4,1.0,0]]},
 {id:'library',name:'Library',category:'Town',sub:'A whole world between the pages',action:'Borrow a book',type:'visit',value:'library',zone:'village',interior:true,door:'library',hot:[0,3.45],models:[['room_library.glb',0,-1.6,11.3,0,null,'room']]},
 {id:'cafe',name:'Country café',category:'Town',sub:'Lunch, milestones and a cup of tea',action:'Share a family meal',type:'action',value:'together',zone:'outpost',interior:true,door:'diner',anchor:[64,128],hot:[0,5.9],models:[['stage__cafeteria__vintage_80.glb',0,-1.8,11.5,0,null,'room'],['sandwich_assembly.glb',5,2.2,2.2,0,null,'room'],['lantern_post.glb',-7.5,-5,.7,0],['barrel.glb',7.5,-4.6,1.0,0]]},
 {id:'creek',name:'The creek',category:'Outdoors',sub:'Follow the water beneath the old footbridge',action:'Explore the creek',type:'visit',value:'creek',zone:'river',anchor:[96,-8],hot:[-9.5,5.5],models:[['arched_bridge.glb',0,0,15,0,'ends'],['rock_cluster.glb',-9,-5.5,3.4,0],['lantern_post.glb',-9.5,2.6,.6,0],['stylized_mushrooms.glb',7.4,2.2,2.1,.6]]},
 {id:'lookout',name:'Gumtree lookout',category:'Outdoors',sub:'The ridge track above Wattle Creek',action:'Take in the view',type:'visit',value:'lookout',zone:'highlands',anchor:[-96,-92],hot:[2.5,3],models:[['rock_cluster.glb',-5,-3.5,4.0,0],['rock_cluster.glb',-18,-16,6.2,.7],['lantern_post.glb',4,1.6,.75,0]]},
 {id:'bay',name:'Wattle Cove',category:'Outdoors',sub:'Salt air, fishermen and the evening tide',action:'Walk the cove shore',type:'visit',value:'creek',zone:'cove',anchor:[168,36],hot:[1.4,4.2],coast:true,models:[['seaside_fishermen_diorama.glb',-3.7,-8,11.5,Math.PI],['rock_cluster.glb',-7.2,1.4,3.0,0],['lantern_post.glb',6.4,-5.4,.7,0]]}
]);

// Small touchable landmarks (simulation.ts touchLandmark ids). Outdoor ones are world positions.
export const LANDMARK_SPOTS=Object.freeze([
 {id:'well',label:'Draw water at the well',x:-24,z:-8.2},
 {id:'market_stall',label:'Browse the market stall',x:11.5,z:3.9},
 {id:'kitchen',label:'Make sandwiches',room:'kitchen',hot:[4.2,3.6]},
 {id:'shop',label:'Tidy the shop shelves',room:'market',hot:[-3.4,2.8]}
]);

export const HORSE_HOME=Object.freeze({x:-8,z:14,heading:-.6});
export const SPAWN=Object.freeze({x:-11,z:3.5,heading:Math.PI*.85});

// --- small maths -----------------------------------------------------------
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const smoothstep=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
export function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
export function polylineDistance(x,z,pts){let d=Infinity;for(let i=1;i<pts.length;i++)d=Math.min(d,segmentDistance(x,z,pts[i-1],pts[i]));return d;}
function hash2(ix,iz,seed=0){let h=(ix*374761393+iz*668265263+seed*2246822519)|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;return (h>>>0)/4294967296;}
function valueNoise(x,z,seed){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz);
 const a=hash2(ix,iz,seed),b=hash2(ix+1,iz,seed),c=hash2(ix,iz+1,seed),d=hash2(ix+1,iz+1,seed);return lerp(lerp(a,b,ux),lerp(c,d,ux),uz)*2-1;}
function fbm(x,z,octaves,seed){let s=0,a=1,n=0;for(let o=0;o<octaves;o++){s+=valueNoise(x,z,seed+o*17)*a;n+=a;a*=.5;x*=2.03;z*=2.03;}return s/n;}
function ridged(x,z,seed){let s=0,a=1,n=0;for(let o=0;o<3;o++){s+=(1-Math.abs(valueNoise(x,z,seed+o*31)))**2*a;n+=a;a*=.5;x*=2.1;z*=2.1;}return s/n;}

// --- zones -----------------------------------------------------------------
export function zoneWeights(x,z){const w={};let total=0;for(const zn of ZONES){const d=Math.hypot(x-zn.x,z-zn.z);w[zn.id]=1-smoothstep(d,zn.r*.6,zn.r*1.6);total+=w[zn.id];}w.wild=Math.max(0,1-total);return w;}
export function zoneAt(x,z){let best=null,bw=.25;const w=zoneWeights(x,z);for(const zn of ZONES)if(w[zn.id]>bw){bw=w[zn.id];best=zn;}return best;}

// --- terrain ---------------------------------------------------------------
const HIGHLAND={x:-122,z:-122,r:74,peak:22};
export function riverY(z){return .2-.0035*z;}
export function riverDistance(x,z){return polylineDistance(x,z,RIVER.pts);}
export function roadDistance(x,z){let d=Infinity;for(const r of ROADS)d=Math.min(d,polylineDistance(x,z,r.pts)-r.w);return d;}
function highlandWeight(x,z){const dx=x-HIGHLAND.x,dz=z-HIGHLAND.z;return Math.exp(-(dx*dx+dz*dz)/(2*HIGHLAND.r*HIGHLAND.r));}
function coveWeight(x,z){const dx=x-168,dz=z-36;return Math.exp(-(dx*dx+dz*dz)/(2*28*28));}
function lowFrequency(x,z){const r=Math.hypot(x,z),hw=highlandWeight(x,z);
 return 3.2*fbm(x/140,z/140,3,11)+HIGHLAND.peak*hw+smoothstep(r,195,252)*(26+10*fbm(x/60,z/60,2,5));}
function detail(x,z){const hw=highlandWeight(x,z);return 3.15*fbm(x/22,z/22,3,23)*(.45+.55*hw)+hw*7.2*(ridged(x/48,z/48,41)-.45)+1.15*fbm(x/11,z/11,2,61)+.42*fbm(x/6.5,z/6.5,2,73);}
// Height before pads: base terrain, smoothed under roads, then the river valley and channel.
function preliminaryHeight(x,z){
 const low=lowFrequency(x,z),hi=detail(x,z);let h=low+hi;
 const road=roadDistance(x,z);h=lerp(h,low+hi*.12,1-smoothstep(road,.4,5.5));
 const d=riverDistance(x,z),ry=riverY(z);
 h=lerp(h,ry+.9+.045*d+(h-ry)*.15*smoothstep(d,14,40),1-smoothstep(d,9,42)); // a broad, gentle valley
 const channel=1-smoothstep(d,RIVER.half*.6,RIVER.half*1.8);h=lerp(h,ry-1.05,channel);
 const cove=coveWeight(x,z);if(cove>.02)h=lerp(h,Math.min(h,.35+Math.max(0,168-x)*.04),cove);
 if(x>186)h=lerp(h,-1.4,smoothstep(x,186,214));
 return h;
}
const padHeights=new Map();
function padY(p){let y=padHeights.get(p.id);if(y===undefined){y=preliminaryHeight(p.x,p.z);padHeights.set(p.id,y);}return y;}
export function heightAt(x,z){
 let h=preliminaryHeight(x,z);
 for(const p of PADS){const d=Math.hypot(x-p.x,z-p.z);if(d<p.r+8)h=lerp(h,padY(p),1-smoothstep(d,p.r,p.r+8));}
 return h;
}
export function slopeAt(x,z,e=.6){return Math.hypot(heightAt(x+e,z)-heightAt(x-e,z),heightAt(x,z+e)-heightAt(x,z-e))/(2*e);}
export function inWater(x,z){return (riverDistance(x,z)<RIVER.half*1.25&&heightAt(x,z)<riverY(z)-.15)||(x>198&&heightAt(x,z)<.05);}
// Ground colour key for painting terrain chunks (0..1 weights; the renderer mixes its season palette).
export function groundPaint(x,z,slope=slopeAt(x,z),h=heightAt(x,z)){
 const w=zoneWeights(x,z),road=1-smoothstep(roadDistance(x,z),-.6,1.4),d=riverDistance(x,z),bank=1-smoothstep(d,RIVER.half*1.2,RIVER.half*2.6);
 const rock=clamp((slope-.45)*2.2,0,1)*(.4+.6*w.highlands)+smoothstep(h,24,34)*.5;
 const litter=clamp(.32+.5*w.river+.4*w.wild+.24*smoothstep(fbm(x/16,z/16,2,19),-.1,.5),0,1)*(1-road);
 return {road,bank,rock:clamp(rock,0,1),dry:clamp(w.outpost*.95+.62*smoothstep(fbm(x/40,z/40,2,7),.05,.55),0,1),pine:w.highlands,noise:fbm(x/9,z/9,2,3),litter};
}

// --- chunks and level of detail -------------------------------------------
export function chunkKey(ix,iz){return ix+','+iz;}
export function chunkOrigin(ix,iz){return [-WORLD.half+ix*WORLD.chunk,-WORLD.half+iz*WORLD.chunk];}
export function chunkOf(x,z){return [clamp(Math.floor((x+WORLD.half)/WORLD.chunk),0,CHUNKS_PER_SIDE-1),clamp(Math.floor((z+WORLD.half)/WORLD.chunk),0,CHUNKS_PER_SIDE-1)];}
export function chunkCenter(ix,iz){const [x,z]=chunkOrigin(ix,iz);return [x+WORLD.chunk/2,z+WORLD.chunk/2];}
// Terrain segments per chunk side by distance band; 'far' chunks still render so vistas reach the horizon.
export const LOD_BANDS=Object.freeze([{max:72,segments:32,detail:'near'},{max:150,segments:12,detail:'mid'},{max:260,segments:5,detail:'far'}]);
export const STREAM={build:230,drop:290,scatterNear:62,scatterMid:175,grass:44,props:170};
export function lodFor(distance){for(let i=0;i<LOD_BANDS.length;i++)if(distance<=LOD_BANDS[i].max)return i;return -1;}
export function chunkDistance(ix,iz,x,z){const [ox,oz]=chunkOrigin(ix,iz),c=WORLD.chunk,dx=Math.max(ox-x,0,x-(ox+c)),dz=Math.max(oz-z,0,z-(oz+c));return Math.hypot(dx,dz);}
/** Vertex grid for one chunk at `segments` resolution, with a skirt so neighbouring LODs never show cracks. */
export function chunkGrid(ix,iz,segments){
 const [ox,oz]=chunkOrigin(ix,iz),n=segments+1,step=WORLD.chunk/segments,heights=new Float32Array(n*n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++)heights[j*n+i]=heightAt(ox+i*step,oz+j*step);
 return {ox,oz,n,step,heights};
}

// --- scatter ---------------------------------------------------------------
function chunkRandom(ix,iz,salt){let s=(hash2(ix,iz,salt)*4294967296)>>>0||1;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const BLOCKERS_FOR_SCATTER=()=>[...PADS.map(p=>({x:p.x,z:p.z,r:p.r+2})),...SHELLS.map(s=>({x:s.x,z:s.z,r:Math.max(s.w,s.d)*.75}))];
let scatterBlockers=null;
function clearOfBuildings(x,z,pad=0){scatterBlockers??=BLOCKERS_FOR_SCATTER();return scatterBlockers.every(b=>Math.hypot(x-b.x,z-b.z)>b.r+pad);}
function clearOfViews(x,z,radius=12){
 if(Math.hypot(x-SPAWN.x,z-SPAWN.z)<9||Math.hypot(x-HORSE_HOME.x,z-HORSE_HOME.z)<8)return false;
 for(const loc of LOCATIONS){if(loc.interior||!loc.hot)continue;const [sx,sz]=worldPos(loc,...loc.hot);if(Math.hypot(x-sx,z-sz)<radius)return false;}
 return true;
}
/**
 * Deterministic scatter for one chunk: {pine,gum,rock,grass} as arrays of [x,y,z,scale,yaw].
 * Density follows the zones: pines and granite in the highlands, gums around the village and river,
 * sparse dry country at the outpost. Nothing lands on roads, pads, buildings or in the river.
 */
export function chunkScatter(ix,iz){
 const rnd=chunkRandom(ix,iz,97),[ox,oz]=chunkOrigin(ix,iz),c=WORLD.chunk,out={pine:[],gum:[],rock:[],grass:[],shrub:[],log:[]};
 const tryPlace=(list,count,ok,scale)=>{for(let k=0;k<count;k++){const x=ox+rnd()*c,z=oz+rnd()*c,keep=rnd(),s=scale(rnd()),yaw=rnd()*Math.PI*2;if(Math.abs(x)>WORLD.half-2||Math.abs(z)>WORLD.half-2)continue;if(!ok(x,z,keep))continue;list.push([x,heightAt(x,z),z,s,yaw]);}};
 const open=(x,z,road,river)=>roadDistance(x,z)>road&&riverDistance(x,z)>river&&clearOfBuildings(x,z)&&clearOfViews(x,z);
 tryPlace(out.pine,46,(x,z,k)=>{const w=zoneWeights(x,z);const p=.06+.85*w.highlands+.18*w.wild-.06*w.village-.06*w.outpost;return k<p&&open(x,z,4.5,9)&&clearOfViews(x,z,18)&&slopeAt(x,z)<1.1;},r=>.8+r*.75);
 tryPlace(out.gum,56,(x,z,k)=>{const w=zoneWeights(x,z),d=Math.hypot(x,z);const p=(.38+.7*w.river+.55*w.wild*(1-w.highlands)+.46*w.outpost+.32*w.cove)*(d<12?0:1)+(.9*w.village*smoothstep(d,13,24));return k<p&&roadDistance(x,z)>4.2&&riverDistance(x,z)>7&&clearOfBuildings(x,z,1.2)&&clearOfViews(x,z,7)&&slopeAt(x,z)<.8;},r=>1.02+r*.62);
 tryPlace(out.rock,30,(x,z,k)=>{const w=zoneWeights(x,z),p=.14+.68*w.highlands+.36*w.river*(1-smoothstep(riverDistance(x,z),8,20))+.2*w.cove+.12*w.village+.16*w.outpost;return k<p&&open(x,z,2.6,5.5);},r=>.7+r*1.2);
 tryPlace(out.grass,120,(x,z,k)=>{const w=zoneWeights(x,z);return k<.88-.22*w.highlands-.12*w.outpost&&open(x,z,.9,5)&&slopeAt(x,z)<.9;},r=>.8+r*.9);
 tryPlace(out.shrub,34,(x,z,k)=>{const w=zoneWeights(x,z);return k<.36+.38*w.wild+.3*w.river+.28*w.village+.24*w.outpost+.16*w.cove&&open(x,z,1.8,6)&&slopeAt(x,z)<.8;},r=>.8+r*.6);
 tryPlace(out.log,16,(x,z,k)=>{const w=zoneWeights(x,z);return k<.18+.24*w.wild+.2*w.river+.12*w.village+.1*w.outpost&&open(x,z,2.6,7)&&slopeAt(x,z)<.6;},r=>.85+r*.55);
 return out;
}
/** Ridge cairns: local high points across the highlands, plus one at each track junction. */
let cairnCache=null;
export function cairnSites(){
 if(cairnCache)return cairnCache;const sites=[],step=8;
 for(let x=-210;x<=-20;x+=step)for(let z=-210;z<=-20;z+=step){if(zoneWeights(x,z).highlands<.35||roadDistance(x,z)<3||!clearOfBuildings(x,z,2))continue;// a ridge line is where the terrain stands proud of the broad dome: local maxima of (height - low frequency)
  const ridge=(px,pz)=>heightAt(px,pz)-lowFrequency(px,pz),r=ridge(x,z),h=heightAt(x,z);let top=r>.35;for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step],[step,step],[-step,-step],[step,-step],[-step,step]])if(top&&ridge(x+dx,z+dz)>r)top=false;if(top&&sites.every(s=>Math.hypot(s.x-x,s.z-z)>24))sites.push({x,z,y:h,kind:'ridge'});}
 for(const [x,z] of [[-58,-60],[40,-2],[18,40],[-84,-80]]){const ox=x+3.2,oz=z+2.4;sites.push({x:ox,z:oz,y:heightAt(ox,oz),kind:'junction'});}
 return cairnCache=sites;
}

// --- time of day and weather ---------------------------------------------
// Outdoor lighting presets. az/el place the sun (or moon); night 0..1 drives lamps, halos and fireflies.
export const TIMES=Object.freeze([
 {id:'dawn',label:'Dawn',hour:6,az:-.4,el:.12,sun:0xffb48a,sunI:1.6,hemiSky:0xc9c3dc,hemiGround:0x4a4f4c,hemiI:1.0,rim:0xff9e7a,rimI:1.1,fill:0x9fb0dc,fillI:.4,top:0x5f7fb0,horizon:0xf0c3a6,ground:0x6d6a5c,fog:.0062,exposure:1.12,glow:2.0,halo:.45,flies:.35,stars:.12,night:.45,radius:4},
 {id:'day',label:'Midday',hour:12,az:2.2,el:.95,sun:0xfff1d8,sunI:3.0,hemiSky:0xf6f1e0,hemiGround:0x5d6b5a,hemiI:1.5,rim:0xffe2b8,rimI:.55,fill:0xcfdcf5,fillI:.3,top:0x6f9cc4,horizon:0xd9e2d8,ground:0x8d9479,fog:.0042,exposure:1.06,glow:.6,halo:0,flies:.1,stars:0,night:0,radius:3},
 {id:'golden',label:'Golden hour',hour:17.2,az:3.55,el:.34,sun:0xffc788,sunI:3.05,hemiSky:0xf6e4c4,hemiGround:0x7a735c,hemiI:1.92,rim:0xffa35c,rimI:1.35,fill:0xa7bde6,fillI:.7,top:0x4f7eae,horizon:0xf0c992,ground:0x8a7d62,fog:.0046,exposure:1.14,glow:1.55,halo:.3,flies:.3,stars:0,night:.12,radius:3.6},
 {id:'dusk',label:'Dusk',hour:19,az:3.9,el:.07,sun:0xff9862,sunI:1.35,hemiSky:0x9b90b6,hemiGround:0x3e3c3c,hemiI:.95,rim:0xff8752,rimI:1.45,fill:0x7f8fc8,fillI:.45,top:0x3c4c7a,horizon:0xd99a80,ground:0x5b4f4c,fog:.0058,exposure:1.15,glow:3.2,halo:.85,flies:.85,stars:.25,night:.65,radius:4.5},
 {id:'night',label:'Lantern-lit night',hour:22.5,az:1.1,el:.62,sun:0xa4b8e2,sunI:.55,hemiSky:0x3b4b72,hemiGround:0x1b1f24,hemiI:.7,rim:0x8199dc,rimI:.55,fill:0x405080,fillI:.25,top:0x0d1630,horizon:0x2d3b5c,ground:0x1a1c22,fog:.0066,exposure:1.25,glow:4.5,halo:1,flies:1,stars:1,night:1,radius:5}
]);
const COLOR_KEYS=new Set(['sun','hemiSky','hemiGround','rim','fill','top','horizon','ground']);
export function mixColor(a,b,t){const ch=s=>[(a>>s)&255,(b>>s)&255];let out=0;for(const s of [16,8,0]){const [x,y]=ch(s);out|=Math.round(lerp(x,y,t))<<s;}return out;}
function mixAngle(a,b,t){let d=((b-a+Math.PI)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI;return a+d*t;}
/** Blend of the two presets around `hour` (0..24, wraps). Returns a preset-shaped object plus the ids it sits between. */
export function timeAt(hour){
 hour=((hour%24)+24)%24;const n=TIMES.length;let i=n-1;for(let k=0;k<n;k++)if(TIMES[k].hour<=hour)i=k;
 const a=TIMES[i],b=TIMES[(i+1)%n],span=((b.hour-a.hour)+24)%24||24,t=smoothstep((((hour-a.hour)+24)%24)/span,0,1);
 const out={id:t<.5?a.id:b.id,label:t<.5?a.label:b.label,from:a.id,to:b.id,t,hour};
 for(const k of Object.keys(a)){if(k==='id'||k==='label'||k==='hour')continue;out[k]=COLOR_KEYS.has(k)?mixColor(a[k],b[k],t):k==='az'?mixAngle(a.az,b.az,t):lerp(a[k],b[k],t);}
 return out;
}
export const DAY_SECONDS=960;          // one full day in 16 minutes of play
export const TRAVEL_HOURS_PER_METRE=.0024; // travelling 100 m moves the clock on by about a quarter of an hour
export function advanceClock(hour,dt,travelled=0){return ((hour+dt*24/DAY_SECONDS+travelled*TRAVEL_HOURS_PER_METRE)%24+24)%24;}
export const WEATHER_LABELS=Object.freeze({clear:'Clear',mist:'Misty valley',rain:'Light rain'});
/** Weather mix at a position and hour: {clear,mist,rain} summing to 1, plus the dominant label. */
export function weatherAt(x,z,hour){
 const w=zoneWeights(x,z),h=((hour%24)+24)%24;
 const morning=.55+.45*Math.cos((h-6)/24*Math.PI*2); // valley mist is thickest around dawn
 let mist=clamp(w.highlands*(.55+.45*morning)+w.wild*.12*morning,0,1);
 let rain=clamp(w.river*(.62+.38*Math.sin(h*.9+1.3)),0,1);   // drizzle drifts in and out over the day
 const sum=mist+rain;if(sum>1){mist/=sum;rain/=sum;}
 const clear=1-mist-rain,id=mist>.42&&mist>=rain?'mist':rain>.42?'rain':'clear';
 return {clear,mist,rain,id,label:WEATHER_LABELS[id]};
}
export function weatherAtmosphere(mix){
 // Multipliers applied on top of the time-of-day preset.
 return {fog:1+1.9*mix.mist+1.2*mix.rain,cloud:clamp(.4*mix.mist+.85*mix.rain,0,1),sun:1-.45*mix.mist-.6*mix.rain,exposure:1-.06*mix.rain,wet:mix.rain};
}

// --- places, doors and helpers --------------------------------------------
export const locationById=id=>LOCATIONS.find(l=>l.id===id);
export const doorById=id=>DOORS.find(d=>d.id===id);
export function worldPos(loc,lx,lz){const [ax,az]=loc.anchor||[0,0];return [ax+lx,az+lz];}
/** Where a place sits in the open world: its activity spot outdoors, or its doorstep for interiors. */
export function placeSpot(loc){if(loc.interior){const d=doorById(loc.door);return [d.x,d.z];}return worldPos(loc,...loc.hot);}
export function outdoorModels(loc){return loc.models.filter(m=>m[6]!=='room');}
export function roomModels(loc){return loc.models.filter(m=>m[6]==='room');}
/** Bearing (radians, 0 = north/-z, clockwise) and distance from (x,z) to a point. */
export function bearingTo(x,z,tx,tz){return {bearing:((Math.atan2(tx-x,-(tz-z))%(Math.PI*2))+Math.PI*2)%(Math.PI*2),distance:Math.hypot(tx-x,tz-z)};}
/** Marks for the diegetic horizon compass: each zone, plus the current objective's place if any. */
export function compassMarks(x,z,objectiveLocation){
 const marks=ZONES.map(zn=>({id:zn.id,label:zn.name,...bearingTo(x,z,zn.x,zn.z),objective:false}));
 const loc=objectiveLocation&&locationById(objectiveLocation);if(loc){const [tx,tz]=placeSpot(loc);marks.push({id:'objective',label:loc.name,...bearingTo(x,z,tx,tz),objective:true});}
 return marks;
}
// Ride physics adapter for the open world (see stepRide's world argument in ride-physics.js).
export const RIDE_WORLD=Object.freeze({height:heightAt,bounds:[-WORLD.walk,WORLD.walk,-WORLD.walk,WORLD.walk],course:false});
/** Lantern posts along the roads, every ~30 m on alternating sides, clear of the river and buildings. */
let lanternCache=null;
export function lanternSites(){
 if(lanternCache)return lanternCache;const out=[];
 for(const r of ROADS){if(r.id==='village-lane'||r.id==='library-lane')continue;let carry=12,side=1;
  for(let i=1;i<r.pts.length;i++){const [a,b]=[r.pts[i-1],r.pts[i]],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;
   for(let s=carry;s<L;s+=30){const x=a[0]+(b[0]-a[0])*s/L+nx*(r.w+1.4)*side,z=a[1]+(b[1]-a[1])*s/L+nz*(r.w+1.4)*side;side=-side;
    if(riverDistance(x,z)<11||!clearOfBuildings(x,z,1)||Math.hypot(x,z)<20)continue;out.push({x,z,y:heightAt(x,z),yaw:Math.atan2(nx,nz)});}
   carry=((carry-L)%30+30)%30;}}
 return lanternCache=out;
}
