/* RICO / independent tank pilot. Observations are read BEFORE either player acts.
   No access to cursor, future actions or the other policy. */
(function(root,f){if(typeof module==='object')module.exports=f(require('./arena.js'));else root.Pilot=f(root.Arena)})(globalThis,(A)=>{
'use strict';
const {W,H,V,HIT,R,C,SPEED,TURN,STEP,HZ,CD,TAU,DT,wrap,clamp,cx,cy,cell,visible,cast,move,trace}=A;
const DIM=20;
const geneNames=['chase','comfortRange','pushOnReload','retreat','strafe','inertia','weave','openSight','closing','clearance','dodgeLook','nearMiss','lead','leadMix','fireRange','bankTolerance','fireReserve','riskAngle','dodgeNoise','shotOffset'];
const zero=()=>Array(DIM).fill(0);
const cos=Math.cos,sin=Math.sin,sqrt=Math.sqrt,atan=Math.atan2,abs=Math.abs;
const PRE=STEP*DT;
const dist=(x,y)=>Math.sqrt(x*x+y*y);
const axes=Array.from({length:16},(_,i)=>[cos(i*TAU/16),sin(i*TAU/16)]);
function weights(z=zero()){
 if(!Array.isArray(z)||z.length!==DIM||!z.every(Number.isFinite))throw Error('expected '+DIM+' policy genes');
 let k=z.map(x=>Math.exp(.48*clamp(x,-2.7,2.7)));
 return {nav:4.3*k[0],range:clamp(178*k[1],68,360),attack:4.1*k[2],flee:3.8*k[3],side:3.0*k[4],inertia:.55*k[5],period:Math.round(28*k[6])+5,sight:2.05*k[7],close:1.9*k[8],clearance:1.1*k[9],
 look:clamp(.71*k[10],.33,1.23),near:4.2*k[11],lead:clamp(.91+.24*z[12],.25,1.33),mix:clamp(.60+.18*z[13],.1,.97),far:clamp(472*k[14],175,855),bank:clamp(.87+.25*z[15],.26,1.38),reserve:clamp(.24*k[16],.03,.78),alert:clamp(.32*k[17],.095,.78),noise:.38*k[18],offset:clamp(.19+.13*z[19],0,.58)}
}
function way(board,p,e){
 const from=cell(p.x,p.y),to=cell(e.x,e.y),direct=visible(board.bodyBoxes,p.x,p.y,e.x,e.y);
 if(direct||from===to)return {x:e.x,y:e.y,direct:true};
 const D=board.dist,N=board.links.length;let a=from,x=cx(a),y=cy(a),steps=0;
 for(let i=0;i<5;i++){
  let best=Infinity,b=-1;
  const adj=board.links[a];
  for(let j=0;j<adj.length;j++){
   const k=adj[j]; if(D[k*N+to]>=D[a*N+to])continue;
   const cost=(cx(k)-e.x)**2+(cy(k)-e.y)**2 + .45*((cx(k)-p.x)**2+(cy(k)-p.y)**2);
   if(cost<best){best=cost;b=k}
  }
  if(b<0||!visible(board.bodyBoxes,p.x,p.y,cx(b),cy(b)))break;
  x=cx(b);y=cy(b);a=b;steps++;
 }
 return {x,y,direct:false,steps}
}
function future(b,e,vx,vy,h){
 const v={x:e.x,y:e.y};
 while(h>1e-6){const t=Math.min(.05,h);move(b,v,vx,vy,t);h-=t}return v
}
function closest(leg,x,y){
 const t=clamp(((x-leg.x)*leg.vx+(y-leg.y)*leg.vy)/(SPEED*SPEED),0,leg.end-leg.start);
 return (leg.x+leg.vx*t-x)**2+(leg.y+leg.vy*t-y)**2
}
// One reflected image per reachable face. Evaluate occlusion in physical space.
function oneBounce(b,p,q,maxD,cb){
 for(let axis=0;axis<2;axis++){
  const a=axis?p.y:p.x,h=axis?p.x:p.y,u=axis?q.y:q.x,v=axis?q.x:q.y;
  const list=b.mirror[axis];
  for(let i=0;i<list.length;i++){
   const m=list[i],pa=a-m.coord,ua=u-m.coord;
   if(pa*m.side<.01||ua*m.side<.01)continue;
   const h1=pa+ua,s=v-h,dd=h1*h1+s*s;
   if(dd>maxD*maxD)continue;
   const k=pa/h1,hit=h+k*s;
   if(hit<m.lo+.01||hit>m.hi-.01)continue;
   const x=axis?hit:m.coord,y=axis?m.coord:hit;
   if(!visible(b.padded,p.x,p.y,p.x+(x-p.x)*.99997,p.y+(y-p.y)*.99997))continue;
   if(!visible(b.padded,q.x,q.y,q.x+(x-q.x)*.99997,q.y+(y-q.y)*.99997))continue;
   const d=sqrt(dd);
   cb(atan(y-p.y,x-p.x),d,1,x,y)
  }
 }
}
function twoBounce(b,p,q,maxD,cb){
 // Enumerate first face, then the perpendicular or parallel second face.
 for(let a=0;a<2;a++)for(const f of b.mirror[a]){
  const fp=(a?p.y:p.x)-f.coord;
  if(fp*f.side<=.02||abs(fp)>maxD)continue;
  const px=a?p.x:2*f.coord-p.x,py=a?2*f.coord-p.y:p.y;
  for(let j=0;j<2;j++)for(const g of b.mirror[j]){
   const eq=(j?q.y:q.x)-g.coord;
   if(eq*g.side<=.02||abs(eq)+abs(fp)>maxD*1.42)continue;
   const X=j?q.x:2*g.coord-q.x,Y=j?2*g.coord-q.y:q.y;
   const dx=X-px,dy=Y-py,d2=dx*dx+dy*dy;
   if(d2>maxD*maxD||d2<1e-8)continue;
   const r=fp/(a?dy:dx),s=1+eq/(j?dy:dx);
   if(!(r>0&&s<1&&s>r+.0001))continue;
   const x=px+r*dx,y=py+r*dy,c=a?x:y;if(c<f.lo+.01||c>f.hi-.01)continue;
   const u=px+s*dx,v=py+s*dy,k=j?u:v;if(k<g.lo+.01||k>g.hi-.01)continue;
   if(!visible(b.padded,p.x,p.y,p.x+(x-p.x)*.99997,p.y+(y-p.y)*.99997))continue;
   if(!visible(b.padded,q.x,q.y,q.x+(u-q.x)*.99997,q.y+(v-q.y)*.99997))continue;
   if(!visible(b.padded,x+(u-x)*.00003,y+(v-y)*.00003,x+(u-x)*.99997,y+(v-y)*.99997))continue;
   cb(atan(y-p.y,x-p.x),sqrt(d2),2,x,y)
  }
 }
}
function aimAt(g,p,e,brain,d,nav,can){
 const b=g.board,w=brain.w, direct=atan(e.y-p.y,e.x-p.x);
 const s=brain.speed,dt=Math.min(d/SPEED,1.5);
 const leadX=e.vx*.66+brain.evx*.34,leadY=e.vy*.66+brain.evy*.34;
 const recent=brain.same,fast=clamp(recent/4,.1,1);
 const horizon=Math.min(1.12,dt*w.lead*(.66+.34*fast));
 const target=future(b,e,leadX,leadY,horizon);
 const sight=visible(b.padded,p.x,p.y,e.x,e.y);
 const focus=sight?atan(target.y-p.y,target.x-p.x):atan(nav.y-p.y,nav.x-p.x);
 let best=-1e6,choose=focus,shots=0,chosenLen=1e4,ft=null;
 if(d>w.far*1.12){return {aim:focus,shoot:false,score:best,sight,hops:0}}
 const free=p.cooldown<=STEP+1;
 if(!free)return {aim:focus,shoot:false,score:-1,sight,hops:0};
 const budget=TURN*DT;
 const fixed=future(b,e,e.vx,e.vy,Math.min(1.12,dt*w.lead*1.18));
 const mix={x:e.x+(target.x-e.x)*w.mix,y:e.y+(target.y-e.y)*w.mix};
 const hold=clamp(s/V,0,1);
 let predicted=e,weight=1;
 function consider(angle,len,hops,x,y){
  if(len>w.far||len>w.far*w.bank&&hops>0)return;
  const delay=abs(wrap(angle-p.angle)),turn=delay/TURN;
  const prox=(HIT/Math.max(len,65))*1.2;
  const acc=clamp(1-len/910,.21,1);
  const base=weight*acc-(hops===0?0:(.145+.1*(hops-1))/w.bank);
  const rank=base-.22*turn+((delay<=budget&&can)?.048:0);
  if(rank<best+1e-6)return;
  // Very shallow return shots can come straight back before a dodge is possible.
  if(hops){
   const vx=x-p.x,vy=y-p.y,distWall=dist(vx,vy);
   if(distWall<34&&len>=2*distWall-HIT*.5)return;
   if(hops===1){
    const rx=predicted.x-x,ry=predicted.y-y;
    const sep=abs(rx*vy-ry*vx)/Math.max(dist(rx,ry),.01);
    if(sep<HIT*.96&&len>2*distWall-HIT&&distWall<88)return
   }
  }
  best=rank;choose=angle;shots=hops;chosenLen=len;ft=predicted;
 }
 function test(q,wt,bank){
  predicted=q;weight=wt;
  const x=q.x-p.x,y=q.y-p.y,dd=dist(x,y);
  if(dd<=w.far&&visible(b.padded,p.x,p.y,q.x,q.y))consider(atan(y,x),dd,0,q.x,q.y);
  if(bank&&best<.83)oneBounce(b,p,q,w.far*w.bank,consider)
 }
 test(e,1.0-(.44+.15*fast)*hold,true);
 if(hold>.05){
  test(target,.76+.26*fast,true);
  test(mix,.94-.17*fast,!sight);
  if(fast>.44)test(fixed,.81+.18*fast,false)
 }
 if(best<.12&&!sight&&w.bank>.34&&d<380&&brain.double&&g.tick%(STEP*2)===0){
   predicted=hold>.3?target:e;weight=.9;twoBounce(b,p,predicted,Math.min(490,w.far*w.bank),consider)
 }
 if(ft&&hold>.12&&chosenLen>110&&shots===0&&fast>.5){
  const q=future(b,e,e.vx,e.vy,Math.min(1.25,chosenLen/SPEED*w.lead));
  if(visible(b.padded,p.x,p.y,q.x,q.y)){
    const t=atan(q.y-p.y,q.x-p.x);choose=wrap(choose+.60*wrap(t-choose));
  }
 }
 // Bounded dispersion on long, uncertain shots. No hidden inputs.
 if(ft&&chosenLen>178&&s>40&&shots===0)choose=wrap(choose+brain.bias*w.offset*HIT/chosenLen);
 let shoot=can&&best>(.075+w.reserve*.5*(brain.active**1.3))&&abs(wrap(choose-p.angle))<=budget+.000001;
 if(ft&&chosenLen<122&&can&&abs(wrap(choose-p.angle))<=budget&&best>-.05)shoot=true;
 if(shoot&&shots>0){
  const legs=trace(b,p.x,p.y,choose,Math.min(1.5,chosenLen/SPEED+.05),3);
  if(!legs[shots]||closest(legs[shots],ft.x,ft.y)>HIT*HIT*.98)shoot=false;
 }
 return {aim:choose,shoot,sight,hops:shots,score:best,len:chosenLen};
}

const DTp=1/30, MAX_STEPS=38;
function dodge(g,p,e,brain,d,route,aim,pretend){
 const w=brain.w, b=g.board;
 const horizon=brain.easy?.36:w.look, L=Math.round(horizon/DTp);
 const ax=brain.ax,ay=brain.ay,index=brain.ind;index.fill(0);let until=0,near=9;
 // Sample all approaching shells at known future instants. Distances use time, not infinite lines.
 for(let k=0;k<g.bullets.length+(pretend?1:0);k++){
  const futureShot=k===g.bullets.length;
  const shell=futureShot?pretend:g.bullets[k];let seg=shell.i;
  if(!futureShot&&(shell.x-p.x)**2+(shell.y-p.y)**2>((SPEED+V)*horizon+80)**2)continue;
  for(let i=1;i<=L;i++){
   const t=i*DTp,a=shell.a+t;
   while(seg<shell.path.length&&a>=shell.path[seg].end)seg++;
   if(seg===shell.path.length)break;
   if(seg===0&&shell.owner===p.side)continue;
   const leg=shell.path[seg],x=leg.x+leg.vx*(a-leg.start),y=leg.y+leg.vy*(a-leg.start);
   const dd=(p.x-x)**2+(p.y-y)**2;
   if(dd>(V*t+68)**2)continue;
   const z=i*10+index[i]++;ax[z]=x;ay[z]=y;until=i;
   if(dd<(HIT+9)**2&&t<near)near=t
  }
 }
 const aimDot=abs(wrap(atan(p.y-e.y,p.x-e.x)-e.angle));
 const danger=aim.sight&&d<415&&e.cooldown<=14;
 const threat=danger?clamp(1-aimDot/(w.alert+HIT/d+.17),0,1):0;
 const onTop=aim.sight&&d<w.range, ready=aim.shoot||p.cooldown<6;
 const wx=route.x-p.x,wy=route.y-p.y,wayLen=dist(wx,wy)||.01;
 const ex=e.x-p.x,ey=e.y-p.y,ux=ex/d,uy=ey/d;
 const oldX=brain.mvx,oldY=brain.mvy;
 const push=(e.cooldown-p.cooldown)/CD;
 let rush=aim.sight?clamp((d-w.range)/136,-1.3,1.55)*w.close + w.attack*Math.max(0,push)+w.flee*Math.min(0,push)-1.8*threat:0;
 if(aim.sight&&d<94&&!aim.shoot)rush-=2.5;
 const running=aim.sight&&d<435;
 const navWeight=route.direct?clamp((d-215)/170,0,1)*w.nav:(aim.sight&&d<225?.8:1)*w.nav;
 const sweep=running?w.side*(.58+.56*threat+.20*Number(!ready)):aim.score>.2?w.side*.48:.22;
 const steer=brain.flank,rot=brain.rf,unit=brain.temp;
 const goalStep=Math.min(8,Math.max(3,Math.ceil(wayLen/(V*DTp))));
 const length=Math.max(goalStep,until);
 let high=-Infinity,mx=0,my=0,free=-Infinity,safe=0,hitTime=0;
 const ux0=wx/wayLen,uy0=wy/wayLen,checkLos=d<445&&!brain.easy;
 function rate(dx,dy){
  unit.x=p.x;unit.y=p.y;
  let penalty=0,margin=99,hit=9,tx,ty;
  for(let i=1;i<=length;i++){
    move(b,unit,dx*V,dy*V,DTp);
    if(i===goalStep){tx=unit.x;ty=unit.y}
    if(!index[i])continue;
    const t=i*DTp;
    const start=i*10,end=start+index[i];
    for(let j=start;j<end;j++){
      const x=unit.x-ax[j],y=unit.y-ay[j],r=x*x+y*y;
      if(r>2704)continue;
      if(r<margin*margin)margin=sqrt(r);
      if(r<(HIT+1.35)**2){
        if(t<hit)hit=t;
        const loss=46+320/(.18+t);
        if(loss>penalty)penalty=loss;
      }else{
        const close=(52-sqrt(r))/31;
        const loss=w.near*(close+.6*close*close)*(.64/(.18+t));
        if(loss>penalty)penalty=loss;
      }
    }
  }
  if(hit>8)safe++;
  const delta=goalStep*V*DTp,x=(tx-p.x)/delta,y=(ty-p.y)/delta;
  const progress=(wayLen-dist(route.x-tx,route.y-ty))/delta;
  const lateral=ux*y-uy*x;
  let score=navWeight*progress+rush*(x*ux+y*uy)+sweep*(.7*abs(lateral)+.43*steer*lateral);
  score+=w.inertia*(x*oldX+y*oldY)+w.noise*(x*rot+y*brain.rfy);
  // A target that has just fired has an opening. Otherwise make a lateral change before it can track.
  if(checkLos){
   const exposed=visible(b.padded,tx,ty,e.x,e.y);
   const rate=(ready?.52:-.24)+push*.9+(e.cooldown>10?.37:0)-threat*.95;
   if(exposed)score+=w.sight*rate;
   if(exposed&&danger){
    const a=wrap(atan(ty-e.y,tx-e.x)-e.angle);
    score-=w.flee*clamp(1-abs(a)*d/(HIT*2.35),0,1)*(.42+.51*threat)
   }
  }
  if(!aim.sight&&progress<.01&&wayLen>12)score-=.8;
  if(!route.direct){
   const ox=cx(cell(tx,ty))-tx,oy=cy(cell(tx,ty))-ty;
   score-=w.clearance*(Math.min(abs(ox),abs(oy))/C);
  }
  if(margin<31)score-=.17*w.near*(31-margin)/11;
  if(penalty===0)score+=.065;
  if(score>free)free=score;
  score-=penalty;
  if(score>high){high=score;mx=dx;my=dy;hitTime=hit}
 }
 // Route, exact strafes, brake and slide. Use 16 alternatives under close fire.
 rate(ux0,uy0);
 if(running||until){rate(-uy,ux);rate(uy,-ux)}
 if(until||running||brain.stuck>6){
  const inc=until&&brain.precise?1:2;
  for(let i=0;i<16;i+=inc)rate(axes[i][0],axes[i][1]);
  rate(0,0)
 }else if(!route.direct&&wayLen<35)rate(ux0*.72,uy0*.72);
 return {dx:mx,dy:my,margin:high,safe,near,hit:hitTime}
}
function create(model={},seed=17){
 const z=Array.isArray(model)?model:model.genes||zero(),w=weights(z);
 const brain={w,rng:A.rand(seed),easy:model.easy||false,double:model.double!==false,precise:model.precise!==false,idx:0,
  ax:new Float64Array(10*MAX_STEPS),ay:new Float64Array(10*MAX_STEPS),ind:new Int8Array(MAX_STEPS),temp:{x:0,y:0},
  evx:0,evy:0,same:0,flank:(seed&1)?1:-1,mvx:0,mvy:0,stuck:0,active:0,bias:0,ready:0,
  last:null,prevX:NaN,prevY:NaN,nextShift:0,rf:0,rfy:0};
 function think(g,side){
  const p=g.units[side],e=g.units[1-side],d=Math.max(.01,dist(p.x-e.x,p.y-e.y));
  const rng=brain.rng;
  if(g.tick>=brain.nextShift){
   brain.nextShift=g.tick+Math.round(w.period*(.65+1.0*rng()));
   brain.flank=rng()<.18?brain.flank:-brain.flank;
  }
  brain.rf=rng()-.5;brain.rfy=rng()-.5;brain.bias=rng()*2-1;
  brain.same=dist(e.vx-brain.prevX,e.vy-brain.prevY)<30?brain.same+1:0;
  brain.prevX=e.vx;brain.prevY=e.vy;
  brain.evx=brain.evx*.49+e.vx*.51;brain.evy=brain.evy*.49+e.vy*.51;
  brain.speed=dist(e.vx,e.vy);
  brain.stuck=dist(p.vx,p.vy)<32?brain.stuck+1:0;
  brain.active=0;for(const b of g.bullets)if(b.owner===side)brain.active++;
  const nav=way(g.board,p,e);
  let aim=aimAt(g,p,e,brain,d,nav,p.cooldown<=1&&brain.active<A.CAP);
  if(brain.easy){
   aim.aim=atan(e.y-p.y,e.x-p.x);aim.shoot=aim.sight&&d<445&&p.cooldown<=1&&abs(wrap(aim.aim-p.angle))<.11;
  }
  let shell=aim.shoot?{x:p.x,y:p.y,i:0,a:0,path:trace(g.board,p.x,p.y,aim.aim),owner:side}:null;
  let mv=dodge(g,p,e,brain,d,nav,aim,shell);
  if(shell&&mv.hit<=.59&&mv.hit<aim.len/SPEED+.12){
   const ev=dodge(g,p,e,brain,d,nav,aim,null);
   if(ev.hit>mv.hit+.04){aim.shoot=false;mv=ev}
  }
  brain.mvx=mv.dx;brain.mvy=mv.dy;
  brain.last={way:nav,aim,move:mv};
  return {dx:mv.dx,dy:mv.dy,aim:aim.aim,fire:aim.shoot}
 }
 return {think,brain}
}
return {create,way,future,oneBounce,twoBounce,weights,zero,DIM,geneNames,dodge,aimAt};
});
