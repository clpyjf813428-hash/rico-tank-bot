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
