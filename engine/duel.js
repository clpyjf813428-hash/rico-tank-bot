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
