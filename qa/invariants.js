'use strict'
const eq=require('node:assert/strict'),A=require('../engine/arena'),D=require('../engine/duel'),P=require('../engine/pilot');
const close=(a,b,eps=1e-6)=>eq.ok(Math.abs(a-b)<eps, a+' / '+b);
const rng=A.rand(1726);
let segments=0,steps=0,connections=0,rays=0;
function empty(){
 const b=A.map(4);
 b.padded=b.walls.filter(w=>w.outer).map(w=>A.expand(w,A.S));
 b.bodyBoxes=b.walls.filter(w=>w.outer).map(w=>A.expand(w,A.R));
 b.localBoxes=b.localBoxes.map(a=>b.bodyBoxes);
 return b
}
{
 const b=empty();
 const path=A.trace(b,200,100,0);
 eq.equal(path[0].X,A.W-10);eq.equal(path[0].Y,100);close(path[0].end,750/A.SPEED);eq.ok(path[1].vx<0);
 const u=A.trace(b,110,110,-3*Math.PI/4);
 close(u[0].X,10);close(u[0].Y,10);eq.equal(u[0].axis,3);eq.ok(u[1].vx>0&&u[1].vy>0);
 const g=A.create(b);Object.assign(g.units[0],{x:52,y:90,angle:Math.PI});Object.assign(g.units[1],{x:799,y:471});
 for(let t=0;t<34;t++)A.step(g,{aim:Math.PI,fire:true});
 eq.equal(g.winner,1);eq.equal(g.kills[0].owner,g.kills[0].victim);eq.equal(g.kills[0].bounces,1);
 const h=A.create(b);Object.assign(h.units[0],{x:343,y:195,angle:0});Object.assign(h.units[1],{x:495,y:195,angle:Math.PI});
 for(let t=0;t<40;t++)A.step(h,{aim:0,fire:true},{aim:Math.PI,fire:true});
 eq.equal(h.winner,2);eq.equal(h.kills.length,2);
 const z=A.create(b);Object.assign(z.units[0],{x:190,y:400,angle:0});Object.assign(z.units[1],{x:890,y:100,angle:0});
 const times=[];for(let j=0;j<100;j++){A.step(z,{aim:0,fire:true});if(z.events.some(x=>x.type==='shot'))times.push(j)}
 eq.deepEqual(times,[0,25,50,75]);
 close(A.impact(21,0,-500,0,.016),.002);
 const m=A.create(b);A.step(m,{dx:5000,dy:50000,aim:Math.PI,fire:true});
 close(Math.hypot(m.units[0].vx,m.units[0].vy),A.V);close(Math.abs(m.units[0].angle),A.TURN/A.HZ);eq.equal(m.units[0].shots,0);
 for(let j=1;j<A.LIMIT;j++)A.step(m);
 eq.equal(m.winner,2);eq.equal(m.tick,A.LIMIT)
}
for(let f=0;f<380;f++){
 const board=A.map(3500000+f),g=A.create(board);
 for(let i=0;i<96;i++){
  eq.equal(A.cell(A.cx(i),A.cy(i)),i);
  eq.ok(board.dist[i]<255);
  for(const j of board.links[i]){eq.ok(board.links[j].includes(i));eq.equal(board.dist[i*96+j],1);connections++}
 }
 for(let i=0;i<52;i++){
  const c=rng()*96|0,x=A.cx(c),y=A.cy(c),angle=i<8?Math.PI*i/4:rng()*A.TAU;
  const path=A.trace(board,x,y,angle);
  eq.ok(path.length<=A.BOUNCE+1);
  for(const [j,l] of path.entries()){
   segments++;eq.ok(l.x>=9.999&&l.y>=9.999&&l.X>=9.999&&l.Y>=9.999&&l.x<=A.W-9.999&&l.y<=A.H-9.999&&l.X<=A.W-9.999&&l.Y<=A.H-9.999);
   close(Math.hypot(l.vx,l.vy),A.SPEED);
   if(j>0){const o=path[j-1];close(o.end,l.start);close(o.X,l.x,.0001);close(o.Y,l.y,.0001);
    if(o.axis&1)close(l.vx,-o.vx);if(o.axis&2)close(l.vy,-o.vy)}
   eq.ok(l.end>l.start);
   for(const w of board.padded){
    const mx=(l.x+l.X)*.5,my=(l.y+l.Y)*.5;
    eq.ok(!(mx>w.x0+1e-5&&mx<w.x1-1e-5&&my>w.y0+1e-5&&my<w.y1-1e-5),'embedded bullet')
   }
  }rays++;
 }
 for(let j=0;j<390&&!g.ended;j++){
  const inputs=g.units.map(p=>({dx:rng()*2-1,dy:rng()*2-1,aim:p.angle+.06*(rng()-.5),fire:rng()<.5}));
  A.step(g,...inputs);steps++;
  eq.ok(g.bullets.length<=A.CAP*2);
  for(const p of g.units){
    eq.ok(p.x>=A.R+A.HALF-.001&&p.y>=A.R+A.HALF-.001&&p.x<=A.W-A.R-A.HALF+.001&&p.y<=A.H-A.R-A.HALF+.001);
    eq.ok(Math.hypot(p.vx,p.vy)<=A.V+.001);
    for(const b of board.bodyBoxes)eq.ok(!(p.x>b.x0+1e-6&&p.x<b.x1-1e-6&&p.y>b.y0+1e-6&&p.y<b.y1-1e-6),'embedded tank');
  }
 }
}
console.log('PASS', {maps:380,rays,segments,steps,connections});
