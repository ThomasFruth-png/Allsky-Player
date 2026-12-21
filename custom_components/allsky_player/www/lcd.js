const asset=new URL('./skycam-rear.webp?v=0.1.7',import.meta.url).href;
const native=2048/1534;
const fin=Number.isFinite;
export const clampZoom=v=>typeof v==='number'&&fin(v)?Math.max(50,Math.min(150,Math.round(v))):100;
export const layout=v=>v==='lcd'?'lcd':'fisheye';
export const lcdText={
 en:{lcd:'LCD (Full frame)',fisheye:'Lens (Fisheye)',appearance:'View',full:'Live image and full-frame timelapses',scale:'LCD size',fit:'Whole image',crop:'Edges cropped',reset:'Reset',live:'Full camera image',clip:'Clip position',preview:'Temporary adjustment. Set a default in Edit card.'},
 de:{lcd:'LCD (Vollbild)',fisheye:'Objektiv (Fisheye)',appearance:'Ansicht',full:'Livebild und Zeitraffer im Vollbild',scale:'LCD-Größe',fit:'Ganzes Bild',crop:'Bildränder beschnitten',reset:'Zurücksetzen',live:'Vollständiges Kamerabild',clip:'Position im Zeitraffer',preview:'Vorübergehend. Den Standard kannst du unter „Karte bearbeiten“ setzen.'},
};
export const seekClock=v=>fin(v)?[Math.floor(v/60),Math.floor(v%60)].map(n=>String(n).padStart(2,'0')).join(':'):'--:--';
export function lcdBounds(ratio,zoom){
 const z=clampZoom(zoom)/100, r=fin(ratio)&&ratio>0?ratio:native;
 const w=z*Math.min(1,r/native),h=z*Math.min(1,native/r);
 return {width:Math.min(1,w),height:Math.min(1,h),scale:Math.min(Math.max(1,w),Math.max(1,h)),cropped:z>1};
}
const slices=[['top',0,320],['middle',320,626],['bottom',946,140]].map(([key,y,h])=>
 '<svg class="skin skin-'+key+'" viewBox="0 '+y+' 1448 '+h+'" preserveAspectRatio="none" aria-hidden="true"><use href="#ap-lcd-skin"/></svg>').join('');
const gear='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.8 3.2h4.4l.5 2.4 1.3.8 2.4-.8 2.2 3.8-1.9 1.6v1.9l1.9 1.6-2.2 3.8-2.4-.8-1.3.8-.5 2.4H9.8l-.5-2.4-1.3-.8-2.4.8-2.2-3.8 1.9-1.6V11L3.4 9.4l2.2-3.8 2.4.8 1.3-.8z"/><circle cx="12" cy="12" r="3"/></svg>';
export const lcdMarkup='<section class="surface lcd-surface"><div class="top"><div><h1>Allsky Player</h1><p class="hint"></p></div><div class="top-actions"><button class="view-switch" type="button" hidden></button><button class="gear" type="button">'+gear+'</button></div></div><div class="lcd-body"><svg width="0" height="0" class="skin-def" aria-hidden="true"><defs><image id="ap-lcd-skin" width="1448" height="1086"/></defs></svg><div class="lcd-shell">'+slices+'<div class="lcd-bay"><div class="lcd-frame"><img alt=""><video muted playsinline preload="auto"></video></div><button class="lcd-detail-target" type="button" disabled></button></div><div class="lcd-readout"><span id="stamp-label"></span><strong id="stamp-value">--:--:--</strong></div><button class="lcd-mode" type="button" hidden><span></span></button><button class="play" type="button" hidden></button></div><div class="transport lcd-transport" hidden><input class="grip" type="range" min="0" max="1000" step="1" value="0"><output class="seek-clock" aria-hidden="true">--:--</output></div></div><p class="error" role="status"></p></section>'+
 '<dialog class="detail" aria-labelledby="detail-title"><div class="head"><h2 id="detail-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="tabs row"></div><img class="full"><p class="error" role="status"></p></div></dialog>'+
 '<dialog class="lcd-fit" aria-labelledby="lcd-fit-title"><div class="head"><h2 id="lcd-fit-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="lcd-scale"><label for="ap-lcd-zoom"></label><input id="ap-lcd-zoom" class="lcd-zoom" type="range" min="50" max="150" step="1"><output></output><button type="button" class="lcd-reset"></button></div><p class="lcd-crop" role="status"></p><p class="hint lcd-setting-hint"></p></div></dialog>';
