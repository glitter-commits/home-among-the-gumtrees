import type { State } from './simulation';

const W = 1500, H = 810;
type Ctx = CanvasRenderingContext2D;
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function shape(c: Ctx, points: number[][], fill: string, stroke?: string, width = 2) {
  c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.closePath(); c.fillStyle=fill; c.fill();
  if(stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
function line(c: Ctx, points: number[][], stroke: string, width=2) { c.beginPath(); points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y)); c.strokeStyle=stroke; c.lineWidth=width; c.lineCap='round'; c.lineJoin='round'; c.stroke(); }
function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string) { c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.fillStyle=fill; c.fill(); }
function rect(c: Ctx, x: number,y: number,w:number,h:number,fill:string,r=0) { c.fillStyle=fill; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill(); }
function hill(c: Ctx, y:number, a:number, fill:string, offset=0) { c.beginPath(); c.moveTo(0,H);c.lineTo(0,y); for(let x=0;x<=W;x+=10)c.lineTo(x,y+Math.sin(x/240+offset)*a+Math.sin(x/110+offset)*a*.18);c.lineTo(W,H);c.closePath();c.fillStyle=fill;c.fill(); }
function tuft(c:Ctx,x:number,y:number,col:string,s=1) { line(c,[[x-5*s,y],[x-7*s,y-12*s],[x,y-4*s],[x+3*s,y-17*s],[x+5*s,y-1*s],[x+11*s,y-9*s]],col,1.6*s); }
function flower(c:Ctx,x:number,y:number,col:string,s=1) {line(c,[[x,y],[x+1,y-11*s]],'#6e8560',1.2);for(let i=0;i<5;i++)oval(c,x+Math.cos(i*1.256)*3*s,y-12*s+Math.sin(i*1.256)*3*s,2.5*s,2.5*s,col);oval(c,x,y-12*s,1.6*s,1.6*s,'#dfb56b');}
function foliage(c:Ctx,x:number,y:number,rx:number,ry:number,cols:string[],amount=100) {
  for(let i=0;i<amount;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd());oval(c,x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r,10+rnd()*24,5+rnd()*14,cols[Math.floor(rnd()*cols.length)]);}
}
function gum(c:Ctx,x:number,y:number,s:number,season:number,flip=1) {
  c.save();c.translate(x,y);c.scale(s*flip,s);
  oval(c,10,8,110,18,'#39534320');
  shape(c,[[-15,0],[-8,-149],[-28,-258],[-20,-306],[-9,-248],[9,-190],[17,-92],[25,0]],'#d4c9ad','#9a9d85',1.6);
  line(c,[[9,-137],[61,-213],[80,-274]],'#b9b49c',13);line(c,[[-9,-206],[-68,-275],[-91,-318]],'#b7b29c',11);
  line(c,[[-5,-247],[6,-310],[57,-359]],'#c4bfa4',9);line(c,[[15,-94],[6,-153],[-1,-208]],'#a1a28c',3);
  line(c,[[-11,-56],[-2,-112],[-9,-148]],'#eee1c6',4);line(c,[[59,-217],[105,-249]],'#aaa98f',5);
  const cols=season===3?['#638276','#789487','#8ba28d','#53786b']:['#6e8c68','#7e9c74','#96ae80','#5f805d','#a8b88c'];
  foliage(c,-80,-310,80,48,cols,95);foliage(c,70,-282,84,48,cols,110);foliage(c,12,-361,104,46,cols,110);foliage(c,113,-237,45,31,cols,45);foliage(c,-17,-276,75,34,cols,80);
  for(let i=0;i<28;i++){const xx=-130+rnd()*270,yy=-360+rnd()*130;line(c,[[xx,yy],[xx+3,yy+20+rnd()*20]],'#65836670',1);}
  c.restore();
}
function fence(c:Ctx,x:number,y:number,length:number,s=1) {
  const col='#e6dcc1';
  line(c,[[x,y-23*s],[x+length,y-23*s]],col,5*s);line(c,[[x,y-9*s],[x+length,y-9*s]],col,4*s);
  for(let xx=x;xx<x+length;xx+=20*s){shape(c,[[xx,y],[xx,y-34*s],[xx+4*s,y-39*s],[xx+8*s,y-34*s],[xx+8*s,y]],col,'#b7b69a',.8);}
}
function windowPane(c:Ctx,x:number,y:number,w:number,h:number,lit=false) {
  rect(c,x-5,y-4,w+10,h+9,'#dcd9bb',1);rect(c,x,y,w,h,lit?'#e6c689':'#6f938b');
  shape(c,[[x+3,y+3],[x+w-3,y+3],[x+w-3,y+h-3]],lit?'#f4dcaa':'#a1b5a5');
  rect(c,x+w/2-2,y,4,h,'#d7d5b8');rect(c,x,y+h*.46,w,4,'#d7d5b8');rect(c,x-8,y+h+5,w+16,5,'#b4b69b');
  shape(c,[[x+2,y+2],[x+12,y+2],[x+9,y+h-3],[x+2,y+h-3]],'#eee9cd99');
}
function house(c:Ctx,season:number,improvements:number) {
  const dusk=true;
  oval(c,820,576,355,48,'#4b65412b');
  shape(c,[[540,376],[914,367],[1073,406],[1073,542],[540,542]],'#e4dfc3','#9a9e84');
  shape(c,[[914,367],[1073,406],[1073,542],[914,520]],'#c3c9af');
  for(let y=390;y<540;y+=13)line(c,[[543,y],[911,y]],'#bdc4a8',1.5);
  for(let y=406;y<540;y+=14)line(c,[[919,y],[1070,y+24]],'#a9b69d',1.3);
  rect(c,611,290,27,64,'#b28f78');rect(c,605,286,39,9,'#9b7a66');
  for(let y=298;y<338;y+=10)line(c,[[614,y],[635,y]],'#907463',1);
  shape(c,[[509,376],[700,275],[941,342],[1111,407],[895,391]],'#b8816a','#8e7562',2);
  shape(c,[[700,275],[941,342],[1111,407],[895,391]],'#bd8c70');
  for(let i=0;i<36;i++){const t=i/35;line(c,[[700+t*241,278+t*65],[512+t*382,375+t*15]],'#986e5b88',1.5);}
  for(let i=0;i<20;i++){const t=i/20;line(c,[[943+t*167,345+t*61],[897+t*175,392+t*16]],'#9a755f80',1.4);}
  line(c,[[509,376],[700,275],[941,342]],'#d8b29a',4);
  line(c,[[505,380],[897,395],[1115,411]],'#797e6a',5);
  shape(c,[[627,339],[694,295],[761,342]],'#dde0c4','#8b9b83',2);
  shape(c,[[641,340],[694,305],[747,342]],'#c7d0b2');
  rect(c,679,319,29,26,'#89a19a',2);line(c,[[694,319],[694,346]],'#e3e0c2',3);
  rect(c,734,425,52,105,'#698776',2);rect(c,740,432,40,50,'#8ba395',1);
  rect(c,744,439,31,37,'#aec0a7');rect(c,743,490,33,32,'#78917a',2);oval(c,777,485,2.8,2.8,'#d6be7f');
  windowPane(c,585,423,65,72,dusk);windowPane(c,836,426,66,68,dusk);windowPane(c,967,440,45,65,dusk);
  shape(c,[[510,412],[931,425],[1113,448],[1104,459],[522,438]],'#b59f7b','#8e8f75',2);
  for(let i=0;i<42;i++){const x=514+i*14;line(c,[[x,415+(x-514)*.06],[x+8,439+(x-514)*.034]],'#d8c3a1',1.8);}
  line(c,[[515,440],[1106,460]],'#727f68',7);
  shape(c,[[526,534],[1084,547],[1128,570],[508,556]],'#a69e7e','#818c6e',1);
  shape(c,[[508,556],[1128,570],[1128,582],[508,568]],'#7b8067');
  for(let i=0;i<21;i++)line(c,[[525+i*26,536],[509+i*29,556]],'#c8bd99',1);
  [538,699,920,1080].forEach((x,i)=>{const yy=440+(x-538)*.036;rect(c,x,yy,7,113-((i===3)?5:0),'#d7d8b6');rect(c,x-3,yy,13,7,'#e7dfbf');rect(c,x-3,547+(x-538)*.025,13,7,'#b6bea0');});
  for(const segment of [[545,688],[931,1072]]) {line(c,[[segment[0],508],[segment[1],512]],'#cdd0aa',5);for(let x=segment[0]+8;x<segment[1];x+=15)line(c,[[x,510],[x,543+(x-545)*.02]],'#cdd0aa',3);}
  shape(c,[[716,558],[806,560],[838,596],[701,593]],'#b8af8b');
  line(c,[[710,573],[819,576]],'#7e896e',2);line(c,[[704,586],[832,589]],'#7e896e',2);
  // A rocking chair, boots, and things that make a house feel lived in.
  line(c,[[561,507],[562,482],[585,483],[591,518],[564,516],[561,507],[588,506]],'#787e60',4);
  line(c,[[562,518],[558,533],[598,533]],'#777f60',3);line(c,[[566,488],[568,502]],'#92916c',2);line(c,[[575,488],[576,502]],'#92916c',2);
  rect(c,796,530,12,12,'#a58b6b',2);rect(c,812,532,11,11,'#a58b6b',2);
  rect(c,1044,522,25,30,'#b98c70',3);foliage(c,1057,515,21,17,['#738a58','#819c62','#a6ad68'],22);
  rect(c,576,539,24,18,'#c39875',2);foliage(c,588,536,19,14,['#879e67','#77925c'],16);
  for(let i=0;i<6;i++)flower(c,575+i*5,530-rnd()*8,season===3?'#eee5d1':'#d09a92',.8);
  // Enamel family plaque.
  rect(c,800,394,89,17,'#eee5c9',3);c.fillStyle='#60735c';c.textAlign='center';c.font='9px Georgia';c.fillText('THE GOOD, LITTLE LIFE',844,405);
  if(improvements>=3)for(let i=0;i<24;i++){const xx=540+i*23;const yy=451+Math.sin(i/23*Math.PI)*13+i*.6;line(c,[[xx,yy],[xx+23,452+Math.sin((i+1)/23*Math.PI)*13+(i+1)*.6]],'#6f7960',1);oval(c,xx,yy+5,2.5,4,'#fff0b7');}
}
function raisedBed(c:Ctx,x:number,y:number,w:number,season:number,rich:boolean) {
  shape(c,[[x,y],[x+w,y+8],[x+w+25,y+45],[x+15,y+35]],'#8b7960','#7a765c',1.5);
  shape(c,[[x+15,y+35],[x+w+25,y+45],[x+w+25,y+58],[x+15,y+47]],'#b2a17b','#8e8d6c',1.5);
  shape(c,[[x+w,y+8],[x+w+25,y+45],[x+w+25,y+58],[x+w,y+20]],'#9a916c');
  for(let i=0;i<6;i++)for(let j=0;j<2;j++){let xx=x+18+i*(w-20)/6+j*8,yy=y+10+j*14+i*1.2;foliage(c,xx,yy,9,8,['#638455','#8b9b5c','#6c905d'],5);if(rich&&season!==3)oval(c,xx+3,yy-4,3,3,'#ca8060');}
}
function picnic(c:Ctx,x:number,y:number) {oval(c,x+40,y+36,86,15,'#3e5b3820');shape(c,[[x-10,y-10],[x+99,y-5],[x+123,y+15],[x+6,y+8]],'#b6a17d','#827b5e');line(c,[[x+15,y+8],[x+5,y+39]],'#877e5d',7);line(c,[[x+91,y+13],[x+101,y+44]],'#877e5d',7);line(c,[[x-13,y+25],[x+125,y+32]],'#a89a72',10);rect(c,x+45,y-17,13,12,'#e8dfc1',2);oval(c,x+49,y-18,9,3,'#e5c296');}
function paintLandscape(c:Ctx,season:number,garden:number,improvements:number) {
  seed=19;
  const palettes=[['#c4d9d1','#edf0d6','#a8bb8c','#91a576','#ccd29d'],['#b6d4cf','#f4edcd','#b6bd86','#aab17c','#d4ce91'],['#c9d6d0','#efdfbd','#b6b48a','#a3a174','#c7bf8a'],['#b5c9c8','#dde0d3','#a3b49c','#849d83','#b4c1a1']];
  const p=palettes[season];const sky=c.createLinearGradient(0,0,0,490);sky.addColorStop(0,p[0]);sky.addColorStop(1,p[1]);c.fillStyle=sky;c.fillRect(0,0,W,H);
  oval(c,1116,130,73,73,'#fff4cc30');oval(c,1116,130,47,47,'#fff5d252');oval(c,1116,130,31,31,'#fbefd5');
  // The distant ranges, winding creek, and small country town.
  hill(c,333,60,'#9bb7ac',.9);hill(c,393,37,'#9eb5a0',2.5);hill(c,445,30,p[2],1.2);hill(c,507,43,p[3],4.3);hill(c,576,29,p[4],1.4);
  shape(c,[[1350,403],[1334,445],[1380,488],[1345,516],[1399,551],[1475,562],[1440,536],[1389,514],[1418,487],[1363,446]],'#a5beb0');
  line(c,[[1355,407],[1349,448],[1398,487],[1375,511]],'#d6ded0',2);
  for(let i=0;i<11;i++){const x=1078+rnd()*400,y=408+rnd()*38;const w=20+rnd()*24;rect(c,x,y,w,24,'#d6d0ae');shape(c,[[x-4,y],[x+w/2,y-13],[x+w+5,y]],i%2?'#a79678':'#9a9e83');rect(c,x+w*.4,y+10,6,14,'#899580');}
  rect(c,1225,390,9,45,'#a3a992');shape(c,[[1222,392],[1230,373],[1238,392]],'#899783');
  for(let i=0;i<25;i++){const x=rnd()*1500,y=405+rnd()*50;rect(c,x,y,3,22,'#8b9c7d');oval(c,x+1,y-7,13,24,'#8ca585');}
  shape(c,[[1160,465],[1191,462],[1123,530],[1112,560],[1172,594],[1152,616],[1082,564],[1092,527]],'#d4c6a3');
  // Foreground meadow, with hand-drawn blades and tiny flowers.
  hill(c,620,27,season===3?'#a0b492':'#bec994',1);
  for(let i=0;i<1400;i++){const x=rnd()*W,y=487+rnd()*325;if((x>470&&x<1150&&y<590))continue;oval(c,x,y,1+rnd()*3,.5+rnd()*1.5,i%3?'#758f5b1f':'#f1e7b12f');}
  shape(c,[[729,576],[805,582],[770,626],[763,660],[857,708],[990,810],[775,810],[697,722],[667,660]],'#d8c5a0');
  line(c,[[744,600],[719,642],[719,676],[790,735],[860,798]],'#e6d2ac',20);
  for(let i=0;i<190;i++){const x=60+rnd()*1380,y=561+rnd()*250;if(x>640&&x<1000&&y>610)continue;tuft(c,x,y,season===3?'#78916b70':'#899e6570',.5+rnd()*.6);}
  fence(c,0,526,457,.8);fence(c,1125,552,400,.85);
  gum(c,285,537,1.1,season);gum(c,65,573,1.55,season,-1);gum(c,1377,552,1.24,season,-1);gum(c,1500,617,1.7,season);
  house(c,season,improvements);
  // Hillside shrubs and garden details.
  foliage(c,459,525,62,24,['#7c9462','#8da06a','#a4b17b'],70);
  foliage(c,1140,545,44,20,['#8f9e67','#a0ac74','#7d965e'],45);
  for(let i=0;i<26;i++){const x=412+rnd()*117,y=536+rnd()*26;flower(c,x,y,season===0?'#e9cfb0':'#c9bd85',.6+rnd()*.4);}
  raisedBed(c,1055,655,126,season,garden>35);raisedBed(c,1110,727,126,season,garden>60);
  if(improvements>=2)raisedBed(c,1241,681,125,season,true);
  if(improvements>=1)picnic(c,420,631);
  // Rain tank and climbing nasturtiums.
  rect(c,1025,474,43,61,'#91a898',5);oval(c,1047,474,22,7,'#a6b5a0');for(let y=480;y<534;y+=7)line(c,[[1026,y],[1067,y]],'#789383',1);line(c,[[1065,489],[1072,489],[1072,500]],'#6b8171',3);
  // Clothesline and a quilt catching the breeze.
  line(c,[[386,549],[386,458],[483,458],[483,543]],'#7c8c75',3);line(c,[[376,472],[494,474]],'#809078',1.5);
  shape(c,[[402,473],[427,473],[430,506],[403,505]],'#ece4ca','#d0ccb3',1);shape(c,[[442,474],[467,474],[469,512],[443,510]],'#d3ad97','#b4a18b',1);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if((i+j)%2)rect(c,444+i*7,476+j*10,7,10,'#d7c3a2');
  // Letterbox and a gravel drive.
  line(c,[[283,677],[283,626]],'#938768',8);rect(c,262,600,45,30,'#8b9c80',4);shape(c,[[259,602],[272,587],[301,588],[310,603]],'#a3735c');rect(c,272,611,25,3,'#5e735f');line(c,[[307,611],[318,611],[318,599]],'#b98367',3);
  // Foreground plants frame the little world.
  foliage(c,82,788,119,30,['#76915f','#849c66','#97a775'],140);foliage(c,1410,802,113,29,['#849a68','#95a774','#789461'],130);
  for(let i=0;i<60;i++){const x=rnd()<.5?rnd()*215:1320+rnd()*180;flower(c,x,740+rnd()*70,season===0?'#efdec2':'#d3c48f',1+rnd()*.5);}
  // Subtle paper grain, deterministic so the world does not shimmer.
  for(let i=0;i<14500;i++){c.fillStyle=i%2?'#fffaf003':'#455e4504';c.fillRect(rnd()*W,rnd()*H,1+rnd()*2,1+rnd()*2);}
  // A soft dusk palette keeps the whole playfield comfortable in dark mode.
  c.fillStyle='#0d1829';c.globalAlpha=.58;c.fillRect(0,0,W,H);c.globalAlpha=1;
  for(const [x,y,w,h] of [[585,423,65,72],[836,426,66,68],[967,440,45,65]]){
    const glow=c.createRadialGradient(x+w/2,y+h/2,4,x+w/2,y+h/2,68);
    glow.addColorStop(0,'#e2b36d35');glow.addColorStop(1,'#e2b36d00');
    c.fillStyle=glow;c.fillRect(x-40,y-35,w+80,h+70);
    rect(c,x+3,y+3,w-6,h-6,'#b89b6657');
  }
  if(improvements>=3)for(let i=0;i<24;i++)oval(c,540+i*23,456+Math.sin(i/23*Math.PI)*13+i*.6,2.4,3.5,'#d8bf8b');
}
function paintPerson(c:Ctx,colour:string,hair:string,kind='adult') {
  c.clearRect(0,0,80,134);c.lineCap='round';
  // Warm little storybook figures, with a consistent foot baseline.
  line(c,[[32,89],[31,119]],'#6a796d',9);line(c,[[48,89],[51,119]],'#6a796d',9);
  oval(c,29,121,8,4,'#6a6556');oval(c,52,121,8,4,'#6a6556');
  line(c,[[24,62],[17,86]],'#d4aa85',8);line(c,[[55,62],[62,85]],'#d4aa85',8);
  shape(c,[[26,52],[52,52],[59,89],[22,89]],colour,'#596a5720',1);
  if(kind==='dress'||kind==='girl')shape(c,[[26,52],[52,52],[63,99],[17,99]],colour);
  rect(c,33,43,15,13,'#d5ad88',3);oval(c,40,31,21,24,hair);oval(c,40,35,18,21,'#e4bd94');
  c.beginPath();c.moveTo(20,29);c.quadraticCurveTo(13,5,42,6);c.quadraticCurveTo(67,10,59,35);c.lineTo(52,22);c.quadraticCurveTo(34,31,24,23);c.closePath();c.fillStyle=hair;c.fill();
  if(kind==='dress'){shape(c,[[21,26],[24,54],[15,57],[16,27]],hair);shape(c,[[56,25],[63,53],[55,56],[53,31]],hair);}
  if(kind==='girl'){oval(c,19,36,7,13,hair);oval(c,61,36,7,13,hair);shape(c,[[49,16],[57,11],[57,23]],'#c79d8e');shape(c,[[49,16],[43,11],[43,23]],'#c79d8e');oval(c,50,17,2.4,2.4,'#d7b2a0');}
  oval(c,33,35,1.4,1.7,'#5f5a46');oval(c,47,35,1.4,1.7,'#5f5a46');line(c,[[36,44],[40,46],[44,44]],'#a3745c',1.1);
  oval(c,28,41,3,1.4,'#dc9c8140');oval(c,51,41,3,1.4,'#dc9c8140');
  if(kind==='child'){rect(c,29,61,23,4,'#ece2c1aa');rect(c,27,71,27,4,'#ece2c1aa');}
}

