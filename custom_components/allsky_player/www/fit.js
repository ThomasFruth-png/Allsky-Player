import {detectImageCircle} from './circle.js';
import {waitVideo} from './play.js?v=0.1.13-20261223.1';
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h));
const clean=f=>f&&[f.x,f.y,f.r].every(Number.isFinite)&&f.r>.03?{x:clamp(f.x),y:clamp(f.y),r:clamp(f.r,.035,1)}:null;
export function offsetPixels(position, size) {
 return Math.round((clamp(position)-.5)*size);
}
export function normalizedOffset(pixels,size) {
 return size>0&&Number.isFinite(pixels)?clamp(.5+pixels/size):.5;
}
export function frameBox(w,h,fit){
 const f=clean(fit);if(!f||!(w>0&&h>0))return null;
 const r=f.r*Math.min(w,h);
 return {width:50*w/r,height:50*h/r,left:50-50*w*f.x/r,top:50-50*h*f.y/r};
}
export const fitMethods={
 openFit(){
  if(this.config?.canConfigure===false)return;
  const dlg=this.$('.fit'),select=dlg.querySelector('select');
  select.replaceChildren(...['live',...this.modes].filter(k=>this.config?.sources?.[k]).map(k=>new Option(this.w[k],k)));
  select.onchange=()=>this.loadFit(select.value);
  dlg.querySelector('.fit-status').textContent='';dlg.querySelector('.save').disabled=true;
  dlg.querySelector('.fit-radius').oninput=e=>{if(!this.fitFrame)return;if(!this.candidate)this.candidate={x:.5,y:.5,r:.48};this.candidate.r=+e.target.value;this.redrawFit()};
  for(const [axis,key] of [['x','width'],['y','height']]){
   const input=dlg.querySelector('[data-offset="'+axis+'"]');
   input.oninput=()=>{
    if(!this.fitFrame||!Number.isFinite(input.valueAsNumber))return;
    if(!this.candidate)this.candidate={x:.5,y:.5,r:.48};
    this.candidate[axis]=normalizedOffset(input.valueAsNumber,this.fitOriginal[key]);
    this.redrawFit(axis);
   };
   input.onchange=()=>this.redrawFit();
  }
  dlg.querySelector('.detect').onclick=()=>this.autoFit();
  dlg.querySelector('.reset').onclick=()=>{this.candidate=null;this.redrawFit();this.$('.fit-status').textContent=this.w.reset;};
  dlg.querySelector('.save').onclick=()=>this.saveFit();
  const prev=this.$('.fit-preview');
  const move=e=>{if(!this.fitFrame)return;const b=this.fitFrame.getBoundingClientRect();if(!this.candidate)this.candidate={x:.5,y:.5,r:.48};this.candidate.x=clamp((e.clientX-b.left)/b.width);this.candidate.y=clamp((e.clientY-b.top)/b.height);this.redrawFit()};
  const handle=prev.querySelector('.fit-drag-handle');
  prev.onpointerdown=e=>{if(e.button!==0||!this.fitFrame||(e.pointerType==='touch'&&e.target!==handle))return;e.preventDefault();try{prev.setPointerCapture(e.pointerId);if(e.target!==handle)move(e)}catch{}};
  prev.onpointermove=e=>{if(prev.hasPointerCapture(e.pointerId))move(e)};
  prev.onkeydown=e=>{
   const delta=({ArrowLeft:[-.008,0],ArrowRight:[.008,0],ArrowUp:[0,-.008],ArrowDown:[0,.008]})[e.key];
   if(!delta||!this.fitFrame)return;e.preventDefault();if(!this.candidate)this.candidate={x:.5,y:.5,r:.48};
   this.candidate.x=clamp(this.candidate.x+delta[0]);this.candidate.y=clamp(this.candidate.y+delta[1]);this.redrawFit();
  };
  this.beginCompass();this.showPlayerDialog(dlg);void this.loadFit('live');
 },
 async loadFit(source){
  const token=++this.modalToken,dlg=this.$('.fit'),out=dlg.querySelector('.fit-status');
  this.fitController?.abort();const {signal}=this.fitController=new AbortController();
  this.fitSource=source;this.fitFrame=null;this.fitOriginal=null;for(const el of dlg.querySelectorAll('[data-offset]')){el.value='';el.disabled=true;}
  this.revoke(this.fitURL);this.fitURL=null;this.fitVideo?.pause();this.fitVideo?.removeAttribute('src');this.fitVideo=null;
  const preview=dlg.querySelector('.fit-preview');preview.querySelector('.fit-drag-handle').hidden=true;dlg.querySelector('.fit-lens').getContext('2d').clearRect(0,0,150,150);for(const c of preview.querySelectorAll('canvas')){c.width=1;c.height=1;}
  dlg.querySelector('.save').disabled=true;out.textContent=this.w.loading+'…';
  let resource;
  try{
   if(source==='live'){
    const {blob}=await this.readImage(source,signal);if(token!==this.modalToken||!dlg.open)return;
    const url=this.fitURL=this.blobUrl(blob);resource=new Image();resource.src=url;await resource.decode();
   }else{
    const url=await this.sign(source);if(token!==this.modalToken||!dlg.open)return;
    resource=this.fitVideo=document.createElement('video');resource.muted=true;resource.playsInline=true;resource.preload='auto';resource.src=url;resource.load();
    await waitVideo(resource,signal);
   }
   if(token!==this.modalToken||!dlg.open)return;
   const w=resource.videoWidth||resource.naturalWidth,h=resource.videoHeight||resource.naturalHeight;if(!w||!h)throw new Error('empty fit frame');
   const scale=Math.min(1,960/Math.max(w,h)),canvas=preview.querySelector('canvas'),layer=preview.querySelector('.fit-overlay');
   preview.style.width='min(100%, '+Math.round(w*scale)+'px, calc(var(--ap-viewport-height, 100dvh) * '+(.52*w/h).toFixed(4)+'))';
   canvas.width=layer.width=Math.max(1,Math.round(w*scale)); canvas.height=layer.height=Math.max(1,Math.round(h*scale));
   canvas.getContext('2d',{willReadFrequently:true}).drawImage(resource,0,0,canvas.width,canvas.height);
   this.fitFrame=canvas;this.fitOriginal={width:w,height:h};this.candidate=clean(this.config.calibration?.[source]);dlg.querySelector('.save').disabled=false;
   if(this.candidate){this.redrawFit();out.textContent=this.w.manual;}else this.autoFit();
  }catch{if(token===this.modalToken)out.textContent=this.w.error;}
  finally{if(resource&&resource.tagName==='VIDEO'){resource.pause();resource.removeAttribute('src');resource.load();}}
 },
 autoFit(){
  if(!this.fitFrame)return;
  const c=this.fitFrame;let result=null;
  try{result=clean(detectImageCircle(c.getContext('2d').getImageData(0,0,c.width,c.height)));}catch{}
  this.candidate=result;
  this.$('.fit-status').textContent=result?this.w.found:this.w.skip;this.redrawFit();
 },
 redrawFit(editAxis){
  if(!this.fitFrame)return;
  const a=this.fitFrame,b=this.$('.fit-preview .fit-overlay'),ctx=b.getContext('2d');
  ctx.clearRect(0,0,b.width,b.height);
  const f=this.candidate,handle=this.$('.fit-drag-handle');
  handle.style.left=((f?.x??.5)*100)+'%';handle.style.top=((f?.y??.5)*100)+'%';handle.hidden=false;
  this.$('.fit-radius').value=String(f?.r??.48);
  for(const [axis,key] of [['x','width'],['y','height']]){
   const field=this.$('[data-offset="'+axis+'"]'), size=this.fitOriginal[key], limit=Math.floor(size/2);
   field.min=String(-limit); field.max=String(limit); field.disabled=false;
   if(editAxis!==axis)field.value=String(offsetPixels(f?.[axis]??.5,size));
  }
  const result=this.$('.fit-lens'),dst=result.getContext('2d');dst.clearRect(0,0,result.width,result.height);const fit=frameBox(a.width,a.height,f);if(fit){const k=result.width/100;dst.drawImage(a,fit.left*k,fit.top*k,fit.width*k,fit.height*k);}else{const k=Math.min(result.width/a.width,result.height/a.height),w=a.width*k,h=a.height*k;dst.drawImage(a,(result.width-w)/2,(result.height-h)/2,w,h);}
  if(!f)return;
  const cx=a.width*f.x,cy=a.height*f.y, r=Math.min(a.width,a.height)*f.r;
  ctx.strokeStyle='#9ce7a8';ctx.lineWidth=Math.max(1.5,a.width/325);ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();this.drawCompassPreview(ctx,cx,cy,r);const mark=Math.max(5,a.width/75);
  ctx.beginPath();ctx.moveTo(cx-mark,cy);ctx.lineTo(cx+mark,cy);ctx.moveTo(cx,cy-mark);ctx.lineTo(cx,cy+mark);ctx.stroke();
 },
 async saveFit(){
  const f=clean(this.candidate),source=this.fitSource,dlg=this.$('.fit'),button=dlg.querySelector('.save'),out=dlg.querySelector('.fit-status');
  button.disabled=true;
  try{
   await this._hass.callWS({type:'allsky_player/save_calibration',source,calibration:f});
   this.config.calibration??={};this.config.calibration[source]=f;
   if(source==='live')this.paintMedia(this.img,source);
   if(source===this.currentMode)this.paintMedia(this.v,source);
   this.haptic('medium');if(dlg.open)dlg.close();
  }catch{out.textContent=this.w.error;}finally{button.disabled=false;}
 }
};
