const text={
 en:{heading:'Compass ring',angle:'Ring rotation',numeric:'Rotation in degrees',swapNS:'Swap north and south',preview:'Show ring in preview',save:'Save compass',help:'Positive angles turn the ring clockwise. The image stays unchanged.',saved:'Compass saved.',failed:'Could not save the compass.',invalid:'Enter an angle in degrees.'},
 de:{heading:'Kompassring',angle:'Ring drehen',numeric:'Drehwinkel in Grad',swapNS:'Nord und Süd tauschen',preview:'Ring in der Vorschau anzeigen',save:'Kompass speichern',help:'Positive Winkel drehen den Ring im Uhrzeigersinn. Das Bild bleibt unverändert.',saved:'Kompass gespeichert.',failed:'Kompass konnte nicht gespeichert werden.',invalid:'Gib einen Winkel in Grad ein.'},
};
export const compassMarkup=`<section class="orientation" aria-labelledby="ap-compass-title">
 <h3 id="ap-compass-title" data-compass-text="heading"></h3>
 <label><input class="show-cardinals" type="checkbox"><span></span></label>
 <div class="ap-compass-labels"><label><input class="swap-ew" type="checkbox"><span></span></label>
 <label><input class="swap-ns" type="checkbox"><span data-compass-text="swapNS"></span></label></div>
 <div class="ap-compass-angle">
  <label for="ap-compass-slider" data-compass-text="angle"></label>
  <input id="ap-compass-slider" type="range" min="0" max="359.9" step=".1">
  <div class="ap-compass-number"><input class="ap-compass-degrees" type="number" step=".1" inputmode="decimal" aria-describedby="orientation-help"><span aria-hidden="true">°</span></div>
 </div>
 <small class="hint" id="orientation-help" data-compass-text="help"></small>
 <div class="ap-compass-actions"><label><input class="ap-compass-preview" type="checkbox"><span data-compass-text="preview"></span></label>
 <button type="button" class="ap-compass-save" data-compass-text="save" disabled></button></div>
 <output class="orientation-status" role="status"></output>
 </section>`;