type Person = {id:string;name:string;x:number;y:number;scale:number;key:string};
export function portraitData(index:number,girl=index===2) {
  const c=document.createElement('canvas');c.width=80;c.height=100;
  const b=document.createElement('canvas');b.width=80;b.height=134;
  const cols=['#c29679','#7e9f93','#bba0b0','#a7a0bc','#87a7a1'];
  paintPerson(b.getContext('2d')!,cols[index%5],index===0?'#76664f':'#796443',index===0?'dress':girl?'girl':index>1?'child':'adult');
  c.getContext('2d')!.drawImage(b,0,-1);return c.toDataURL();
}
export function createWorld(parent:string,getState:()=>State,onPerson:(id:string)=>void) {
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  canvas.setAttribute('aria-label','An illustrated Australian country cottage. Tap a family member to learn about them, or tap the garden path to walk.');
  canvas.setAttribute('role','img');document.getElementById(parent)!.append(canvas);
  const c=canvas.getContext('2d')!;
  const bg=document.createElement('canvas');bg.width=W;bg.height=H;const bc=bg.getContext('2d')!;
  const textures:Record<string,HTMLCanvasElement>={};
  for(const [key,col,hair,kind] of [['you','#c29679','#76664f','dress'],['partner','#7e9f93','#6a6250','adult'],['child0','#bba0b0','#8c7755','girl'],['child1','#a7a0bc','#6f5f4b','child'],['child2','#87a7a1','#796443','child']]){const t=document.createElement('canvas');t.width=80;t.height=134;paintPerson(t.getContext('2d')!,col,hair,kind);textures[key]=t;}
  let key='',fkey='',people:Person[]=[],hover='',last=0,frame=0,target:{x:number;y:number}|null=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coords=(e:PointerEvent)=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};};
  const hit=(p:{x:number;y:number})=>people.find(d=>Math.abs(d.x-p.x)<27*d.scale+8&&p.y>d.y-126*d.scale&&p.y<d.y+5);
  canvas.addEventListener('pointermove',e=>{const p=hit(coords(e));hover=p?.id||'';canvas.style.cursor=p?'pointer':'default';});
  canvas.addEventListener('pointerleave',()=>hover='');
  canvas.addEventListener('pointerdown',e=>{const p=coords(e),person=hit(p);if(person){onPerson(person.id);return;}if(getState().started&&p.y>575&&p.y<760)target={x:Math.max(340,Math.min(1040,p.x)),y:Math.max(595,Math.min(730,p.y))};});
  function render(time:number){
    frame=requestAnimationFrame(render);if(document.hidden||document.body.classList.contains('exploring-3d')||time-last<32)return;const dt=Math.min(50,time-last);last=time;
    const s=getState(),k=`${s.season}:${Math.floor(s.garden/25)}:${s.improvements}`;
    if(k!==key){paintLandscape(bc,s.season,s.garden,s.improvements);key=k;}
    const fk=JSON.stringify([s.names,s.children.map(ch=>[ch.name,ch.age])]);
    if(fk!==fkey){people=[{id:'you',name:s.names.you,x:654,y:632,scale:.76,key:'you'},{id:'partner',name:s.names.partner,x:870,y:614,scale:.82,key:'partner'},...s.children.map((ch,i)=>({id:ch.id,name:ch.name,x:750+i*64,y:649+i*15,scale:ch.age<3?.37:ch.age<6?.47:ch.age<12?.57:ch.age<18?.69:.78,key:`child${i}`}))];fkey=fk;target=null;}
    c.clearRect(0,0,W,H);c.drawImage(bg,0,0);
    for(const [x,y,sc] of [[402,130,1],[809,77,.7],[1340,197,.65]]){const off=reduce?0:Math.sin(time/65000)*70;oval(c,x+off,y,60*sc,9*sc,'#a2afa21f');oval(c,x+off-22*sc,y-5*sc,27*sc,10*sc,'#a2afa21f');oval(c,x+off+12*sc,y-10*sc,30*sc,15*sc,'#a2afa21f');}
    const player=people.find(p=>p.id==='you');if(target&&player){const dx=target.x-player.x,dy=target.y-player.y,d=Math.hypot(dx,dy);if(d<3)target=null;else{player.x+=dx/d*Math.min(d,dt*.17);player.y+=dy/d*Math.min(d,dt*.17);}}
    [...people].sort((a,b)=>a.y-b.y).forEach((d,i)=>{oval(c,d.x,d.y,21*d.scale,6*d.scale,'#1a272a50');const bob=reduce?0:Math.sin(time/(1100+i*120))*1.8;const w=80*d.scale,h=134*d.scale;c.drawImage(textures[d.key],d.x-w/2,d.y-h*.93+bob,w,h);if(hover===d.id){c.font='24px Georgia';const tw=c.measureText(d.name).width;rect(c,d.x-tw/2-13,d.y-h-31,tw+26,36,'#202c2a',8);c.fillStyle='#d9decd';c.textAlign='center';c.fillText(d.name,d.x,d.y-h-6);}});
    for(let i=0;i<3;i++){c.save();const off=reduce?0:Math.sin(time/(2100+i*400))*10;c.translate(1000+i*30+off,646-i*10);oval(c,0,0,9,7,i===1?'#d7c9a4':'#f0e8cf');oval(c,9,-6,6,6,'#f0e8cf');oval(c,10,-12,2.6,2.6,'#bd7c61');shape(c,[[14,-7],[20,-5],[14,-3]],'#bb9b59');oval(c,11,-7,1,1,'#625b45');line(c,[[-3,6],[-4,13]],'#a18c58',1.3);line(c,[[4,6],[3,13]],'#a18c58',1.3);c.restore();}
    if(!reduce){for(let i=0;i<15;i++){const x=190+(i*137)%1150+Math.sin(time/3500+i)*18,y=455+(i*73)%270-Math.sin(time/4200+i)*24;oval(c,x,y,1.7,1.7,s.season===2?'#dfbd7980':'#fff4ce9f');}
      if(s.season===3)for(let i=0;i<65;i++){const x=(i*173+time*.04)%W,y=(i*71+time*.24)%H;line(c,[[x,y],[x-4,y+12]],'#d5ded95c',1);}
    }
  }
  frame=requestAnimationFrame(render);
  return {destroy(){cancelAnimationFrame(frame);canvas.remove();}};
}

