'use strict';
module.exports=(function(){const module=undefined,globalThis={};
/* Standalone ricochet simulator. All times in seconds except integer simulation ticks.
   One shared implementation for the CLI, the optimiser and the browser. */
(function(root,init){const out=init();if(typeof module==='object')module.exports=out;else root.Arena=out})(globalThis,()=>{
'use strict';
const COL=12, ROW=8, C=80, W=COL*C, H=ROW*C, R=16, S=4, HALF=6;
const HZ=60, DT=1/HZ, STEP=5, V=146, TURN=6.7, SPEED=386, LIFE=3.2, CAP=4, BOUNCE=5, CD=25, LIMIT=30*HZ;
const TAU=Math.PI*2, EPS=1e-7, HIT=R+S;
function clamp(n,lo,hi){return n<lo?lo:n>hi?hi:n}
function wrap(a){return a-TAU*Math.floor((a+Math.PI)/TAU)}
function rand(seed){let z=seed>>>0;return function(){z=(z+0x6D2B79F5)|0;let v=z;v=Math.imul(v^v>>>15,v|1);v^=v+Math.imul(v^v>>>7,v|61);return ((v^v>>>14)>>>0)/4294967296}}
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=(r()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a}
const cell=(x,y)=>clamp(Math.floor(y/C),0,ROW-1)*COL+clamp(Math.floor(x/C),0,COL-1);
const cx=i=>C*(.5+i%COL),cy=i=>C*(.5+Math.floor(i/COL));
function rect(x,y,w,h){return {x0:x,y0:y,x1:x+w,y1:y+h}}
function expand(r,p){return {x0:r.x0-p,y0:r.y0-p,x1:r.x1+p,y1:r.y1+p}}
function map(seed,variant){
 seed=seed>>>0;
 const rng=rand(seed^0x562abce7),kind=variant==null?seed%3:variant,N=COL*ROW;
 const vs=Array.from({length:COL+1},()=>new Uint8Array(ROW).fill(1));
 const hs=Array.from({length:ROW+1},()=>new Uint8Array(COL).fill(1));
 const links=Array.from({length:N},()=>[]),ds=Int32Array.from({length:N},(_,i)=>i),edges=[];
 function root(i){while(ds[i]!==i)i=ds[i]=ds[ds[i]];return i}
 for(let i=0;i<N;i++){const x=i%COL,y=i/COL|0;
  if(x+1<COL)edges.push([i,i+1,vs[x+1],y]);
  if(y+1<ROW)edges.push([i,i+COL,hs[y+1],x])}
 function punch([a,b,wall,j]){if(!wall[j])return;wall[j]=0;links[a].push(b);links[b].push(a);ds[root(a)]=root(b)}
 for(const e of shuffle(edges,rng)){
  if(root(e[0])!==root(e[1]))punch(e);
 }
 for(const e of edges)if(e[2][e[3]]&&rng()<[.34,.17,.50][kind])punch(e);
 for(const e of shuffle(edges,rng))if((links[e[0]].length===1||links[e[1]].length===1)&&rng()<.42)punch(e);
 const walls=[];
 function merge(grid,vertical){grid.forEach((line,k)=>{let j=0;
  while(j<line.length){if(!line[j]){j++;continue}let start=j;while(j<line.length&&line[j])j++;
   const a=start*C-HALF,b=k*C-HALF,len=(j-start)*C+HALF*2;
   const wall=vertical?rect(b,a,2*HALF,len):rect(a,b,len,2*HALF);
   wall.axis=vertical?0:1;wall.outer=k===0||k===grid.length-1;walls.push(wall)
  }})}
 merge(vs,true);merge(hs,false);
 const count=COL*ROW,dist=new Uint8Array(count*count).fill(255),queue=new Uint8Array(count);
 for(let i=0;i<count;i++){
  let n=1,k=0;queue[0]=i;const off=i*count;dist[off+i]=0;
  while(k<n){const a=queue[k++];for(const b of links[a])if(dist[off+b]===255){dist[off+b]=1+dist[off+a];queue[n++]=b}}
  if(n!==count)throw Error('disconnected')
 }
 const padded=walls.map(r=>expand(r,S)),bodyBoxes=walls.map(r=>expand(r,R));
 const localBoxes=Array.from({length:N},(_,i)=>bodyBoxes.filter(r=>r.x1>=cx(i)-C*.58&&r.x0<=cx(i)+C*.58&&r.y1>=cy(i)-C*.58&&r.y0<=cy(i)+C*.58));
 const mirror=[[],[]];
 for(const w of walls){
  const a=w.axis;
  for(const side of [-1,1]){
   const coord=(a===0?(side===1?w.x1:w.x0):(side===1?w.y1:w.y0))+S*side;
   if(coord<=0||coord>=(a===0?W:H))continue;
   mirror[a].push({coord,side,lo:(a===0?w.y0:w.x0)-S,hi:(a===0?w.y1:w.x1)+S})
  }
 }
 const spawn=[];
 for(let it=0;it<120;it++){
  const a=COL*(1+(rng()*(ROW-2)|0))+(rng()*3|0);
  const b=COL*(1+(rng()*(ROW-2)|0))+(COL-1-(rng()*3|0));
  const distance=dist[a*N+b];
  if(it<119&&(distance<9||distance>17||links[a].length<2||links[b].length<2||cy(a)===cy(b)))continue;
  spawn.push(a,b);break
 }
 return {seed,kind,walls,padded,bodyBoxes,localBoxes,dist,links,mirror,spawn};
}
// Cast from free space against axis-aligned Minkowski-expanded walls.
// When a contact is exactly a corner we reverse both components at once.
function cast(boxes,x,y,dx,dy,len,out){
 let d=len,nx=0,ny=0;
 const ix=Math.abs(dx)<1e-10?0:1/dx, iy=Math.abs(dy)<1e-10?0:1/dy;
 for(let i=0;i<boxes.length;i++){
  const w=boxes[i];
  if(ix){
   const t=((dx>0?w.x0:w.x1)-x)*ix;
   if(t>=-EPS&&t<=d+EPS){const p=y+t*dy;if(p>=w.y0-EPS&&p<=w.y1+EPS){
    if(t<d-EPS){d=t;ny=0}nx=1
   }}
  }
  if(iy){
   const t=((dy>0?w.y0:w.y1)-y)*iy;
   if(t>=-EPS&&t<=d+EPS){const p=x+t*dx;if(p>=w.x0-EPS&&p<=w.x1+EPS){
    if(t<d-EPS){d=t;nx=0}ny=1
   }}
  }
 }
 out.t=Math.max(d,0);out.fx=nx;out.fy=ny;return out;
}
function visible(boxes,x,y,X,Y){const out=cast(boxes,x,y,X-x,Y-y,1,{});return !out.fx&&!out.fy}
function trace(board,x,y,angle,seconds=LIFE,limit=BOUNCE){
 let dx=Math.cos(angle),dy=Math.sin(angle),start=0;
 const out={},legs=[];
 for(let bounce=0;bounce<=limit&&start<seconds-EPS;bounce++){
  const range=(seconds-start)*SPEED;
  cast(board.padded,x,y,dx,dy,range,out);
  const X=x+dx*out.t, Y=y+dy*out.t, end=start+out.t/SPEED;
  legs.push({x,y,X,Y,vx:dx*SPEED,vy:dy*SPEED,start,end,bounce,axis:out.fx+2*out.fy});
  if(!out.fx&&!out.fy)break;
  if(out.fx)dx=-dx;if(out.fy)dy=-dy;
  x=X+dx*.00002;y=Y+dy*.00002;start=end;
 }
 return legs
}
function position(leg,t){return {x:leg.x+(t-leg.start)*leg.vx,y:leg.y+(t-leg.start)*leg.vy}}
function tank(start,side){
 return {side,x:cx(start),y:cy(start),vx:0,vy:0,angle:side?Math.PI:0,body:side?Math.PI:0,
  cooldown:0,shots:0,distance:0,alive:true}
}
function create(seed,kind){
 const board=typeof seed==='object'?seed:map(seed,kind);
 return {board,units:board.spawn.map(tank),tick:0,winner:-1,ended:false,bullets:[],events:[],kills:[],serial:0}
}
function move(board,o,vx,vy,dt){
 // Clamp each axis to the leading face so tanks slide along a wall.
 const ox=o.x,oy=o.y,blocks=board.localBoxes[cell(ox,oy)];
 let x=ox+vx*dt,y=oy+vy*dt;
 for(let j=0;j<blocks.length;j++){
  const w=blocks[j]; if(oy<=w.y0+EPS||oy>=w.y1-EPS)continue;
  if(ox<=w.x0+EPS&&x>w.x0)x=w.x0;
  if(ox>=w.x1-EPS&&x<w.x1)x=w.x1
 }
 for(let j=0;j<blocks.length;j++){
  const w=blocks[j]; if(x<=w.x0+EPS||x>=w.x1-EPS)continue;
  if(oy<=w.y0+EPS&&y>w.y0)y=w.y0;
  if(oy>=w.y1-EPS&&y<w.y1)y=w.y1
 }
 o.x=x;o.y=y;
}
function fire(g,p){
 const path=trace(g.board,p.x,p.y,p.angle);
 path[0].angle=p.angle;
 const b={id:g.serial++,owner:p.side,x:p.x,y:p.y,a:0,i:0,path};
 g.bullets.push(b);p.cooldown=CD;p.shots++;
 g.events.push({type:'shot',side:p.side,x:p.x,y:p.y,angle:p.angle,id:b.id});return b;
}
// First entry time into the hit circle in relative coordinates, including grazing contacts.
function impact(x,y,vx,vy,span){
 const c=x*x+y*y-HIT*HIT;
 if(c<=0)return 0;
 const a=vx*vx+vy*vy,b=x*vx+y*vy;
 if(b>=0||a<1e-9)return Infinity;
 const disc=b*b-a*c;if(disc<0)return Infinity;
 const t=(-b-Math.sqrt(disc))/a;
 return t<=span+EPS?t:Infinity
}
const idle=Object.freeze({dx:0,dy:0,aim:null,fire:false});
function step(g,left=idle,right=idle){
 if(g.ended)return g;
 const units=g.units;
 g.events.length=0;
 for(let i=0;i<2;i++){
  const p=units[i],a=(i===0?left:right)||idle;
  const dx=Number.isFinite(a.dx)?clamp(a.dx,-1,1):0,dy=Number.isFinite(a.dy)?clamp(a.dy,-1,1):0;
  const m=V/Math.max(1,Math.sqrt(dx*dx+dy*dy));
  p.ox=p.x;p.oy=p.y;
  let da=Number.isFinite(a.aim)?wrap(a.aim-p.angle):0;
  p.angle=wrap(p.angle+clamp(da,-TURN*DT,TURN*DT));
  if(p.cooldown>0)p.cooldown--;
  if(a.fire&&p.cooldown===0&&Math.abs(da)<=TURN*DT+.00001){
   let n=0;for(let j=0;j<g.bullets.length;j++)if(g.bullets[j].owner===i)n++;
   if(n<CAP)fire(g,p)
  }
  move(g.board,p,dx*m,dy*m,DT);
 }
 const a=units[0],b=units[1],sx=b.x-a.x,sy=b.y-a.y,d=sx*sx+sy*sy;
 if(d<(2*R)**2){
  // Equal contact response. A stationary opponent cannot be pushed into a wall.
  const dd=Math.max(Math.sqrt(d),1e-6),nx=sx/dd,ny=sy/dd;
  const e=(2*R-dd)/2+.000001;
  move(g.board,a,-nx,-ny,e);move(g.board,b,nx,ny,e);
  if((a.x-b.x)**2+(a.y-b.y)**2<(2*R-.0001)**2){for(const p of units){p.x=p.ox;p.y=p.oy}}
 }
 for(const p of units){
  p.vx=(p.x-p.ox)*HZ;p.vy=(p.y-p.oy)*HZ;
  p.distance+=Math.sqrt(p.vx*p.vx+p.vy*p.vy)*DT;
  if(p.vx*p.vx+p.vy*p.vy>1)p.body=wrap(p.body+clamp(wrap(Math.atan2(p.vy,p.vx)-p.body),-.22,.22))
 }
 let write=0,earliest=Infinity;
 for(const bullet of g.bullets){
  const n=bullet.a+DT;let t=bullet.a,live=true;
  while(live&&t<n-1e-10){
   const l=bullet.path[bullet.i],end=Math.min(n,l.end);
   const x=l.x+l.vx*(t-l.start),y=l.y+l.vy*(t-l.start),off=t-bullet.a;
   let when=Infinity,victim=-1;
   for(let k=0;k<2;k++){
    if(bullet.i===0&&bullet.owner===k)continue;
    const p=units[k],h=impact(x-p.ox-p.vx*off,y-p.oy-p.vy*off,l.vx-p.vx,l.vy-p.vy,end-t);
    if(h<when){when=h;victim=k}
   }
   if(victim>=0){
    const at=off+when;
    if(at<earliest-1e-7){earliest=at;g.kills.length=0}
    if(at<=earliest+1e-7)g.kills.push({victim,owner:bullet.owner,bounces:bullet.i,x:x+l.vx*when,y:y+l.vy*when,tick:g.tick,id:bullet.id});
    live=false;break
   }
   t=end;bullet.x=x+l.vx*(end-bullet.a-off);bullet.y=y+l.vy*(end-bullet.a-off);
   if(end>=l.end-1e-9){
    bullet.i++;
    if(bullet.i>=bullet.path.length){live=false;break}
    g.events.push({type:'bounce',x:l.X,y:l.Y,side:bullet.owner,id:bullet.id})
   }
  }
  bullet.a=n;if(live)g.bullets[write++]=bullet
 }
 g.bullets.length=write;g.tick++;
 if(g.kills.length){
  for(const k of g.kills)units[k.victim].alive=false;
  g.ended=true;g.winner=a.alive?0:b.alive?1:2
 }else if(g.tick>=LIMIT){g.ended=true;g.winner=2}
 return g
}
return {COL,ROW,C,W,H,R,S,HZ,DT,STEP,V,TURN,SPEED,LIFE,CAP,BOUNCE,CD,LIMIT,TAU,HIT,HALF,
 rand,clamp,wrap,cell,cx,cy,rect,expand,map,cast,trace,visible,create,position,move,step,impact,idle};
});

;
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

;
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

;
/* Tactical governor. This module has no access to the other player's controls.
   It looks for a near-range shot and evaluates a hypothetical return shot. */
(function(root,f){if(typeof module==='object')module.exports=f(require('./arena'),require('./pilot'));else root.Expert=f(root.Arena,root.Pilot)})(globalThis,(A,P)=>{
'use strict';
const {TURN,DT,V,HIT,CAP,SPEED,wrap,clamp,visible,trace}=A,rate=TURN*DT;
function create(policy,seed){
 const base=P.create(policy,seed),brain=base.brain,cfg=policy.strategy;
 const nudge=cfg.nudge??.068,trigger=cfg.trigger??144,guard=cfg.guard??159,late=cfg.late??0;
 const fmod=typeof module==='object'?require('./forecast'):globalThis.Forecast;
 const predict=cfg.mix?fmod.make(policy.network||(typeof module==='object'?require('../reports/movement.json'):globalThis.RicoNet)):null;
 const {cos,sin,abs,atan2}=Math;
 function think(g,side){
  const act=base.think(g,side),p=g.units[side],e=g.units[1-side];
  const h=e.x-p.x,v=e.y-p.y,d=Math.hypot(h,v),theta=atan2(v,h);
  const {aim,move,way}=brain.last;
  let updated=false,guess=null;
  if(aim.sight&&d<trigger&&brain.active<CAP){
   const lead=Math.min(nudge,d/SPEED*.84);
   let vx=e.vx,vy=e.vy;
   if(predict&&p.cooldown<=A.STEP+1){
    const y=predict(g,side),mix=cfg.mix;
    vx=vx*(1-mix)+mix*y.vx;vy=vy*(1-mix)+mix*y.vy;
    brain.last.prediction={vx,vy};
   }
   const q=P.future(g.board,e,vx,vy,lead);
   const potential=atan2(q.y-p.y,q.x-p.x);
   if(visible(g.board.padded,p.x,p.y,q.x,q.y)){
    const off=wrap(potential-p.angle);
    let bend=clamp(off,-rate,rate);
    const distance=Math.hypot(q.y-p.y,q.x-p.x);
    const clear=Math.abs(off)-rate < Math.asin(Math.min(.9,HIT*(cfg.edge??.77)/distance));
    act.aim=potential;
    const now=p.cooldown<=1;
    if(now&&clear){
     const actual=p.angle+bend;
     const r=A.cast(g.board.padded,p.x,p.y,cos(actual),sin(actual),distance,{});
     if(r.t>=distance-HIT*.58){
      act.aim=actual;act.fire=true;updated=true;
     }else act.fire=false
    }else act.fire=false
   }
  }
  if(late&&act.fire&&d>trigger*.82&&d<trigger+92&&aim.sight&&(e.vx*h+e.vy*v)/d<-82&&e.cooldown>7&&p.cooldown<=1){
   act.fire=false;updated=true;
  }
  if(guard&&d<guard&&aim.sight&&e.cooldown<=1&&g.bullets.filter(b=>b.owner===e.side).length<CAP){
   const target=atan2(p.y-e.y+p.vy*.06,p.x-e.x+p.vx*.06);
   const delta=wrap(target-e.angle);
   if(abs(delta)<rate+Math.asin(Math.min(.99,1.5*HIT/d))){
    const heading=e.angle+clamp(delta,-rate,rate);
    guess={x:e.x,y:e.y,owner:e.side,a:0,i:0,path:trace(g.board,e.x,e.y,heading,Math.min(.68,d/SPEED+.21),1)};
   }
  }
  if(updated||guess){
   const shot=act.fire?{x:p.x,y:p.y,owner:side,a:0,i:0,path:trace(g.board,p.x,p.y,act.aim)}:null;
   const view=guess?{board:g.board,bullets:g.bullets.concat(guess)}:g;
   let mv=P.dodge(view,p,e,brain,d,way,aim,shot);
   if(guess&&mv.hit<.47&&move.hit>mv.hit){
    const actual=P.dodge(g,p,e,brain,d,way,aim,shot);
    if(actual.hit<.48||mv.hit<.15)mv=actual
   }
   if(shot&&mv.hit<=.41&&mv.hit<d/SPEED){
    const safer=P.dodge(view,p,e,brain,d,way,aim,null);
    if(safer.hit>mv.hit+.04){act.fire=false;mv=safer}
   }
   act.dx=brain.mvx=mv.dx;act.dy=brain.mvy=mv.dy;
   brain.last.move=mv;brain.last.forecast=!!guess;
  }
  brain.last.aim.aim=act.aim;brain.last.aim.shoot=act.fire;
  return act
 }
 return {think,brain}
}
return {create};
});

;
(function(root,f){if(typeof module==='object')module.exports=f(require('./arena'),require('./pilot'));else root.Duel=f(root.Arena,root.Pilot)})(globalThis,(A,P)=>{
'use strict';
function baseline(style,seed){
 const rand=A.rand(seed);let sign=rand()<.5?1:-1,next=0;
 return {think(g,side){
   const p=g.units[side],e=g.units[1-side],x=e.x-p.x,y=e.y-p.y;
   const d=Math.hypot(x,y),nav=P.way(g.board,p,e);
   const aim=Math.atan2(y,x),LOS=A.visible(g.board.padded,p.x,p.y,e.x,e.y);
   if(g.tick>=next){sign=rand()<.5?1:-1;next=g.tick+Math.floor((.43+.57*rand())*60)}
   let dx=nav.x-p.x,dy=nav.y-p.y,v=Math.hypot(dx,dy)||.01;
   dx/=v;dy/=v;let target=aim;
   if(LOS){
    const push=d>220?.94:d<102?-.65:.22;
    dx=push*x/d-sign*y/d;dy=push*y/d+sign*x/d;
    if(style!=='rover'){
     const k=P.future(g.board,e,e.vx,e.vy,Math.min(.67,d/A.SPEED));
     if(A.visible(g.board.padded,p.x,p.y,k.x,k.y))target=Math.atan2(k.y-p.y,k.x-p.x)
    }
   }
   return {dx,dy,aim:target,fire:LOS&&d<430}
 }}
}
function bot(policy,seed){
 if(typeof policy==='function')return {think:policy};
 if(policy==='rover'||policy==='chaser')return baseline(policy,seed);
 if(policy==='direct')return P.create({easy:true,double:false,precise:false},seed);
 if(policy==='base')return P.create({},seed);
 if(policy&&policy.strategy)return (typeof module==='object'?require('./expert'):globalThis.Expert).create(policy,seed);
 return P.create(policy,seed)
}
function key(seed,side){return (Math.imul((seed+19)|0,0x27d4eb2d)^(side?0x8fe19ba7:0x1f31d62e))>>>0}
function init(seed,left,right){
 const g=A.create(seed);return {g,bots:[bot(left,key(g.board.seed,0)),bot(right,key(g.board.seed,1))],actions:[A.idle,A.idle]}
}
function tick(s){
 const g=s.g;if(g.ended)return;
 if(g.tick%A.STEP===0){s.actions[0]=s.bots[0].think(g,0);s.actions[1]=s.bots[1].think(g,1)}
 A.step(g,s.actions[0],s.actions[1])
}
function result(g){
 const death=g.kills[0];
 return {seed:g.board.seed,kind:g.board.kind,winner:g.winner,ticks:g.tick,shots:g.units.map(v=>v.shots),moved:g.units.map(v=>Math.round(v.distance)),
  bank:death?death.bounces:-1,self:!!(death&&death.victim===death.owner),kills:g.kills.length}
}
function play(board,left,right,cb){
 const s=init(board,left,right);
 if(cb)cb(s.g);
 while(!s.g.ended){tick(s);if(cb)cb(s.g)}
 return result(s.g)
}
function stats(){
 return {wins:0,losses:0,draws:0,bankWins:0,directWins:0,mySuicides:0,otherSuicides:0,shots:0,enemyShots:0,ticks:0,stalled:0};
}
function add(s,r,i){
 if(r.winner===2){s.draws++;if(r.shots[0]+r.shots[1]===0)s.stalled++}
 else if(r.winner===i){s.wins++;if(r.self)s.otherSuicides++;else if(r.bank)s.bankWins++;else s.directWins++}
 else{s.losses++;if(r.self)s.mySuicides++}
 s.shots+=r.shots[i];s.enemyShots+=r.shots[1-i];s.ticks+=r.ticks;
 return s
}
function score(s){return(s.wins+.5*s.draws)/(s.wins+s.losses+s.draws||1)}
function pairs(left,right,seeds,cb){
 const s=stats();
 for(const seed of seeds){
 const board=typeof seed==='object'?seed:A.map(seed);
 for(let i=0;i<2;i++){
  const r=i?play(board,right,left):play(board,left,right);add(s,r,i);if(cb)cb(r,i)
 }}
 return s
}
return {key,init,bot,tick,result,play,pairs,stats,add,score}
});

;
/* Public, plain-data duel interface: no keyboard capture, private state or network. */
(function(root){
'use strict';
function library(A,P,D,profiles){
 const rules=Object.freeze({width:A.W,height:A.H,cell:A.C,tickRate:A.HZ,decisionTicks:A.STEP,roundTicks:A.LIMIT,
  tankRadius:A.R,speed:A.V,turnRate:A.TURN,bulletRadius:A.S,bulletSpeed:A.SPEED,bulletLife:A.LIFE,
  bounces:A.BOUNCE,maxLive:A.CAP,reloadTicks:A.CD});
 function inspect(g,side){
  return {rules:{...rules},seed:g.board.seed,kind:g.board.kind,tick:g.tick,side,
   walls:g.board.walls.map(w=>({x0:w.x0,y0:w.y0,x1:w.x1,y1:w.y1})),
   units:g.units.map(({x,y,vx,vy,angle,cooldown,alive,shots,side,body})=>({x,y,vx,vy,angle,cooldown,alive,shots,side,body})),
   bullets:g.bullets.map(b=>{let first=b.path[0],l=b.path[b.i];return {
    id:b.id,owner:b.owner,x:b.x,y:b.y,vx:l.vx,vy:l.vy,age:b.a,bounces:b.i,
    startX:first.x,startY:first.y,angle:first.angle??Math.atan2(first.vy,first.vx)
   }})
  }
 }
 function fromView(o,mem){
  if(!mem.board||mem.board.seed!==o.seed||mem.board.kind!==o.kind)mem.board=A.map(o.seed,o.kind);
  const bullets=o.bullets.map(b=>{
    const state=mem[b.id];
    const path=state&&state[0]===b.startX&&state[1]===b.startY&&state[2]===b.angle?state[3]:A.trace(mem.board,b.startX,b.startY,b.angle);
    mem[b.id]=[b.startX,b.startY,b.angle,path];
    return {id:b.id,owner:b.owner,x:b.x,y:b.y,i:b.bounces,path,a:b.age}
  });
  return {board:mem.board,units:o.units,tick:o.tick,bullets}
 }
 function policy(x){
  if(!x)x='rico';
  if(typeof x==='string'){
   if(!Object.prototype.hasOwnProperty.call(profiles,x))throw Error('Unknown profile '+x);
   return profiles[x]
  }
  const genes=x.genes||x;
  if(!Array.isArray(genes)||genes.length!==P.DIM||!genes.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=3))throw Error('Need 20 finite genes in [-3,3]');
  const result={genes:genes.slice()};
  if(x.strategy){
   const lim={trigger:[0,460],guard:[0,470],nudge:[0,.4],mix:[0,1.5],edge:[.1,1],late:[0,1]};result.strategy={};
   for(const [key,[a,b]] of Object.entries(lim))if(x.strategy[key]!=null){
    const v=x.strategy[key];if(!Number.isFinite(v)||v<a||v>b)throw Error('Bad '+key);
    result.strategy[key]=v
   }
  }
  return result
 }
 function createBot(profile='rico'){
   const pol=policy(profile);let mem={},agent,last=-1,previousSide,seed,kind;
   return {act(view){
    if(!agent||view.tick<=last||view.seed!==seed||view.kind!==kind||view.side!==previousSide){
      seed=view.seed;kind=view.kind;previousSide=view.side;agent=D.bot(pol,D.key(seed,view.side));mem={}
    }
    last=view.tick;
    return agent.think(fromView(view,mem),view.side)
   }}
 }
 function run(seed,left='rico',right='base',log=false){
  const g=A.create(seed);
  const entrants=[left,right].map((choice,side)=>{
   if(typeof choice==='function' || (choice&&typeof choice.act==='function')){
    const bot=typeof choice==='function'?choice({side,seed,rules:{...rules}}):choice;
    if(!bot||typeof bot.act!=='function')throw TypeError('Provide a factory returning {act(view)}');
    return {think:(g,s)=>{const a=bot.act(inspect(g,s));if(!a)return A.idle;
       return {dx:Number.isFinite(a.dx)?a.dx:0,dy:Number.isFinite(a.dy)?a.dy:0,aim:Number.isFinite(a.aim)?A.wrap(a.aim):null,fire:a.fire===true}
     }}
   }
   return D.bot(policy(choice),D.key(g.board.seed,side))
  });
  const commands=[];
  while(!g.ended){
   const a=entrants[0].think(g,0),b=entrants[1].think(g,1);
   if(log)commands.push([a,b]);
   for(let n=0;n<A.STEP&&!g.ended;n++)A.step(g,a,b)
  }
  const outcome=D.result(g);if(log)outcome.commands=commands;return outcome
 }
 function compete(p,q,options={}){
   const n=options.maps??16,start=options.seed??20261227;
   if(!Number.isSafeInteger(n)||n<1||n>100000||!Number.isSafeInteger(start)||start<0||start+n>2**32)throw Error('Invalid map range');
   let s=D.stats();
   for(let i=start;i<start+n;i++){
     const left=run(i,p,q),right=run(i,q,p);
     D.add(s,left,0);D.add(s,right,1);
     if(options.onPair)options.onPair({left,right})
   }
   return {...s,maps:n,firstSeed:start,games:2*n,winRate:s.wins/(2*n),points:D.score(s)}
 }
 return {createBot,profiles:Object.keys(profiles),inspect,run,compete,rules,policy}
}
if(typeof module==='object')module.exports=library;else root.RicoLibrary=library
})(globalThis);

;globalThis.RicoNet={"width":64,"hidden":32,"W1":[-0.1246956,0.1572628,0.07872706,0.006180616,0.1382217,0.1677992,0.1564743,0.4923454,-0.09467925,0.4561947,-0.1718111,0.2034655,-0.04227003,-0.6473278,-0.11306,-0.1661599,-0.1121629,-0.02097082,0.3458371,0.2918725,-0.1232776,-0.07784779,-0.07418546,0.0304177,-0.02542492,-0.2145243,-0.007781574,-0.1766811,-0.0646599,0.07162769,0.08997471,0.2896488,-0.199274,-0.0879896,-0.1217039,0.3045422,-0.2756394,0.2753799,0.1290887,0.09598877,-0.1557388,0.219574,0.4484885,0.4577202,0.05990146,-0.2820252,-0.1498712,-0.1696135,0.06023605,0.08406491,-0.3361643,-0.3252722,2.524282e-26,1.760138e-08,-1.400598e-30,-2.915759e-22,-1.758845e-21,8.962718e-35,8.808908e-18,-3.546238e-40,-2.764318e-20,-2.542432e-40,-8.725465e-41,3.229028e-27,-7.189679e-21,1.166686e-28,1.551014e-22,-1.310402e-25,-7.992651e-24,-2.108654e-25,-1.230556e-25,1.649717e-23,4.360013e-25,-1.709055e-23,5.849532e-20,1.183044e-20,-3.042692e-22,3.809094e-21,-2.393066e-21,1.60497e-20,-1.523675e-30,-1.034196e-29,9.765582e-27,-7.781769e-25,-1.277348e-28,5.193105e-35,2.585508e-40,-7.529388e-37,-2.432309e-25,-1.074322e-21,4.679438e-21,-1.871006e-24,-2.824191e-29,-3.214506e-29,5.4347e-23,1.656603e-22,-1.830554e-25,1.693768e-29,-1.139984e-36,-1.732217e-28,-6.550909e-22,4.340208e-18,-1.233967e-17,-1.197014e-21,-0.2376594,-0.0119532,-0.1839844,0.0700004,0.2842937,-0.004667658,0.192907,-0.2501321,-0.1375867,-0.4193544,0.3895473,0.2914989,0.002152973,0.05612098,0.04567626,-0.0603153,-0.08597238,0.2119681,0.02955044,-0.1363691,-0.04252782,0.05199714,-0.06360981,0.03616724,0.06156142,-0.1127477,-0.06713685,-0.08619086,-0.5431706,-0.5088648,-0.3676274,-0.24105,-0.1545623,-0.1408541,-0.1648107,-0.06571788,-0.1591653,-0.226985,-0.3277352,-0.4377337,-0.1731102,-0.1270768,0.1653099,0.1337704,0.01140424,-0.0608876,0.2114633,0.09040603,-0.07771227,-0.02774698,-0.02292066,0.03574281,-0.09190509,0.1645499,-0.01059209,-0.003965206,-0.07819796,0.2437632,-0.356178,0.01676605,0.7979932,0.27557,-0.6828275,-0.113084,-0.07939417,-0.138103,-0.007296388,-0.009156897,-0.01777779,-0.233983,0.1734981,-0.1765587,-0.2539763,0.4514854,0.1001753,-0.3800844,0.0655422,0.2617909,-0.2285264,0.1958754,-0.01343266,-0.113766,-0.04455782,-0.124604,-0.01825103,0.1764923,-0.02844821,0.3231602,-0.07107323,0.1059667,-0.1177851,-0.1537727,-0.1641261,0.09647039,0.08821798,0.03855706,-0.1378674,0.04223299,0.1403664,0.2989839,-0.1699221,-0.04002304,0.06587417,0.1420715,0.03450241,0.3003023,-0.05645199,-0.059646,0.1518553,-0.1756894,-0.3869776,0.07065554,-0.2412817,-0.4264138,0.4257382,-0.01863479,-0.5549998,-0.03385922,0.03636587,0.07113893,0.2497682,-0.04268802,-0.2345621,0.1443123,0.01603443,0.1650875,0.5306864,-0.3643879,-0.03635268,-0.03702524,-0.04711234,-0.05959577,0.1940297,0.1533607,0.1247525,0.2221886,-0.1684046,-0.02410584,-0.4563043,-0.1922904,-0.1114005,0.1038643,-0.02836298,0.04740916,0.01368756,-0.2431935,-0.04101407,0.03044809,0.1554634,-0.02040308,0.117917,0.2384342,0.1247972,-0.1012876,0.2683657,0.2969212,-1.099977e-40,1.267264e-40,-2.509151e-40,-1.595262e-31,-2.498725e-40,3.838185e-40,-8.526373e-37,-1.581477e-40,-3.633696e-33,-2.720285e-40,3.945356e-40,-1.704343e-40,7.25646e-32,1.056762e-36,1.007492e-40,7.330332e-41,-1.376594e-40,-3.563544e-40,2.555632e-40,-1.764753e-40,3.216148e-40,-8.498771e-38,-3.814769e-40,2.222599e-41,-2.389522e-40,-3.028273e-39,-3.147411e-35,1.386459e-40,1.985677e-30,-6.058508e-31,1.943576e-31,8.636155e-33,-3.24722e-33,4.815467e-33,4.199278e-32,-8.792756e-31,2.043641e-29,-1.336307e-29,1.303957e-30,-2.710025e-30,-1.09181e-34,2.361653e-36,4.579316e-35,-1.20104e-35,-6.913999e-36,-1.946376e-40,-6.75538e-41,-1.539277e-39,-1.436497e-35,-2.178055e-33,-4.199541e-32,-9.491343e-33,-0.2120793,0.005006487,-0.01441141,-0.0119417,0.327159,-0.2301536,0.09990384,-0.04390589,0.001133911,-0.2225938,0.09619339,-0.04349565,-0.07009664,-0.04178813,-0.01714139,-0.06690554,0.04713284,-0.3369114,-0.5996148,-0.5051495,-0.4323257,0.2077633,0.6279225,-0.09267654,0.04600707,0.4476346,-0.365645,0.2711407,-0.3102659,0.1736107,0.05638884,-0.1571608,0.320558,0.05654314,-0.08054824,0.04117604,-0.3615322,0.3081543,-0.1444167,0.09948521,0.2707798,-0.04443832,-0.0444416,0.06648211,0.02654172,-0.1232791,-0.1762852,-0.04381968,0.2252905,-0.05099062,-0.07167074,-0.06357539,-1.441165e-40,-2.336007e-40,-6.353487e-42,-1.159322e-40,-5.206104e-41,3.605513e-40,1.163512e-40,8.455295e-41,-3.267744e-40,1.01489e-40,-2.920572e-40,1.402518e-40,3.631101e-40,1.388967e-40,-1.976041e-40,7.54403e-41,1.016852e-40,5.936881e-41,3.130361e-40,-3.217199e-40,-3.388298e-40,-1.400822e-40,-3.009583e-40,-1.863657e-40,-4.060304e-40,2.22494e-40,-2.229788e-40,2.646983e-40,-3.972849e-40,3.650368e-40,4.097635e-40,-1.403092e-40,-1.322588e-40,1.550453e-40,-9.127638e-41,1.842511e-40,-3.400293e-40,3.618629e-40,3.829356e-40,-3.864767e-40,1.680465e-40,-2.143272e-40,-1.946067e-40,-1.489538e-40,3.015132e-40,-3.354765e-40,-1.115616e-40,-3.584592e-40,1.463922e-40,3.388382e-40,7.604286e-41,-7.067729e-41,0.336269,-0.002003303,-0.01945533,0.02909018,-0.09282228,0.02726036,0.007710573,-0.1605681,-0.01554783,0.474154,0.05680785,0.03568938,0.03820454,0.004945254,-0.02039149,-0.005439978,0.3933607,0.4215767,-0.1335285,-0.2061445,0.2441213,0.2331483,0.466443,-0.8855447,-0.6122329,-0.3671388,-0.584056,-0.611997,-0.3001685,0.004494004,0.02800028,-0.1945729,0.08242942,0.0774869,0.06810962,-0.1646046,0.2390999,0.1453925,0.1484314,0.04105527,0.003307125,0.1341454,0.003565573,0.1126879,-0.01732232,0.16867,-0.2823358,-0.2147338,0.2886744,0.08288459,0.05274833,-0.02505535,-0.05381148,-0.3342818,0.06351208,-0.02141907,0.01816763,-0.1908062,0.0921974,-0.1566168,-0.2033364,-0.01227537,0.3541837,-0.02407505,0.07929403,0.2422875,0.00510205,-0.03737137,0.4112754,-0.240572,-0.05563806,-0.5331697,-0.2315821,-0.2401983,-0.07538996,0.2241551,0.08998435,-0.04841705,0.05612613,0.3083536,0.2305364,0.1740726,-0.1566997,-0.0761262,-0.1149245,-0.07584758,0.2400557,-0.1653088,-0.05168958,0.1914013,0.03100222,0.04492905,0.2936088,0.1019766,-0.3265751,0.04953469,0.06564139,0.1252352,-0.04845078,-0.05877879,0.1715916,-0.1088807,-0.03332248,0.1175701,0.2562447,0.2162865,-0.05338655,-0.2182616,-0.3658751,0.4089949,0.05593074,0.1134852,0.09059958,0.6270785,-0.1712291,-0.2663964,0.135931,-0.2984155,0.0973421,0.09659202,0.1772434,-0.08251495,-0.198748,-0.3768851,-0.2788227,-0.4254816,-0.04827466,0.02484453,-0.06691577,0.3343719,0.2903197,0.04774923,-0.04368581,0.1050729,0.08251717,0.00273221,0.1191545,0.1581663,0.04730595,-0.08632012,-0.176822,-0.003473922,-0.01599798,0.1706406,-0.2492038,-0.1326406,-0.1029997,-0.008822134,-0.1048033,-0.3666168,-0.1962281,-0.2833335,-0.1289644,-0.04779226,0.1088067,0.02692762,-0.1615748,-0.1510986,0.01776747,0.08040666,0.09546554,-0.1422973,-0.1985962,-0.3187464,0.1467837,-0.1981048,-0.4404277,0.2982787,0.07374071,0.2653953,0.006100195,-0.0215944,0.1817997,-0.02944606,0.1338015,0.1033359,0.2422311,0.2609803,-0.7057791,-0.08125475,-0.1459478,-0.3281832,0.3832521,0.08414532,-0.04168535,-0.3108257,-0.03522854,0.04676089,-0.1025622,-0.05320459,0.07493514,0.1714752,0.08244741,0.1774191,0.2051944,-0.3344923,-0.06432278,-0.187092,-0.06113274,-0.05133288,-0.08623122,0.07223541,0.0386522,0.08089431,-0.1024066,0.2984781,0.1324097,0.1428365,-0.4257602,0.2669402,0.007509417,0.04945826,0.2389297,-0.06452689,0.03705828,0.2877848,-0.3055328,0.6868961,0.01697257,-0.04556188,0.1890134,-0.06304315,-0.1400498,0.2992325,-0.01689893,0.02408514,-0.05313703,0.06702124,-0.4190499,-0.2546271,-0.1083231,-0.1814154,0.0002358795,0.01636825,0.145281,0.1034394,-0.04933893,-0.07438813,-0.2307772,0.1188257,-0.1261463,-0.07691573,-0.119804,0.1180426,0.1171665,-0.02764747,0.3656782,-0.3410622,0.2177979,-0.04567017,-0.2794429,-0.1177977,-0.1440696,-0.3419613,-0.1424761,0.179556,0.05458055,0.04217964,-0.02068335,0.08051921,0.04576886,-0.0664367,-0.003236107,0.1333145,-0.02348467,-0.1142155,-0.146616,0.5598025,-0.2791939,-0.01182686,0.5230656,0.03168187,-0.2736949,-0.008561103,-0.167179,-0.03822051,-0.1306475,0.0446968,-0.1241383,-0.4250696,-0.04569149,0.1380687,-0.1535937,-0.05666016,-0.229906,-0.05665745,0.1729391,0.2436684,0.1196403,0.03705376,0.1487387,0.3154971,0.07617379,-0.05239995,-0.1467729,-0.03716185,0.03341106,0.2133137,0.2353567,0.1748639,-0.1378308,-0.2428139,-0.368453,-0.3395447,-0.238096,-0.1142866,-0.04407514,-0.1119148,-0.1258623,0.1972975,0.3689475,0.2477344,0.03348685,0.3575953,-0.03063769,-0.1710496,0.08569964,-0.08377336,-0.07275347,0.6023838,-0.07640119,0.2667518,-0.3069846,0.1364229,-0.04108305,0.114491,0.3951164,-0.09355486,0.03102064,-0.1642384,-0.1373588,-0.1444626,0.3573473,0.350969,-0.1711773,0.09261552,-0.0148919,0.2046166,0.6786585,-0.272058,0.1531711,0.1960112,-0.06192062,0.02613794,0.1760432,-0.1700429,-0.04457272,-0.2468045,0.04503393,-0.195229,0.020364,-0.1355393,0.1098179,0.021965,-0.3255613,-0.08753008,0.1375404,0.1396853,-0.1605067,-0.0810869,-0.1408601,-0.1383506,-0.3138357,-0.2458517,0.2116302,-0.4252918,0.06404395,0.006751524,0.08438171,0.3874769,0.1232483,0.01733712,-0.01785251,0.3040937,0.2320105,0.3476703,0.03838772,0.03441933,0.1349488,0.01680598,-0.03833252,0.04490864,-0.3724183,-0.04081709,-0.1162034,-0.09304857,0.399245,-0.3311258,-0.01850805,0.2578394,0.3488888,0.1524897,0.06153736,0.04876755,0.1271814,0.2001548,0.1587364,-0.4017741,0.1629466,-0.2525643,0.06078278,0.09802716,0.1579798,-0.1056867,0.07111717,-0.171328,-0.2389461,-0.2190941,-0.1677914,-0.1105666,-0.3269904,-0.2093595,-0.07285009,-0.1216808,0.03934034,0.01472512,-0.2249417,0.005479916,-0.1077839,-0.02395918,0.254569,0.02482062,0.04001128,0.06553977,-0.1063412,-0.05764207,0.1833793,-0.04197679,0.1264786,-0.09365342,0.1041319,-0.08218406,-0.1148227,-0.07243077,-0.1515773,-0.1510639,-0.08708506,0.1754805,0.0955212,0.01522332,-0.07373933,-0.1368994,0.1439348,0.03760501,0.2856521,0.1225378,0.1037466,0.1670628,-0.02954645,-0.01675449,0.09627194,0.01237472,0.05110464,-0.1719688,0.08663541,0.3950693,-0.5159709,-0.4022334,-0.2141624,-0.2096743,-0.04130619,-0.08963117,0.1185339,0.1351152,-0.02069537,-0.453745,-0.5084496,-0.5134699,-0.2575792,0.08537608,-0.07015745,0.002947595,0.2562078,0.06347748,0.1820111,0.2517036,-0.1770299,-0.2750182,-0.1958411,0.1051037,0.01745698,-0.1120573,-0.005451723,0.09589711,-0.3552408,-0.6542158,-1.060888,-0.2969273,0.4460147,0.3816639,0.2494089,0.003800183,0.1832468,0.1959669,-0.3929673,-0.3122955,0.229342,0.03473325,-0.1492715,0.1890104,0.02318362,-0.08408583,-0.1118915,-0.3003601,0.1324684,-0.06197758,0.04033418,0.1050536,0.03354973,-0.06085151,0.0777914,-0.1117733,0.16883,-0.02678064,0.07842025,-0.07155169,0.04407725,0.1667121,0.003071702,-0.04997059,0.02919709,-0.09553026,0.03399832,0.04699689,-0.006113844,0.03003861,0.004137047,0.4283722,-0.06070168,0.1635424,-0.1017914,-0.02110873,-0.06645514,-0.1517781,0.03153302,0.005816223,-0.08822373,0.06551202,-0.1092028,0.05066548,-0.09637034,0.01079248,-0.1073387,-0.03297154,0.1659169,0.1241205,0.1381385,0.08001006,0.04672864,-0.3719859,-0.6569968,-0.4853093,-0.7013814,-0.7619587,-0.1842037,0.1475669,0.6382006,0.1558522,0.5730616,0.4042642,-0.08181112,-0.04949833,0.01125121,0.05394216,0.24802,0.1840858,0.03955785,-0.01675198,-0.08169544,0.2290801,-0.01396026,0.3422111,0.0529021,-0.09171893,-0.01336501,0.06289969,0.0002885995,0.3747074,0.1389371,-0.7439511,-0.05323208,0.4910186,-0.4812381,-0.1823365,0.2678962,-0.3712617,-0.06718368,-0.02733863,-0.03651352,-0.101563,0.04225229,0.2183837,0.2456702,0.04233796,0.03300793,-0.1487111,0.04628832,0.09546781,-0.001971342,0.04505157,-0.05979191,-0.3637801,-0.6175038,-0.4634728,-0.2324478,0.05082973,0.08085544,-0.0006224416,0.1589926,0.1785015,-0.08498919,0.3116233,-0.278895,0.2263468,-0.1332073,0.0008321863,0.07530259,-0.05524706,-0.1082714,-0.02018449,0.03082282,-0.1240565,0.02852518,0.3669722,0.1632027,0.0862042,0.2544012,0.0359888,0.05512691,-0.3644746,0.1918339,-0.6584862,-0.2994419,-0.1439053,0.02988683,0.02682672,0.1230553,0.4068859,-0.04272424,-0.0726961,0.2722913,-0.09369127,0.03725734,0.1092859,0.2391213,-0.1067169,0.4464069,0.05404103,0.07223711,0.1532892,-0.05965707,-0.3884565,-0.1518688,-0.09937871,0.2157877,0.2257976,-0.2246424,0.002503916,-0.2624198,0.1558445,0.3814628,0.04708285,0.208878,-0.1287522,-0.08164146,-0.04404067,0.1916165,-0.1423605,-0.4069882,-0.00621965,-0.2635209,0.0282929,-0.01447361,0.2827295,-0.2549524,0.1373042,-0.01501989,0.2990379,-0.07991473,-0.007506492,-0.05218225,0.2131046,0.04749191,0.6025937,0.2730408,0.07109635,-0.3468545,0.2049043,0.2150826,0.2305848,0.07309543,0.25397,0.2565707,-0.5854447,-0.437214,-0.2031327,-0.6834107,-0.2865669,0.2149517,0.309642,0.05708567,-0.3723542,-0.1530766,0.08734737,-0.1288859,-0.2245548,-0.2660956,-0.2659886,0.03748832,0.1321485,0.1214238,0.02119698,-0.0009513554,-0.2926001,0.04366065,0.002314212,0.1192672,0.2132591,-0.0516847,0.3205509,0.03715926,0.007876999,0.1999766,0.1160745,-0.08554568,0.09843669,0.004215793,0.03893357,0.04856639,0.2304073,-0.09630038,-0.1183597,-0.06414775,-0.2132639,-0.5873515,-1.213382,-0.03610441,-0.07407274,-0.1630882,0.129871,0.08408245,-0.791501,0.1147823,-0.08991538,0.04029058,0.2610337,-0.06351031,-0.03865451,0.03636328,0.08823418,-0.2713059,0.02993069,-0.1302435,-0.05962498,0.1216207,-0.08044254,-0.3734035,0.3332501,-0.1572465,-0.01527353,-0.01528819,-0.02144808,0.07690141,-0.1056425,-0.02621983,-0.01336169,-0.06938694,0.02177496,0.1704067,0.01426915,0.1100303,0.1936781,-0.1585973,0.08435324,0.2447355,0.1840901,0.1096373,-0.1651579,0.2318005,-0.1072697,-0.4142483,-0.1944414,0.09559637,0.0432146,-0.136157,-0.08272842,0.1435337,-0.2155737,0.4948747,0.2269085,-0.63096,0.1872509,-0.3492582,0.1398312,-0.05711302,-0.05544085,-0.07102609,0.1451717,0.1217912,0.2252355,-0.08416115,0.03454909,0.07322974,0.2777321,0.3629233,0.1113641,0.1702575,-0.1401478,-0.05311313,-0.06266042,-0.07214945,-0.09824219,-0.1522734,0.05706567,0.2341251,-0.09447481,0.2979822,0.05388521,-0.01397901,-0.2110738,-0.1615531,0.00913055,-0.1109237,-0.05577148,0.1259562,0.294308,-0.202192,0.06546228,0.2455069,-0.06703667,-0.2172866,0.0445032,-0.1990668,-0.03513436,-0.005193503,-0.06544289,0.003601216,-0.2353384,-0.1486566,-0.3988441,0.3435784,0.5313163,-0.03781949,-0.1894076,0.05726485,0.3451193,-0.2952237,-0.03551428,-0.01488614,-0.1214508,-0.2481758,-0.2642413,0.07130374,0.2599949,-0.0967196,-0.2909239,0.1353359,0.09896325,-0.0018629,-0.1674911,-0.2810708,0.2121457,0.1188143,0.03446457,-0.1842288,0.08534364,-0.04316037,0.2334107,0.1812298,-0.01991108,0.4278506,-0.3316628,0.1479115,0.001507202,0.1096744,-0.3845933,-0.2459495,0.08234854,0.08634895,0.5226592,0.3178662,-0.1402489,-0.07262804,0.1328069,0.02957495,0.1264029,0.06427057,-0.01844239,0.1993275,0.42891,-0.3070954,0.03563914,-0.3577477,-0.82208,0.981295,-0.1296999,0.00735102,-0.0346799,0.05050226,0.007118335,-0.04744174,0.1061227,-0.06251761,0.08560701,0.03241919,-0.4722947,-0.2703326,0.1001396,-0.05329582,0.2096106,0.06358021,-0.1124213,0.2920456,0.222776,0.1564641,-0.140238,-0.125272,-0.08353851,-0.1705931,0.1502371,0.1282728,0.1971949,0.2072844,0.1406052,-0.007683141,0.2629727,0.2987736,-0.1847006,-0.2799331,-0.003996207,-0.03169365,-0.1752633,-0.2240126,-0.2230224,0.08501814,0.01097152,-0.5373471,-0.05465084,0.1070579,0.02597116,-0.2174179,-0.001687554,0.02514352,0.08618993,-1.142429,-0.2503708,0.5561892,0.08183546,-0.1813931,-0.1265099,-0.2478812,0.1352202,-0.03701987,0.02790629,0.002606028,0.00134106,0.01791744,0.01641154,-0.1679519,-0.0657574,-0.01157026,0.04569459,0.1618263,-0.005654288,0.2610227,0.02425632,-0.277968,0.2688848,-0.02264835,0.06997976,-0.08566465,0.1018324,-0.09714209,-0.09713763,0.230613,0.1576177,0.2087697,0.1410843,-0.003611813,-0.1348248,0.01080387,-0.0907772,-0.07762369,0.1982337,-0.09275495,0.04022128,0.1343784,0.1864225,0.04316967,0.217747,-0.01197446,-0.02641119,0.2623747,0.1926009,-0.05765257,0.02550381,-0.3296292,0.2970722,-0.1587535,-0.1104705,0.0849909,-0.8178681,0.05605037,0.06444003,0.02600187,0.078973,-0.02172722,-0.02179991,0.3269112,-0.08004429,-0.07056589,0.5995066,-0.1735005,-0.04972166,-0.006265279,-0.1294437,-0.1935722,-0.1729722,-0.274949,0.3390979,0.1910112,0.2217731,0.328299,-0.111584,-0.1990507,-0.444038,-0.3498157,0.09201822,0.3562396,0.3017602,-0.1591613,-0.09521949,0.3280733,0.1009925,0.06949084,-0.1858497,-0.1498254,-0.08744303,-0.1394236,0.1939524,0.5325485,0.1575321,0.1819822,-0.1044194,-0.1289898,0.4536475,0.02828357,0.2730771,-0.2573074,-0.4512836,0.3340705,0.0008690706,0.3891456,0.2182451,-0.08599528,-0.008606481,-0.07375573,0.112685,-0.0846172,-0.2377391,-0.09016795,-0.1845075,0.306402,0.2542949,-0.09587267,-0.0963072,0.3332121,-0.0577368,0.170737,0.08077933,-0.1429633,-0.0398575,-0.14364,0.02810742,0.004752737,0.06323019,-0.03954191,0.1017464,-0.02495872,0.2496941,-0.1531113,-0.01572633,-0.2120181,-0.2934462,0.1335244,0.01013146,0.2332104,-0.09983361,-0.1690262,0.1647434,0.1686306,0.2984874,0.2889007,-0.3798911,0.1121283,-0.01643886,0.03520865,-0.3916588,0.002568586,-0.4625624,-0.3643632,-0.7268409,0.116687,-0.1105096,-0.1111853,0.521714,0.08126345,-0.2207753,0.1323836,-0.02590118,-0.2861779,-0.04587842,0.3251419,0.1869352,0.1019649,-0.3956788,-0.1027362,0.04422501,0.1313325,0.03390471,-0.02965652,-0.1445028,0.05641501,0.07226959,0.3054838,0.124997,0.006422494,0.318887,-0.296736,0.3945038,0.3832427,0.05372871,-0.03523144,-0.09383259,-0.1065013,-0.1974645,-0.3422894,0.04993657,-0.2797243,-0.1023931,-0.1510565,0.1944198,0.1887287,0.06919707,0.2008084,0.3173571,0.005866251,0.01285871,-0.1541989,-0.06140352,-0.04234874,-0.2799147,0.3793783,-0.5583969,-0.1385576,-0.1308315,-0.04689157,-0.1250245,-0.03578452,0.3193997,-0.1505583,0.2271874,0.1558921,0.2220196,-0.2386935,-0.09379317,0.155882,-0.1319175,0.01915969,0.1920123,-0.02308649,-0.08097561,-0.2635672,-0.2823717,0.09771599,0.3740017,0.3308597,0.07796095,-0.3606643,0.08232035,0.2121565,-0.1132912,-0.07060892,-0.07996369,-0.01061785,-0.2382741,-0.01135922,0.03736519,0.08354289,-0.1037386,-0.03476627,-0.1507471,-0.04183958,-0.20877,-0.06376093,0.04293294,-0.04872319,-0.2321438,0.00501144,0.03758353,0.04103088,-0.1244214,-0.3168982,-0.3638517,0.1486094,0.4087878,-0.4677486,0.07030775,-0.02581663,0.1023647,0.4443659,-0.1446075,-0.04360503,-0.001403404,0.07014343,-0.1065152,-0.2721376,-0.5378486,-0.3585857,0.5220957,0.6872034,-0.02730976,-0.1687713,-0.2836525,-0.04871273,0.04419526,0.1498566,0.1375376,-0.3153036,-0.1995414,0.1046018,0.228321,0.4219477,0.1796543,-0.001130093,0.03673552,-0.1611654,-0.05425454,-0.2429411,-0.4307194,0.1000869,-0.2283418,-0.03533566,-0.0375107,0.4261515,0.3539341,-0.01594945,-0.1640988,0.3409224,-0.1781974,-0.02247193,0.03649024,-0.0448533,-0.0812236,0.1019649,0.2886204,-0.416172,-0.1367815,0.08028796,-0.05846437,-0.04797737,-0.378616,0.02822967,-0.0981222,0.1837644,0.01676672,0.1835343,-0.05643997,-0.376593,-0.2215014,0.5399756,0.496814,0.3144484,0.05113157,-0.455345,-0.2082121,0.01923131,0.1424232,0.4627884,-0.2720481,0.03406257,-0.09538023,-0.02046959,-0.3273907,-0.1475908,-0.05971222,-0.09438727,-0.304912,-0.01814799,-0.01919864,-0.005596517,0.4376415,0.05406027,-0.04870452,0.23845,0.0144452,-0.01920738,0.2988427,0.09326492,0.2860267,-0.0993482,-0.2755506,0.06421057,-0.06030277,-0.1057685,0.274487,-0.2287155,0.8471546,-0.3659654,0.8963095,-0.5357973,-0.1316031,0.1201583,0.3442944,0.02065426,0.004016182,0.01736836,-0.06622986,0.1412535,-0.003894127,0.1521502,0.1910504,-0.2626375,-0.1218895,0.1491276,0.1127825,0.05452079,-0.1413486,-0.01152255,0.189981,0.16371,-0.1185979,0.03677622,0.1296245,0.2256932,0.4006895,0.1791458,0.1747084,-0.2702463,0.05233216,0.05371754,-0.09934097,0.1603304,0.05538278,-0.004501167,-0.002145654,-0.08876675,-0.1164651,0.06743811,0.2503968,-0.2843113,-0.1401018,0.1092364,-0.1010674,-0.08047607,0.002849158,0.2133917,-0.177805,-0.1106638,-0.7078243,-0.6916497,-0.4433491,0.4802817,0.2903782,0.1232611,0.5386142,-0.3744658,0.1306178,-0.1710827,0.04559501,0.1358633,-0.0622137,-0.07725079,0.2281711,0.2922705,-0.3900245,0.02003776,0.07434414,0.3052586,-0.07994394,0.1262909,-0.3171793,0.1235662,-0.3126183,-0.2480837,-0.1779864,-0.1553868,0.02785425,0.1127764,0.3109076,0.07706331,0.2399924,-0.1678185,0.1323262,-0.1015414,0.1236041,0.3141393,-0.004485528,0.2678191,-0.1223899,0.01248357,0.1225021,0.3084835,-0.02626771,0.2706354,0.02230213,-0.008428212,0.1056296,-0.1336619,-0.09417815,0.09684861,-0.1070049,0.04505345,-0.5260815,-0.04845055,-0.3161982,0.08985651,0.04596283,0.01715827,-0.1915282,0.3041966,0.007764272,0.210519,-0.2879511,-0.2278016,-0.04000483,0.570541,0.01390945,-0.1983685,0.09556798,-0.03364915,-0.2490869,-0.001005886,0.147551,0.1235043,-0.133861,-0.2019921,0.3436081,0.1265583,-0.02240841,-0.2993529,0.2582608,0.01916183,0.4324326,0.1714826,-0.08857945,-0.111005,0.1059142,-0.2644861,-0.4975455,-0.1005711,0.04236708,-0.2039219,0.1463647,0.2063827,-0.02440557,0.04683401,-0.1184312,-0.04263091,0.01940547,0.2772998,-0.1920582,-0.1781871,-0.2571474,0.03538956,1.030116,-0.4525059,0.2168507,0.1965521,0.07020714,0.2200152,-0.04961699,0.08822786,-0.2447487,-0.0807073,0.00236917,0.1210643,0.05834764,-0.14276,-0.09278416,0.03212756,0.1468032,-0.009738385,-0.08016846,-0.1325925,-0.01887638,0.08640836,-0.1673352,-0.4253828,-0.4250401,-0.8593625,-0.6020612,-0.7530972,-0.1838168,-0.02078893,0.06156062,0.05776365,0.09770248,-0.02202147,-0.1212699,0.06679752,0.1647404,0.2086731,0.2161106,-0.004002692,0.2887828,-0.1488346,-0.0438983,4.709204e-41,2.931446e-40,-1.05372e-40,7.251299e-41,-1.379724e-34,-3.256758e-40,-3.518034e-39,9.611086e-41,-1.663775e-34,-2.900982e-40,-2.739412e-40,-1.893252e-40,-6.288887e-41,-1.970394e-40,3.625299e-41,3.481792e-40,1.469121e-40,2.464884e-40,7.998191e-41,3.412316e-40,2.388219e-40,-1.219494e-40,2.505788e-40,5.821835e-41,1.322602e-40,1.797656e-40,-1.228406e-40,2.195204e-40,2.439254e-40,1.917116e-41,-3.531721e-40,-1.185807e-40,-8.789785e-41,3.193349e-40,7.395493e-41,7.278905e-41,2.241181e-40,-9.510753e-41,-2.992543e-40,3.293318e-40,2.560803e-40,-2.435457e-42,-2.310419e-40,2.841315e-40,1.117788e-40,-2.09361e-40,-2.415348e-40,-1.138051e-40,3.729444e-40,-2.837055e-40,7.461214e-41,-1.93204e-40,0.5448158,0.06712251,0.08507144,-0.1372247,0.08667362,0.7449553,0.08607994,-0.02445182,-0.03043203,-0.5705456,0.5375977,0.06739312,0.1114356,-0.07572187,0.160245,-0.01188418,-0.04853807,0.04027568,0.02765436,0.3208191,-0.01293824,-0.1166974,-0.1535636,-0.1320963,-0.02926204,-0.2736091,0.1958387,0.1699774,0.2523174,0.2209082,0.1454697,0.1709101,0.1606124,-0.3995712,-0.09138793,-0.1676922,-0.1227255,-0.2583143,-0.03244673,0.06186529,0.06502749,0.2206292,-0.0148792,-0.2658485,0.1432827,0.05202395,0.1631465,0.06789407,0.100977,-0.2872044,-0.2133668,-0.02471003,0.4237973,-1.022449,0.1196479,-0.1676719,0.1909538,0.4008703,0.01011972,0.4706763,0.03032264,-0.04569116,-0.01429872,-0.05447745,0.1827205,-0.2403868,-0.1414723,0.1652391,-0.07234911,0.01952449,0.05277888,0.2716783,0.1525593,-0.06198148,-0.05359308,0.01086394,-0.08550371,-0.08028698,0.2267749,-0.2125537,-0.2462178,-0.2534266,0.1446182,-0.1426256,-0.1665896,0.3233123,-0.004286797,0.138247,-0.2032187,0.05674228,0.287218,-0.2823649,-0.2943861,-0.045135,0.1041346,0.1314996,-0.04948024,0.3429445,0.193918,0.01415336,-0.05830373,-0.2266216,-0.1219731,-0.05877037,-0.0205924,0.2581034,-0.1227332,0.111052,0.1923667,-0.7208807,-0.2755778,0.6890773,-0.8274446,0.0564139,-0.4541709,0.1605114,-0.03331018,0.5857552,0.01235153,-0.211786,-0.05385364,0.1159361,0.03521728,0.1685288,-0.211573,0.2284675,0.1920133,-0.1990395,0.0502456,-0.06485313,-0.06473808,0.1778948,-0.05719514,-0.1028013,-0.0310911,-0.03378991,-0.1993194,-0.2832984,-0.1814721,0.06663588,-0.07461042,0.1273196,0.01100961,0.2470309,0.1048421,0.166187,-0.2214574,-0.2045452,0.1628961,0.05990157,0.08342916,0.106489,0.1509763,-0.09789815,-0.03301992,-0.01573798,0.01941355,-0.4182729,-0.01508729,0.0112453,-0.2589822,-0.09386435,0.2600277,-0.365848,0.02511545,-0.9813166,0.4577096,-0.09531883,-0.2448648,-0.07915869,-0.03395278,0.0177808,-0.1155223,-0.049384,0.05108215,0.09846116,-0.1071814,-0.1585362,-0.1352106,0.2338347,-0.001266717,0.1011393,-0.1226892,0.2311118,0.02373886,0.04379071,0.1232353,-0.1265712,-0.0924212,-0.3424157,-0.2086938,-0.08497747,0.2969029,0.1349141,0.398044,0.08085363,0.09727336,-0.05032114,-0.1030326,0.0883014,-0.132629,-0.1526724,0.1128673,-0.07595053,0.2196286,0.2526076,0.2410661,0.1556263,0.1242975,-0.2130951,0.0767979,0.02177784,0.04750989,-0.2429646,0.2354742,-0.2146702,-0.3055802,0.5377866,0.5430862,0.1688892,-0.319312,-0.2983071,-0.08487917,0.0312367,-0.2778274,-0.1122758,0.09245729,0.01256179,0.1748298,0.2337583,-0.0954158,-0.6232408,-0.1810223,0.2466592,-0.1756989,0.1765088,0.3091226,0.1935735,0.5328377,0.326656,0.1310661,0.04704912,-0.2975765,-0.1850758,-0.02121219,0.200124,0.255048,0.01311728,-0.1598182,-0.1979286,-0.2685914,0.01025707,0.1923919,-0.1514366,-0.2494118,-0.2172038,-0.07385914,0.02397797,-0.1107059,-0.2163873,0.124926,0.03767807,0.07150703,0.04099933,0.001286909,0.2861534,-0.1188055,0.4692529,0.0004757057,0.1731078,0.03648768,0.2200483,0.05985117,-0.392958,-0.1541504,0.2787389,-0.03301971,-0.004598069,0.006046318,-0.1880102,-0.1902589,-0.869261,0.297568,0.2508802,0.227987,-0.2282132,-0.1251412,0.07771168,-0.0521409,-0.06137459,0.2589975,-0.02369375,0.1075271,0.4076531,0.002074294,0.3046398,-0.05717688,0.1207883,0.2124917,-0.1180329,-0.3649895,-0.3103973,0.06578245,0.1013264,0.3060122,0.2422971,-0.1486831,-0.03519332,0.2183587,-0.3871327,-0.09466448,-0.06039927,0.2063196,0.03894002,0.1301571,-0.06802301,0.0946289,0.02576338,-0.1912687,0.285712,0.05872658,-0.47443,-0.2234062,-0.02053269,-0.2438081,-0.4485195,0.1033485,-0.001864154,0.1784576,0.2355822,0.2038535,-0.3393899,0.1670405,0.1814853,-0.08314818,0.1508211,-0.2851723,-0.3284562,0.1329216,-0.04383137,0.02740674,0.1126617,0.0583608,0.3452466,0.1690415,-0.09530851,0.4882779,-0.1481816,-0.08494129,-0.122031,-0.1374851,-0.008258751,0.112465,0.07710396,-0.1150107,-0.4343662,-0.3207179,-0.0878285,0.1649237,0.04924,0.01966232,0.2608716,0.2460698,0.06877393,-0.1535814,0.179737,0.1857303,0.03971834,-0.1707227,-0.1666616,0.1739708,0.1536499,0.1054046,0.1704026,-0.5571177,-0.08893985,0.07481495,-0.09861171,0.1298522,0.06715675,-0.8905897,-0.2935561,0.1558581,0.1786743,-0.2106663,-0.07608371,0.1811414,0.08278016,-0.02746622,0.2053706,0.1291467,-0.01687182,0.1188043,-0.02396508,-0.2200637,0.2606189,0.2159886,0.2475306,-0.1567993,-0.2584726,-0.268351,-0.5424924,0.09747043,-0.02855384,0.0147639,0.03703488,0.03805195,-0.05839646,0.3774626,0.4274932,0.02187697,0.02496614,0.03328447,-0.2119715,0.1694748,0.05965198,0.0216417,0.3245138,0.02441489,0.06766726,-0.01352348,0.2197767,0.3651027,0.08046298,0.1173278,0.1868171,-0.137754,-0.01374048,-0.133655,-0.344758,-0.0638347,-0.05060718,0.04738859,-0.1287329,0.1400857,0.1358862,-0.1297595,-0.1044346,-0.2319073,-0.005997739,0.1695419,-0.2921224,-0.2265676,0.3235122,0.07101289,0.0778816,0.2805089,0.03634162,0.03676356,0.2114956,0.3217024,0.1186138,0.3881103,-0.09627277,-0.0644568,0.276817,-0.2810876,0.1484444,-0.3473697,0.0304814,0.02740042,0.1325978,-0.006700532,-0.3531542,-0.4956293,-0.2416334,-0.1298122,0.1534415,-0.2884912,0.17476,-0.003675982,0.09320264,-0.2810921,0.1490909,-0.06551708,0.03161316,-0.316588,-0.4466765,0.9655245,0.1404006,-0.204053,-0.009465011,-0.03314779,0.2066017,0.1559099,0.09561565,0.07349389,0.0709367,0.1935248,-0.167764,-0.487483,-0.2359713,-0.07594591,0.0147553,0.01262506,-0.1234055,0.1415331,-0.06524605,0.04792314,0.1417956,0.08820565,-0.25486,0.0100832,0.06284293,-0.2649184,-0.17294,0.1655237,0.08936206,0.1996897,0.09197742,-0.01828695,-0.04048054,0.1725695,0.1015,-0.1581966,0.187059,0.104775,-0.03428763,0.09315303,0.07470232,0.2560616,-0.303413,0.1281224,0.04632193,0.04650975,-0.4841329,0.1182134,-0.541845,0.3152585,-0.1178472,0.2389116,-0.07046448,0.09130772,0.195155,-0.01676109,0.1356591,0.1329473,-0.1897204,0.1648693,0.1316376,-0.3167326,0.04619839,0.2923422,-0.156419,-0.03809365,0.02586472,0.314725,0.1792071,-0.1782698,-0.01918408,0.003899716,-0.1908703,0.2272506,-0.1323149,0.1754989,-0.1872507,0.0243517,-0.130322,-0.2928781,0.0208565,0.04905598,-0.243056,-0.2579843,0.1752095,0.252385,0.1486776,0.1741275,-0.177487,-0.08656843,0.1896886,-0.09924811,0.184784,0.06846716,-0.03135213,0.03417413,-0.006640646,0.1012391,-0.1603565,0.4663563,-0.2017177,-0.3850913,0.1905069,0.3224699,-0.2100843,-0.1019363,0.06541188,0.002228056,-0.05991909,0.06130056,0.04501672,-0.06544611,0.005767346,-0.07287701,-0.2351005,0.1026381,-0.0622623,-0.05204364,0.04283468,-0.1085059,-0.1506056,-0.4737552,-0.6461696,-0.1779139,0.06535116,-0.0863912,0.1464969,0.2261281,0.1158602,0.2444848,-0.04194358,-0.418642,-0.3138701,0.3283729,0.4820718,0.2295433,0.04143056,-0.116289,-0.1364725,0.1158524,-0.0184979,0.02019206,0.096744,0.3548596,0.2100216,-0.04754636,0.2334151,-0.03984719,0.0267681,0.08113529,0.01968758,0.06168988,0.2370437,0.6068635,-0.1152488,-0.713725,-0.2066706,0.08996577,-0.1717727,0.1011333,-0.3315163,0.02362895,-0.2836792,-0.07939632,0.2513015,0.3275323,-0.06314463,0.1942099,0.4681605,-0.3322778,-0.1015775,0.2044792,-0.1765837,0.00490814,-0.2036752,-0.1325667,-0.1468907,-0.06703641,-0.100912,-0.00923715,0.2015056,-0.00740335,0.193744,0.06045521,-0.1349659,0.01114137,-0.04007206,-0.1130784,0.1049381,0.4129997,0.05230089,-0.0304943,0.1595962,-0.07882185,-0.0335619,-0.07533371,-0.1504849,-0.1379427,0.5203816,-0.0354513,-0.05519766,0.3132356,0.1718119,-0.07671358,0.3815818,-0.4881803,0.3052393,0.271927,0.2836106,0.2465973,0.005966583,-0.009128693,-0.1799434,0.1720306,-0.02650451,-0.1517629,0.1508556,0.1719195,-0.03258539,0.4100727,-0.233934,-0.01454412,0.006081999,-0.1100076,0.05736071,0.163104,0.08920551,0.1232292,0.06529639,0.05227881,-0.3123254,0.06361292,-0.1459204,0.01272883,0.2042886,-0.1254466,0.2839918,-0.05417512,0.001930243,0.3884515,0.1866375,0.4121739,0.006203407,-0.1766567,-0.2249748,-0.1498424,-0.2351198,-0.1534174,-0.2626142,0.1160961,0.09384298,-0.06342616,0.07022566,-0.02466049,0.1008078,0.108642,0.8914278,0.3013913,0.1718991,-0.07380046,-0.05687367,-0.1331804,0.3919394,-0.09601512,0.1206209,-0.1510214,0.1027243,0.2372311,-0.03557462,0.07320007,-0.2891056,-0.1675175,-0.2406149,0.1575641,0.1174425,0.001328146,0.05743609,-0.03372432,0.03912438,0.1894008,-0.1392595,-0.007248166,0.2347278,-0.2827692,-0.4459282,-0.3789433,-0.7383217,-0.2217979,-0.2920487,-0.178709,0.2417938,0.01134968,0.2747645,0.1751479,-0.02450512,-0.06316423,-0.01702443,0.3453093,0.3694416,0.00928379,0.2000586,-0.157606,0.4704928,-0.1071109,-0.1677822,0.2936133,0.9106924,-0.154754,0.05200008,-0.07493162,-0.2232478,-0.08771162,-0.1123168,-0.1803444,0.1311915,0.2037495,-0.1880713,-0.2946432,-0.3441063,-0.2494155,0.4401846,0.3761264,0.3934945,0.1353788,0.3093547,-0.1269393,-0.4033705,-0.3965248,-0.1848199,-0.1106998,-0.1211294,0.3578361,0.2820032,0.0495811,-0.04553393,-0.03944593,0.08190364,0.1578867,-0.252556,-0.1233611,-0.06682997,-0.05170759,-0.1762376,0.270279,-0.1467446,-0.1293252,-0.2183154,0.1747268,0.06085981,-0.09040341,0.1953835,0.05704346,-0.03658604,-0.03362934,-0.4902124,-0.01669301,0.02169312,0.05246612,0.1093299,0.01712175,0.7325032,-0.163196,-0.5020908,-0.541958,-0.1474859,-0.106976,0.8437418,0.08313932,-0.05209916,-0.08971513,0.1941284,0.1813821,-0.002186305,0.5110832,0.03141749,-0.03801508,0.0715851,0.2434698,0.1536608,0.04420212,-0.1767092,-0.1824705,-0.02284726,-0.2130078,-0.9728419,0.03244128,0.02203589,-0.07830688,0.2530085,-0.05051633,-0.09296291,0.1596665,-0.06115465,0.08064189,0.1855766,0.3449458,0.05259112,0.160509,-0.09854726,0.3244752,-0.03104253,0.06125239,0.2440497,-0.3633981,-0.04036617,0.5714921,0.06486464,-0.01513746,0.09481204,0.1565206,-0.08461815,-0.01177446,0.104924,0.1364086,-0.5673901,0.1838874,-0.1254283,-0.01696743,-0.426317,0.08605205,0.01725891,0.2467804,-0.0179064,0.1226897,0.1579731,0.2751706,0.117479,0.2867468,0.538047,-0.171871,-0.04210679,-0.2780344,-0.1861973,0.08279743,0.103058,0.1776503,-0.1297106,-0.2224381,-0.1241799,-0.02681789,0.01259623,-0.04143696,-0.1090435,-0.09875593,-0.1456811,-0.04977925,0.301741,-0.1163638,-0.151274,-0.09388098,0.1213683,-0.1409999,0.06187185,-0.2063374,-0.1251329,-0.3725299,-0.2432549,-0.02257567,-0.003053869,-0.02582522,-0.08187402,-0.09773205,0.4193678,0.3224193,-0.07867783,-0.1410854,-0.09904868,0.03373178,-0.1009004,0.1283479,0.07339393,-0.2257034,-0.0661474,0.3234483,0.133205,0.03458632,-0.2202541,-0.5231019,-0.15568,0.1174997,0.04655802,0.4839081,0.3494106,0.06836171,0.2336923,-0.09633869,0.2466308,0.2904131,-0.03298152,0.3142127,-0.2461811,0.1672754,-0.09961962,0.1783654,0.05731966,-0.4117827,-0.4435074,0.1333003,0.1567549,-0.08968904,-0.2298201,-0.3300667,-0.1345683,-0.07153771,0.101878,0.2695743,0.2742169,0.0337915,-0.06385232,-0.008226528,0.2269695,0.02098964,-0.0889484,-0.1650701,0.3163916,-0.08800964,-0.2304839,0.7955511,0.9109402,-0.4151244,0.134537,0.1380579,0.1050118,0.1180759,0.004990156,0.2005841,0.006098832,-0.5024334,-0.1070377,0.1081928,0.3469858,-0.03563082,0.1326314,-0.2288026,0.0681292,-0.1693641,-0.009724706,-0.3539861,-0.09644642,-0.1711432,-0.1279838,0.2269613,0.3578849,-0.04441199,-0.1945278,0.1124989,0.07502784,0.06303436,0.2752587,0.07989746,-0.05951243,-0.3866851,-0.01476811,0.2205686,0.08075855,-0.1146093,-0.02222483,-0.09272321,-0.00600032,0.2184056,-0.08641757,1.71802e-40,-1.211605e-40,-1.517032e-40,-3.559116e-40,-1.189604e-40,-2.341065e-40,-4.447861e-41,3.602724e-40,-2.521973e-40,-8.467626e-41,1.810239e-40,6.47484e-41,1.680115e-40,-3.701838e-40,-1.822501e-40,7.601344e-41,3.788088e-40,2.179524e-40,2.507483e-41,1.262766e-40,-9.087701e-41,-1.969217e-40,3.630918e-40,-3.78167e-40,-3.409738e-40,2.438582e-40,-3.797351e-40,1.395119e-40,3.523425e-40,-2.974817e-40,1.454366e-40,-9.119791e-41,3.139735e-40,2.078966e-40,-2.421388e-40,8.093199e-41,1.248319e-40,-1.614842e-40,3.461698e-40,-1.139998e-40,-1.741029e-40,3.527629e-40,3.627177e-40,-2.480312e-40,1.207919e-41,1.973925e-40,3.573984e-40,-3.786785e-40,-1.283519e-40,-2.576988e-41,2.305725e-40,5.537932e-42,0.01682342,0.02282212,-0.160622,0.1497082,0.1374387,-0.2566882,0.3658652,0.5484703,-0.4128685,-0.05600311,-0.06258386,-0.4324129,0.1998557,-0.01817329,0.1853126,-0.07721541,0.2636331,-0.2970397,-0.02047333,-0.04966697,0.2402013,0.4731658,-0.07486177,-0.3480075,-0.02468832,-0.0961966,0.05178216,0.2803461,-0.02284021,-0.1446703,0.07887491,-0.01489436,-0.0492708,0.03110713,-0.1641755,-0.2348274,-0.09681489,-0.1516349,-0.2107212,0.08885393,0.04643523,-0.1979741,0.2811063,0.178636,0.03503446,0.01546328,0.1747477,0.1319184,0.1458472,0.287111,0.2891138,0.009634159,-0.2438681,-0.1750768,0.01173299,0.07797767,0.1030836,0.266348,0.09851994,-0.09979577,-0.06557659,0.1091228,-0.094468,0.1279812,0.01686215,-0.09427122,0.02342632,0.03892976,0.02445944,0.1323019,0.04703555,0.04504277,0.1884586,-0.1118926,0.4680093,0.265027,-0.7988248,-0.8479273,-0.5170235,-0.8367208,0.01566291,0.02428629,0.1172721,0.01746397,-0.01403571,-0.1188905,0.04321876,0.2580212,0.0004586018,0.09258834,-0.03277234,0.09370839,-0.05823455,-0.08063646,-0.07420465,-0.06276488,0.1662167,0.0503856,0.1478415,-0.0712617,-0.002374222,-0.02842076,0.05721783,-0.03898173,0.03775141,-0.00919394,0.116613,-0.03207307,-0.1029821,0.1019632,-0.3229953,1.448619,0.2989362,-0.09175225,-0.2571166,0.02924226,-0.1254099,0.8450446,-0.02770813,-0.01535581,-0.02747185,0.2325399,-0.07354617,-0.1653155,-0.2836168,-0.2089237,-0.02825224,0.2347593,0.01502381,-0.141223,0.07443852,-0.134282,0.001414745,0.008790499,-0.1009352,-0.04648233,-0.04802153,-0.1658839,0.136634,0.1152793,0.1062001,-0.1322147,-0.2008558,0.1962737,0.07694386,0.09499715,0.1049866,-0.2751725,0.1243225,-0.3394165,0.3876482,-0.1601254,-0.1608693,0.1609038,0.1584304,-0.08383701,-0.160396,0.1558948,0.05608638,0.0323201,0.01393505,0.2264409,0.04841371,0.1903994,-0.1315116,0.1312244,-0.3130882,0.001373643,-0.05434631,-0.08198445,-0.2770863,0.06015389,0.04576147,-0.1537411,0.4486061,0.6176973,0.4149022,-0.430456,0.1962349,0.3463666,0.1784495,-0.2282152,0.04936444,-0.1700554,-0.2483256,-0.3772802,0.5127383,0.1458749,0.4106739,0.4431423,-0.09328195,-0.0375311,-0.3804213,0.03419767,-0.1979937,-0.2978651,-0.008173517,-0.08591016,-0.4238598,0.1600685,0.1827406,-0.1335881,0.08386166,-0.02645393,-0.1316608,0.06213851,-0.1386815,0.1361607,-0.01269547,-0.1990309,-0.1180224,0.03192719,0.2902053,-0.8824047,0.3472973,-0.008847828,0.2095027,0.04000021,0.3584735,-0.2185577,-0.2562697,0.1938529,0.02616603,-0.09566387,-0.08709387,-0.04541421,0.2571572,0.09791659,-0.3170937,0.1500975,-0.3166804,-0.217896,-0.1538758,0.1924595,-0.06597662,-0.1531063,0.2134452,-0.1551064,0.2458994,-0.07176258,-0.09051117,-0.1166042,0.02363597,0.1497754,-0.1194905,0.4969997,0.2706812,0.09463188,-0.08470064,0.08028086,-0.2657093,-0.3212965,0.1135884,0.05600031,-0.2267112,0.05471481,-0.1213444,-0.09362204,0.2135276,0.1690892],"b1":[0.03070305,-0.056602,0.2786498,-0.1225314,0.01526761,-0.03874982,-0.006360215,-0.03949275,0.07691704,0.004089582,0.1837302,-0.125498,-0.03229255,0.1352665,0.09050928,0.1139682,0.3480321,0.1027273,-1.604684e-05,0.07563375,-0.03161473,0.03765318,-0.004945939,-0.06331005,-0.1071831,0.05521122,-0.04200978,-0.1213609,0.08094557,0.08939134,0.115669,-0.02871658,-0.04525821,-0.1399877,0.01544531,0.08785061,0.2276528,-0.02980891,0.06028612,0.09079796,-0.05611766,0.1213052,0.08445294,-0.009253853,0.07768002,-0.02990166,0.0448596,0.07722881,0.03748811,0.05864311,-0.04222262,0.08781017,0.07643329,0.1277839,-0.04993526,0.05068948,-0.0005150603,-0.09899673,-0.05519916,0.06021588,0.0953545,-0.1657003,-0.01453027,-0.02193461],"W2":[-0.1624835,3.947612e-40,-0.2105151,-0.3737741,0.2676895,2.207045e-42,0.536392,3.391002e-40,0.4095069,0.1511448,-0.08734456,-0.1327086,0.1310481,-0.1250193,0.09438385,-0.04656909,-0.4672774,-0.5152419,-0.01114551,0.3590241,-0.1516488,0.09661022,0.01752819,0.002649954,-0.02096832,0.27343,0.4617333,0.0716521,0.2857182,0.3416932,-0.2567581,-0.09911898,0.1126111,-0.1103671,-0.07583185,0.09787237,0.2580667,-3.822672e-40,0.291565,-0.104796,0.1102612,0.2478266,-0.1529974,-0.2561004,-0.08289734,-0.03264382,-0.01267139,0.2570079,-0.2147954,-0.3501831,-0.3249892,0.06346116,0.0677411,-0.4011844,0.1270837,0.4185727,-0.1554643,-0.09808462,-1.829017e-40,-0.0006470517,-0.1963341,-0.1705427,-0.05316789,0.2798906,0.01583526,3.297844e-40,-0.1385897,-0.5784687,0.3416497,-3.349552e-40,-0.09464413,-2.03732e-40,-0.006661601,0.3268016,0.2602546,-0.4524853,0.02187453,-0.2416433,0.04805273,-0.05527476,0.1036673,-0.5028244,0.07508237,-0.01946012,0.03181077,0.0005092418,0.05966825,-0.181426,0.006093342,-0.1001706,0.3027112,0.0005860332,0.265186,-0.09211052,-0.02235141,-0.3964579,-0.03667049,-0.07561086,0.04155527,-0.110171,0.2109344,-3.687937e-41,0.153774,-0.2566168,0.1842093,0.1258162,-0.1818321,0.0412811,0.1640592,0.2833142,-0.001064675,0.2974243,0.04011716,-0.4797062,-0.1420301,0.131974,0.01963005,0.1164702,-0.02731821,0.4266062,0.1734026,-0.2052998,-1.344252e-40,0.1212001,0.1875272,-0.1099,-0.1744878,0.04705714,0.1874793,6.979447e-41,-0.295996,-0.1556616,0.153944,-8.42867e-41,-0.1131962,-6.501184e-41,0.3885788,0.1862269,-0.2045626,-0.3782716,0.04068762,0.08953698,-0.1169641,0.01838579,0.008260683,0.2252174,-0.3572228,-0.2488417,-0.1073476,-0.6062111,-0.2609003,0.1888543,-0.3067226,0.3116662,0.1652948,-0.1024588,0.1287196,0.08756083,0.02144057,-0.4312548,-0.1179676,-0.09008551,-0.0565697,0.1204078,0.2031919,-3.628788e-40,0.07644643,0.305149,-0.3832294,0.1062468,-0.3015355,0.581965,-0.2714398,-0.3525873,0.1186621,-0.02347761,-0.2774074,-0.2164288,0.07009146,0.1710396,-0.04649422,-0.2681895,-0.3742506,0.0210452,-0.2332327,0.1632643,-2.633726e-40,0.01465534,0.1640939,0.003321775,0.2283939,0.05670303,-0.1477007,-2.349935e-40,0.331767,-0.1311051,0.02859276,-1.97513e-41,0.2235436,-4.771421e-41,0.2300351,-0.2494401,-0.3225957,0.3014497,-0.1275119,-0.4120535,0.1992625,-0.06824833,0.03521788,0.08889813,-0.6815255,-0.08534391,-0.3380265,0.1623316,0.05731678,0.1498614,-0.0121578,-0.4108176,-0.2365999,0.2643716,0.01194871,-0.1421449,0.1659556,-0.2600628,0.05945276,-0.02932568,-0.1563446,-0.2016579,-0.1708504,-3.040832e-40,-0.03692335,0.1036135,-0.190919,-0.1412034,-0.02744263,-0.1448446,0.01528409,0.2559255,0.2210345,0.03672203,-0.008629481,0.07445359,0.1072562,0.03252283,0.2099533,-0.1928187,0.04373936,-0.1756999,-0.09498025,0.3104526,1.660581e-40,0.09851711,-0.2608379,0.3406991,0.08521788,-0.0873998,0.09404904,1.0702e-40,0.08627604,-0.1386674,-0.2831666,3.460647e-40,-0.003878585,1.758111e-40,-0.5216902,-0.1830502,-0.205383,0.4249913,-0.1812602,-0.7028684,0.2315717,0.009136195,0.1083021,0.07436243,-0.6653001,0.1364017,-0.09221581,0.2711576,0.5329266,-0.06620879,0.1686515,-0.190522,-0.2731329,-0.2853436,-0.1589371,-0.0958529,-0.07387186,-0.5873753,0.01478176,0.3213726,-0.2762442,-0.3191753,-0.2692563,3.766648e-40,0.1075068,0.07840206,0.2255656,-0.5689846,0.5882077,-0.1757483,-0.1557961,-0.1449996,-0.06707168,-0.1297589,0.06332115,0.1310695,-0.2774656,0.06280147,-0.03443541,-0.191213,-0.03572479,0.04613524,-0.3459711,0.3703441,-2.078504e-40,0.211994,0.1125832,0.2395349,-0.161974,0.2299508,0.1144183,-2.480705e-40,0.2752238,0.1942569,-0.1210145,2.596452e-40,-0.0384722,-1.938879e-40,-0.1395179,0.2902932,0.1228962,0.1761919,-0.148526,-0.1412425,-0.1764493,-0.1388051,0.1710922,-0.3585091,0.09425011,0.3133734,0.1178086,0.3145454,0.247248,0.3194531,0.3263182,-0.6206465,-0.793277,0.09418231,-0.1482354,-0.2855262,-0.09028611,0.4180294,-0.1303486,0.1079873,-0.1639726,0.2046748,-0.4809234,4.443517e-42,-0.2469829,-0.2459619,-0.1322465,0.05857614,0.04271271,-0.006158616,-0.08928239,-0.1028516,-0.3249192,-0.3771537,0.07492768,0.2876661,0.1695861,0.003899803,-0.1108261,0.07655022,0.2804148,-0.111535,0.1120978,-0.031939,-1.434201e-40,-0.04105964,0.3980282,0.1092269,-0.2959649,0.08310929,-0.1643534,1.177091e-42,0.4067217,-0.205569,-0.2281142,2.31112e-40,0.07415079,-6.106158e-41,-0.3560637,0.1519158,0.3178158,0.07301847,0.1194478,0.2659665,0.2442512,0.04853403,0.2101953,-0.01560652,-0.03144975,0.1461049,0.2674852,0.1074053,0.2256717,0.2480118,-0.1323678,-0.1196663,-0.5599181,-0.09012928,-0.3037435,-0.2945439,-0.05246555,0.00877476,0.3436178,0.1397288,-0.04403723,-0.02617479,-0.3378414,1.016978e-40,-0.3110498,0.1565094,-0.2383431,0.08523329,0.306594,-0.2686945,0.1303772,-0.4299347,-0.218662,-0.4661418,-0.36186,0.3080533,0.2997331,-0.3447313,-0.1095858,0.2448486,0.4006042,0.1527799,0.01867109,-0.08332929,-3.856457e-40,-0.1200031,0.3649336,0.3883603,0.04794766,-0.02372099,-0.1728344,2.538158e-40,0.01837153,0.06920651,0.1847843,3.304892e-40,0.01224809,-2.888076e-41,-0.01431698,-0.2394067,0.2719133,-0.1666292,0.1621414,-0.1599051,-0.04166337,-0.2712632,-0.3328393,0.4275105,-1.064917,-0.1868765,0.1075015,-0.2802853,0.2880692,0.02915473,-0.2714221,-0.09637324,-0.7488049,0.1625382,0.03779381,-0.3860118,0.238019,0.004383707,0.1364279,-0.6541011,-0.1782542,-0.06352131,0.08132946,-1.266732e-40,0.03852236,-0.2675687,-0.2154958,-0.09681239,-0.2715383,-0.1486117,0.07744774,-0.07261548,0.1785115,0.1831295,0.2082795,0.3419656,0.167213,0.01025179,0.115978,0.09886906,0.363821,-0.4475418,0.1690846,-0.1284638,-7.136673e-41,0.1736075,-0.128684,0.06455274,0.1462343,-0.2528562,0.02159854,1.075118e-40,-0.005884726,-0.4499371,-0.08289725,3.281519e-40,-0.2032203,-3.760006e-40,-0.1522,0.09394025,-0.3090567,-0.03148889,0.2220362,-0.1247707,0.07562372,-0.04535095,-0.3824407,0.1570405,0.08652386,0.3463224,0.1264013,-0.07575983,0.2302277,-0.1927093,0.06755311,-0.2351468,0.1287648,0.3896787,0.02457264,0.215226,-0.303813,0.1416424,-0.1313798,0.2265094,0.2550216,-0.2742219,-0.1011397,-3.370235e-40,0.2874327,0.0455077,0.6711598,-0.3447628,0.07113809,0.1169187,-0.04229143,0.08622104,0.1145804,-0.234655,-0.3392232,-0.03937428,-0.4391562,-0.05012488,-0.268281,-0.298814,0.01946718,-0.4375892,0.06007268,-0.4548024,3.096477e-40,0.1098747,0.05615326,-0.1608318,0.2146509,-0.1387859,3.01963e-40,3.415104e-41,-2.986952e-40,-1.334975e-40,-1.721243e-40,-5.884893e-41,-2.02674e-40,4.832938e-41,1.693385e-40,3.91293e-40,-3.294747e-40,-3.049828e-40,7.512922e-41,3.203214e-40,1.205033e-40,-3.305117e-40,-1.125817e-40,4.091735e-40,2.71688e-40,-4.024403e-40,6.290989e-41,1.599442e-41,-2.78602e-40,3.210739e-40,-3.435381e-40,-2.504611e-40,2.294584e-40,-2.594812e-40,-3.989903e-40,-2.176651e-40,4.104319e-40,-2.259145e-40,-3.158877e-40,-5.664048e-41,-3.939526e-40,1.752436e-40,-2.217695e-40,-1.428189e-40,-9.827446e-41,3.955515e-40,3.886109e-40,-4.010446e-40,-1.885783e-40,-4.548895e-41,-2.054093e-40,2.541073e-40,-1.439876e-40,-2.891299e-40,-3.27171e-40,-1.383306e-40,2.639626e-40,-9.304622e-41,1.053622e-40,3.567061e-40,3.046731e-40,-4.018237e-40,-4.322726e-41,-1.039763e-42,2.897325e-41,-1.818143e-40,-4.184221e-40,-3.087495e-40,2.369834e-40,2.250555e-40,-0.2290332,1.827503e-40,-0.3255432,-0.3948215,-0.0129075,1.719842e-40,-0.01992739,4.067227e-40,-0.03921626,0.03393612,-0.1326579,0.1807666,0.4470035,-0.2343836,-0.3898373,-0.3108582,-0.1526925,0.3170144,0.04844081,-0.09913006,0.2985481,0.247644,-0.3010938,0.2062259,-0.07094476,-0.08015461,0.122454,-0.2592023,0.1175144,0.1322757,0.1247289,-0.1460753,-0.2381544,-0.1095467,0.4290715,-0.2000125,0.1113796,-3.439823e-40,-0.3342117,-0.4087043,0.1468482,-0.01208701,-0.1211516,-0.2858773,-0.06294476,0.2141593,0.09327642,0.164929,0.03504276,-0.1312435,-0.2374167,0.1744193,-0.318591,-0.8291717,-0.1635721,-0.05752969,-0.3909448,-0.04842716,-1.382899e-40,0.1342426,-0.210776,-0.5986274,-0.09816879,-0.04090375,-0.1628762,2.241321e-40,-0.03850929,-0.05308091,0.1131842,2.710812e-40,0.3431351,-1.316814e-40,0.00603974,-0.07168373,-0.1032907,0.06291865,0.07078821,-0.1038985,-0.1520255,-0.3322346,-0.04002435,0.0670689,0.213208,0.3125345,0.3389724,-0.3570906,0.1010256,0.1325193,0.08786212,-0.3944895,-0.5478528,-0.2625996,0.1143712,0.08599889,-0.1583119,0.1378069,0.1042718,-0.03717298,0.0401641,0.2644407,-0.03163723,1.924221e-40,-0.4450648,-0.06479763,0.2645895,-0.01768333,-0.04934937,0.122181,0.1329678,-0.0429126,0.1625384,0.04269909,0.1866223,0.06187281,0.01417071,-0.1399791,0.07864836,-0.08642188,0.1525488,-0.05228115,-0.05426139,0.09714242,1.721397e-40,-0.07066752,0.05884935,0.1740152,-0.1008868,0.1709697,-0.030286,-1.988653e-40,-0.03484356,0.07258057,0.3854938,-3.945286e-40,0.1586703,1.841502e-40,-0.2708595,-0.2253784,0.2516586,-0.02304453,0.02458888,0.3395678,0.04882237,0.0480206,-0.2820754,0.1606346,0.2000652,0.08920046,0.01357637,-0.01475326,-0.2926593,0.1085767,-0.07238603,-0.1157736,0.08743348,-0.1655888,0.0503894,-0.004274122,0.2829225,-0.1180074,-0.5003873,-0.2844031,0.1179357,0.2521827,0.1890306,2.126344e-40,-0.0595366,0.3550724,-0.2547697,-0.07743906,0.08327595,-0.3896998,0.3231187,-0.04744216,-0.3673317,0.1302978,0.3088453,0.04337801,0.1677714,-0.02884943,-0.5248794,-0.04715599,0.1794526,-0.4508785,-0.1856172,-0.2068541,-3.186553e-40,0.06409378,-0.5961593,-0.1656039,-0.08915495,0.2051074,-0.3629683,-2.089238e-40,-0.2181876,-0.1211699,-0.1103225,3.272228e-40,0.159042,-2.773212e-40,-0.2879641,-0.1795084,0.2172132,-0.0907651,0.4447093,-0.3461736,-0.405541,0.06456981,0.2612883,-0.1929224,-0.1168889,-0.4230215,0.234123,-0.09617589,-1.100947,0.2744193,0.06678017,-0.1429891,-0.4131627,-0.4240106,0.2602762,0.2568646,-0.2950467,0.0345287,0.2891652,0.06107719,0.3569187,0.07885142,0.1854678,-1.91884e-40,-0.004843727,-0.1666968,0.3224282,-0.1507903,-0.03013484,0.04349294,-0.1524594,-0.2253417,0.03657578,-0.02042524,-0.0911724,-0.03877849,-0.1600404,0.1740731,-0.3797533,0.4049099,-0.2089021,0.0879588,0.2443166,0.1781634,3.478794e-40,0.1296235,-0.1432163,-1.192065,0.03270098,-0.165009,0.1786898,-8.610699e-41,-0.1037166,-0.01154102,-0.2432741,3.717547e-40,-0.1622189,-1.41321e-40,-0.2454102,0.08002603,-0.06074999,0.2422669,-0.0005613407,0.09905136,-0.1923536,0.05336813,-0.3328114,0.1494439,-0.1689299,-0.02480285,-0.06657144,-0.07155282,0.04798089,0.04992121,-0.07743983,0.205749,-0.06423742,-0.01473933,-0.01218321,-0.02541602,0.2097285,-0.1291106,-0.03556162,0.2119757,-0.311795,-0.06425318,-0.2717568,-3.189313e-40,-0.03597777,0.3073743,-0.1561801,0.4172344,0.03701431,0.1769991,0.0143887,-0.01109679,0.1378553,0.08557278,0.03940445,0.2529123,-0.08087549,0.2238727,0.167085,0.03138497,0.2974221,0.3011181,0.1651771,-0.04164926,1.7293e-40,-0.03322252,-0.2469672,0.0304104,0.2220385,-0.1261214,0.2631544,-2.205055e-40,-0.1418576,-0.1086943,-0.2341177,-1.66386e-40,-0.1162193,-1.819124e-40,0.1184895,-0.0819797,-0.1276637,-0.15537,0.07010475,0.009197643,-0.01664883,0.1197137,-0.01361604,0.2262284,-0.3611776,0.07537601,0.02605028,-0.1890641,0.34961,0.1810749,-0.2148398,-0.188165,-0.2312914,0.2889678,-0.1793169,-0.1739254,-0.2034388,-0.1961942,-0.08283843,-0.8514709,-0.2082425,-0.2207218,-0.1871889,2.366793e-40,0.02573237,0.01802675,1.70176e-08,0.2188844,-0.480371,-0.0125885,0.07240528,-0.05494926,0.2673478,-0.3294641,-0.06578711,0.03575226,-0.006015488,-0.202457,-0.2303768,-0.3269345,-0.06614086,-0.1003756,-0.03787929,-0.07892906,-4.072888e-40,-0.5071569,-0.1157748,1.053e-06,-0.1874674,-0.2904852,-0.1118696,-3.402325e-40,0.1719668,-0.0697466,0.1100479,-1.304637e-40,0.006569038,-3.966698e-40,-0.4945604,-0.2123075,0.2298834,-0.3923009,-0.01609848,-0.0883819,-0.1905951,0.330693,-0.04771575,0.4557202,-0.0498612,0.4423985,-0.040643,-0.1960567,0.2052415,0.09243081,0.03879537,-0.1593007,-0.1800192,-0.374822,-0.2017849,-0.09008517,0.04019613,0.2399247,0.1354612,-0.2412537,0.1697991,0.09998301,-0.01408267,-4.863487e-41,-0.2212736,0.2325771,-0.1429011,0.2134439,0.136875,-0.08604252,-0.02941475,-0.3924195,-0.08547302,-0.1939519,0.1143711,0.01871438,-0.2274235,-0.01504609,-0.1238926,0.008215607,0.07021244,-0.2038532,0.1369166,0.2184629,-3.980248e-40,0.1114128,-0.6108171,0.02876725,-0.2808138,0.1764784,0.1266804,-3.804567e-40,-0.1217861,-0.3777812,-0.1586294,2.009448e-40,0.1094763,-2.653443e-40,-0.1369914,-0.2239809,-0.1159175,-0.1613318,0.2830243,0.1337634,-0.3905956,0.06468763,0.06085551,-0.3850947,-0.2031253,-0.4761587,-0.06637654,-0.2505347,-0.3799075,0.1261285,0.1329484,0.06544328,0.3166609,0.4268758,-0.1203326,-0.2102961,-0.5333177,-0.1402225,0.4048871,-0.001596538,0.04823092,0.02046524,0.8658494,-2.100967e-41,-0.03462752,0.2152936,0.2097056,0.08406039,-0.1724484,0.1430897,0.20909,-0.2411734,-0.3330961,0.0115852,-0.3047732,-0.1825867,-0.340064,0.09436112,-0.03458805,0.05546824,-0.4575255,-0.7016531,0.2632811,-0.1297578,2.391666e-40,0.03791824,0.4613809,0.08452714,-0.05006146,-0.568336,-0.1800735,-6.526968e-41,0.00646839,-0.01789132,-0.09059453,-2.536827e-40,0.0228302,-1.62999e-41,0.1935151,-0.01553243,-0.09137908,-0.1449279,-0.07830021,0.1752651,-0.04957656,0.1608264,0.01840163,-0.1854639,-0.4708099,0.3183252,0.117236,-0.121299,0.1566706,0.09110983,-0.1481605,0.3121328,-0.10385,-0.05019433,0.03308817,0.08503515,-0.09725765,0.2024006,-0.136942,0.04136927,-0.06805707,0.05737574,-0.2768715,-7.717231e-41,-0.2422773,0.08250521,-0.1111485,-0.1954141,-0.1929289,0.2105706,-0.1780723,-0.1694449,0.2333034,0.1773758,0.05812776,-0.2470958,-0.3300765,0.2842962,0.07451582,0.06521614,0.03691737,-0.1339173,0.09510759,0.0471204,3.9321e-40,-0.1273241,0.1366177,-0.1099711,0.01418862,0.09737947,-0.4252544,2.58625e-40,0.5387683,-0.05776706,-0.3347875,-3.167173e-40,0.02339097,1.855319e-42,-0.1250183,-0.1780063,-0.1343905,0.02552898,-0.01476843,0.06009236,-0.04395213,-0.08519977,0.2715666,-0.2721832,-0.3290886,-0.1132693,0.10695,0.1895177,0.1834952,0.2762873,0.2318374,-0.2351043,-0.3686333,-0.05334188,0.1006212,-0.2030021,0.004964962,0.1010014,-0.1486168,0.0937509,-0.2170794,-0.1161139,-0.3488749,8.258412e-41,-0.08082708,-0.01579594,0.2191917,0.03017063,-0.06421997,0.4065907,0.1013383,-0.004472948,-0.01070404,-0.05529286,0.06450887,0.3423464,-0.0345516,-0.3296115,-0.224539,0.03725092,-0.003394499,0.05283714,0.03321483,0.2003965,-2.099285e-41,0.1205468,0.4752871,0.1655963,0.3638428,0.1236317,0.09892127,-2.655461e-42,0.1569427,0.06095027,0.4350909,7.755767e-41,0.2695258,-4.031073e-40,-0.09913722,0.2317982,0.03492692,-0.0764088,0.320504,0.2311785,-0.02549252,-0.03769468,-0.518954,-0.2042545,0.2991703,0.00554493,-0.0818554,-0.02865412,0.01994562,-0.05549412,0.123807,-0.1118545,0.02325302,-0.2108638,0.03152656,-0.1016174,-0.2843175,-0.1874161,0.2629897,0.1143925,-0.1906999,0.2256997,0.353819,1.369867e-40,-0.02578561,0.05602771,-0.02314534,-0.0611093,-0.04618837,0.315082,-0.3460674,0.005008793,-0.1880001,-0.04136596,0.1756469,-0.09639791,0.02209333,0.09642436,0.4670072,-0.1255378,0.07602063,0.1465335,-0.2759573,0.08214227,9.559098e-41,-0.05698385,-0.00812097,0.2041128,-0.378609,-0.4189062,0.3838259,3.801358e-40,-0.2962579,-0.04803418,-0.05344999,2.657717e-40,-0.2902069,-2.568538e-40,0.2964497,-0.2266008,-0.07919199,-0.1385996,0.07413216,-0.2159977,0.1021695,0.08536276,0.03067978,-0.07948197,0.02838057,0.05794162,0.1880742,-0.1717054,-0.1065608,-0.141333,-0.04195722,-0.005925594,0.2238622,0.08030997,-0.1497462,-0.1839482,0.008773308,-0.2679273,-0.0327682,0.05721896,-0.1593576,0.114468,-0.06657419,4.026099e-40,-0.1679979,0.1286657,0.1480934,0.04488157,-0.2633297,0.2408851,0.1775422,-0.1110125,0.09701179,-0.01543416,-0.1301641,-0.03020888,-0.1330039,0.2188783,-0.02584247,0.1880875,-0.2029959,0.225274,-0.0257838,-0.1576154,-9.123434e-41,0.06830545,0.2887299,0.1661,-0.3838372,0.1485485,-0.2733959,1.995127e-40,0.07945184,0.387403,-0.006444559,-3.014277e-40,0.2402941,1.855277e-40,0.1816393,0.06092415,-0.006862967,0.3325966,0.1182944,0.1382092,0.3377672,0.159073,-0.1658647,-0.008181036,0.1184138,0.05783263,0.1130065,0.1752512,0.2921181,-0.3426255,0.009331322,-0.3190846,-0.1641333,-0.05245485,0.1532167,0.3336852,0.2672529,0.07262267,-0.1261684,0.01961753,0.0221973,0.1404095,-0.1581952,-9.127217e-41,0.04125071,-0.05577895,-0.3120129,0.07520363,0.07500717,0.16045,-0.1707781,-0.004073931,0.1081721,-0.1274793,0.03449937,0.03717569,0.1616615,-0.2700084,0.01837478,-0.2174757,0.06151029,-0.2599625,-0.01018199,0.1560673,2.068555e-40,0.09179363,-0.4262691,0.1511379,0.1786578,0.09868125,0.2023756,-2.906097e-40,0.3025742,0.1600991,-0.04499534,2.784927e-40,0.2963465,-1.281067e-41,-0.2922639,-0.07105705,-0.0759052,-0.1815279,0.03124288,-0.1944884,-0.07461748,-0.3449559,0.1050202,-0.02069465,-0.01702224,0.3615537,0.08825833,0.3071291,-0.2695392,-0.2452364,-0.1744012,0.05573904,0.4146005,-0.07951775,-0.09925896,0.2276224,0.03709062,-0.3928078,0.4224923,0.02249658,-0.1282437,-0.1050297,-0.03868873,1.061315e-40,-0.1827459,0.08755748,0.0267068,-0.007656077,-0.03450086,0.3343819,-0.4512728,-0.01135987,0.134107,0.03075715,-0.07918505,0.1996266,-0.01647783,-0.04975554,-0.1611954,-0.2629935,-0.05548578,-0.3789275,0.1200465,-0.03968126,-3.786981e-40,0.1121224,0.1163184,-0.2361177,-0.2894552,0.01748607,0.2775779,-1.929084e-40,-0.05557914,-0.3267323,0.02058065,3.421284e-40,-0.2960296,1.095913e-40,-0.1120673,0.09912731,-0.01037345,-0.2605736,-0.1531282,0.1131941,0.1694621,-0.0504327,0.02158366,0.1604469,0.0169946,0.05729957,-0.1711763,0.05606638,-0.114296,-0.1743691,-0.128808,-0.1031231,0.4575154,0.08129121,-0.207175,-0.147974,-0.1218912,0.5059808,0.1901285,0.04462733,-0.2876805,-0.1402748,0.2633218,-3.055952e-40,0.09484866,-0.05074719,0.5459082,0.08901532,-0.2503338,-0.09688204,-0.09288426,0.2850285,0.1985934,-0.0003673952,-0.03971272,-0.333279,-0.1363383,0.1033916,0.227454,0.04036929,-0.07646717,0.2074721,-0.156406,-0.124653,3.075976e-40,0.1556417,0.5053871,-0.1970668,0.385043,0.1083161,0.04834559,6.069164e-41,0.1148418,-0.03619425,-0.1662446,-1.185751e-40,-0.3285041,2.336413e-40,-0.2419539,0.1936796,0.2409895,-0.506299,-0.1189916,-0.02860635,-0.06646398,-0.1577941,-0.1315268,-0.2211275,-0.1898573,0.00886633,0.2330969,0.333443,-0.0457871,0.06418337,-0.324109,0.3971302,-0.09346027,-0.1063615,-0.2288835,-0.1601628,0.182859,-0.1725573,0.1153714,0.1755282,-0.2184513,0.1977267,0.5068913,3.807944e-40,0.263128,-0.1289451,0.348593,0.08705203,-0.3187231,-0.04120714,-0.01238335,0.1723285,0.2135483,-0.1706812,0.1016101,-0.2855454,0.07169408,0.1638602,0.1580724,0.3225426,0.01475018,0.3592372,0.2283354,-0.5264371,3.576562e-40,-0.2947788,-0.02067349,0.01822407,-0.1988878,0.1152844,0.1494135,1.25447e-40,0.04136289,0.04670851,-0.1062813,-2.706426e-40,-0.3117043,-1.695711e-40,-0.1304355,-0.06249114,0.1876076,0.0538964,-0.07792769,-0.2285572,0.1179547,-0.08014426,-0.151,0.02639669,-0.5138616,-0.5115588,-0.05125711,-0.3266487,-0.2096606,0.08566287,0.06214077,0.2173776,0.1714933,-0.1222351,-0.06829809,-0.3404462,0.1080712,-0.445891,0.2999582,-0.1337831,0.006496185,0.211526,0.4758582,1.289853e-40,-0.09081744,0.05926267,0.3631603,0.1845473,-0.1022147,-0.08973394,0.0431589,0.3344067,-0.1487759,0.2439417,-0.1500036,-0.06687695,-0.1054755,0.2267484,0.2209355,0.2796554,-0.4125795,0.1045566,0.2854722,-0.307933,-3.942721e-40,0.2701196,0.07404353,0.02777134,0.3357334,-0.1680351,1.751987e-40,-2.973415e-40,2.380806e-41,-1.937085e-40,-3.632964e-40,-1.451423e-40,-2.80334e-40,-2.635044e-40,4.052303e-40,-6.049546e-41,1.638805e-40,-1.221666e-40,-3.243487e-40,1.54276e-40,2.302039e-40,-5.111937e-42,-4.132822e-40,-4.149581e-40,1.701989e-40,3.316215e-40,-2.19072e-40,1.453062e-40,3.671304e-40,-6.904198e-41,-1.796829e-40,-1.208129e-40,-1.764837e-40,-1.422864e-40,-2.504274e-40,1.765734e-40,-1.962378e-40,-2.87524e-40,8.661286e-41,2.211641e-40,-4.583647e-41,-1.708183e-42,3.494026e-40,1.710831e-40,-3.188767e-40,-3.01778e-40,-4.087966e-40,-1.43322e-40,3.153944e-40,2.429151e-40,-2.346124e-40,-5.015668e-41,4.142687e-40,3.361645e-40,-6.841139e-42,1.32476e-40,2.021962e-40,3.17069e-40,1.700125e-40,-1.678139e-40,3.068367e-40,1.626767e-41,-7.708823e-41,1.742963e-40,-6.719506e-41,-5.349036e-41,1.462381e-40,3.665573e-40,-4.094328e-40,-4.117575e-41,0.09588868,-1.867034e-40,0.0712399,-0.3386515,0.09410901,2.946048e-40,-0.2681856,2.763248e-40,0.151709,-0.2064465,-0.2628102,-0.1681941,-0.1336091,-0.1821337,-0.03587051,-0.1546122,-0.05926929,0.3158578,-0.8091639,-0.2606682,0.1738023,-0.2385007,-0.2608959,-0.1562133,-0.1457186,-0.1700167,-0.19285,0.07763596,-0.1500496,-0.1407031,0.2037729,-0.414847,0.2452919,0.2093138,-0.2227381,-0.187337,0.1355431,-1.015507e-40,-0.1324681,0.3091247,-0.240965,-0.04049429,0.173932,0.1564218,-0.03702264,-0.1776156,0.1353169,-0.05147641,0.1389603,0.02168074,0.2837656,0.2500993,0.3276635,0.2547772,-0.5058709,-0.0129074,-0.1675531,0.09818389,-3.988348e-40,0.247557,0.03967109,0.04883001,0.2709996,-0.1996021,-0.07866359,3.53982e-41,0.2684976,-0.08929152,0.636732,-3.245295e-40,0.3247459,4.750402e-42,-0.1975283,-0.00186702,0.2301378,0.1128912,-0.1025531,0.1173657,0.0925355,0.1137386,-0.04964762,-0.07275082,0.09643567,-0.01659339,0.1862954,-0.0425311,0.04459305,0.06980338,0.01321757,0.2002335,-0.0297114,0.005826354,0.1052587,0.1783069,0.06341977,-0.01353054,-0.2709717,0.03894225,-0.09487584,-0.1322995,0.03446214,-1.968068e-40,-0.1756136,-0.4515693,0.1857743,0.2389815,0.03783855,-0.09896343,0.1122994,0.05480917,-0.09980988,0.01026341,-0.1293044,-0.3866748,-0.3021498,0.3779443,0.03390986,-0.1036121,0.01654367,0.09450641,0.1279977,-0.1996232,2.041047e-40,0.02275085,0.07682424,-0.0309945,0.112696,0.1284091,0.01184877,-3.55309e-40,0.5789952,0.4250296,-0.2710134,3.208175e-40,0.2208447,2.857962e-40,0.2697429,-0.07326929,-0.4034303,-0.01463775,-0.3063928,-0.4207969,0.14296,0.05131353,0.3129046,-0.02818259,-0.3421838,0.1827357,-0.2029957,0.08404909,0.2532871,0.1838317,0.05715581,-0.3513317,-0.5190694,0.3239899,-0.0649229,-0.001467304,-0.3943774,-0.3375494,-0.3279178,0.01278507,-0.2627124,-0.4115815,-0.5999433,3.734264e-40,-0.1425039,-0.05228443,-0.04593046,-0.09984432,0.007774588,-0.003638812,0.188067,0.06989943,0.211184,-0.1359672,0.1593684,0.3005673,0.07884403,-0.06223704,0.01740398,-0.1687829,0.3288113,-0.2512006,0.07704201,0.2303556,2.651355e-40,0.1034558,0.001747414,0.4067568,-0.1119262,-0.01274911,-0.1644627,-3.824998e-40,-0.3505815,-0.2288945,-0.246794,-1.513164e-40,0.2454449,1.667447e-40,0.565887,-0.09796558,0.2576352,0.175672,0.4078615,-0.2743157,0.099591,0.1567058,-0.2733563,-0.555899,-0.04859788,0.07052377,-0.1072934,-0.004280602,0.267922,-0.2229621,0.15056,-0.09124225,0.3644118,0.006632636,0.07574768,0.2223571,0.0177677,-0.2893767,-0.06773745,-0.1861056,-0.1390284,0.08307572,0.3049625,3.748501e-40,0.02044381,-0.06361152,0.1114037,-0.07061031,-0.1449018,0.2504894,0.3398929,0.1117433,0.2284824,0.1224043,0.09387075,-0.2076691,-0.1563278,0.10356,0.04615922,-0.3180108,0.03260755,0.09631697,-0.116803,-0.1588933,2.011984e-41,0.09367667,-0.2101758,-0.0603981,-0.1929812,0.2929171],"b2":[0.1509008,0.1817206,0.08539355,0.05346615,0.1354823,0.04172451,0.05309338,0.1746306,-0.01169236,-0.06477664,0.05075768,-0.07042425,0.1080149,0.04594664,0.02460594,-0.1382974,0.02871192,0.02886842,0.01778626,0.03884347,0.1250258,0.102273,0.0001411832,0.07587472,-0.08643404,0.1272119,0.1823674,-0.0184412,0.1167307,0.0470169,0.02329514,0.08418789],"W3":[0.1942869,0.1619791,-0.08758204,-0.1269322,-0.02210667,-0.1712873,-0.03039689,0.04532313,0.4074779,3.463954e-40,0.1451903,0.00922034,0.05497909,-0.01106283,0.05003904,-0.2606113,-0.006615961,0.1665209,0.1375621,-0.1904014,0.1003645,0.07685227,0.1235504,-0.09603554,-0.02675766,0.06770241,0.02394323,-1.419571e-40,0.0006252308,-0.1299425,-0.2632494,0.1391032,-0.06233161,0.07254843,0.2151646,0.1496815,0.367,-0.105211,-0.1736844,0.266505,-0.01233997,-2.165976e-29,-0.3930708,0.1647256,-0.2085366,-0.36769,-0.1175578,-0.3775987,-0.1929553,0.304495,-0.06845067,-0.02374774,-0.1787749,0.1082804,-0.01818322,-0.238403,-0.2807317,0.237445,0.1990795,1.095031e-40,0.1801686,0.04490719,0.06463656,-0.08387642],"b3":[0.03813128,-0.0327843]};
globalThis.RicoModels={"rico":{"genes":[-2.14548,-0.78743,-0.25179,1.31559,-0.03954,-0.45807,-0.07278,1.00845,2.18393,-1.91738,0.73407,1.07832,0.09535,0.29555,0.25753,0.63043,-0.64347,0.73722,-1.3161,0.73287],"strategy":{"nudge":0.18,"mix":1,"trigger":215,"guard":254,"edge":0.7}},"neutral":{"genes":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"strategy":{"nudge":0.18,"mix":0,"trigger":215,"guard":254,"edge":0.7}},"plain":{"genes":[-2.14548,-0.78743,-0.25179,1.31559,-0.03954,-0.45807,-0.07278,1.00845,2.18393,-1.91738,0.73407,1.07832,0.09535,0.29555,0.25753,0.63043,-0.64347,0.73722,-1.3161,0.73287],"strategy":{"nudge":0.18,"mix":0,"trigger":215,"guard":254,"edge":0.7}},"predict":{"genes":[-2.14548,-0.78743,-0.25179,1.31559,-0.03954,-0.45807,-0.07278,1.00845,2.18393,-1.91738,0.73407,1.07832,0.09535,0.29555,0.25753,0.63043,-0.64347,0.73722,-1.3161,0.73287],"strategy":{"nudge":0.18,"mix":1,"trigger":215,"guard":254,"edge":0.7}},"evolved":{"gen":29,"genes":[-2.14548,-0.78743,-0.25179,1.31559,-0.03954,-0.45807,-0.07278,1.00845,2.18393,-1.91738,0.73407,1.07832,0.09535,0.29555,0.25753,0.63043,-0.64347,0.73722,-1.3161,0.73287]},"base":"base","direct":"direct","chaser":"chaser"};
globalThis.Rico=globalThis.RicoLibrary(globalThis.Arena,globalThis.Pilot,globalThis.Duel,globalThis.RicoModels);

return globalThis.Rico;})();
/* Appended to a self-contained Node.js bot after the shared engine. */
if (require.main===module){
 const argv=process.argv.slice(2),arg=(name,fallback)=>{const i=argv.indexOf('--'+name);if(i<0)return fallback;if(!argv[i+1])throw Error('Missing --'+name);return argv[i+1]};
 if(argv.includes('--help')){
  console.log('node rico.cjs --as rico --vs base --maps 32 --seed 2000');
  console.log('node rico.cjs --vs ./my-bot.cjs --maps 8 --seed 7');
  console.log('profiles: '+module.exports.profiles.join(', '));
  process.exit(0)
 }
 const side=name=>{
   if(!name.endsWith('.cjs'))return name;
   const api=require(require('node:path').resolve(name));if(typeof api!=='function')throw Error('A bot must export a factory');return api
 };
 const left=arg('as','rico'),right=arg('vs','base');
 const result=module.exports.compete(side(left),side(right),{maps:Number(arg('maps',16)),seed:Number(arg('seed',20261227))});
 console.log(JSON.stringify({left,right,...result},null,2))
}
