const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE||undefined,headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-sandbox'],timeout:15000});
const p=await browser.newPage({viewport:{width:1365,height:850},deviceScaleFactor:1});const errors=[],requests=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
try{await p.goto(new URL('../Home_Among_the_Gums_3D.html',import.meta.url).href,{waitUntil:'domcontentloaded',timeout:30000});
 await p.locator('#ride-btn').click();await p.locator('.ride-status').filter({hasText:'Ready to ride'}).waitFor({timeout:35000});await p.keyboard.press('g');await p.waitForFunction(()=>document.querySelector('#ride-trust').value===65);
 await p.keyboard.press('t');await p.keyboard.press('e');await p.locator('.ride-status').filter({hasText:'Secure the tack'}).waitFor();await p.keyboard.press('t');await p.keyboard.press('e');await p.locator('#ride-gait').filter({hasText:'Halted'}).waitFor({timeout:25000});
 await p.keyboard.press('2');await p.keyboard.down('w');await p.waitForFunction(()=>Number(document.querySelector('#ride-speed').textContent)>=12,{timeout:25000});assert.match(await p.locator('#ride-gait').innerText(),/Trot/);
 await p.keyboard.press('r');await p.locator('#ride-gait').filter({hasText:'seated'}).waitFor({timeout:15000});await p.keyboard.press('r');
 await p.keyboard.press('3');await p.waitForFunction(()=>Number(document.querySelector('#ride-speed').textContent)>=19,{timeout:25000});await p.keyboard.press('Space');await p.waitForTimeout(900);await p.keyboard.up('w');
 await p.keyboard.press('c');await p.waitForTimeout(500);await p.keyboard.press('c');await p.waitForTimeout(500);await p.keyboard.press('c');await p.waitForTimeout(500);await p.keyboard.press('Escape');await p.locator('.riding-screen').waitFor({state:'detached',timeout:10000});
 console.log('Portable file: groom, tack validation, mount, rising/seated trot, canter, jump input, 3 camera transitions, return home. Errors',JSON.stringify(errors),'HTTP requests',JSON.stringify(requests));assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);console.log('PASS offline browser integration');
}finally{await browser.close();}