export function townPreview(id:string,season:number):string {
  const cv=document.createElement('canvas');cv.width=360;cv.height=168;const c=cv.getContext('2d')!;
  seed=74+season; const sky=c.createLinearGradient(0,0,0,168);sky.addColorStop(0,'#394f55');sky.addColorStop(1,'#c0a77f');c.fillStyle=sky;c.fillRect(0,0,360,168);
  oval(c,290,36,17,17,'#e9d0a0');shape(c,[[0,92],[65,53],[132,90],[192,59],[260,91],[360,62],[360,168],[0,168]],'#57736a');
  shape(c,[[0,116],[85,85],[186,113],[286,92],[360,110],[360,168],[0,168]],'#6c8668');
  rect(c,0,126,360,42,'#7c916d');
  if(id==='creek'){
    shape(c,[[0,130],[85,122],[153,145],[225,118],[360,130],[360,168],[0,168]],'#657e94');
    shape(c,[[0,142],[90,133],[155,151],[224,132],[360,139],[360,145],[220,138],[150,158],[70,140]],'#9fbdba');
    rect(c,130,104,105,15,'#9c8063',3);line(c,[[132,100],[132,119],[230,119],[230,100]],'#c9b098',3);
    for(let x=137;x<235;x+=15)line(c,[[x,102],[x,121]],'#937754',2);
    gum(c,45,146,.38,season);gum(c,322,150,.29,season,-1);
  } else if(id==='library'||id==='market'){
    const library=id==='library';const wall=library?'#c2aa91':'#ac846a';rect(c,92,64,175,76,wall);
    shape(c,[[79,65],[180,37],[280,65]],library?'#775f53':'#776d5f');
    rect(c,155,94,40,46,'#536967');windowPane(c,109,85,30,32,true);windowPane(c,212,85,33,32,true);
    rect(c,109,64,133,18,'#394d4b',3);c.fillStyle='#f4d6a0';c.textAlign='center';c.font='bold 12px Georgia';c.fillText(library?'WATTLE CREEK LIBRARY':'GENERAL STORE',175,77);
    if(!library){rect(c,84,119,50,17,'#856b4f',2);for(let i=0;i<9;i++)oval(c,89+i*5,117,4,4,i%2?'#b97b60':'#d9b673');}
    gum(c,31,153,.3,season);gum(c,326,146,.26,season,-1);fence(c,5,157,77,.35);fence(c,272,157,88,.35);
  } else {
    shape(c,[[0,168],[83,125],[161,136],[250,93],[360,132],[360,168]],'#84916e');
    shape(c,[[95,168],[122,151],[192,141],[209,121],[238,122],[218,153],[176,168]],'#b5a58a');
    gum(c,42,156,.43,season);gum(c,321,149,.4,season,-1);line(c,[[218,119],[218,107],[267,107],[267,119]],'#725d4d',4);
    rect(c,219,110,48,6,'#ad8c6f');
  }
  for(let i=0;i<25;i++){const x=rnd()*360,y=149+rnd()*18;if(id!=='creek'||x<42||x>320)tuft(c,x,y,'#b0a87f',.35);}
  c.fillStyle='#141e29';c.globalAlpha=.16;c.fillRect(0,0,360,168);c.globalAlpha=1;
  return cv.toDataURL('image/png');
}
