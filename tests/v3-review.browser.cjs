// Optional smoke: set PLAYWRIGHT_MODULE to an installed playwright package if needed.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const [listen,review]=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BINARY||undefined,headless:true,
  args:['--autoplay-policy=no-user-gesture-required']});
 try {
 const page=await browser.newPage({viewport:{width:390,height:800},acceptDownloads:true});
 const errs=[];
 page.on('pageerror',e=>errs.push(e.message));
 const canFit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.goto(pathToFileURL(resolve(listen)).href);await canFit();
 await page.locator('#device').selectOption('simulation');
 await page.locator('#note').fill('Software browser QA only');
 await page.locator('#condition').selectOption('busy');
 await page.locator('#seed').fill('22');
 await page.locator('#start').click();
 await page.waitForFunction(()=>document.querySelector('#progress').textContent.includes('Ronde'));
 const total=await page.locator('#progress').textContent().then(t=>Number(t.split(' / ')[1]));
 assert.ok([10,20].includes(total));
 for(let i=0;i<total;i++){
  await page.locator('#listen').click();
  await page.locator('#answers button').last().click({timeout:6000});
 }
 assert.match(await page.locator('#result').innerText(),/0 \/ 10 benar/);
 const capture=async(button,dest)=>{
  const waiting=page.waitForEvent('download');await page.locator(button).click();const d=await waiting;
  const fs=require('node:fs');return fs.readFileSync(await d.path(),'utf8');
 };
 const listening=JSON.parse(await capture('#export'));
 assert.equal(listening.sessions.length,1);assert.equal(listening.sessions[0].trials.length,total);
 assert.equal(listening.sessions[0].device,'simulation');
 assert.match(await capture('#csv'),/session,scene/);
 await page.locator('#x').click();await page.waitForFunction(()=>document.querySelector('#ab').textContent==='Memutar X.');
 await page.locator('#reveal').click();assert.match(await page.locator('#ab').innerText(),/X = /);
 await page.goto(pathToFileURL(resolve(review)).href);await canFit();
 await page.locator('#demo').click();
 await page.waitForFunction(()=>document.querySelectorAll('#result table tr').length===3,{timeout:10000});
 let r=JSON.parse(await capture('#save'));
 assert.equal(r.log.kept.length,1);assert.equal(r.log.ignored.length,2);
 assert.equal(r.deviceOutputLatencyMs,null);
 assert.ok(r.lanes[0].timing.comparisons[0].offsetMs>140);
 assert.ok(Math.abs(r.lanes[1].timing.comparisons[0].offsetMs)<17);
 await page.locator('#ms').fill('510');await page.locator('#ms').press('Tab');
 await page.waitForFunction(()=>document.querySelector('video').readyState>=2&&!document.querySelector('video').seeking);
 await page.locator('.mark').first().click();
 await page.locator('#rate').selectOption('2');
 r=JSON.parse(await capture('#save'));
 assert.equal(r.lanes[0].visual.length,1);assert.equal(r.previewPlaybackRate,2);
 await page.locator('#bPlay').click();
 await page.waitForFunction(()=>document.querySelectorAll('video')[1].currentTime>.56);
 await page.locator('#pause').click();
 assert.match(await capture('#csv'),/gameplay-confirmed/);
 await canFit();
 assert.deepEqual(errs,[]);
 console.log(JSON.stringify({browser:await browser.version(),automatedAudioRounds:total,fixtureOffsets:r.lanes.map(l=>l.timing.comparisons[0].offsetMs),englishBrowser:'file:// playback, local export, seek + frame mark, rate 2, 390px',humanDevice:false}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
