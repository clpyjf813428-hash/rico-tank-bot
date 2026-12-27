/* Relative coordinates. Input comes only from geometry and the current observable state.
   Predict the target's displacement during the next decision interval. */
(function(root,f){if(typeof module==='object')module.exports=f(require('./arena'));else root.Forecast=f(root.Arena)})(globalThis,(A)=>{
'use strict';
const {V,SPEED,CD,HIT,HZ,STEP,clamp,cast}=A,UNIT=V*STEP/HZ;
const DIR=Array.from({length:12},(_,n)=>[Math.cos(n*Math.PI/6),Math.sin(n*Math.PI/6)]);
const N=52;
function encode(g,side,out){
 const p=g.units[side],e=g.units[1-side];
 const x=e.x-p.x,y=e.y-p.y,d=Math.max(1,Math.sqrt(x*x+y*y));
 const u=x/d,v=y/d;
 let j=0;
 const put=(a,b,k=1)=>{out[j++]=(a*u+b*v)*k;out[j++]=(b*u-a*v)*k};
 put(e.vx,e.vy,1/V);put(p.vx,p.vy,1/V);
 put(-Math.cos(e.angle),-Math.sin(e.angle));put(Math.cos(p.angle),Math.sin(p.angle));
 out[j++]=Math.min(1.8,d/164);out[j++]=p.cooldown/CD;out[j++]=e.cooldown/CD;
 out[j++]=p.cooldown<=1?1:0;out[j++]=e.cooldown<=1?1:0;
 out[j++]=clamp(out[7]*d/42,-1,1);
 let a=0,b=0;for(const bullet of g.bullets){if(bullet.owner===side)a++;else b++}
 out[j++]=a*.25;out[j++]=b*.25;
 const tmp={},dxs=[],dys=[];
 for(const [r,s] of DIR){
  const dx=u*r-v*s,dy=v*r+u*s;
  const t=cast(g.board.bodyBoxes,e.x,e.y,dx,dy,84,tmp).t;
  out[j++]=Math.sqrt(t/84);
  dxs.push(dx);dys.push(dy);
 }
 for(let h=0;h<24;h++)out[j+h]=1;
 for(const bullet of g.bullets){
  if((bullet.x-e.x)**2+(bullet.y-e.y)**2>365**2)continue;
  let k=bullet.i;
  for(let step=1;step<=13;step++){
   const f=step/30,t=bullet.a+f;
   while(k<bullet.path.length&&t>=bullet.path[k].end)k++;
   if(k===bullet.path.length)break;
   if(k===0&&bullet.owner===1-side)continue;
   const l=bullet.path[k],bx=l.x+(t-l.start)*l.vx-e.x,by=l.y+(t-l.start)*l.vy-e.y;
   const advance=V*f;
   if(bx*bx+by*by>(advance+50)**2)continue;
   const off=step<=5?j:j+12;
   for(let m=0;m<12;m++){
    const ox=bx-advance*dxs[m],oy=by-advance*dys[m];
    const s=(ox*ox+oy*oy)/2500;
    if(s<out[off+m])out[off+m]=s
   }
  }
 }
 return [u,v]
}
function make(net){
 const a=new Float64Array(N),b=new Float64Array(net.width),c=new Float64Array(net.hidden),d=new Float64Array(2);
 function layer(x,y,W,B,relu){
  let k=0;
  for(let j=0;j<y.length;j++){
   let v=B[j];
   for(let i=0;i<x.length;i++)v+=W[k++]*x[i];
   y[j]=relu?Math.max(0,v):v;
  }
 }
 return function(g,side){
  const [u,v]=encode(g,side,a);
  layer(a,b,net.W1,net.b1,true);layer(b,c,net.W2,net.b2,true);layer(c,d,net.W3,net.b3,false);
  const mag=Math.max(1,Math.hypot(d[0],d[1]));
  return {vx:(d[0]*u-d[1]*v)*V/mag,vy:(d[0]*v+d[1]*u)*V/mag}
 }
}
return {UNIT,N,encode,make}
})
