/* Routes are player input only. They are never consulted by a bot. */
(function(root,init){
 if(typeof module==='object')module.exports=init(require('../engine/arena'));else root.MouseRoute=init(root.Arena)
})(globalThis,A=>{
 const {COL,ROW,C,cell,cx,cy,W,H,R,HALF,visible,expand,clamp,DT,V}=A;
 const CACHE=new WeakMap(),PAD=2.25,STEP=V*DT;
 const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function free(boxes,x,y){
  for(const b of boxes)if(x>b.x0-.0001&&x<b.x1+.0001&&y>b.y0-.0001&&y<b.y1+.0001)return false;
  return true
 }
 function graph(board){
  if(CACHE.has(board))return CACHE.get(board);
  const zones=board.bodyBoxes.map(r=>expand(r,PAD)),points=[],links=[],seen=new Set();
  function add(x,y){
   if(!(x>0&&x<W&&y>0&&y<H&&free(zones,x,y)))return;
   const id=x+','+y;if(seen.has(id))return;seen.add(id);points.push({x,y})
  }
  for(let i=0;i<COL*ROW;i++)add(cx(i),cy(i));
  for(const b of zones)if(b.x0>=0&&b.x1<W||b.y0>=0&&b.y1<H){
   for(const x of [b.x0-1,b.x1+1])for(const y of [b.y0-1,b.y1+1])add(x,y)
  }
  for(let i=0;i<points.length;i++){
   const p=points[i];links.push([]);
   for(let j=0;j<i;j++){
    const q=points[j];const w=len(p,q);if(w>300)continue;
    if(visible(zones,p.x,p.y,q.x,q.y)){
     links[i].push([j,w]);links[j].push([i,w])
    }
   }
  }
  const net={points,links,zones};CACHE.set(board,net);return net
 }
 function snap(net,raw,unit){
  const margin=R+HALF+PAD+.5;
  const x=clamp(raw.x,margin,W-margin),y=clamp(raw.y,margin,H-margin);
  if(free(net.zones,x,y))return {x,y};
  let best=1e9,goal;
  function tryPt(a,b){
   if(a<margin||a>W-margin||b<margin||b>H-margin||!free(net.zones,a,b))return;
   const s=(a-x)**2+(b-y)**2+Math.hypot(unit.x-a,unit.y-b)*.015;
   if(s<best){best=s;goal={x:a,y:b}}
  }
  const current=cell(x,y),limit=C/2-margin;tryPt(clamp(x,cx(current)-limit,cx(current)+limit),clamp(y,cy(current)-limit,cy(current)+limit));for(const r of net.zones){
   if(x<r.x0-40||x>r.x1+40||y<r.y0-40||y>r.y1+40)continue;
   for(const a of [r.x0-.6,r.x1+.6]){tryPt(a,y);for(const b of [r.y0-.6,r.y1+.6])tryPt(a,b)}
   tryPt(x,r.y0-.6);tryPt(x,r.y1+.6)
  }
  if(!goal)for(const p of net.points)tryPt(p.x,p.y);
  return goal
 }
 function plan(board,unit,raw){
  if(!Number.isFinite(raw.x)||!Number.isFinite(raw.y)||len(unit,raw)<=R+5)return [];
  const net=graph(board),{zones,points,links}=net,goal=snap(net,raw,unit);
  if(!goal||len(unit,goal)<1)return [];
  const clear=(x,y)=>visible(zones,x.x,x.y,y.x,y.y);
  const id=cell(unit.x,unit.y),r=C/2-R-HALF-PAD-1;const begin=free(zones,unit.x,unit.y)?{x:unit.x,y:unit.y}:{x:clamp(unit.x,cx(id)-r,cx(id)+r),y:clamp(unit.y,cy(id)-r,cy(id)+r)};
  let initial=len(begin,unit)>.025?[begin]:[];
  if(clear(begin,goal))return initial.concat(goal);
  // A* over cell centres and expanded corners. The Euclidean heuristic is admissible.
  const costs=new Float64Array(points.length).fill(Infinity),rank=costs.slice();
  const done=new Uint8Array(points.length),parent=new Int32Array(points.length).fill(-1);
  for(let i=0;i<points.length;i++){
   const p=points[i];
   if(clear(begin,p)){costs[i]=len(begin,p);rank[i]=costs[i]+len(p,goal)}
  }
  for(;;){
   let best=Infinity,k=-1;
   for(let i=0;i<points.length;i++)if(!done[i]&&rank[i]<best){best=rank[i];k=i}
   if(k<0)break;
   if(clear(points[k],goal)){
     const chain=[goal];for(let v=k;v!==-1;v=parent[v])chain.push(points[v]);
     const res=initial.slice();let a=begin;
     for(let i=chain.length-1;i>=0;){
       let j=0;while(j<i&&!clear(a,chain[j]))j++;
       a=chain[j];if(len(a,res.at(-1)||begin)>.001)res.push(a);i=j-1
     }
     return res
   }
   done[k]=1;
   for(const [j,w] of links[k]){
    const s=costs[k]+w;if(done[j]||s>=costs[j])continue;
    costs[j]=s;parent[j]=k;rank[j]=s+len(points[j],goal)
   }
  }
  // Contiguous cells have a clear centre-to-centre corridor by construction.
  const path=[],N=COL*ROW,to=cell(goal.x,goal.y);let i=cell(unit.x,unit.y);
  for(let n=0;n<N;n++){
    path.push(points[i]);if(i===to)break;
    i=board.links[i].find(j=>board.dist[j*N+to]<board.dist[i*N+to])
  }
  return path.concat(goal)
 }
 function driver(){
  let route=[],previous=null,blocked=0;
  function stop(){route=[];previous=null;blocked=0}
  function set(board,p,pos){route=plan(board,p,pos);previous=null;blocked=0;return route}
  function command(board,p){
   while(route.length&&len(p,route[0])<.06)route.shift();
   if(!route.length)return null;
   if(previous&&len(p,previous)<.02)blocked++;else blocked=0;
   if(blocked>9){
     // An occupied goal should not hold the player in a permanent collision.
     stop();return null
   }
   previous={x:p.x,y:p.y};
   const q=route[0],d=Math.max(STEP,len(p,q));return{dx:(q.x-p.x)/d,dy:(q.y-p.y)/d}
  }
  return {set,command,stop,get path(){return route}}
 }
 return {graph,snap,plan,driver}
});
