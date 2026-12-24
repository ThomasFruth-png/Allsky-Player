// Requires Node, Playwright, Chromium and ffmpeg. Generates media locally;
// no camera data, HA credentials or private server paths are needed.
const {chromium,devices}=process.argv.includes('--serve')?{}:require('playwright');
const {createServer}=require('node:http');
const {readFileSync,mkdtempSync,rmSync,copyFileSync}=require('node:fs');
const {join,resolve,extname,sep}=require('node:path');
const {tmpdir}=require('node:os');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'../custom_components/allsky_player/www');
const temp=mkdtempSync(join(tmpdir(),'allsky-mini-test-'));
const mp4=join(temp,'test.mp4'),jpg=join(temp,'test.jpg');
if(process.env.ALLSKY_TEST_MEDIA){for(const name of ['test.mp4','test.jpg'])copyFileSync(join(process.env.ALLSKY_TEST_MEDIA,name),join(temp,name));}else{
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','testsrc2=size=480x360:rate=15','-t','4','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',mp4]);
execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=navy:s=480x360','-frames:v','1','-threads','1',jpg]);
}
const good=readFileSync(mp4),still=readFileSync(jpg);
const broken=good.subarray(0,good.length-120);
const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.png':'image/png'};
let miniStarted=0,mode='recover',miniRequests=0,dayRequests=0;
const html=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="mock-sidebar" hidden>Mock HA sidebar opened</div><allsky-player-panel id="panel"></allsky-player-panel><script type="module">
const p=new URLSearchParams(location.search);localStorage.setItem('allsky-player-panel-view',p.get('view')||'fisheye');await import('/allsky-player-assets/player.js');
let el=document.querySelector('#panel');if(p.get('card')==='1'){const card=document.createElement('allsky-player-card');card.id='panel';card.setConfig({type:'custom:allsky-player-card',view:p.get('view')||'fisheye'});el.replaceWith(card);el=card;}document.addEventListener('hass-toggle-menu',e=>{if(e.bubbles&&e.composed)document.querySelector('#mock-sidebar').hidden=!document.querySelector('#mock-sidebar').hidden;});el.hass={callWS:async x=>x.type==='allsky_player/config'?{language:p.get('lang')||'en',haptics:true,canConfigure:true,sources:{live:true,mini:true,day:true,night:true}}:{path:'/api/allsky_player/media/'+x.source},fetchWithAuth:()=>fetch('/live.jpg')};
</script>`;
const serve=(req,res,b,type)=>{
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
 let start=0,end=b.length-1;
 if(range){start=+range[1];end=Math.min(end,range[2]?+range[2]:end);}
 const h={'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':Math.max(0,end-start+1),'Cache-Control':'no-store'};
 if(range)h['Content-Range']='bytes '+start+'-'+end+'/'+b.length;
 res.writeHead(range?206:200,h).end(b.subarray(start,end+1));
};
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/'){if(process.argv.includes('--serve')){mode=new URL(req.url,'http://localhost').searchParams.get('mode')||'recover';miniStarted=miniRequests=0;}return serve(req,res,Buffer.from(html),'text/html');}
 if(path==='/live.jpg')return serve(req,res,still,'image/jpeg');
 if(path.endsWith('/mini')){
  miniRequests++;if(!miniStarted)miniStarted=Date.now();
  if(mode==='auth')return res.writeHead(401).end();
  const b=mode==='broken'||(mode==='recover'&&Date.now()-miniStarted<6500)?broken:good;
  return serve(req,res,b,'video/mp4');
 }
 if(path.endsWith('/day')||path.endsWith('/night')){dayRequests++;return serve(req,res,good,'video/mp4');}
 if(path.startsWith('/allsky-player-assets/')){
  const file=resolve(root,path.slice('/allsky-player-assets/'.length));
  if(file.startsWith(root+sep))try{return serve(req,res,readFileSync(file),types[extname(file)]||'application/octet-stream')}catch{}
 }
 res.writeHead(404).end();
});
(async()=>{
 const mod=await import('data:text/javascript;base64,'+readFileSync(join(root,'mini-media.js')).toString('base64'));
 assert.equal(mod.completeMiniMp4(good),true);
 assert.equal(mod.completeMiniMp4(broken),false);
 assert.equal(mod.completeMiniMp4(new Uint8Array()),false);
 let attempts=0;await assert.rejects(mod.retryMini(async()=>{attempts++;throw Error()},new AbortController().signal,()=>{},{timeout:80,interval:10}));
 assert.ok(attempts>=2);
 console.log('MP4 completeness and bounded retry: PASS');
 if(process.argv.includes('--serve')){await new Promise(r=>server.listen(18757,'127.0.0.1',r));console.log('Fixture ready at http://127.0.0.1:18757');await new Promise(()=>{});}
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
  for(const [view,lang,mobile] of [['fisheye','de',false],['lcd','en',true]]){
   mode='recover';miniStarted=miniRequests=0;
   const page=await browser.newPage(mobile?{...devices['iPhone 13']}:{viewport:{width:1280,height:950}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:'+server.address().port+'/?view='+view+'&lang='+lang);
   const p=page.locator('#panel'),play=p.locator('.play'),status=p.locator('.surface .error');
   await play.waitFor();
   const menu=p.locator('.ap-panel-menu'), sidebar=page.locator('#mock-sidebar');
   assert.equal(await menu.count(),1);await menu.click();await sidebar.waitFor({state:'visible'});await menu.click();await sidebar.waitFor({state:'hidden'});
   await p.locator('.gear').click();
   const footer=p.locator('.software-version');await footer.waitFor();
   assert.match(await footer.innerText(),/0\.1\.15/);
   await p.locator('dialog[open] .close').click();
   await play.click();await p.locator('.surface .error[data-updating]').waitFor({timeout:5000});
   assert.match(await status.innerText(),lang==='de'?/wird aktualisiert/:/being updated/);
   await p.locator('.play[data-phase="playing"]').waitFor({timeout:15000});
   assert.ok(miniRequests>=4);assert.equal(await status.innerText(),'');
   assert.ok(await p.evaluate(e=>e.v.src.startsWith('blob:')&&e.v.duration>0));
   await play.click();
   mode='broken';miniStarted=miniRequests=0;await play.click();
   await p.locator('.surface .error[data-updating]').waitFor();
   await play.click();const before=miniRequests;
   await page.waitForTimeout(1900);
   assert.equal(miniRequests,before);assert.equal(await play.getAttribute('data-phase'),'idle');
   assert.equal(await status.innerText(),'');assert.equal(await p.evaluate(e=>e.miniURL),null);
   mode='auth';miniRequests=0;await play.click();await p.locator('.play[data-phase="idle"]').waitFor();
   assert.equal(miniRequests,1);
   mode='good';dayRequests=0;
   const shutter=p.locator(view==='lcd'?'.lcd-mode':'.wb-mode-target button');await shutter.click();
   await play.click();await p.locator('.play[data-phase="playing"]').waitFor();
   assert.ok(dayRequests>=1);assert.ok(await p.evaluate(e=>!e.v.src.startsWith('blob:')));
   await play.click();assert.deepEqual(errors,[]);
   console.log(view,lang,'version, 6.5s incomplete MP4 recovery, cancellation, auth stop, day streaming: PASS');
   await page.close();
   const card=await browser.newPage({viewport:{width:393,height:852}});await card.goto('http://127.0.0.1:'+server.address().port+'/?card=1&view='+view+'&lang='+lang);await card.locator('#panel .play').waitFor();assert.equal(await card.locator('#panel .ap-panel-menu').count(),0);await card.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{server.close();rmSync(temp,{recursive:true,force:true});});

