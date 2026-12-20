/** Fits an intact circular fisheye image, not a crop. Distances use source pixels. */
export function detectImageCircle(image) {
  const {width:w, height:h, data} = image || {};
  if (!Number.isInteger(w) || !Number.isInteger(h) || Math.min(w,h)<40 || data?.length!==4*w*h) return null;
  const scale=Math.min(1,360/Math.max(w,h)), sw=Math.round(w*scale), sh=Math.round(h*scale);
  const a=new Float32Array(sw*sh);
  for(let y=0;y<sh;y++) for(let x=0;x<sw;x++) {
    const p=(Math.floor((y+.5)*h/sh)*w+Math.floor((x+.5)*w/sw))*4;
    a[y*sw+x]=(.2126*data[p]+.7152*data[p+1]+.0722*data[p+2])*data[p+3]/255;
  }
  const lum=(x,y)=>a[Math.round(y)*sw+Math.round(x)];
  const min=Math.min(sw,sh), pts=[], edge=Math.max(2,min*.013);
  const inbounds=(x,y)=>x>=0&&x<sw-1&&y>=0&&y<sh-1;
  for(let j=0;j<96;j++){
    const t=j*Math.PI/48,dx=Math.cos(t),dy=Math.sin(t),cx=(sw-1)/2,cy=(sh-1)/2;
    const radial=(r)=>inbounds(cx+dx*r,cy+dy*r)?lum(cx+dx*r,cy+dy*r):NaN;
    let best=0, dist=0;
    for(let r=.14*min; r<Math.hypot(sw,sh)/2; r+=.75){
      const on=(radial(r-edge)+radial(r-2*edge))/2;
      const off=(radial(r+edge)+radial(r+2*edge))/2;
      const score=on-off;
      if(off<=15 && on>=16 && score>best+0.01 && score>=10){
        best=score; dist=r;
      }
    }
    if(dist) pts.push([cx+dx*dist,cy+dy*dist]);
  }
  if(pts.length<53) return null;
  const tol=Math.max(2.2,min*.018);
  const trip=(a,b,c)=>{
    const ax=b[0]-a[0], ay=b[1]-a[1], bx=c[0]-a[0],by=c[1]-a[1],det=2*(ax*by-ay*bx);
    if(Math.abs(det)<min*min*.02)return;
    const l=ax*ax+ay*ay,m=bx*bx+by*by;
    const x=(l*by-m*ay)/det+a[0],y=(ax*m-bx*l)/det+a[1];
    return {x,y,r:Math.hypot(x-a[0],y-a[1])};
  };
  const eligible=({x,y,r})=>r>=min*.19 && r<=min*.512 &&
    x-r>=-tol && y-r>=-tol && x+r<=sw+tol && y+r<=sh+tol;
  const measure=({x,y,r})=>pts.map(([px,py])=>Math.abs(Math.hypot(px-x,py-y)-r));
  let best=null, quality=0;
  for(let i=0;i<pts.length;i+=3) for(let d=Math.floor(pts.length*.21);d<pts.length*.42;d+=4)
    for(let e=Math.floor(pts.length*.54);e<pts.length*.81;e+=5){
      const c=trip(pts[i],pts[(i+d)%pts.length],pts[(i+e)%pts.length]);
      if(!c||!eligible(c))continue;
      const score=measure(c).reduce((sum,n)=>sum+(n<tol?1-.36*n/tol:0),0);
      if(score>quality){quality=score;best=c}
    }
  if(!best||quality<45)return null;
  for(let k=0;k<4;k++){
    const {x,y,r}=best;let sx=0,sy=0,sr=0,n=0;
    for(const [px,py] of pts){
      const dx=px-x,dy=py-y,d=Math.hypot(dx,dy),delta=d-r;
      if(Math.abs(delta)>tol||!d)continue;
      sx+=delta*dx/d; sy+=delta*dy/d; sr+=delta;n++;
    }
    if(n<53)return null;
    best={x:x+2*sx/n,y:y+2*sy/n,r:r+sr/n};
  }
  if(!eligible(best))return null;
  const {x,y,r}=best;
  let coverage=0, supported=0;
  for(let j=0;j<64;j++){
    const t=j*Math.PI/32,dx=Math.cos(t),dy=Math.sin(t);
    const inner=[x+(r-edge*1.7)*dx,y+(r-edge*1.7)*dy],outer=[x+(r+edge*1.7)*dx,y+(r+edge*1.7)*dy];
    if(!inbounds(...inner)||!inbounds(...outer))continue;
    coverage++;
    const inside=lum(...inner),outside=lum(...outer);
    if(inside>=16&&outside<=15&&inside-outside>=10)supported++;
  }
  if(coverage<38||supported<36||supported/coverage<.73)return null;
  return {x:(x+.5)/sw,y:(y+.5)/sh,r:r/min};
}