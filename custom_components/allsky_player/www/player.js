import {createCameraIris,CAMERA_IRIS_CSS} from './camera.js';
import css from './style.js?v=0.1.15';
import words from './language.js?v=0.1.15';
import {fitMethods, frameBox} from './fit.js?v=0.1.15';
import {playMethods} from './play.js?v=0.1.15';
import {clampZoom,lcdAsset,lcdBounds,lcdCSS,lcdMarkup,lcdText,layout} from './lcd.js?v=0.1.15';
import './editor.js?v=0.1.15';
import {compassMethods, compassMarkup, compassCSS} from './compass.js?v=0.1.15';
export const SOFTWARE_BUILD='0.1.15';
export const MODES=['mini','day','night','full24'];
export const ROOT='/api/allsky_player/media/';
const EMPTY='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
class AllskyPlayer extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this.uiLanguage='en';this.view='panel';this.phase='idle';this.urls=new Set();this.mediaToken=0;this.modalToken=0;this.configEpoch=0;this.lcdZoom=100;}
 get w(){return words[this.uiLanguage]}
 getCardSize(){return 5}
 get presentation(){
  if(this.view==='card')return layout(this.cardConfig?.view);
  if(this.panelView)return this.panelView;
  try{return layout(localStorage.getItem('allsky-player-panel-view'));}catch{return 'fisheye';}
 }
 get isLCD(){return this.presentation==='lcd'}
 setConfig(config){
  const old=this.presentation, oldZoom=this.cardConfig?.lcd_zoom;this.cardConfig=config??{};
  if(this.isConnected&&old!==this.presentation)this.rerender();
  else if(this.isLCD&&oldZoom!==this.cardConfig.lcd_zoom&&this.$('.lcd-zoom'))this.setLCDZoom(clampZoom(this.cardConfig.lcd_zoom));
 }
 rerender(){this.disconnectedCallback();this.connectedCallback();}
 static getConfigElement(){return document.createElement('allsky-player-card-editor')}
 switchPanel(){
  this.haptic('medium');this.panelView=this.isLCD?'fisheye':'lcd';
  try{localStorage.setItem('allsky-player-panel-view',this.panelView);}catch{}
  this.rerender();this.$('.view-switch')?.focus({preventScroll:true});
 }
 bindPanelMenu(shell){
  if(this.view!=='panel')return;
  const style=this.shadowRoot.querySelector('style');
  style.textContent+=`
   .page{position:relative;padding-top:max(56px,clamp(12px,4vw,36px))}
   .ap-panel-menu{position:absolute;inset-block-start:4px;inset-inline-start:4px;display:grid;place-items:center;width:48px;height:48px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--primary-text-color,#e3edf3);touch-action:manipulation;z-index:8}
   .ap-panel-menu:hover{background:var(--secondary-background-color,#60809133)}
   .ap-panel-menu svg{width:24px;height:24px;fill:currentColor;pointer-events:none}
  `;
  const button=document.createElement('button');button.type='button';button.className='ap-panel-menu';
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/></svg>';
  button.onclick=()=>this.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));
  shell.prepend(button);this.textPanelMenu();
 }
 textPanelMenu(){
  const button=this.$('.ap-panel-menu');if(!button)return;
  const label=this._hass?.localize?.('ui.sidebar.sidebar_toggle')||(this._hass?.language==='de'||this.uiLanguage==='de'?'Seitenleiste umschalten':'Toggle sidebar');
  button.setAttribute('aria-label',label);button.title=label;
 }
 bindPanelSwitch(){
  const button=this.$('.view-switch');if(!button)return;button.hidden=this.view!=='panel';
  button.onclick=()=>this.switchPanel();
 }
 textPanelSwitch(){
  const button=this.$('.view-switch');if(!button||button.hidden)return;
  const w=lcdText[this.uiLanguage];button.textContent=this.isLCD?w.fisheye:w.lcd;button.setAttribute('aria-label',w.appearance+': '+button.textContent);
 }

 static getStubConfig(){return {type:'custom:allsky-player-card'}}
 set hass(hass){this._hass=hass;if(this.isConnected&&!this.config&&!this.loadingConfig)void this.initialize();}
 connectedCallback(){this.render();this.viewportListener=()=>this.updateDialogViewport();this.viewportListener();window.visualViewport?.addEventListener("resize",this.viewportListener);window.visualViewport?.addEventListener("scroll",this.viewportListener);if(this._hass)void this.initialize();}
 disconnectedCallback(){
  window.visualViewport?.removeEventListener("resize",this.viewportListener);window.visualViewport?.removeEventListener("scroll",this.viewportListener);
  ++this.mediaToken;++this.modalToken;++this.configEpoch;this.lcdListeners?.abort();this.fitController?.abort();this.phase='idle';this.loadingConfig=false;this.config=null;this.pending?.abort();this.stillAbort?.abort();clearInterval(this.refreshTimer);this.releaseDrag(false);
  cancelAnimationFrame(this.raf);this.cam?.destroy();this.v?.pause();for(const url of this.urls) URL.revokeObjectURL(url);this.urls.clear();this.fullURL=this.fitURL=this.liveURL=this.miniURL=null;
 }
 render(){
  if(this.isLCD){this.renderLCD();return;}
  const shell=document.createElement(this.view==='panel'?'div':'ha-card');
  if(this.view==='panel')shell.className='page';
  const style=document.createElement('style');style.textContent=CAMERA_IRIS_CSS+'\n'+css+lcdCSS+compassCSS+'\n.error[data-updating]{color:var(--primary-text-color,#b9ded2)}';
  shell.innerHTML='<section class="surface"><div class="top"><div><h1>Allsky Player</h1><p class="hint"></p></div><div class="top-actions"><button hidden class="view-switch" type="button"></button><button hidden class="gear" type="button">⚙</button></div></div><div class="camera-clearance"><div class="camera-stage"><div class="lens"><div class="optic"><img alt=""><video muted playsinline preload="auto"></video></div></div><button class="lens-target" type="button" disabled></button><button class="play" hidden type="button"></button><div class="transport" hidden><div class="rotor"><div class="grip" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div></div></div></div></div><p class="error" role="status"></p></section><dialog class="detail" aria-labelledby="detail-title"><div class="head"><h2 id="detail-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="tabs row"></div><img class="full"><p class="error" role="status"></p></div></dialog><dialog class="fit" aria-labelledby="fit-title"><div class="head"><h2 id="fit-title"></h2><button class="close" type="button"></button></div><div class="dialog-body">'+compassMarkup+'<h3 class="fit-heading"></h3><label class="source-row"><span></span> <select></select></label><div class="fit-preview" tabindex="0"><canvas></canvas><canvas class="fit-overlay"></canvas><span class="fit-drag-handle" hidden aria-hidden="true"></span></div><canvas class="fit-lens" width="150" height="150" aria-hidden="true"></canvas><output class="fit-status" role="status"></output><div class="row"><label><span></span> <input class="fit-radius" type="range" min=".05" max="1" step=".002"></label></div><div class="offset-grid"><label><span data-offset-label="x"></span><input data-offset="x" type="number" step="1" inputmode="numeric" disabled></label><label><span data-offset-label="y"></span><input data-offset="y" type="number" step="1" inputmode="numeric" disabled></label><small class="offset-help"></small></div><div class="row fit-actions"><button class="detect" type="button"></button><button class="reset" type="button"></button><button class="save" type="button"></button></div></div></dialog>';
  this.shadowRoot.replaceChildren(style,shell);this.bindPanelSwitch();this.bindPanelMenu(shell);this.addSoftwareVersion();
  this.stage=this.$('.camera-stage');this.v=this.$('video');this.img=this.$('.optic img');this.play=this.$('.play');this.grip=this.$('.grip');this.rotor=this.$('.rotor');
  this.cam=createCameraIris(this.stage,document);this.$('.camera-assistive')?.setAttribute('aria-hidden','true');
  this.bindCompass();
  this.$('.gear').onclick=()=>this.openFit();this.$('.lens-target').onclick=()=>{this.haptic('medium');this.openDetail()};
  this.play.onclick=()=>{this.haptic('medium');this.phase==='idle'?this.start():this.stop();};
  for(const name of ['detail','fit']){
   const dlg=this.$('.'+name);
   dlg.querySelector('.close').onclick=()=>dlg.close();
   dlg.addEventListener('close',()=>{++this.modalToken;if(name==='detail'){this.revoke(this.fullURL);this.fullURL=null;dlg.querySelector('img').removeAttribute('src');}else {this.fitController?.abort();this.revoke(this.fitURL);this.fitURL=null;this.fitVideo?.pause();this.fitVideo?.removeAttribute('src');this.fitVideo=null;}});
  }
  this.v.addEventListener('ended',()=>{if(!this.drag&&this.phase==='playing')this.stop()});
  this.v.addEventListener('seeked',()=>{if(!this.drag&&this.phase==='playing')this.drawProgress(this.v.currentTime)});
  this.v.addEventListener('loadedmetadata',()=>this.paintMedia(this.v,this.currentMode));
  this.grip.addEventListener('pointerdown',e=>this.beginDrag(e));
  this.grip.addEventListener('pointermove',e=>this.dragMove(e));
  for(const kind of ['pointerup','pointercancel','lostpointercapture'])this.grip.addEventListener(kind,e=>{if(this.drag?.id===e.pointerId)this.releaseDrag(true)});
  this.grip.addEventListener('keydown',e=>this.keySeek(e));this.textLabels();
 }
 renderLCD(){
  const shell=document.createElement(this.view==='panel'?'div':'ha-card');
  if(this.view==='panel')shell.className='page';
  const style=document.createElement('style');style.textContent=css+lcdCSS+'\n.error[data-updating]{color:var(--primary-text-color,#b9ded2)}';
  shell.innerHTML=lcdMarkup;
  this.shadowRoot.replaceChildren(style,shell);this.bindPanelSwitch();this.bindPanelMenu(shell);this.addSoftwareVersion();
  this.$('#ap-lcd-skin').setAttribute('href',lcdAsset);
  this.stage=this.$('.lcd-shell');this.v=this.$('video');this.img=this.$('.lcd-frame img');this.play=this.$('.play');this.grip=this.$('.grip');this.rotor=null;
  this.liveAspect=null;this.videoAspect=null;this.lcdListeners=new AbortController();
  // Share transport, signed media and time metadata with the lens without an iris.
  this.cam={show(){},destroy(){},setProgress(){},setPlaybackPhase:(phase,done)=>{
   if(phase==='loading'||phase===''){this.videoAspect=null;this.applyLCDSize(this.liveAspect);}
   done?.();
  }};
  this.$('.lcd-mode').onclick=()=>this.cycleMode();
  this.$('.gear').onclick=()=>{this.haptic('light');this.showPlayerDialog(this.$('.lcd-fit'))};
  this.$('.lcd-detail-target').onclick=()=>{this.haptic('medium');this.openDetail()};
  this.play.onclick=()=>{this.haptic('medium');this.phase==='idle'?this.start():this.stop();};
  for(const name of ['detail','lcd-fit']){
   const dlg=this.$('.'+name);
   dlg.querySelector('.close').onclick=()=>dlg.close();
   if(name==='detail')dlg.addEventListener('close',()=>{++this.modalToken;this.revoke(this.fullURL);this.fullURL=null;dlg.querySelector('img').removeAttribute('src');});
  }
  this.v.addEventListener('ended',()=>{if(!this.drag&&this.phase==='playing')this.stop()});
  this.v.addEventListener('seeked',()=>{if(!this.drag&&this.phase==='playing')this.drawProgress(this.v.currentTime)});
  for(const event of ['loadedmetadata','resize'])this.v.addEventListener(event,()=>this.paintMedia(this.v,this.currentMode));
  this.seekHit=this.$('.lcd-seek-hit');
  this.seekHit.addEventListener('pointerdown',e=>this.beginLCDDrag(e));
  this.seekHit.addEventListener('pointermove',e=>this.moveLCDDrag(e));
  this.grip.addEventListener('input',()=>this.seekLCD(+this.grip.value/1000));
  for(const event of ['pointerup','pointercancel','lostpointercapture'])this.seekHit.addEventListener(event,e=>{
   if(this.drag?.id!==e.pointerId)return;
   if(event==='pointerup')this.moveLCDDrag(e);
   this.releaseDrag(true);
  });
  window.addEventListener('blur',()=>this.releaseDrag(true),{signal:this.lcdListeners.signal});
  this.$('.lcd-zoom').oninput=e=>this.setLCDZoom(e.target.valueAsNumber);
  this.$('.lcd-reset').onclick=()=>{this.haptic('light');this.setLCDZoom(100);};
  this.setLCDZoom(clampZoom(this.cardConfig?.lcd_zoom));
  this.textLabels();
 }
 applyLCDSize(ratio){
  const box=lcdBounds(ratio,this.lcdZoom), frame=this.$('.lcd-frame');if(!frame)return;
  frame.style.setProperty('--lcd-w',(box.width*100)+'%');
  frame.style.setProperty('--lcd-h',(box.height*100)+'%');
  frame.style.setProperty('--beyond',String(box.scale));
 }
 setLCDZoom(value){
  this.lcdZoom=clampZoom(value);
  this.$('.lcd-zoom').value=this.lcdZoom;
  this.$('.lcd-scale output').textContent=this.lcdZoom+' %';
  this.$('.lcd-crop').textContent=lcdText[this.uiLanguage][this.lcdZoom>100?'crop':'fit'];
  this.applyLCDSize(this.stage.hasAttribute('data-video-visible')?this.videoAspect:this.liveAspect);
 }
 lcdSeekBounds(){
  const {duration,seekable}=this.v;
  if(finite(duration)&&duration>0)return [0,duration];
  // Some streams only report a seekable window rather than a finite duration.
  if(seekable.length){
   const start=seekable.start(0),end=seekable.end(seekable.length-1);
   if(finite(start)&&finite(end)&&end>start)return [start,end];
  }
  return null;
 }
 lcdSeekTime(f){
  const bounds=this.lcdSeekBounds();if(!bounds)return null;
  const [start,end]=bounds;
  return start+Math.min(Math.max(0,Math.min(1,f))*(end-start),Math.max(0,end-start-.01));
 }
 beginLCDDrag(event){
  const bounds=this.lcdSeekBounds();
  if(event.button!==0||this.phase!=='playing'||this.drag||!bounds)return;
  try{this.seekHit.setPointerCapture(event.pointerId)}catch{return}
  event.preventDefault();if(event.pointerType==='mouse')this.grip.focus({preventScroll:true});
  this.seekHit.setAttribute('data-drag','');this.haptic('light');
  this.drag={id:event.pointerId,f:0,lcd:true,prevStamp:-Infinity};this.v.pause();
  this.moveLCDDrag(event);
  const drag=this.drag;
  setTimeout(()=>{if(this.drag===drag)this.haptic('medium');},85);
 }
 moveLCDDrag(event){
  if(this.drag?.id!==event.pointerId)return;
  event.preventDefault();
  const rect=this.grip.getBoundingClientRect();if(!rect.width)return;
  this.seekLCD((event.clientX-rect.left)/rect.width);
 }
 seekLCD(f){
  if(this.phase!=='playing'||!finite(f))return;
  f=Math.max(0,Math.min(1,f));
  const time=this.lcdSeekTime(f);if(time===null)return;
  if(this.drag){this.drag.f=f;const now=performance.now();if(now-this.drag.prevStamp>=50){this.drag.prevStamp=now;this.v.currentTime=time;}}
  else {this.haptic('light');this.v.currentTime=time;}
  this.drawProgress(time);
 }
 textLCD(){
  const w=this.w, t=lcdText[this.uiLanguage];
  this.$('.hint').textContent=w.status;this.$('.detail h2').textContent=w.allsky;
  this.$('.lcd-fit h2').textContent=w.settings;this.$('.lcd-scale label').textContent=t.scale;
  this.$('.lcd-reset').textContent=t.reset;this.$('.lcd-setting-hint').textContent=this.view==='card'?t.preview:'';
  this.$('.lcd-crop').textContent=t[this.lcdZoom>100?'crop':'fit'];
  this.img.alt=t.live;
  for(const el of this.shadowRoot.querySelectorAll('.close'))el.textContent=w.cancel;
  for(const [sel,label] of [['.gear',w.settings],['.lcd-detail-target',w.lens],['.grip',t.clip]]){this.$(sel).setAttribute('aria-label',label);this.$(sel).title=label;}
  this.paintPlay();
 }
 updateDialogViewport(){
  const viewport=window.visualViewport;if(!viewport)return;
  for(const dialog of this.shadowRoot.querySelectorAll("dialog")){
   dialog.style.setProperty("--ap-viewport-height",viewport.height+"px");
   dialog.style.setProperty("--ap-viewport-top",viewport.offsetTop+"px");
  }
 }
 showPlayerDialog(dialog){
  if(dialog.open)return;
  this.updateDialogViewport();dialog.showModal();
  dialog.querySelector(".dialog-body").scrollTop=0;
 }
 $(sel){return this.shadowRoot.querySelector(sel)}
 error(text='',updating=false){const el=this.$('.surface .error');el.textContent=text;el.toggleAttribute('data-updating',updating)}
 lcd(label,value){for(const [id,t] of [['stamp-label',label],['stamp-value',value]]){const el=this.$('#'+id);if(!el)continue;el.textContent=t;if(this.isLCD){el.toggleAttribute('data-long',String(t).length>9);continue;}el.removeAttribute('textLength');el.removeAttribute('lengthAdjust');try{const max=id==='stamp-label'?39.5:40.5;if(el.getComputedTextLength()>max){el.setAttribute('textLength',max);el.setAttribute('lengthAdjust','spacingAndGlyphs')}}catch{}}}
 addSoftwareVersion(){
  const body=this.$(this.isLCD?'.lcd-fit .dialog-body':'.fit .dialog-body');
  const footer=document.createElement('p');footer.className='software-version';
  footer.style.cssText='font-size:.75rem;opacity:.72;border-top:1px solid rgba(151,204,217,.23);padding-top:12px;margin:16px 0 0;text-align:right;overflow-wrap:anywhere';
  body.append(footer);
 }
 textLabels(){
  this.textPanelMenu();
  const footer=this.$('.software-version');if(footer)footer.textContent=this.w.softwareVersion+' '+SOFTWARE_BUILD;
  this.textPanelSwitch();if(this.isLCD){this.textLCD();return;}
  const w=this.w;
  for(const [sel,key] of [['.hint','status'],['.detail h2','allsky'],['.fit h2','settings'],['.fit-heading','fitTitle'],['.source-row span','choose'],['.fit label:has(.fit-radius) span','zoom'],['[data-offset-label="x"]','offsetX'],['[data-offset-label="y"]','offsetY'],['.offset-help','offsetHelp'],['.fit .detect','detect'],['.fit .reset','reset'],['.fit .save','save']])this.$(sel).textContent=w[key];
  for(const el of this.shadowRoot.querySelectorAll('.close'))el.textContent=w.cancel;
  for(const [sel,key] of [['.gear','settings'],['.lens-target','lens'],['.grip','seek'],['.fit-preview','summary']]){this.$(sel).setAttribute('aria-label',w[key]);this.$(sel).title=w[key];}
  this.textCompass();this.paintCompass();this.paintPlay();
 }
 async initialize(){
  if(!this.isConnected||this.loadingConfig)return;
  this.loadingConfig=true;const epoch=this.configEpoch;
  try {
   const config=await this._hass.callWS({type:'allsky_player/config'});
   if(!this.isConnected||this.configEpoch!==epoch)return;
   this.config=config;this.uiLanguage=config.language==='de'?'de':'en';
   this.modes=MODES.filter(k=>config.sources?.[k]);this.currentMode=this.modes.includes(this.currentMode)?this.currentMode:this.modes[0];
   this.$('.gear').hidden=!this.isLCD&&config.canConfigure===false;this.$(this.isLCD?'.lcd-detail-target':'.lens-target').disabled=false;
   this.textLabels();this.modeUI();this.error();
   await this.refreshLive();
   if(this.configEpoch!==epoch)return;clearInterval(this.refreshTimer);if(this.isConnected)this.refreshTimer=setInterval(()=>{if(this.phase==='idle'&&!document.hidden)void this.refreshLive()},20000);
  }catch{if(this.isConnected&&this.configEpoch===epoch)this.error(this.w.configError);}
  finally{if(this.configEpoch===epoch)this.loadingConfig=false}
 }
 haptic(detail){if(this.config?.haptics===false)return;this.dispatchEvent(new CustomEvent('haptic',{bubbles:true,composed:true,detail}));}
 modeUI(){
  const name=this.currentMode,next=this.modes?.length?this.modes[(this.modes.indexOf(name)+1)%this.modes.length]:null;
  if(this.isLCD){
   const el=this.$('.lcd-mode');el.hidden=!name;el.disabled=this.modes?.length<2;
   this.stage.dataset.lcdMode=name||'';
   el.querySelector('span').textContent=name?this.w[name]:'';
   el.setAttribute('aria-label',this.w.mode+(next?' · '+this.w[next]:''));
   el.title=this.w.mode;this.paintPlay();return;
  }
  this.cam.setMode(name?this.w[name]:null,next?this.w[next]:null,()=>this.cycleMode());
  const el=this.$('.wb-mode-target button');
  el?.setAttribute('aria-label',this.w.mode+(next?' · '+this.w[next]:''));
  if(el)el.title=this.w.mode;
  if(this.modes?.length<2)this.$('.wb-mode-target').hidden=true;
  this.paintPlay();
 }
 paintLCDLive(){if(this.isLCD)this.stage?.toggleAttribute('data-lcd-live',this.phase==='idle'&&Boolean(this.liveURL));}
 paintPlay(){
  this.paintLCDLive();
  const active=this.phase==='playing'||this.phase==='loading';
  this.play.hidden=!this.currentMode;this.play.dataset.phase=this.phase;this.play.toggleAttribute('data-stop',this.phase==='playing');
  const title=active?this.w.stop:this.w.play;this.play.setAttribute('aria-label',title);this.play.title=title;
  const shape=this.phase==='loading'?'<path d="M4 8h.1m3.9 0h.1m3.9 0h.1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>':active?'<rect x="4" y="4" width="8" height="8" rx="1"/>':'<path d="M4.5 3.5L11.5 8L4.5 12.5Z"/>';
  this.play.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true">'+shape+'</svg>';
 }
 cycleMode(){
  if(this.modes.length<2)return;this.haptic('medium');
  const restart=this.phase!=='idle';this.currentMode=this.modes[(this.modes.indexOf(this.currentMode)+1)%this.modes.length];
  this.modeUI();if(restart)this.start();
 }
 revoke(url){if(url&&this.urls.delete(url)) URL.revokeObjectURL(url);}
 blobUrl(blob){const url=URL.createObjectURL(blob);this.urls.add(url);return url}
 async readImage(source,signal){
  const res=await this._hass.fetchWithAuth(ROOT+source,{method:'GET',signal,cache:'no-store',redirect:'error'});
  if(!res.ok||!/^image\/(?:jpeg|png|webp|gif|avif)\b/i.test(res.headers.get('Content-Type')??''))throw new Error('image response invalid');
  const blob=await res.blob();if(!blob.size||blob.size>35*1024*1024)throw new Error('image size invalid');
  const modified=Date.parse(res.headers.get('Last-Modified')??'');
  return {blob,stamp:finite(modified)?new Date(modified):new Date()};
 }
 paintLiveClock(){this.paintLCDLive();this.lastClock=null;this.lcd(this.w.received,this.liveStamp?new Intl.DateTimeFormat(this.uiLanguage==='de'?'de-DE':'en-GB',{timeStyle:'medium',hour12:false}).format(this.liveStamp):'--:--:--');}
 async refreshLive(){
  if(!this.config?.sources?.live||this.stillAbort)return;
  const controller=this.stillAbort=new AbortController();
  try{
   const {blob,stamp}=await this.readImage('live',controller.signal);
   if(controller.signal.aborted||!this.isConnected)return;
   const url=this.blobUrl(blob), probe=new Image();probe.src=url;
   try{await probe.decode();}catch(e){this.revoke(url);throw e}
   if(controller.signal.aborted||!this.isConnected){this.revoke(url);return}
   const previous=this.liveURL;this.liveURL=url;this.liveStamp=stamp;
   this.img.src=url;this.paintMedia(this.img,'live',probe);
   this.cam.show(EMPTY,'','arrival');if(this.phase==='idle')this.paintLiveClock();this.revoke(previous);
  }catch(e){if(!controller.signal.aborted&&!this.liveURL)this.error(this.w.error);}
  finally{if(this.stillAbort===controller)this.stillAbort=null;}
 }
 paintMedia(el,source,dimensions=el){
  const w=dimensions.videoWidth||dimensions.naturalWidth,h=dimensions.videoHeight||dimensions.naturalHeight;
  if(this.isLCD){
   if(!(w>0&&h>0))return;
   if(el===this.v){this.videoAspect=w/h;this.applyLCDSize(this.videoAspect);}
   else {this.liveAspect=w/h;if(!this.stage.hasAttribute('data-video-visible')&&this.phase!=='loading')this.applyLCDSize(this.liveAspect);}
   return;
  }
  const box=frameBox(w,h,this.config?.calibration?.[source]);
  for(const k of ['width','height','left','top'])el.style[k]=box?box[k]+'%':'';
  el.style.objectFit=box?'fill':'contain';el.style.right=box?'auto':'';el.style.bottom=box?'auto':'';
 }
 async sign(key){
  const result=await this._hass.callWS({type:'allsky_player/sign_media',source:key});
  const u=new URL(result.path,location.origin);
  const base=ROOT+key;
  const dated=u.pathname.startsWith(base+'/')&&/^[0-9]{8}$/.test(u.pathname.slice(base.length+1));
  if(u.origin!==location.origin||(u.pathname!==base&&!dated))throw new Error('unexpected media URL');
  return u.pathname+u.search;
 }
 openDetail(){
  const modal=this.$('.detail'),list=modal.querySelector('.tabs');list.replaceChildren();
  for(const source of ['live','startrails','keogram'].filter(k=>this.config?.sources?.[k])){
   const b=document.createElement('button');b.type='button';b.textContent=this.w[source];b.onclick=()=>this.showDetail(source);list.append(b);
  }
  this.showPlayerDialog(modal);void this.showDetail('live');
 }
 async showDetail(source){
  const token=++this.modalToken,modal=this.$('.detail'),image=modal.querySelector('img'),out=modal.querySelector('.error');
  out.textContent='';image.alt=this.w[source];image.removeAttribute('src');
  try{const {blob}=await this.readImage(source);if(token!==this.modalToken||!modal.open)return;
   const previous=this.fullURL;image.src=this.fullURL=this.blobUrl(blob);this.revoke(previous);
  }catch{if(token===this.modalToken)out.textContent=this.w.error;}
 }
}
const finite=Number.isFinite;
Object.assign(AllskyPlayer.prototype,fitMethods,playMethods,compassMethods);
class AllskyPlayerCard extends AllskyPlayer{constructor(){super();this.view='card';}}
if(!customElements.get('allsky-player-panel'))customElements.define('allsky-player-panel',AllskyPlayer);
if(!customElements.get('allsky-player-card'))customElements.define('allsky-player-card',AllskyPlayerCard);
window.customCards??=[];
if(!window.customCards.some(card=>card.type==='allsky-player-card'))window.customCards.push({type:'allsky-player-card',name:'Allsky Player',description:'Allsky live image, archives and timelapses.',preview:false});
