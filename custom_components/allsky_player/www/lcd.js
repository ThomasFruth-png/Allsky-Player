const asset=new URL('./skycam-rear.webp?v=0.1.13-20261223.1',import.meta.url).href;
const native=2048/1534;
const fin=Number.isFinite;
export const clampZoom=v=>typeof v==='number'&&fin(v)?Math.max(50,Math.min(150,Math.round(v))):100;
export const layout=v=>v==='lcd'?'lcd':'fisheye';
export const lcdText={
 en:{lcd:'LCD (Full frame)',fisheye:'Lens (Fisheye)',appearance:'View',scale:'LCD size',fit:'Whole image',crop:'Edges cropped',reset:'Reset',live:'Full camera image',clip:'Clip position',preview:'Temporary adjustment. Set a default in Edit card.'},
 de:{lcd:'LCD (Vollbild)',fisheye:'Objektiv (Fisheye)',appearance:'Ansicht',scale:'LCD-Größe',fit:'Ganzes Bild',crop:'Bildränder beschnitten',reset:'Zurücksetzen',live:'Vollständiges Kamerabild',clip:'Position im Zeitraffer',preview:'Vorübergehend. Den Standard kannst du unter „Karte bearbeiten“ setzen.'},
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
export const lcdMarkup='<section class="surface lcd-surface"><div class="top"><div><h1>Allsky Player</h1><p class="hint"></p></div><div class="top-actions"><button class="view-switch" type="button" hidden></button><button class="gear" type="button">'+gear+'</button></div></div><div class="lcd-body"><svg width="0" height="0" class="skin-def" aria-hidden="true"><defs><image id="ap-lcd-skin" width="1448" height="1086"/><filter id="ap-mode-day" color-interpolation-filters="sRGB"><feColorMatrix values="-.25 1.25 0 0 0  1.10 -.10 0 0 0  .55 -.55 1 0 0  0 0 0 1 0"/></filter><filter id="ap-mode-night" color-interpolation-filters="sRGB"><feColorMatrix values=".95 .05 0 0 0  .55 .45 0 0 0  -.95 .95 1 0 0  0 0 0 1 0"/></filter></defs></svg><div class="lcd-shell">'+slices+'<svg class="skin skin-top skin-mode" viewBox="0 0 1448 320" preserveAspectRatio="none" aria-hidden="true"><use href="#ap-lcd-skin"/></svg><div class="lcd-bay"><div class="lcd-frame"><img alt=""><video muted playsinline preload="auto"></video></div><button class="lcd-detail-target" type="button" disabled></button></div><div class="lcd-readout"><span id="stamp-label"></span><strong id="stamp-value">--:--:--</strong></div><span class="lcd-live-led" aria-hidden="true"></span><button class="lcd-mode" type="button" hidden><span></span></button><button class="play" type="button" hidden></button></div><div class="transport lcd-transport" hidden><input class="grip" type="range" min="0" max="1000" step="1" value="0"><div class="lcd-seek-hit" aria-hidden="true"></div><output class="seek-clock" aria-hidden="true">--:--</output></div></div><p class="error" role="status"></p></section>'+
 '<dialog class="detail" aria-labelledby="detail-title"><div class="head"><h2 id="detail-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="tabs row"></div><img class="full"><p class="error" role="status"></p></div></dialog>'+
 '<dialog class="lcd-fit" aria-labelledby="lcd-fit-title"><div class="head"><h2 id="lcd-fit-title"></h2><button class="close" type="button"></button></div><div class="dialog-body"><div class="lcd-scale"><label for="ap-lcd-zoom"></label><input id="ap-lcd-zoom" class="lcd-zoom" type="range" min="50" max="150" step="1"><output></output><button type="button" class="lcd-reset"></button></div><p class="lcd-crop" role="status"></p><p class="hint lcd-setting-hint"></p></div></dialog>';
export {asset as lcdAsset};
export const lcdCSS=`
ha-card{display:block;container-type:inline-size}
ha-card>.surface{--ap-pad:clamp(12px,3vw,26px);--ap-inner:calc(min(100cqw,48rem) - 2 * var(--ap-pad) - 2px);min-block-size:calc(2 * var(--ap-pad) + 65px + clamp(35px,calc(var(--ap-inner) * .105),72px) + min(var(--ap-inner),640px) * .802239)}
.lcd-surface{width:min(100%,48rem)}
.top-actions{display:flex;align-items:center;gap:8px;flex-shrink:0}
.view-switch{min-height:44px}
.lcd-body{position:relative;width:100%;margin:12px auto 0;container-type:inline-size}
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
/* Recolor only the photographic shutter ring, not the metal, rubber or LCD. */
.skin-mode{display:none;clip-path:ellipse(5.35% 13.55% at 84.24% 57.9%)}
.lcd-shell[data-lcd-mode="day"] .skin-mode{display:block;filter:url(#ap-mode-day)}
.lcd-shell[data-lcd-mode="night"] .skin-mode{display:block;filter:url(#ap-mode-night)}

.lcd-shell .lcd-mode::after{content:"";position:absolute;inset:-9px}
.lcd-shell .play{left:72.45cqw;top:auto;bottom:7.08cqw;width:max(44px,5.75cqw);height:max(44px,5.2cqw);border:0;border-radius:6px;color:#8cffb0;background:transparent;box-shadow:none}
.lcd-shell .play::before{content:"";display:block;position:absolute;inset:auto;left:0;bottom:0;box-sizing:border-box;width:5.75cqw;height:5.2cqw;border-radius:22%;border:1px solid #728982;background:radial-gradient(ellipse at center,#1c503b,#102821 78%);box-shadow:0 0 0 .30cqw #0b0e11,0 .30cqw .35cqw #050608,inset 0 .18cqw .35cqw #c8f7dd3e}
.lcd-shell .play svg{position:absolute;left:2.875cqw;bottom:2.6cqw;width:3.55cqw;height:3.55cqw;transform:translate(-50%,50%)}
.lcd-shell .play:active svg{transform:translate(-50%,52%) scale(.94)}
.lcd-shell .play[data-phase="loading"]{color:#ffdc91}.lcd-shell .play[data-stop]{color:#ffadab}.lcd-shell .play[data-stop]::before{background:radial-gradient(ellipse at center,#622a2a,#111b23 78%)}
.lcd-live-led{position:absolute;left:58.88cqw;top:14.54cqw;width:2.04cqw;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#4b1512 0 27%,#290b0a 39%,#0a0c0c 64%,#322425 77%,#221d1f 100%);pointer-events:none}
.lcd-live-led::after{content:"";position:absolute;inset:14%;border-radius:50%;background:radial-gradient(circle at 43% 42%,#fff5b4 0 12%,#ff8b38 32%,#ee2922 58%,#750a0a 80%);box-shadow:0 0 .55cqw #ff2f2c;opacity:0}
.lcd-shell[data-lcd-live] .lcd-live-led::after{opacity:1}
@media(prefers-reduced-motion:no-preference){.lcd-shell[data-lcd-live] .lcd-live-led::after{animation:ap-lcd-live-pulse 2s steps(1,end) infinite}@keyframes ap-lcd-live-pulse{0%,62%{opacity:1}63%,100%{opacity:0}}}
.lcd-readout{position:absolute;left:42.05cqw;top:10.1cqw;width:11.85cqw;height:6.62cqw;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:.22cqw;overflow:hidden;border-radius:.68cqw;background:radial-gradient(ellipse at 38% 18%,#194b3a24,transparent 65%),#040d0a32;box-shadow:inset 0 0 .85cqw #0009;color:#b9ebcb;pointer-events:none}
.lcd-readout span{max-width:98%;font:650 clamp(4px,.9cqw,9px)/1 system-ui;letter-spacing:.1em;color:#93baa3;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.lcd-readout span[data-long]{font-size:clamp(3px,.76cqw,8px);letter-spacing:.045em}
.lcd-readout strong{max-width:98%;font:650 clamp(6px,1.56cqw,16px)/1 ui-monospace,monospace;text-shadow:0 0 .5cqw #9aefbf80;white-space:nowrap}
.lcd-readout strong[data-long]{font-size:clamp(4px,.96cqw,9px)}
.lcd-readout::after{content:"";position:absolute;inset:0;background:linear-gradient(166deg,#ccffe009 0 32%,transparent 33%);pointer-events:none}

/* This starts after the last visible LCD pixel. The touch target extends down, never into the image. */
.lcd-body::after{content:"";display:block;height:max(18px,calc(44px - 5.94cqw))}
.lcd-transport.transport{position:absolute;inset:auto;top:67.12cqw;left:8.77cqw;visibility:visible;pointer-events:auto;width:62.78cqw;height:max(44px,calc(5.94cqw + 18px));margin:0;display:block;z-index:7}
.lcd-transport::before,.lcd-transport::after{content:"";position:absolute;pointer-events:none;z-index:1}
.lcd-transport::before{top:3px;left:0;right:0;height:3px;border-radius:3px;background:linear-gradient(to right,#89dfa8 0 var(--pos,0%),#3c5057 var(--pos,0%) 100%)}
.lcd-transport::after{width:9px;height:9px;top:4.5px;left:clamp(4.5px,var(--pos,0%),calc(100% - 4.5px));transform:translate(-50%,-50%);background:#a4f0ba;border-radius:50%;border:1px solid #d5fce1;box-shadow:0 0 6px #89dfa870}
.lcd-transport:has(.grip:focus-visible)::before{outline:2px solid #a6e9ba;outline-offset:3px}
.lcd-transport .grip{position:absolute;inset:0 auto auto 0;display:block;width:100%;height:44px;transform:none;margin:0;opacity:0;pointer-events:none;direction:ltr}
/* A separate hit surface avoids WebKit's native range gestures. Include the
   area around the left end of the bezel; the visual rail does not move. */
.lcd-seek-hit{position:absolute;top:-16px;left:-18px;right:0;height:52px;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.lcd-seek-hit[data-drag]{cursor:grabbing}
.lcd-transport:has(.grip:disabled) .lcd-seek-hit{pointer-events:none}
.seek-clock{position:absolute;top:calc(5.94cqw + 5px);right:0;pointer-events:none;font:500 clamp(8px,1.7cqw,12px)/1 ui-monospace,monospace;white-space:nowrap}
.lcd-scale{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.lcd-scale input{min-width:80px;flex:1;accent-color:#83d6bd}.lcd-scale button{min-height:44px}
@media(max-width:425px){.top-actions{gap:4px}.view-switch{padding:.35rem .45rem;font-size:.75rem}}
/* LCD rear view: button seated in a molded recess at the lower end of the grip. */
.lcd-shell .play{left:87.45cqw;top:62.6cqw;bottom:auto;width:44px;height:44px;transform:translate(-50%,-50%);border-radius:8px;isolation:isolate}
.lcd-shell .play::before,.lcd-shell .play::after{content:"";position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%);display:block;box-sizing:border-box;pointer-events:none}
.lcd-shell .play::before{width:9.2cqw;height:8.45cqw;border-radius:22%;background:linear-gradient(164deg,#080a0b 10%,#101214 59%,#25282a);border:.22cqw solid #181b1c;box-shadow:0 .27cqw .13cqw #73777775,0 -.2cqw .38cqw #040505b8,inset 0 .58cqw .44cqw #000,inset 0 -.14cqw .1cqw #949a995e}
.lcd-shell .play::after{width:6.55cqw;height:6.05cqw;border-radius:20%;border:.22cqw solid #667873;background:radial-gradient(ellipse at 50% 45%,#24543b 0%,#153528 58%,#0a1a14 100%);box-shadow:0 .44cqw .39cqw #000d,inset 0 .19cqw .33cqw #cee8d84d,inset 0 -.24cqw .26cqw #030a07;z-index:1}
.lcd-shell .play svg{left:50%;bottom:auto;top:50%;width:4.15cqw;height:4.15cqw;transform:translate(-50%,-50%);z-index:2}
.lcd-shell .play:active::after,.lcd-shell .play:active svg{transform:translate(-50%,-47%) scale(.96)}
.lcd-shell .play[data-phase="loading"]::after{background:radial-gradient(ellipse at 50% 45%,#573f23,#211a13 82%)}
.lcd-shell .play[data-stop]::after{background:radial-gradient(ellipse at 50% 45%,#6b3033,#251719 82%)}
`;