export {asset as lcdAsset};
export const lcdCSS=`
ha-card{display:block;container-type:inline-size}
ha-card>.surface{--ap-pad:clamp(12px,3vw,26px);--ap-inner:calc(min(100cqw,48rem) - 2 * var(--ap-pad) - 2px);min-block-size:calc(2 * var(--ap-pad) + 65px + clamp(35px,calc(var(--ap-inner) * .105),72px) + min(var(--ap-inner),640px) * .802239)}
.lcd-surface{width:min(100%,48rem)}
.top-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
.view-switch{min-height:44px}
.lcd-body{width:100%;margin:12px auto 0;container-type:inline-size}
.lcd-shell{position:relative;isolation:isolate;width:100%;padding:20.097cqw 0 5.94cqw;filter:drop-shadow(0 10px 8px #0007)}
.skin-def{position:absolute}
.skin{position:absolute;display:block;width:100%;left:0;pointer-events:none}
.skin-top{top:0;height:22.10cqw}.skin-middle{top:22.09cqw;bottom:9.66cqw;height:calc(100% - 31.74cqw)}.skin-bottom{bottom:0;height:9.68cqw}
.lcd-bay{position:relative;margin-left:8.77cqw;width:62.78cqw;aspect-ratio:2048/1534;display:grid;place-items:center;overflow:hidden;border-radius:.48cqw;background:#08090b}
.lcd-frame{position:relative;overflow:hidden;width:var(--lcd-w,100%);height:var(--lcd-h,100%);background:#040506}
.lcd-frame img,.lcd-frame video{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover;transform:scale(var(--beyond,1))}
.lcd-frame video{visibility:hidden}.lcd-shell[data-video-visible] video{visibility:visible}.lcd-shell[data-video-visible] img{visibility:hidden}
.lcd-detail-target{position:absolute;inset:0;background:transparent!important;border:0;border-radius:4px;padding:0;touch-action:manipulation}
.lcd-detail-target:focus-visible{outline-offset:-3px}
.lcd-shell .lcd-mode,.lcd-shell .play{position:absolute;display:grid;place-items:center;transform:none;line-height:1;padding:0;min-width:0;touch-action:manipulation}
.lcd-mode{left:77.95cqw;top:10.25cqw;width:12.9cqw;height:6.25cqw;font-size:clamp(7px,1.64cqw,15px);font-weight:850;letter-spacing:.07em;color:#e3ffec;background:transparent!important;border:0;border-radius:50%;text-shadow:0 1px 3px #000}
.lcd-mode span{transform:translateY(-13%);white-space:nowrap;pointer-events:none}
.lcd-shell .lcd-mode::after,.lcd-shell .play::after{content:"";position:absolute;inset:-9px}
.lcd-shell .play{left:72.78cqw;top:auto;bottom:7.45cqw;width:4.7cqw;height:3.88cqw;border-radius:20%;border:1px solid #6e8078;color:#8cffb0;background:radial-gradient(ellipse at center,#1c503b,#102821 78%);box-shadow:0 0 0 .4cqw #0b0e11,0 .30cqw .35cqw #050608,inset 0 .18cqw .35cqw #c8f7dd3e}
.lcd-shell .play::before{display:none}.lcd-shell .play svg{width:65%;height:65%}
.lcd-shell .play[data-phase="loading"]{color:#ffdc91}.lcd-shell .play[data-stop]{color:#ffadab;background:radial-gradient(ellipse at center,#622a2a,#111b23 78%)}
.lcd-readout{position:absolute;left:42.05cqw;top:10.1cqw;width:11.85cqw;height:6.62cqw;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:.22cqw;overflow:hidden;border-radius:.68cqw;background:radial-gradient(ellipse at 38% 18%,#194b3a24,transparent 65%),#040d0a32;box-shadow:inset 0 0 .85cqw #0009;color:#b9ebcb;pointer-events:none}
.lcd-readout span{max-width:98%;font:650 clamp(4px,.9cqw,9px)/1 system-ui;letter-spacing:.1em;color:#93baa3;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.lcd-readout strong{max-width:98%;font:650 clamp(6px,1.56cqw,16px)/1 ui-monospace,monospace;text-shadow:0 0 .5cqw #9aefbf80;white-space:nowrap}
.lcd-readout strong[data-long]{font-size:clamp(4px,.96cqw,9px)}
.lcd-readout::after{content:"";position:absolute;inset:0;background:linear-gradient(166deg,#ccffe009 0 32%,transparent 33%);pointer-events:none}
.lcd-transport.transport{position:static;visibility:visible;pointer-events:auto;margin:0 0 0 8.77cqw;width:62.78cqw;display:flex;align-items:center;gap:clamp(7px,1.4cqw,14px)}
.lcd-transport .grip{position:static;display:block;flex:1;min-width:0;width:auto;height:44px;transform:none;margin:0;appearance:none;-webkit-appearance:none;background:transparent;cursor:pointer;touch-action:none}
.lcd-transport .grip::-webkit-slider-runnable-track{height:3px;border-radius:20px;background:linear-gradient(to right,#89dfa8 0 var(--pos,0%),#3c5057 var(--pos,0%) 100%)}
.lcd-transport .grip::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;width:11px;height:11px;margin-top:-4px;background:#a4f0ba;border-radius:100%;border:1px solid #d5fce1;box-shadow:0 0 7px #89dfa870}
.lcd-transport .grip::-moz-range-track{height:3px;border-radius:20px;background:#3c5057}
.lcd-transport .grip::-moz-range-progress{height:3px;border-radius:20px;background:#89dfa8}
.lcd-transport .grip::-moz-range-thumb{width:9px;height:9px;border-radius:100%;background:#a4f0ba;border:1px solid #d5fce1}
.seek-clock{font:500 clamp(8px,1.7cqw,12px)/1 ui-monospace,monospace;white-space:nowrap}
.lcd-scale{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.lcd-scale input{min-width:80px;flex:1;accent-color:#83d6bd}.lcd-scale button{min-height:44px}
@media(max-width:425px){.top-actions{gap:4px}.view-switch{padding:.35rem .45rem;font-size:.75rem}}
`;
