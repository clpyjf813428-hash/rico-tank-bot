const A=require('../engine/arena'),P=require('../engine/pilot'),D=require('../engine/duel');
const model=require('../reports/league/champion.json');
let draws=0,stall=0,sumDist=[],ending=[],defaulted=0;
for(let k=0;k<32;k++){
 const s=D.init(551513+k,model,model);let segments=[],prev='';
 while(!s.g.ended){
  const [a,b]=s.g.units;const dd=Math.round(Math.hypot(a.x-b.x,a.y-b.y));
  if(s.g.tick%90===0)segments.push([A.cell(a.x,a.y),A.cell(b.x,b.y),dd,s.g.bullets.length,a.shots,b.shots].join('/'));
  D.tick(s);
  if(s.g.tick%5===0){sumDist.push(dd);if(dd<140)defaulted++}
  if(s.g.ended&&s.g.winner!==2)ending.push(dd)
 }
 if(s.g.winner===2){
  draws++;if(s.g.units.every(p=>p.shots<1))stall++;
  if(draws<4)console.log(k,segments.join(' '))
 }
}
console.log('g',model.gen,'draws',draws,'stalls',stall,'distance',Math.floor(sumDist.reduce((a,b)=>a+b)/sumDist.length),'distance end',ending.join('/'),'under140',(defaulted/sumDist.length).toFixed(3))
