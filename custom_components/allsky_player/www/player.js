import {createCameraIris,CAMERA_IRIS_CSS} from './camera.js';
import css from './style.js?v=0.1.6';
import words from './language.js?v=0.1.6';
import {fitMethods, frameBox} from './fit.js?v=0.1.6';
import {playMethods} from './play.js?v=0.1.6';
export const MODES=['mini','day','night','full24'];
export const ROOT='/api/allsky_player/media/';
const EMPTY='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
class AllskyPlayer extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this.uiLanguage='en';this.view='panel';this.phase='idle';this.urls=new Set();this.mediaToken=0;this.modalToken=0;}
 get w(){return words[this.uiLanguage]}
 getCardSize(){return 5}
 setConfig(config){this.cardConfig=config??{}}
 static getStubConfig(){return {type:'custom:allsky-player-card'}}
 set hass(hass){this._hass=hass;if(this.isConnected&&!this.config&&!this.loadingConfig)void this.initialize();}
 connectedCallback(){this.render();this.viewportListener=()=>this.updateDialogViewport();this.viewportListener();window.visualViewport?.addEventListener("resize",this.viewportListener);window.visualViewport?.addEventListener("scroll",this.viewportListener);if(this._hass)void this.initialize();}
 disconnectedCallback(){
  window.visualViewport?.removeEventListener("resize",this.viewportListener);window.visualViewport?.removeEventListener("scroll",this.viewportListener);
  ++this.mediaToken;++this.modalToken;this.fitController?.abort();this.phase='idle';this.loadingConfig=false;this.config=null;this.pending?.abort();this.stillAbort?.abort();clearInterval(this.refreshTimer);this.releaseDrag(false);
  cancelAnimationFrame(this.raf);this.cam?.destroy();this.v?.pause();for(const url of this.urls) URL.revokeObjectURL(url);this.urls.clear();this.fullURL=this.fitURL=this.liveURL=null;
 }
 render(){
  const shell=document.createElement(this.view==='panel'?'div':'ha-card');
  if(this.view==='panel')shell.className='page';
  const style=document.createElement('style');style.textContent=CAMERA_IRIS_CSS+'\n'+css;
  shell.innerHTML='<section class="surface"><div class="top"><div><h1>Allsky Player</h1><p class="hint"></p></div><button hidden class="gear" type="button">⚙</button></div><div class="camera-clearance"><div class="camera-stage"><div class="lens"><div class="optic"><img alt=""><video muted playsinline preload="auto"></video></div></div><button class="lens-target" type="button" disabled></button><button class="play" hidden type="button"></button><div class="transport" hidden><div class="rotor"><div class="grip" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div></div></div></div></div><p class="error" role="status"></p></section><dialog class="detail" aria-labelledby="detail-title"><div class="head"><h2 id="detail-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="tabs row"></div><img class="full"><p class="error" role="status"></p></div></dialog><dialog class="fit" aria-labelledby="fit-title"><div class="head"><h2 id="fit-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="orientation"><label><input class="show-cardinals" type="checkbox"><span></span></label><label><input class="swap-ew" type="checkbox" aria-describedby="orientation-help"><span></span></label><small class="hint" id="orientation-help"></small><output class="orientation-status" role="status"></output></div><h3 class="fit-heading"></h3><label class="source-row"><span></span> <select></select></label><div class="fit-preview" tabindex="0"><canvas></canvas><canvas class="fit-overlay"></canvas><span class="fit-drag-handle" hidden aria-hidden="true"></span></div><canvas class="fit-lens" width="150" height="150" aria-hidden="true"></canvas><output class="fit-status" role="status"></output><div class="row"><label><span></span> <input type="range" min=".05" max="1" step=".002"></label></div><div class="offset-grid"><label><span data-offset-label="x"></span><input data-offset="x" type="number" step="1" inputmode="numeric" disabled></label><label><span data-offset-label="y"></span><input data-offset="y" type="number" step="1" inputmode="numeric" disabled></label><small class="offset-help"></small></div><div class="row fit-actions"><button class="detect" type="button"></button><button class="reset" type="button"></button><button class="save" type="button"></button></div></div></dialog>';
  this.shadowRoot.replaceChildren(style,shell);
  this.stage=this.$('.camera-stage');this.v=this.$('video');this.img=this.$('.optic img');this.play=this.$('.play');this.grip=this.$('.grip');this.rotor=this.$('.rotor');
  this.cam=createCameraIris(this.stage,document);this.$('.camera-assistive')?.setAttribute('aria-hidden','true');
  this.$('.swap-ew').onchange=e=>void this.saveCompass({swap:e.currentTarget.checked});
  this.$('.show-cardinals').onchange=e=>void this.saveCompass({visible:e.currentTarget.checked});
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
 error(text=''){this.$('.surface .error').textContent=text}
 lcd(label,value){for(const [id,t] of [['stamp-label',label],['stamp-value',value]]){const el=this.$('#'+id);if(!el)continue;el.textContent=t;el.removeAttribute('textLength');el.removeAttribute('lengthAdjust');try{const max=id==='stamp-label'?39.5:40.5;if(el.getComputedTextLength()>max){el.setAttribute('textLength',max);el.setAttribute('lengthAdjust','spacingAndGlyphs')}}catch{}}}
 textLabels(){
  const w=this.w;
  for(const [sel,key] of [['.hint','status'],['.detail h2','allsky'],['.fit h2','settings'],['.fit-heading','fitTitle'],['.orientation .swap-ew + span','swapEW'],['.orientation .show-cardinals + span','showCardinals'],['#orientation-help','swapHelp'],['.source-row span','choose'],['.fit label:has(input[type=range]) span','zoom'],['[data-offset-label="x"]','offsetX'],['[data-offset-label="y"]','offsetY'],['.offset-help','offsetHelp'],['.fit .detect','detect'],['.fit .reset','reset'],['.fit .save','save']])this.$(sel).textContent=w[key];
  for(const el of this.shadowRoot.querySelectorAll('.close'))el.textContent=w.cancel;
  for(const [sel,key] of [['.gear','settings'],['.lens-target','lens'],['.grip','seek'],['.fit-preview','summary']]){this.$(sel).setAttribute('aria-label',w[key]);this.$(sel).title=w[key];}
  this.paintCompass();this.paintPlay();
 }
 paintCompass(){
  const swap=this.config?.swapEW===true, east=this.uiLanguage==='de'?'O':'E';
  for(const [side,x,label] of [['W','-93.8',swap?east:'W'],['O','93.8',swap?'W':east]]){
   this.$('[data-compass="'+side+'"]').textContent=label;
   const engraving=this.$('#wb-compass-engraving g[aria-hidden] text[x="'+x+'"]');
   if(engraving)engraving.textContent=label;
  }
  const visible=this.config?.showCardinals!==false;
  this.stage.toggleAttribute('data-hide-cardinals',!visible);
  this.$('.swap-ew').checked=swap;
  this.$('.show-cardinals').checked=visible;
 }
 async saveCompass(changes){
  if(!this.config||this.config.canConfigure===false)return;
  const inputs=[this.$('.swap-ew'),this.$('.show-cardinals')],status=this.$('.orientation-status');
  for(const input of inputs)input.disabled=true;
  status.textContent='';
  const config=this.config;
  try{const result=await this._hass.callWS({type:'allsky_player/save_compass',...changes});
   if(typeof result?.swap!=='boolean'||typeof result?.visible!=='boolean')throw Error('invalid compass response');
   if(this.config===config){config.swapEW=result.swap;config.showCardinals=result.visible;status.textContent=this.w.swapSaved;}
  }catch(error){if(this.config===config)status.textContent=['unknown_command','invalid_format'].includes(error?.code)?this.w.restartHint:this.w.swapError;}
  finally{if(this.config===config)this.paintCompass();for(const input of inputs)input.disabled=false;}
 }
 async initialize(){
  if(!this.isConnected||this.loadingConfig)return;
  this.loadingConfig=true;
  try {
   const config=await this._hass.callWS({type:'allsky_player/config'});
   if(!this.isConnected)return;
   this.config=config;this.uiLanguage=config.language==='de'?'de':'en';
   this.modes=MODES.filter(k=>config.sources?.[k]);this.currentMode=this.modes.includes(this.currentMode)?this.currentMode:this.modes[0];
   this.$('.gear').hidden=config.canConfigure===false;this.$('.lens-target').disabled=false;
   this.textLabels();this.modeUI();this.error();
   await this.refreshLive();
   clearInterval(this.refreshTimer);if(this.isConnected)this.refreshTimer=setInterval(()=>{if(this.phase==='idle'&&!document.hidden)void this.refreshLive()},20000);
  }catch{if(this.isConnected)this.error(this.w.configError);}
  finally{this.loadingConfig=false}
 }
 haptic(detail){if(this.config?.haptics===false)return;this.dispatchEvent(new CustomEvent('haptic',{bubbles:true,composed:true,detail}));}
 modeUI(){
  const name=this.currentMode,next=this.modes?.length?this.modes[(this.modes.indexOf(name)+1)%this.modes.length]:null;
  this.cam.setMode(name?this.w[name]:null,next?this.w[next]:null,()=>this.cycleMode());
  const el=this.$('.wb-mode-target button');
  el?.setAttribute('aria-label',this.w.mode+(next?' · '+this.w[next]:''));
  if(el)el.title=this.w.mode;
  if(this.modes?.length<2)this.$('.wb-mode-target').hidden=true;
  this.paintPlay();
 }
 paintPlay(){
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
 paintLiveClock(){this.lastClock=null;this.lcd(this.w.received,this.liveStamp?new Intl.DateTimeFormat(this.uiLanguage==='de'?'de-DE':'en-GB',{timeStyle:'medium',hour12:false}).format(this.liveStamp):'--:--:--');}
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
  const box=frameBox(w,h,this.config?.calibration?.[source]);
  for(const k of ['width','height','left','top'])el.style[k]=box?box[k]+'%':'';
  el.style.objectFit=box?'fill':'contain';el.style.right=box?'auto':'';el.style.bottom=box?'auto':'';
 }
 async sign(key){
  const result=await this._hass.callWS({type:'allsky_player/sign_media',source:key});
  const u=new URL(result.path,location.origin);
  if(u.origin!==location.origin||u.pathname!==ROOT+key)throw new Error('unexpected media URL');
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
Object.assign(AllskyPlayer.prototype,fitMethods,playMethods);
class AllskyPlayerCard extends AllskyPlayer{constructor(){super();this.view='card';}}
if(!customElements.get('allsky-player-panel'))customElements.define('allsky-player-panel',AllskyPlayer);
if(!customElements.get('allsky-player-card'))customElements.define('allsky-player-card',AllskyPlayerCard);
window.customCards??=[];
if(!window.customCards.some(card=>card.type==='allsky-player-card'))window.customCards.push({type:'allsky-player-card',name:'Allsky Player',description:'Allsky live image, archives and timelapses.',preview:false});
