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