export const compassCSS=`
.orientation{gap:7px;border-bottom:1px solid #55788845;margin-bottom:16px}
.orientation h3{margin:0 0 3px}
.ap-compass-labels,.ap-compass-actions{display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px}
.ap-compass-actions{justify-content:space-between}
.ap-compass-actions button{min-height:44px;background:#205b46;border-color:#65a782}
.ap-compass-actions button:disabled{opacity:.55}
.ap-compass-angle{display:grid;grid-template-columns:max-content minmax(0,1fr) auto;align-items:center;gap:8px;max-width:535px}
.ap-compass-angle input[type=range]{width:100%;margin:0;min-width:0;accent-color:#83d6bd;direction:ltr}
.ap-compass-number{display:flex;gap:4px;align-items:center;color:#a8c0ce}
.ap-compass-number input{width:5.45rem;padding:7px 8px;min-height:36px;font:inherit;color:#e3edf2;background:#182c3a;border:1px solid #3c596a;border-radius:6px}
@media(max-width:450px){.ap-compass-angle{grid-template-columns:minmax(0,1fr) auto}.ap-compass-angle label{grid-column:1/-1}.ap-compass-actions{gap:4px 10px}.ap-compass-actions label{min-height:34px}}
`;
export function compassAngle(n){
 if(!Number.isFinite(n))return 0;
 return Math.round((((n%360)+360)%360)*10)%3600/10;
}
export function compassPoints(angle,swapEW,swapNS,language){
 const east=language==='de'?'O':'E';
 const labels=[swapNS?'S':'N',swapEW?'W':east,swapNS?'N':'S',swapEW?east:'W'];
 return labels.map((label,i)=>{
  const theta=(compassAngle(angle)+90*i)*Math.PI/180;
  return {label,x:Math.sin(theta),y:-Math.cos(theta)};
 });
}
const stored=c=>({angle:compassAngle(c?.compassAngle),swap:c?.swapEW===true,swapNS:c?.swapNS===true,visible:c?.showCardinals!==false});
export const compassMethods={
 textCompass(){
  const t=text[this.uiLanguage];
  for(const node of this.shadowRoot.querySelectorAll('[data-compass-text]'))node.textContent=t[node.dataset.compassText];
  this.$('.swap-ew + span').textContent=this.w.swapEW;this.$('.show-cardinals + span').textContent=this.w.showCardinals;
  this.$('.ap-compass-degrees').setAttribute('aria-label',t.numeric);
 },
 bindCompass(){
  const degrees=this.$('.ap-compass-degrees'),slider=this.$('#ap-compass-slider'), preview=this.$('.ap-compass-preview');
  const angle=(field)=>{
   const n=field.valueAsNumber;if(!Number.isFinite(n)){this.updateCompassSave();return;}
   this.compassDraft.angle=compassAngle(n);
   slider.value=String(this.compassDraft.angle);
   if(field===slider)degrees.value=slider.value;
   preview.checked=true;this.compassChanged();
  };
  slider.oninput=()=>angle(slider);degrees.oninput=()=>angle(degrees);
  degrees.onchange=()=>{if(Number.isFinite(degrees.valueAsNumber))degrees.value=String(this.compassDraft.angle);this.updateCompassSave();};
  for(const [selector,key] of [['.swap-ew','swap'],['.swap-ns','swapNS'],['.show-cardinals','visible']]){
   this.$(selector).onchange=e=>{this.compassDraft[key]=e.target.checked; if(key!=='visible'||e.target.checked)preview.checked=true;this.compassChanged();};
  }
  preview.onchange=()=>this.redrawFit();
  this.$('.ap-compass-save').onclick=()=>void this.saveCompass();
 },
 beginCompass(){
  this.compassDraft=stored(this.config);this.syncCompassControls();
  this.$('.ap-compass-preview').checked=false;this.$('.orientation-status').textContent='';
 },
 syncCompassControls(){
  const d=this.compassDraft;
  this.$('.swap-ew').checked=d.swap;this.$('.swap-ns').checked=d.swapNS;this.$('.show-cardinals').checked=d.visible;
  this.$('#ap-compass-slider').value=this.$('.ap-compass-degrees').value=String(d.angle);
  this.updateCompassSave();
 },
 compassChanged(){
  this.$('.orientation-status').textContent='';this.updateCompassSave();this.redrawFit();
 },
 updateCompassSave(){
  const previous=stored(this.config),draft=this.compassDraft;
  this.$('.ap-compass-save').disabled=Boolean(this.compassSaving)||!draft||!Number.isFinite(this.$('.ap-compass-degrees').valueAsNumber)||!Object.keys(previous).some(k=>previous[k]!==draft[k]);
 },
 paintCompass(){
  const {angle,swap,swapNS,visible}=stored(this.config);
  const pts=compassPoints(angle,swap,swapNS,this.uiLanguage);
  const g=this.$('#wb-compass-engraving'), main=g.querySelectorAll('[data-compass]'), glow=g.querySelectorAll('g[aria-hidden] text');
  for(const [i,p] of pts.entries())for(const [el,dy] of [[main[i],2.55],[glow[i],2.85]]){
   el.textContent=p.label;
   el.setAttribute('x',(p.x*93.8).toFixed(4));
   el.setAttribute('y',(p.y*93.8+dy).toFixed(4));
  }
  this.$('#wb-knurl-machined').setAttribute('transform','rotate('+angle+')');
  this.stage.toggleAttribute('data-hide-cardinals',!visible);
 },
 drawCompassPreview(ctx,cx,cy,r){
  const d=this.compassDraft;
  if(!d?.visible||!this.$('.ap-compass-preview').checked)return;
  // Same angular rotation and clearance as the real engraved band.
  const scale=r/93.8,point=(degrees,rr)=>{
   const a=degrees*Math.PI/180;return [cx+rr*Math.sin(a),cy-rr*Math.cos(a)];
  };
  ctx.save();
  ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.strokeStyle='#1b2428';ctx.lineWidth=6.4*scale;ctx.stroke();
  ctx.beginPath();
  for(let q=0;q<4;q++)for(let tick=0;tick<59;tick++){
   const a=d.angle+q*90+4.4+tick*(81.2/58);
   ctx.moveTo(...point(a,92.55*scale));ctx.lineTo(...point(a,95*scale));
  }
  ctx.strokeStyle='#c1cbd1';ctx.lineWidth=Math.max(.65,.58*scale);ctx.stroke();
  ctx.font='700 '+Math.max(7,7.25*scale)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=Math.max(1.7,.75*scale);ctx.strokeStyle='#14241b';ctx.fillStyle='#b5ffbd';
  for(const p of compassPoints(d.angle,d.swap,d.swapNS,this.uiLanguage)){
   ctx.strokeText(p.label,cx+p.x*r,cy+p.y*r);ctx.fillText(p.label,cx+p.x*r,cy+p.y*r);
  }
  ctx.restore();
 },
 async saveCompass(){
  const config=this.config,draft=this.compassDraft,status=this.$('.orientation-status'),t=text[this.uiLanguage];
  if(!config||config.canConfigure===false||this.compassSaving||!draft)return;
  if(!Number.isFinite(this.$('.ap-compass-degrees').valueAsNumber)){status.textContent=t.invalid;return;}
  const inputs=[...this.shadowRoot.querySelectorAll('.orientation input')];
  this.compassSaving=true;this.updateCompassSave();for(const el of inputs)el.disabled=true;status.textContent='';
  try{
   const r=await this._hass.callWS({type:'allsky_player/save_compass',...draft});
   if(!Number.isFinite(r?.angle)||['swap','swapNS','visible'].some(k=>typeof r[k]!=='boolean'))throw {code:'invalid_format'};
   if(this.config===config){
    Object.assign(config,{compassAngle:r.angle,swapEW:r.swap,swapNS:r.swapNS,showCardinals:r.visible});
    this.compassDraft=stored(config);this.syncCompassControls();this.paintCompass();this.redrawFit();this.haptic('medium');status.textContent=t.saved;
   }
  }catch(e){if(this.config===config)status.textContent=['unknown_command','invalid_format'].includes(e?.code)?this.w.restartHint:t.failed;}
  finally{this.compassSaving=false;for(const el of inputs)el.disabled=false;if(this.config===config)this.updateCompassSave();}
 }
};
