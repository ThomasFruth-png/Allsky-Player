import {parseCaptureTimeline} from './media-time.js';
import {seekClock} from './lcd.js?v=0.1.13-20261223.1';
import {miniSnapshot,retryMini,abortable} from './mini-media.js?v=0.1.13-20261223.1';
const cap=(x)=>Math.max(0,Math.min(1,x));
const fin=Number.isFinite;
export function waitVideo(video,signal){
 if(signal?.aborted)return Promise.reject(new DOMException('Aborted','AbortError'));
 if(video.error)return Promise.reject(new Error('video load'));
 if(video.readyState>=2)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const finish=err=>{clearTimeout(timer);video.removeEventListener('loadeddata',good);video.removeEventListener('error',bad);signal?.removeEventListener('abort',abort);if(err)reject(err);else resolve()};
  const good=()=>finish(), bad=()=>finish(new Error('video load')),abort=()=>finish(new DOMException('Aborted','AbortError'));
  const timer=setTimeout(()=>finish(new Error('video timeout')),14000);
  video.addEventListener('loadeddata',good,{once:true});video.addEventListener('error',bad,{once:true});signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
 });
}
async function fileClock(path,signal){
 const buffer=new Uint8Array(524288);
 const r=await fetch(path,{headers:{Range:'bytes=0-524287'},signal,credentials:'same-origin',cache:'no-store',redirect:'error'});
 if(r.status!==206||!r.body){await r.body?.cancel();return null}
 const rd=r.body.getReader();let cursor=0;
 try{while(cursor<buffer.length){const {done,value}=await rd.read();if(done)break;const chunk=value.subarray(0,buffer.length-cursor);buffer.set(chunk,cursor);cursor+=chunk.length;}} finally {await rd.cancel().catch(()=>{});}
 return parseCaptureTimeline(buffer.subarray(0,cursor));
}
const dateStr=(s,lang)=>{
 const date=new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));
 if(!fin(+date)||date.getUTCDate()!==+s.slice(6,8)||date.getUTCMonth()!==+s.slice(4,6)-1)return '';
 return new Intl.DateTimeFormat(lang==='de'?'de-DE':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(date).replaceAll('.','').toLocaleUpperCase();
};
export function timelineDisplay(meta,duration,t){
 const tab=meta?.timestamps;
 if(!tab?.length||!fin(duration)||Math.abs(tab.length-meta.fps*duration)>=Math.max(2,meta.fps*.25))return null;
 return tab[Math.min(tab.length-1,Math.max(0,Math.floor(t*meta.fps)))]?.slice(8).match(/../g)?.join(':')??null;
}
export const playMethods={
 start(){
  if(!this.currentMode)return;
  const key=this.currentMode, token=++this.mediaToken;
  this.pending?.abort();this.pending=new AbortController();
  const {signal}=this.pending;
  this.releaseDrag(false);cancelAnimationFrame(this.raf);this.v.pause();this.v.removeAttribute('src');this.v.load();this.revoke(this.miniURL);this.miniURL=null;
  this.stage.removeAttribute('data-video-visible');
  this.metadata=null;this.lastClock=null;this.error();this.phase='loading';this.paintPlay();
  this.$('.transport').hidden=true;this.cam.setProgress(null);
  this.cam.setPlaybackPhase('loading');this.lcd(this.w.loadingTitle,this.w.loading);
  const own=()=>this.isConnected&&!signal.aborted&&this.mediaToken===token;
  void (async()=>{
   try{
    const setMeta=meta=>{
     const tab=meta?.timestamps;if(!own()||!tab?.length)return;
     this.metadata=meta;
     if(this.phase==='loading'){
      const a=tab[0].slice(0,8),b=tab.at(-1).slice(0,8);
      const first=dateStr(a,this.uiLanguage),last=dateStr(b,this.uiLanguage);if(first&&last&&b>=a)this.lcd(key==='day'?this.w.clipDay:key==='night'?this.w.clipNight:this.w.clipDate,a===b?first:first+' → '+last);
     }
    };
    const prepare=async attempt=>{
     let url=null;
     try{
      const path=await abortable(this.sign(key),attempt);
      if(!own()||attempt.aborted)throw new DOMException('Aborted','AbortError');
      const blob=key==='mini'?await miniSnapshot(path,attempt):null;
      if(!own()||attempt.aborted)throw new DOMException('Aborted','AbortError');
      url=blob?this.blobUrl(blob):null;this.miniURL=url;
      this.v.src=url||path;this.v.muted=true;this.v.load();
      if(blob){setMeta(parseCaptureTimeline(new Uint8Array(await abortable(blob.slice(0,524288).arrayBuffer(),attempt))));}
      if(!blob&&key!=='mini')void fileClock(path,signal).then(setMeta).catch(()=>{});
      await waitVideo(this.v,attempt);
      if(!own()||attempt.aborted)throw new DOMException('Aborted','AbortError');
      this.paintMedia(this.v,key);await abortable(this.v.play(),attempt);
      if(!own()||attempt.aborted)throw new DOMException('Aborted','AbortError');
      if(!blob&&key==='mini')void fileClock(path,signal).then(setMeta).catch(()=>{});
     }catch(e){
      if(own()){this.v.pause();this.v.removeAttribute('src');this.v.load();this.revoke(url);this.miniURL=null;this.metadata=null;}
      throw e;
     }
    };
    if(key==='mini')await retryMini(prepare,signal,()=>{
     if(own()){this.error(this.w.miniUpdating,true);this.lcd(this.w.loadingTitle,this.w.loading);}
    });
    else await prepare(signal);
    if(!own())return;
    this.error();
    this.phase='playing';this.stage.setAttribute('data-video-visible','');this.paintPlay();this.$('.transport').hidden=false;
    this.cam.setPlaybackPhase('playing');this.drawProgress(this.v.currentTime);
    let anchorTime=this.v.currentTime, anchorPerf=performance.now();
    const update=now=>{
     if(!own()||this.phase!=='playing')return;
     if(!this.drag){const actual=this.v.currentTime;if(Math.abs(actual-anchorTime-(now-anchorPerf)/1000)>.16||this.v.paused||this.v.seeking){anchorTime=actual;anchorPerf=now;}
      const time=this.v.paused||this.v.seeking?actual:Math.min(actual+.12,anchorTime+(now-anchorPerf)/1000);
      this.drawProgress(time);}
     this.raf=requestAnimationFrame(update);
    };this.raf=requestAnimationFrame(update);
   }catch(e){if(own()){this.stop();this.error(this.w.error);}}
  })();
 },
 stop(){
  ++this.mediaToken;this.pending?.abort();this.metadata=null;this.error();cancelAnimationFrame(this.raf);
  this.releaseDrag(false);this.v.pause();this.$('.transport').hidden=true;this.cam.setProgress(null);
  const token=this.mediaToken;const finish=()=>{
   if(token!==this.mediaToken)return;
   this.stage.removeAttribute('data-video-visible');this.v.removeAttribute('src');this.v.load();this.revoke(this.miniURL);this.miniURL=null;
   this.cam.setPlaybackPhase('');this.paintLiveClock();
  };
  if(this.phase==='playing')this.cam.setPlaybackPhase('returning',finish);else finish();
  this.phase='idle';this.paintPlay();
 },
 drawProgress(time){
  const duration=this.v.duration, f=fin(duration)&&duration>0?cap(time/duration):0;
  if(this.isLCD){
   const bounds=this.lcdSeekBounds(),start=bounds?.[0]??0,end=bounds?.[1]??0;
   const position=bounds?cap((time-start)/(end-start)):0;
   this.grip.disabled=!bounds;
   this.grip.value=String(Math.round(position*1000));
   this.grip.parentElement.style.setProperty('--pos',(position*100)+'%');
   const label=seekClock(Math.max(0,time-start))+' / '+seekClock(bounds?end-start:NaN);
   const count=this.$('.seek-clock');if(count.textContent!==label){count.textContent=label;this.grip.setAttribute('aria-valuetext',label);}
  }else{
   this.rotor.style.transform='rotate('+f*360+'deg)';
   this.grip.setAttribute('aria-valuenow',String(Math.round(f*100)));this.cam.setProgress(f);
  }
  const stamp=timelineDisplay(this.metadata,duration,time), elapsed=[Math.floor(time/60),Math.floor(time%60)].map(n=>String(n).padStart(2,'0')).join(':'), shown=stamp||elapsed;
  if(this.lastClock!==shown||this.lastWasCapture!==Boolean(stamp)){this.lastClock=shown;this.lastWasCapture=Boolean(stamp);this.lcd(stamp?this.w.captured:this.w.elapsed,shown);}
 },
 angle(e){const b=this.stage.getBoundingClientRect();return ((Math.atan2(e.clientX-b.left-b.width*.51492537,-(e.clientY-b.top-b.height*.51627907))/(Math.PI*2))+1)%1;},
 beginDrag(e){
  if(e.button!==0||this.phase!=='playing'||this.drag||!fin(this.v.duration)||this.v.duration<=0)return;
  e.preventDefault();this.haptic('light');this.grip.focus({preventScroll:true});
  try{this.grip.setPointerCapture(e.pointerId)}catch{return}
  this.drag={id:e.pointerId,angle:this.angle(e),f:cap(this.v.currentTime/this.v.duration),prevStamp:0};
  this.grip.toggleAttribute('data-drag',true);this.v.pause();const captured=this.drag;setTimeout(()=>{if(this.drag===captured)this.haptic('medium')},85);
 },
 dragMove(e){
  const d=this.drag;if(!d||d.id!==e.pointerId)return;
  e.preventDefault();const a=this.angle(e);let step=a-d.angle;
  if(step>.5)step-=1;else if(step<-.5)step+=1;
  d.angle=a;d.f=cap(d.f+step);
  const t=d.f*this.v.duration;this.drawProgress(t);
  const now=performance.now();if(now-d.prevStamp>50){d.prevStamp=now;this.v.currentTime=Math.max(0,Math.min(this.v.duration-.001,t));}
 },
 releaseDrag(resume){
  const d=this.drag;if(!d)return;this.drag=null;this.grip?.removeAttribute('data-drag');
  const target=d.lcd?this.seekHit:this.grip;
  target?.removeAttribute('data-drag');
  if(target?.hasPointerCapture(d.id))target.releasePointerCapture(d.id);
  if(resume&&this.phase==='playing'){
   const t=d.lcd?this.lcdSeekTime(d.f):fin(this.v.duration)?Math.max(0,Math.min(d.f*this.v.duration,this.v.duration-.01)):null;
   if(t!==null)this.v.currentTime=t;
   this.drawProgress(this.v.currentTime);void this.v.play().catch(()=>{this.stop();this.error(this.w.error);});
  }
 },
 keySeek(e){
  if(this.phase!=='playing'||!fin(this.v.duration))return;
  const t=this.v.currentTime,d=this.v.duration;
  const next=({ArrowLeft:t-d*.025,ArrowDown:t-d*.025,ArrowRight:t+d*.025,ArrowUp:t+d*.025,Home:0,End:d-.01})[e.key];
  if(next===undefined)return;e.preventDefault();this.v.currentTime=Math.max(0,Math.min(next,d-.01));this.drawProgress(this.v.currentTime);
 }
};
