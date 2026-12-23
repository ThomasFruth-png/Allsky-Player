import {clampZoom,layout,lcdText} from './lcd.js?v=0.1.13-20261223.1';
class AllskyPlayerEditor extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});this.uiLanguage='en';}
 set hass(hass){const lang=String(hass?.locale?.language||hass?.language||'en').split('-')[0]==='de'?'de':'en';if(lang!==this.uiLanguage){this.uiLanguage=lang;this.render();}}
 setConfig(config){this.config={...config};if(!this.shadowRoot.querySelector('select'))this.render();else this.sync();}
 connectedCallback(){if(!this.shadowRoot.querySelector('select'))this.render();}
 render(){
  const w=lcdText[this.uiLanguage];
  this.shadowRoot.innerHTML='<style>:host{display:block;color:var(--primary-text-color,#e4edf3)}label{display:grid;gap:6px;margin:12px 0}select,input{font:inherit;padding:9px;color:inherit;background:var(--card-background-color,#162a37);border:1px solid var(--divider-color,#55727e);border-radius:8px}select:focus-visible,input:focus-visible{outline:2px solid var(--primary-color,#83d6bd)}[hidden]{display:none!important}</style><label><span>'+w.appearance+'</span><select><option value="fisheye">'+w.fisheye+'</option><option value="lcd">'+w.lcd+'</option></select></label><label class="zoom"><span>'+w.scale+' (%)</span><input type="number" min="50" max="150" step="1"></label>';
  this.shadowRoot.querySelector('select').onchange=e=>this.update({view:layout(e.target.value)});
  this.shadowRoot.querySelector('input').onchange=e=>this.update({lcd_zoom:clampZoom(e.target.valueAsNumber)});
  this.sync();
 }
 sync(){const view=layout(this.config?.view);this.shadowRoot.querySelector('select').value=view;this.shadowRoot.querySelector('input').value=clampZoom(this.config?.lcd_zoom);this.shadowRoot.querySelector('.zoom').hidden=view!=='lcd';}
 update(data){
  this.config={type:'custom:allsky-player-card',...this.config,...data};this.sync();
  this.dispatchEvent(new CustomEvent('config-changed',{bubbles:true,composed:true,detail:{config:this.config}}));
 }
}
if(!customElements.get('allsky-player-card-editor'))customElements.define('allsky-player-card-editor',AllskyPlayerEditor);
