import { load, save, start, newGame, perform, nextSeason, moment, choose, growFamily, improveHome, personality, lifePath, cleanName, validState, updateFamily, SEASONS, MAX_YEARS, TOWN_DESTINATIONS, visitTown, rideHorse, recordRideMemory, touchLandmark, landmarkTouched, LANDMARKS, objective, type DestinationId, type ActionId, type State, type Result, type LandmarkId, type Cue, type Effects } from './simulation.ts';
import { createWorld, portraitData, townPreview } from './world.ts';
import { initProfile, noteResult } from './profile-ui.ts';

const paths:Record<string,string>={
  leaf:'M20 4C10 2 3 7 5 14c2 7 13 6 15-10ZM5 20l9-10M9 15l-1-5m4 2 5 1',
  heart:'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  book:'M12 6c-3-2-6-3-10-2v15c4-1 7 0 10 2m0-15c3-2 6-3 10-2v15c-4-1-7 0-10 2V6Z',
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M13 3.1a4 4 0 0 1 0 7.8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  sun:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  arrow:'M4 12h15m-6-6 6 6-6 6',close:'m6 6 12 12M6 18 18 6',
  jar:'M8 3h8v4l3 4v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9l3-4V3Zm-1 4h10M9 13h6m-3-3v6',
  energy:'m13 2-9 12h7l-1 8 10-12h-7l0-8',
  sprout:'M12 22V12M12 16C5 17 2 13 3 8c5-1 9 2 9 8Zm0-4C11 5 15 2 21 3c0 6-3 9-9 9Z',
  compass:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4 6-2.5 5.5L8 16l2.5-5.5L16 8Z',
  work:'M3 7h18v14H3V7Zm5 0V3h8v4M3 12c6 3 12 3 18 0M10 13h4v3h-4v-3Z',
  tea:'M3 8h13v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Zm13 1h2a4 4 0 0 1 0 8h-2M6 2v2m5-2v2',
  chat:'M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.8L2 21l1.8-5.8A9 9 0 1 1 21 11ZM8 11h.01M12 11h.01M16 11h.01',
  home:'m2 11 10-9 10 9M5 9v13h14V9M9 22v-8h6v8',
  volume:'m11 5-6 4H2v6h3l6 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute:'m11 5-6 4H2v6h3l6 4V5Zm5 4 6 6m-6 0 6-6',
  settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 2h6l1 4 4 1 2 5-3 3v5l-5 2-3-3H6l-4-5 3-4V6l4-4Z',
  check:'m5 12 4 4L19 6',star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z',
  cake:'M4 11h16v10H4V11ZM3 11c3 6 6-3 9 0s6 3 9 0M8 11V7m4 4V7m4 4V7M8 3v1m4-1v1m4-1v1',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  cloud:'M6 19a5 5 0 1 1 .8-9.9 7 7 0 0 1 13 1.9A4 4 0 0 1 20 19H6Z',
  drop:'M12 2.7S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.7 12 2.7Z',
  target:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  moon:'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z'
};
const icon=(name:string,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.leaf}"/></svg>`;
const h=(value:unknown)=>String(value).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]!));
let state=load();
let sound=false, audio:AudioContext|undefined, birdTimer:ReturnType<typeof setInterval>|undefined;
let saveOK=true;
let world3dActive=false;
const portraits=Array.from({length:5},(_,i)=>portraitData(i));
const app=document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML=`
  <header class="topbar">
    <a class="wordmark" href="#" aria-label="Home Among the Gums">${icon('leaf')}<span>home among the gums<span class="wordmark-dot">.</span></span></a>
    <nav aria-label="Game menus"><button class="nav-button" id="family-btn" aria-label="Our family">${icon('people')}<span>Our family</span></button><button class="nav-button" id="journal-btn" aria-label="Memory book">${icon('book')}<span>Memory book</span><span id="memory-count" class="counter">0</span></button><span class="nav-divider"></span><button class="icon-button" id="sound-btn" aria-label="Turn on countryside sounds" aria-pressed="false">${icon('mute')}</button><button class="icon-button" id="settings-btn" aria-label="Open settings">${icon('settings')}</button></nav>
  </header>
  <main>
    <section class="landscape" aria-label="Your family home">
      <div id="world"></div><div class="scene-vignette"></div>
      <div class="scene-title"><p class="eyebrow">A FAMILY, A LIFETIME</p><h1>Home Among<br>the Gums<span>.</span></h1><p class="scene-description">A little place to put down roots.</p><div class="location-label">${icon('compass')}<span id="town-label">Wattle Creek, Australia</span></div></div>
      <div class="scene-hud"><div class="calendar"><span class="season-symbol" id="season-symbol">${icon('sprout')}</span><div><strong id="season-label">Spring</strong><span id="year-label">YEAR 1 OF 35</span></div><div class="calendar-mark">AU<br><span>STRALIA</span></div></div><button class="house-button world-entry" id="world3d-btn">${icon('compass')}<span>Explore in 3D</span></button><button class="house-button world-entry" id="ride-btn">${icon('compass')}<span>Horse riding</span></button><button class="house-button" id="home-btn">${icon('home')}<span>Make it ours</span></button></div>
      <div class="scene-bottom"><button class="household" id="household-btn"><span class="avatar-stack" id="avatar-stack"></span><span><strong id="family-label">The Taylor family</strong><small id="family-caption">A whole life ahead of us</small></span>${icon('arrow')}</button><button class="moment-teaser" id="moment-btn" hidden>${icon('chat')}<span><strong id="moment-label">A little moment</strong><small>Something to share with you</small></span><span class="notification-dot"></span></button><span class="scene-note">NO RUSH. YOU'RE HOME.</span></div>
      <div class="canvas-hint">Tap the path to wander · Tap your family to say hello</div>
    </section>
    <section class="life-panel" id="life-panel" aria-label="Season activities"></section>
    <footer class="page-footer"><span>A life made of little moments.</span><span class="save-label" id="save-label">${icon('check')} Saved on this device</span><button id="help-btn">How to play ${icon('arrow')}</button></footer>
  </main>
  <dialog id="dialog" aria-labelledby="dialog-title"><div id="dialog-content"></div></dialog>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>`;
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const dialog=$<HTMLDialogElement>('dialog');
const actions:{id:ActionId;icon:string;title:string;desc:string;effect:string;key:string}[]=[
  {id:'together',icon:'heart',title:'Time together',desc:'Make an ordinary day special.',effect:'+ closeness',key:'1'},
  {id:'garden',icon:'sprout',title:'In the garden',desc:'Grow something, side by side.',effect:'+ curiosity',key:'2'},
  {id:'explore',icon:'compass',title:'Out & about',desc:'Choose a destination in town.',effect:'4 places to visit',key:'3'},
  {id:'work',icon:'work',title:'An extra shift',desc:'A little for the rainy-day jar.',effect:'+ $220 savings',key:'4'},
  {id:'rest',icon:'tea',title:'A quiet afternoon',desc:'Put the kettle on. Just be.',effect:'+ energy',key:'5'}
];
function persist(){saveOK=save(state);render();}
function render(){
  $('town-label').textContent=`${state.names.town}, Australia`;
  $('season-label').textContent=SEASONS[state.season];$('year-label').textContent=state.year>=35?'35 YEARS TOGETHER':`YEAR ${state.year+1} OF 35`;
  $('season-symbol').innerHTML=icon(['sprout','sun','leaf','cloud'][state.season]);
  document.body.dataset.season=String(state.season);
  $('memory-count').textContent=String(state.memories.length);
  $('family-label').textContent=`The ${state.names.surname} family`;
  $('family-caption').textContent=state.year===0?'Our story is just beginning':`${state.year} ${state.year===1?'year':'years'} of making a life`;
  $('avatar-stack').innerHTML=[state.names.you,state.names.partner,...state.children.map(c=>c.name)].map((name,i)=>`<span class="avatar a${i}"><img src="${portraits[i]}" alt="${h(name)}" /></span>`).join('');
  const m=moment(state);$<HTMLButtonElement>('moment-btn').hidden=!m;$('moment-label').textContent=m?m.eyebrow:'';
  $('save-label').innerHTML=`${icon(saveOK?'check':'cloud')} ${saveOK?'Saved on this device':'Save unavailable · export in settings'}`;
  if(!state.started){$('life-panel').innerHTML=`<div class="welcome-copy"><p class="eyebrow">OUR FIRST CHAPTER</p><h2>Every family starts somewhere.</h2><p>A key in the door. A hand in yours. A whole life to make together.</p></div><div class="welcome-actions"><button class="primary" id="begin-btn">Begin our story ${icon('arrow')}</button><button class="text-button" id="customise-btn">Make this family yours</button></div>`;}
  else if(state.year>=MAX_YEARS){$('life-panel').innerHTML=`<div class="welcome-copy"><p class="eyebrow">THIRTY-FIVE YEARS TOGETHER</p><h2>Look at the life we made.</h2><p>${state.memories.length} little memories. ${state.children.length} ${state.children.length===1?'child':'children'} finding their own way. A place that will always be home.</p></div><div class="welcome-actions"><button class="primary" id="lookback-btn">Open our memory book ${icon('book')}</button><button class="text-button" id="restart-btn">Begin another story</button></div>`;}
  else {
    $('life-panel').innerHTML=`<div class="season-heading"><div><p class="eyebrow">THE LITTLE THINGS MATTER</p><h2>${state.actionsLeft?'How shall we spend the season?':'A season to remember.'}</h2></div><div class="season-time" aria-label="${state.actionsLeft} of 3 activities remaining"><span class="time-dots">${[1,2,3].map(n=>`<i class="${n<=state.actionsLeft?'available':''}"></i>`).join('')}</span><span>${state.actionsLeft} little ${state.actionsLeft===1?'moment':'moments'} left</span></div></div>
      ${objectiveCue()}
      <div class="activity-grid">${actions.map(a=>{const done=state.performed.includes(a.id),disabled=done||state.actionsLeft===0||(a.id!=='rest'&&state.energy<12);return `<button class="activity ${a.id} ${done?'completed':''} ${suggestedActivity()===a.id&&!disabled?'suggested':''}" data-action="${a.id}" ${disabled?'disabled':''}><span class="activity-top"><span class="activity-icon">${icon(done?'check':a.icon)}</span><kbd>${a.key}</kbd></span><strong>${a.title}</strong><span class="activity-description">${a.desc}</span><span class="activity-effect">${done?'A memory kept':a.effect}</span></button>`;}).join('')}</div>
      ${landmarkRow()}
      <div class="season-footer"><div class="stats"><span data-stat="love" title="Closeness grows when you spend time together">${icon('heart')}<span>Closeness <strong>${state.love}%</strong></span></span><span data-stat="energy" title="Rest restores energy; a new season restores 24 energy">${icon('energy')}<span>Energy <strong>${state.energy}%</strong></span></span><span data-stat="money" title="Regular household income covers living costs and adds $40 each season">${icon('jar')}<span>Savings <strong>$${state.money.toLocaleString('en-AU')}</strong></span></span></div><button class="primary next-season" id="next-btn">${m?'A moment before we go':state.season===3?'A new year':'Next season'} ${icon(m?'chat':'arrow')}</button></div>`;
  }
}
function showDialog(title:string,content:string,kind=''){
  $('dialog-content').innerHTML=`<button class="dialog-close icon-button" data-close aria-label="Close">${icon('close')}</button><div class="dialog-inner ${kind}"><h2 id="dialog-title">${title}</h2>${content}</div>`;
  if(!dialog.open)dialog.showModal();
  const focus=dialog.querySelector<HTMLElement>('[autofocus], .dialog-inner button, .dialog-inner input');focus?.focus();
}
function result(r:Result){
  if(!r.ok){toast(r.text);playCue('soft',.5);return;}
  persist();feedback(r);
  showDialog(h(r.title),`<div class="memory-decoration">${icon(r.interest==='curiosity'?'sprout':r.interest==='courage'?'compass':r.interest==='creativity'?'star':'heart')}</div><p class="dialog-story">${h(r.text)}</p>${effectChips(r.effects)}${r.interest?`<p class="gentle-note">A little more ${h(r.interest)}. A little more us.</p>`:''}<button class="primary" data-close>Keep this moment ${icon('check')}</button>`,'memory-result');
}
function saveFind(ids:string[], complete:boolean){
  state.discoveries=ids;
  if(complete)recordRideMemory(state,'From ridge to reef','We filled our field journal together, from the old shed to the tidal rocks at Wattle Cove.');
  persist();
}
async function launchWorld3D(){
 if(world3dActive)return;
 if(location.protocol==='file:'&&!(globalThis as any).Gums3D){toast('The 3D world requires the included Launch 3D file. This offline HTML still supports the classic game.');return;}
 world3dActive=true;if(dialog.open)dialog.close();
 try{const {open3D}=await loadWorldModule();await open3D({getState:()=>state,saveFind,onAction:(kind:string,value:string)=>{
  const r=kind==='visit'?visitTown(state,value as DestinationId):kind==='touch'?touchLandmark(state,value as LandmarkId):perform(state,value as ActionId);
  if(r.ok){persist();feedback(r);}else playCue('soft',.5);return r;
 },getObjective:()=>objective(state),onClose:()=>{world3dActive=false;render();}});}catch(err){world3dActive=false;toast(err instanceof Error?err.message:'3D world unavailable. Keep playing in 2D.');}
}
async function launchRiding(){
 if(world3dActive)return;
 if(location.protocol==='file:'&&!(globalThis as any).Gums3D){toast('Open the 3D portable version to ride.');return;}
 world3dActive=true;if(dialog.open)dialog.close();
 try{const {openRiding}=await loadWorldModule();await openRiding({getState:()=>state,saveFind,onComplete:()=>{const r=rideHorse(state);if(r.ok){persist();feedback(r);}return r;},onMilestone:(entry:{title:string;text:string})=>{const r=recordRideMemory(state,entry.title,entry.text);if(r.ok)persist();return r;},onClose:()=>{world3dActive=false;render();}});}catch(err){world3dActive=false;toast(err instanceof Error?err.message:'Horse riding unavailable.');}
}
function showTown(){
  const remaining=state.started&&state.year<MAX_YEARS&&state.actionsLeft>0&&!state.performed.includes('explore');
  showDialog(h(state.names.town),`<p class="dialog-subtitle">Where shall we go today? Choose one outing this season.</p><button class="primary world-launch" id="town3d-btn">Walk around town in 3D ${icon('compass')}</button><button class="primary world-launch" id="town-ride-btn">Ride the Gumtree Ridge trail ${icon('compass')}</button><div class="town-grid">${TOWN_DESTINATIONS.map(place=>`<button class="town-place" data-destination="${place.id}" ${!remaining||state.energy<place.energy||state.money<place.cost?'disabled':''}><img alt="" src="${townPreview(place.id,state.season)}"><span class="town-place-info"><strong>${place.id==='creek'?h(state.names.town)+' creek':h(place.name)}</strong><span>${h(place.description)}</span><small>${h(place.benefit)}</small><span class="town-cost">${place.cost?'$'+place.cost:'Free'} · ${place.energy} energy</span></span></button>`).join('')}</div><p class="gentle-note">Your savings: $${state.money.toLocaleString('en-AU')} · Energy: ${state.energy}% · ${state.actionsLeft} activities left</p>`,'town-dialog');
}
function runActivity(id:ActionId){if(id==='explore'){showTown();return;}result(perform(state,id));}
function showMoment(){
  const m=moment(state);if(!m)return;
  showDialog(h(m.title),`<p class="eyebrow moment-eyebrow">${h(m.eyebrow)}</p><p class="dialog-story">${h(m.text)}</p><div class="story-choices">${m.choices.map((choice,i)=>`<button class="story-choice" data-choice="${i}"><strong>${h(choice.label)}</strong><span>${h(choice.hint)}</span>${icon('arrow')}</button>`).join('')}</div><p class="gentle-note">There isn't one perfect way to be a family.</p>`,'moment-dialog');
}
function showFamily(selected=''){
  const childCards=state.children.map((c,i)=>`<article class="person-card ${c.id===selected?'selected':''}"><div class="person-avatar a${i+2}"><img src="${portraits[i+2]}" alt="" /></div><div class="person-detail"><div class="person-name"><h3>${h(c.name)}</h3><span>${c.gender === 'girl' ? 'Daughter · ' : c.gender === 'boy' ? 'Son · ' : ''}Age ${c.age}</span></div><p>${personality(c)}</p><small>${lifePath(c)}</small><div class="interest-bars">${(Object.entries(c.interests)).map(([key,val])=>`<div><span>${key}</span><div class="bar"><i style="width:${Math.max(5,Math.min(100,val))}%"></i></div></div>`).join('')}</div><span class="bond">${icon('heart')} Closeness with you: ${c.bond}%</span></div></article>`).join('');
  showDialog(`The ${h(state.names.surname)} family`, `<p class="dialog-subtitle">Everyone grows in their own way.</p><div class="parents"><span><img src="${portraits[0]}" alt="" /><strong>${h(state.names.you)}</strong><small>${29+state.year} years old</small></span><span class="parent-heart">${icon('heart')}</span><span><img src="${portraits[1]}" alt="" /><strong>${h(state.names.partner)}</strong><small>${30+state.year} years old</small></span></div>${childCards}${state.started&&state.children.length<3&&state.year<20?`<button class="outline-button full" id="grow-btn">${icon('people')} Welcome another child</button>`:''}<p class="gentle-note">Their interests grow through shared activities and family choices.</p>`,'family-dialog');
}
function showGrow(){showDialog('A little more love.',`<p class="dialog-story">Whether through birth or adoption, a new little person can be part of your story.</p><form id="grow-form"><label>Their name<input name="childName" maxlength="24" required placeholder="A name to call across the garden" autofocus></label><button class="primary" type="submit">Welcome them home ${icon('heart')}</button></form>`);}
function showJournal(){
  const memories=[...state.memories].reverse();
  showDialog('Our memory book',`<p class="dialog-subtitle">The days pass. The little things stay.</p><div class="book-summary"><span>${icon('book')} ${memories.length} memories kept</span><button class="text-button" id="export-memories">${icon('download')} Save as a keepsake</button></div><div class="memory-list">${memories.length?memories.map(m=>`<article class="memory-entry"><div class="memory-icon">${icon(m.kind)}</div><div><p class="memory-date">${SEASONS[m.season]} · YEAR ${Math.min(35,m.year+1)}</p><h3>${h(m.title)}</h3><p>${h(m.text)}</p></div></article>`).join(''):`<div class="empty-book">${icon('leaf')}<p>A few blank pages.<br>A whole life to fill them.</p></div>`}</div>`,'journal-dialog');
}
function showHome(){
  const options=[['The garden table','A gathering place for scones, stories, and birthdays.',350],['A bigger veggie patch','Room for a little more to grow.',500],['Verandah fairy lights','A warm glow at the end of the day.',700]];
  showDialog('Make this home ours.',`<p class="dialog-subtitle">A home grows around the people in it.</p><div class="home-savings">${icon('jar')} Our rainy-day jar <strong>$${state.money.toLocaleString('en-AU')}</strong></div><div class="home-upgrades">${options.map(([name,desc,price],i)=>`<div class="upgrade ${i<state.improvements?'done':''}"><span class="upgrade-symbol">${icon(i===0?'tea':i===1?'sprout':'star')}</span><div><h3>${name}</h3><p>${desc}</p></div>${i<state.improvements?`<span class="upgrade-kept">${icon('check')} Ours</span>`:i===state.improvements?`<button class="outline-button" id="upgrade-btn" ${state.money<Number(price)||!state.started||state.year>=35?'disabled':''}>$${price} ${icon('arrow')}</button>`:`<span class="upgrade-later">Later on</span>`}</div>`).join('')}</div><p class="gentle-note">Each improvement appears in your garden. Regular income covers living costs.</p>`);
}
function customise(){
  showDialog('Make this family yours.',`<p class="dialog-subtitle">Every story deserves its own names.</p><form id="custom-form"><div class="form-grid"><label>Your name<input name="you" value="${h(state.names.you)}" maxlength="24" required autofocus></label><label>Your partner’s name<input name="partner" value="${h(state.names.partner)}" maxlength="24" required></label><label>Family name<input name="surname" value="${h(state.names.surname)}" maxlength="24" required></label><label>Your country town<input name="town" value="${h(state.names.town)}" maxlength="24" required></label><label class="full-field">Your daughter’s name<input name="child" value="${h(state.children[0].name)}" maxlength="24" required></label></div><p class="gentle-note">You’ll begin with your two-year-old daughter and a little cottage. There is room for your family to grow.</p><button type="submit" class="primary">${state.started?'Save our names':'This is us'} ${icon('heart')}</button></form>`);
}
function settings(){showDialog('A little room to breathe.',`<p class="dialog-subtitle">Your story saves automatically in this browser.</p><div class="settings-list"><button class="setting-row" id="edit-family">${icon('people')}<span>Change our names</span>${icon('arrow')}</button><button class="setting-row" id="export-save">${icon('download')}<span>Download a backup of our story</span>${icon('arrow')}</button><label class="setting-row file-row">${icon('book')}<span>Continue a saved story</span>${icon('arrow')}<input id="import-save" type="file" accept=".json,application/json"></label><button class="setting-row" id="theme-btn">${icon(themeChoice()==='light'?'sun':'moon')}<span>Theme: ${themeLabel()}</span>${icon('arrow')}</button><button class="setting-row" id="how-play">${icon('compass')}<span>How to play</span>${icon('arrow')}</button><button class="setting-row muted-row" id="new-story">${icon('leaf')}<span>Begin a new story</span>${icon('arrow')}</button></div><p class="gentle-note">An original playable prototype, inspired by the warmth of classic family-life games.</p>`);}
function showHelp(){showDialog('One season at a time.',`<div class="help-steps"><p><span>01</span><strong>Make a little time.</strong> Choose up to three activities each season. Out & about lets you pick a town destination. They change your family’s closeness, your energy, and your children’s interests.</p><p><span>02</span><strong>Be there for the little moments.</strong> Open the speech bubble to make a family choice. Your children develop their own personalities as the years pass.</p><p><span>03</span><strong>Let life unfold.</strong> Turn the season after an activity and a family choice. Four seasons make a year. Your story spans 35 years.</p><p><span>04</span><strong>Make it yours.</strong> Improve the cottage, welcome children, and keep the memories. Download your story in settings to move it to another device.</p></div><p class="gentle-note">Keyboard: 1–5 choose activities · N next season · M memory book · F family · Escape close</p><button class="primary" data-close>Let’s go home ${icon('arrow')}</button>`);}
function confirmRestart(){showDialog('A new beginning?',`<p class="dialog-story">Starting again replaces the story saved in this browser. You can download a backup first and return to it later.</p><div class="dialog-buttons"><button class="outline-button" id="backup-restart">Download our story</button><button class="primary" id="confirm-restart">Start fresh ${icon('leaf')}</button></div>`);}
function download(name:string,content:string,type:string){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportSave(){download('our-life-among-the-gums.json',JSON.stringify(state,null,2),'application/json');toast('A backup of your story is ready.');}
let toastTimer:ReturnType<typeof setTimeout>;
function toast(message:string){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),5000);}
function turnSeason(){if(moment(state)){showMoment();return;}const r=nextSeason(state);if(!r.ok){toast(r.text);return;}persist();if(state.year>=35){showJournal();return;}toast(r.title);}
function toggleSound(){
  sound=!sound;$('sound-btn').innerHTML=icon(sound?'volume':'mute');$('sound-btn').setAttribute('aria-pressed',String(sound));$('sound-btn').setAttribute('aria-label',sound?'Mute countryside sounds':'Turn on countryside sounds');
  if(!sound){clearInterval(birdTimer);void audio?.suspend();return;}
  try {audio??=new AudioContext();void audio.resume();playCue('chime');const chirp=()=>{if(!audio||document.hidden||!sound)return;const now=audio.currentTime;for(let i=0;i<3;i++){const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(1400+i*270,now+i*.13);osc.frequency.exponentialRampToValueAtTime(2600-i*180,now+i*.13+.09);gain.gain.setValueAtTime(0,now+i*.13);gain.gain.linearRampToValueAtTime(.024,now+i*.13+.015);gain.gain.exponentialRampToValueAtTime(.001,now+i*.13+.12);osc.connect(gain).connect(audio.destination);osc.start(now+i*.13);osc.stop(now+i*.13+.15);}};chirp();birdTimer=setInterval(chirp,7100);}catch{sound=false;$('sound-btn').setAttribute('aria-pressed','false');toast('Sound is unavailable in this browser.');}
}
app.addEventListener('click',e=>{
  const target=(e.target as HTMLElement).closest<HTMLElement>('button,a');if(!target)return;
  if(target.matches('a.wordmark')){e.preventDefault();return;}
  if(target.hasAttribute('data-close')){dialog.close();return;}
  if(target.dataset.action){runActivity(target.dataset.action as ActionId);return;}
  if(target.dataset.destination){result(visitTown(state,target.dataset.destination as DestinationId));return;}
  if(target.dataset.choice!==undefined){result(choose(state,Number(target.dataset.choice)));return;}
  if(target.dataset.landmark){landmarkResult(touchLandmark(state,target.dataset.landmark as LandmarkId));return;}
  if(target.id==='objective-btn'){followObjective();return;}
  if(target.id==='theme-btn'){cycleTheme();settings();return;}
  const id=target.id;
  if(id==='begin-btn'){start(state);persist();toast('Welcome home. Your story begins here.');}
  else if(['family-btn','household-btn'].includes(id))showFamily();
  else if(['journal-btn','lookback-btn'].includes(id))showJournal();
  else if(['customise-btn','edit-family'].includes(id))customise();
  else if(id==='moment-btn')showMoment();
  else if(id==='next-btn')turnSeason();
  else if(id==='home-btn')showHome();
  else if(id==='world3d-btn'||id==='town3d-btn')void launchWorld3D();
  else if(id==='ride-btn'||id==='town-ride-btn')void launchRiding();
  else if(id==='upgrade-btn')result(improveHome(state));
  else if(id==='settings-btn')settings();
  else if(id==='grow-btn')showGrow();
  else if(['help-btn','how-play'].includes(id))showHelp();
  else if(['new-story','restart-btn'].includes(id))confirmRestart();
  else if(['export-save','backup-restart'].includes(id))exportSave();
  else if(id==='export-memories'){download('our-family-memory-book.txt',`THE ${state.names.surname.toUpperCase()} FAMILY\nHOME AMONG THE GUMS\n${state.names.town}, Australia\n\n`+state.memories.map(m=>`${SEASONS[m.season]} · Year ${Math.min(35,m.year+1)}\n${m.title}\n${m.text}\n`).join('\n'),'text/plain');}
  else if(id==='confirm-restart'){state=newGame();persist();dialog.close();customise();}
  else if(id==='sound-btn')toggleSound();
});
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();const p=e as MouseEvent;if(p.clientX<r.left||p.clientX>r.right||p.clientY<r.top||p.clientY>r.bottom)dialog.close();}});
app.addEventListener('submit',e=>{
  const form=e.target as HTMLFormElement;e.preventDefault();const data=new FormData(form);
  if(form.id==='custom-form'){for(const key of ['you','partner','surname','town'] as const)state.names[key]=cleanName(String(data.get(key)||''),state.names[key]);state.children[0].name=cleanName(String(data.get('child')||''),state.children[0].name);persist();dialog.close();toast('This little place is yours.');}
  if(form.id==='grow-form'){result(growFamily(state,String(data.get('childName')||'')));}
});
app.addEventListener('change',async e=>{const input=e.target as HTMLInputElement;if(input.id!=='import-save'||!input.files?.[0])return;try{const f=input.files[0];if(f.size>5_000_000)throw new Error('big');const loaded:unknown=JSON.parse(await f.text());if(!validState(loaded))throw new Error('invalid');showDialog('Continue this family’s story?',`<p class="dialog-story">The ${h(loaded.names.surname)} family, ${SEASONS[loaded.season]} of year ${Math.min(35,loaded.year+1)}. Importing replaces your current saved story.</p><button class="primary" id="accept-import">Continue this story ${icon('arrow')}</button>`);$('accept-import').addEventListener('click',()=>{state=updateFamily(loaded);persist();dialog.close();toast('Your family is home again.');},{once:true});}catch{toast('That file is not a valid Home Among the Gums save. Your current story is safe.');}});
document.addEventListener('keydown',e=>{
  if(world3dActive||dialog.open||e.ctrlKey||e.metaKey||e.altKey||['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement).tagName)||e.repeat)return;
  const id=Number(e.key);if(id>=1&&id<=5&&state.started){e.preventDefault();runActivity(actions[id-1].id);}
  else if(e.key.toLowerCase()==='n'&&state.started)turnSeason();else if(e.key.toLowerCase()==='m')showJournal();else if(e.key.toLowerCase()==='f')showFamily();
});

/* ---------- Objective cues, landmarks and feedback ---------- */
const STAT_WORDS:Record<string,string>={love:'closeness',energy:'energy',money:'savings',garden:'garden'};
function effectChips(e?:Effects){
  const list=Object.entries(e||{}).filter(([,v])=>v);if(!list.length)return '';
  return `<p class="effect-chips" aria-label="Changes">${list.map(([k,v])=>{const n=Number(v),up=n>0;return `<span class="effect-chip ${up?'up':'down'}">${effectText(k,n)}</span>`;}).join('')}</p>`;
}
const effectText=(k:string,n:number)=>`${n>0?'+':'−'}${k==='money'?'$':''}${Math.abs(n).toLocaleString('en-AU')}${k==='love'||k==='energy'?'%':''} ${STAT_WORDS[k]}`;
function effectSummary(e?:Effects){return Object.entries(e||{}).filter(([,v])=>v).map(([k,v])=>effectText(k,Number(v))).join(' · ');}
function bumpStats(e?:Effects){
  for(const [k,v] of Object.entries(e||{})){const el=app.querySelector<HTMLElement>(`[data-stat="${k}"]`);if(!el||!v)continue;el.classList.remove('bump-up','bump-down');void el.offsetWidth;el.classList.add(Number(v)>0?'bump-up':'bump-down');}
}
function feedback(r:Result){playCue(r.cue||'chime');bumpStats(r.effects);noteResult(r);}
function landmarkResult(r:Result){
  if(!r.ok){toast(r.text);playCue('soft',.5);return;}
  persist();feedback(r);const sum=effectSummary(r.effects);toast(`${r.title}. ${r.text}${sum?' ('+sum+')':''}`);
}
function suggestedActivity():ActionId|undefined{const o=objective(state);return o.kind==='activity'?o.activity:o.kind==='visit'?'explore':undefined;}
function objectiveCue(){
  const o=objective(state);const verb={begin:'Begin',activity:'Do this',visit:'Go',landmark:'Go',moment:'Open',home:'Plan it',season:'Turn',complete:'Open'}[o.kind];
  return `<div class="objective-cue" data-kind="${o.kind}"><span class="objective-icon">${icon(o.kind==='moment'?'chat':o.kind==='season'?'arrow':o.kind==='landmark'?'drop':'target')}</span><span class="objective-copy"><small>NEXT</small><strong>${h(o.title)}</strong><span>${h(o.text)}</span></span><button class="objective-go" id="objective-btn">${verb} ${icon('arrow')}</button></div>`;
}
function followObjective(){
  const o=objective(state);
  if(o.kind==='begin'){start(state);persist();toast('Welcome home. Your story begins here.');}
  else if(o.kind==='activity'&&o.activity)runActivity(o.activity);
  else if(o.kind==='visit')showTown();
  else if(o.kind==='landmark'&&o.landmark)landmarkResult(touchLandmark(state,o.landmark));
  else if(o.kind==='moment')showMoment();
  else if(o.kind==='home')showHome();
  else if(o.kind==='season')turnSeason();
  else showJournal();
}
function landmarkRow(){
  return `<div class="landmark-row" role="group" aria-label="Around the place. Free, once each season"><p class="landmark-heading"><span>AROUND THE PLACE</span><small>Free · once each season · no activity slot</small></p><div class="landmark-list">${LANDMARKS.map(l=>{const done=landmarkTouched(state,l.id),low=state.energy<l.energy;return `<button class="landmark ${done?'done':''}" data-landmark="${l.id}" ${done||low?'disabled':''} title="${h(l.description)}"><span class="landmark-icon">${icon(done?'check':l.id==='well'?'drop':l.id==='kitchen'?'tea':l.id==='shop'?'home':'jar')}</span><span><strong>${h(l.verb)}</strong><small>${done?'Done this season':h(l.name)+' · '+h(l.effect)}</small></span></button>`;}).join('')}</div></div>`;
}
const CUES:Record<Cue,[number,number,OscillatorType,number][]>={
  chime:[[660,.0,'sine',.18],[990,.08,'sine',.22]],
  coin:[[1320,0,'square',.05],[1980,.05,'square',.09]],
  water:[[880,0,'sine',.12],[560,.05,'sine',.14],[740,.14,'sine',.1]],
  pan:[[300,0,'triangle',.07],[420,.06,'triangle',.08]],
  page:[[520,0,'triangle',.06],[700,.04,'sine',.1]],
  hoof:[[120,0,'triangle',.06],[150,.12,'triangle',.06]],
  leaf:[[740,0,'sine',.14],[880,.1,'sine',.16]],
  soft:[[330,0,'sine',.12]]
};
function playCue(cue:Cue,volume=1){
  if(!sound||!audio||document.hidden)return;
  try{const now=audio.currentTime;for(const [freq,at,type,len] of CUES[cue]||CUES.soft){const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,now+at);if(cue==='water')osc.frequency.exponentialRampToValueAtTime(freq*.7,now+at+len);gain.gain.setValueAtTime(0,now+at);gain.gain.linearRampToValueAtTime((type==='square'?.018:.05)*volume,now+at+.008);gain.gain.exponentialRampToValueAtTime(.0001,now+at+len);osc.connect(gain).connect(audio.destination);osc.start(now+at);osc.stop(now+at+len+.02);}}catch{/* sound is optional */}
}

/* ---------- Light and dark themes ---------- */
type ThemeChoice='dark'|'light'|'system';
const THEME_KEY='gums-theme';
const themeQuery=matchMedia('(prefers-color-scheme: light)');
function themeChoice():ThemeChoice{try{const v=localStorage.getItem(THEME_KEY);return v==='light'||v==='system'?v:'dark';}catch{return 'dark';}}
function themeLabel(){return {dark:'Dusk (dark)',light:'Daylight (light)',system:'Match this device'}[themeChoice()];}
function applyTheme(){const c=themeChoice();const t=c==='system'?(themeQuery.matches?'light':'dark'):c;document.documentElement.dataset.theme=t;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',t==='light'?'#f5f2e9':'#181e20');}
function cycleTheme(){const order:ThemeChoice[]=['dark','light','system'];const next=order[(order.indexOf(themeChoice())+1)%3];try{localStorage.setItem(THEME_KEY,next);}catch{/* theme still applies for this visit */}applyTheme();toast(`Theme: ${themeLabel()}`);}
themeQuery.addEventListener?.('change',()=>{if(themeChoice()==='system')applyTheme();});
applyTheme();

/* ---------- Riding HUD: reads the riding screen's own readouts and adds a
   speed/stamina arc, gait pips and a north marker. If the riding markup
   changes, the missing pieces are skipped. ---------- */
const GAIT_KEYS=['walk','trot','canter','gallop'];
function enhanceRidingHud(screen:HTMLElement){
  if(screen.dataset.hud)return;screen.dataset.hud='1';
  const info=screen.querySelector<HTMLElement>('.ride-info'),speedBox=screen.querySelector<HTMLElement>('.ride-speed');
  const speedEl=screen.querySelector<HTMLElement>('#ride-speed'),gaitEl=screen.querySelector<HTMLElement>('#ride-gait');
  const staminaEl=screen.querySelector<HTMLProgressElement>('#ride-stamina'),map=screen.querySelector<HTMLElement>('.ride-map'),next=screen.querySelector<HTMLElement>('#ride-next');
  if(!info)return;
  if(speedBox&&!speedBox.querySelector('.hud-arc'))speedBox.insertAdjacentHTML('afterbegin','<svg class="hud-arc" viewBox="0 0 120 70" aria-hidden="true"><path class="hud-arc-track" d="M10 62a50 50 0 0 1 100 0"/><path class="hud-arc-stamina" pathLength="100" d="M10 62a50 50 0 0 1 100 0"/><path class="hud-arc-speed" pathLength="100" d="M18 62a42 42 0 0 1 84 0"/></svg>');
  if(gaitEl&&!info.querySelector('.hud-gait-pips'))gaitEl.insertAdjacentHTML('afterend',`<div class="hud-gait-pips" aria-hidden="true">${GAIT_KEYS.map(g=>`<i data-pip="${g}"></i>`).join('')}</div>`);
  if(map&&!info.querySelector('.hud-north')){const wrap=document.createElement('div');wrap.className='hud-map-wrap';map.before(wrap);wrap.append(map);wrap.insertAdjacentHTML('beforeend','<span class="hud-north" aria-hidden="true">N</span>');}
  if(next)next.classList.add('hud-prompt');
  const speedArc=info.querySelector('.hud-arc-speed'),staminaArc=info.querySelector('.hud-arc-stamina');
  const tick=()=>{
    if(!screen.isConnected)return;
    const kmh=Number(speedEl?.textContent)||0,stamina=staminaEl?Number(staminaEl.value):100,g=(gaitEl?.textContent||'').toLowerCase();
    const sp=Math.min(100,kmh/42*100),st=Math.max(0,Math.min(100,stamina));
    speedArc?.setAttribute('stroke-dasharray',`${sp.toFixed(1)} 100`);staminaArc?.setAttribute('stroke-dasharray',`${st.toFixed(1)} 100`);
    const level=GAIT_KEYS.findIndex(k=>g.startsWith(k));info.dataset.gait=level>=0?GAIT_KEYS[level]:g.startsWith('halt')?'halt':'foot';
    info.querySelectorAll<HTMLElement>('[data-pip]').forEach((p,i)=>p.classList.toggle('on',i<=level));
    info.classList.toggle('hud-tired',stamina<25);
    if(next)next.classList.toggle('hud-key',/press [a-z]/i.test(next.textContent||''));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
new MutationObserver(()=>{const r=document.querySelector<HTMLElement>('.riding-screen');if(r)enhanceRidingHud(r);}).observe(document.body,{childList:true});


/* ---------- Open-world horizon compass: a thin strip of bearings and zone marks, no arrows.
   world3d.js sends 'gums:compass' with the camera heading and each zone's bearing. ---------- */
window.addEventListener('gums:compass',e=>{
  const d=(e as CustomEvent).detail as {heading:number,marks:{id:string,label:string,bearing:number,distance:number,objective:boolean}[],zone:string,host:HTMLElement,hidden?:boolean}|null;
  if(!d?.host)return;const stageEl=d.host.querySelector<HTMLElement>('.world3d-stage');if(!stageEl)return;
  let strip=stageEl.querySelector<HTMLElement>('.horizon-compass');
  if(!strip){strip=document.createElement('div');strip.className='horizon-compass';strip.setAttribute('aria-hidden','true');stageEl.append(strip);}
  strip.hidden=!!d.hidden;if(d.hidden)return;
  const span=Math.PI*.9,pos=(b:number)=>{const r=((b-d.heading+Math.PI*3)%(Math.PI*2))-Math.PI;return Math.abs(r)>span/2?null:50+r/span*100;};
  const ticks=[['N',0],['E',Math.PI/2],['S',Math.PI],['W',Math.PI*1.5]].map(([l,b])=>{const x=pos(b as number);return x===null?'':`<b style="left:${x.toFixed(1)}%">${l}</b>`;}).join('');
  const marks=d.marks.map(m=>{const x=pos(m.bearing);return x===null||m.distance<12?'':`<i class="${m.objective?'objective':''}" style="left:${x.toFixed(1)}%" title="${m.label}"><span>${m.objective?'✦ ':''}${m.label} · ${Math.round(m.distance)} m</span></i>`;}).join('');
  strip.innerHTML=ticks+marks;
});
render();
initProfile();
createWorld('world',()=>state,(id)=>showFamily(id));

// ---- Loading bar (#gums-loader in index.html): boot screen, then 3D model progress from 'gums:loading' events ----
const loadingEl=document.getElementById('gums-loader');
let loadsActive=false;
function setLoading(label:string|null,fraction?:number){
  if(!loadingEl)return;
  if(label===null){loadingEl.hidden=true;loadingEl.setAttribute('aria-busy','false');return;}
  const known=fraction!==undefined&&Number.isFinite(fraction),pct=known?Math.round(Math.min(1,Math.max(0,fraction!))*100):0;
  loadingEl.dataset.mode='assets';loadingEl.hidden=false;loadingEl.setAttribute('aria-busy','true');loadingEl.toggleAttribute('data-indeterminate',!known);
  document.getElementById('gums-loader-label')!.textContent=label;
  document.getElementById('gums-loader-pct')!.textContent=known?pct+'%':'';
  document.getElementById('gums-loader-fill')!.style.width=known?pct+'%':'';
  if(known)loadingEl.setAttribute('aria-valuenow',String(pct));else loadingEl.removeAttribute('aria-valuenow');
  loadingEl.setAttribute('aria-valuetext',label+(known?' '+pct+'%':''));
}
window.addEventListener('gums:loading',e=>{
  const d=(e as CustomEvent).detail as {phase:string,loaded?:number,total?:number,label?:string};
  if(d.phase==='done'){loadsActive=false;setLoading(null);return;}
  if(d.phase==='error')return;
  loadsActive=true;const total=d.total??0,loaded=d.loaded??0;
  setLoading(total>1?`Loading 3D models · ${loaded} of ${total}`:(d.label||'Loading 3D models')+'…',total>1?loaded/total:undefined);
});
async function loadWorldModule(){
  setLoading('Opening the 3D world…');
  try{const mod=(globalThis as any).Gums3D??await import('./world3d.js');setTimeout(()=>{if(!loadsActive)setLoading(null);},0);return mod;}
  catch(err){setLoading(null);throw err;}
}
setLoading(null); // boot finished: the app has rendered
