/** Read only genuine per-frame capture data; playback falls back to elapsed time. */
export function parseCaptureTimeline(bytes) {
  if (!(bytes instanceof ArrayBuffer) && !(bytes instanceof Uint8Array)) return null;
  if (!bytes.byteLength || bytes.byteLength>1048576) return null;
  const text=new TextDecoder().decode(bytes);
  const marker=/WBMINI\/1\|(\d{1,3}(?:\.\d{1,3})?)\|/.exec(text);
  if(!marker)return null;
  const fps=Number(marker[1]), start=marker.index+marker[0].length, end=text.indexOf(';',start);
  if(fps<=0||fps>240||end<0||(end-start+1)%15!==0||(end-start+1)/15>20000) return null;
  const timestamps=text.slice(start,end).split(',');
  for(const s of timestamps){
    if(!/^\d{4}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?:[01]\d|2[0-3])[0-5]\d[0-5]\d$/.test(s)) return null;
    const yr=+s.slice(0,4),m=+s.slice(4,6),day=+s.slice(6,8);
    if(yr<2000||yr>2099||new Date(Date.UTC(yr,m-1,day)).getUTCDate()!==day) return null;
  }
  return {fps,timestamps,frames:timestamps};
}