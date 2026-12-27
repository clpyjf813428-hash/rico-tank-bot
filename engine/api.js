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
