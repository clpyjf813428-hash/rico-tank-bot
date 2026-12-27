'use strict';
const A=require('../engine/arena'),M=require('../ui/mouse'),assert=require('node:assert/strict');
const rng=A.rand(8015023);let ok=0,fail=0,corner=0,stop=0,paths=0,steps=0,maxt=0;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const examples=[];
for(let n=0;n<120;n++){
 const board=A.map(420000+n),gr=M.graph(board);assert.ok(gr.points.length>=96);
 const c=M.driver();
 for(let k=0;k<50;k++){
  const index=(rng()*96)|0;
  const p={x:A.cx(index),y:A.cy(index)};
  const dir=rng()*A.TAU;
  for(let i=0;i<(k%30);i++)A.move(board,p,Math.cos(dir)*A.V,Math.sin(dir)*A.V,A.DT);
  const start={...p},r=board.walls[Math.floor(rng()*board.walls.length)];
  const raw=k===0?p:(k%4===0?{x:(r.x0+r.x1)*.5,y:(r.y0+r.y1)*.5}:{x:rng()*(A.W+20)-10,y:rng()*(A.H+20)-10});
  const t=performance.now(),route=c.set(board,p,raw);
  const end=route.at(-1);maxt=Math.max(maxt,performance.now()-t);
  if(!end){stop++;assert.ok(dist(start,raw)<A.R+6||dist(M.snap(gr,raw,p),p)<=1);continue}
  paths++;
  if(route.length>1)corner++;
  let ticks=0;
  for(;ticks<2200;ticks++){
   const v=c.command(board,p);if(!v)break;
   const old={...p};A.move(board,p,v.dx*A.V,v.dy*A.V,A.DT);
   assert.ok(dist(old,p)<A.V*A.DT+.000001,'speed');
   for(const w of board.bodyBoxes)assert.ok(p.x<=w.x0+1e-6||p.x>=w.x1-1e-6||p.y<=w.y0+1e-6||p.y>=w.y1-1e-6,'overlap');
  }
  steps+=ticks;
  if(dist(p,end)>.08){fail++;if(examples.length<3)examples.push({seed:board.seed,k,start,p,end,raw,ticks,planned:M.plan(board,start,raw)})}else ok++
 }
}
console.log(JSON.stringify({ok,fail,corner,stop,paths,steps,maxt,examples}));
assert.equal(fail,0);
