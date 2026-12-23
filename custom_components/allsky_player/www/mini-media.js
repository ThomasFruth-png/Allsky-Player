// Download a stable snapshot of short MP4s rather than streaming a file while
// Allsky is replacing it. Other formats and unusually large clips keep streaming.
export const MAX_MINI_BYTES=64*1024*1024;
export const MINI_RETRY_MS=1500, MINI_TIMEOUT_MS=45000;
export function completeMiniMp4(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let p=0,moov=false,mdat=false;
 while(p<d.byteLength){
  if(d.byteLength-p<8)return false;
  let size=d.getUint32(p),header=8;
  const type=String.fromCharCode(...bytes.subarray(p+4,p+8));
  if(size===1){
   if(d.byteLength-p<16)return false;
   const wide=d.getBigUint64(p+8);if(wide>BigInt(d.byteLength-p))return false;
   size=Number(wide);header=16;
  }else if(size===0)size=d.byteLength-p;
  if(size<header||size>d.byteLength-p)return false;
  if(type==='moov'&&size>header)moov=true;
  if(type==='mdat'&&size>header)mdat=true;
  p+=size;
 }
 return moov&&mdat;
}
export class PermanentMiniError extends Error{}
const abortError=()=>new DOMException('Aborted','AbortError');
export function abortable(promise,signal){
 return new Promise((resolve,reject)=>{
  const abort=()=>{signal.removeEventListener('abort',abort);reject(abortError());};
  signal.addEventListener('abort',abort,{once:true});
  Promise.resolve(promise).then(v=>{signal.removeEventListener('abort',abort);resolve(v)},e=>{signal.removeEventListener('abort',abort);reject(e)});
  if(signal.aborted)abort();
 });
}
export function delay(ms,signal){
 return new Promise((resolve,reject)=>{
  const abort=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);reject(abortError())};
  const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},ms);
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted)abort();
 });
}
export async function miniSnapshot(path,signal){
 const r=await fetch(path,{signal,credentials:'same-origin',cache:'no-store',redirect:'error'});
 if([401,403].includes(r.status)){await r.body?.cancel();throw new PermanentMiniError('authorization failed');}
 if(!r.ok||!r.body){await r.body?.cancel();throw new Error('mini unavailable');}
 const type=(r.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
 if(type!=='video/mp4'||r.status!==200||Number(r.headers.get('Content-Length'))>MAX_MINI_BYTES){await r.body.cancel();return null;}
 const reader=r.body.getReader(), chunks=[];
 let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   total+=value.byteLength;if(total>MAX_MINI_BYTES)return null;
   chunks.push(value);
  }
 }finally{await reader.cancel().catch(()=>{});}
 const blob=new Blob(chunks,{type:'video/mp4'});
 if(!completeMiniMp4(new Uint8Array(await abortable(blob.arrayBuffer(),signal))))throw new Error('mini still being generated');
 return blob;
}
export async function retryMini(run,signal,onRetry,{timeout=MINI_TIMEOUT_MS,interval=MINI_RETRY_MS,attemptLimit=24000}={}){
 const until=performance.now()+timeout;
 while(!signal.aborted&&performance.now()<until){
  const attempt=new AbortController();
  const cancel=()=>attempt.abort();signal.addEventListener('abort',cancel,{once:true});
  if(signal.aborted)cancel();
  const timer=setTimeout(cancel,Math.min(attemptLimit,Math.max(1,until-performance.now())));
  try{return await run(attempt.signal);}
  catch(e){if(signal.aborted||e instanceof PermanentMiniError)throw e;}
  finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
  if(performance.now()>=until)break;
  onRetry();await delay(Math.min(interval,Math.max(0,until-performance.now())),signal);
 }
 throw signal.aborted?abortError():new Error('mini retry timeout');
}
