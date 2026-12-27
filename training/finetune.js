'use strict';
const path=require('node:path');
const {Pool,seeds,save,read,sum}=require('./pool');
const D=require('../engine/duel'),A=require('../engine/arena');
const initial=read('reports/shootout-winner.json');
const elite=read('reports/league/champion.json');
const past=read('reports/league/checkpoint.json').archive;
const pool=new Pool(+process.argv[2]||6);
const rounds=+process.argv[3]||18;
const rng=A.rand(20761228),n=()=>Math.sqrt(-2*Math.log(1-rng()))*Math.cos(Math.PI*2*rng());
const info=[],archive=[initial],start=Date.now();
function keys(m){return [...m.genes,(m.strategy.nudge-.15)/.06,(m.strategy.mix-1)/.32,(m.strategy.trigger-215)/83,(m.strategy.guard-220)/84,(m.strategy.edge-.7)/.24]}
function decode(a){
 const b=a.map(x=>+A.clamp(x,-2.65,2.65).toFixed(5));
 return {genes:b.slice(0,20),strategy:{nudge:+A.clamp(.15+.06*b[20],0,.29).toFixed(5),mix:+A.clamp(1+.32*b[21],0,1.42).toFixed(5),trigger:Math.round(215+83*b[22]),guard:Math.round(220+84*b[23]),edge:+A.clamp(.7+.24*b[24],.22,.99).toFixed(5)}}
}
function fitness(s){
 const total=s.wins+s.losses+s.draws;
 return (s.wins+.37*s.draws-.047*s.mySuicides-.22*s.stalled)/total
}
async function run(){
 let best=initial,mean=keys(initial),parent=0;
 const tough=[...past.slice(2),elite,initial];
 for(let g=1;g<=rounds;g++){
  const origin=76000000+12000*g;
  const rows=[];
  const spread=.46*Math.max(.48,1-g*.029);
  for(let i=0;i<26;i++){
   const z=keys(best),u=i===0?best:decode((i%3===0?mean:z).map((v,j)=>v+((i%4===1&&rng()<.63)?0:n()*spread*(i%5===4?1.65:1)*(j>=20?1.3:1))));
   rows.push({model:u,s:D.stats(),i})
  }
  const set=[best,initial,tough[Math.floor(rng()*tough.length)],elite,archive[Math.floor(rng()*archive.length)],'base','direct'];
  async function stage(rows,id,amount,cut){
   const replay=amount.map((v,i)=>[set[i],seeds(origin+id*1350+i*150,v)]);
   await Promise.all(rows.map(async e=>{
    const outs=await Promise.all(replay.map(([p,k])=>pool.batches(e.model,p,k)));
    for(const o of outs)sum(e.s,o.stats);
    e.fitness=fitness(e.s);
   }));
   return rows.sort((a,b)=>b.fitness-a.fitness||a.i-b.i).slice(0,cut)
  }
  const mid=await stage(rows,0,[8,4,3,3,2,2,2],9);
  const end=await stage(mid,1,[18,8,5,6,6,3,3],4);
  const top=await stage(end,2,[35,20,12,12,8,6,4],4);
  mean=mean.map((v,k)=>.2*v+.8*top.reduce((t,e,i)=>t+keys(e.model)[k]*[.46,.27,.17,.1][i],0));
  const win=top[0],m=win.model;
  const judges=[best,initial,elite,'base'];
  const scores=await Promise.all(judges.map((v,i)=>pool.batches(m,v,seeds(origin+5900+i*500,[130,75,60,64][i]))));
  const [a,b,c,d]=scores.map(o=>o.stats),vote=D.score(a)>=.527&&D.score(b)>.49&&D.score(c)>.51&&D.score(d)>.58&&win.i!==0;
  info.push({gen:g,parent,candidate:m,promoted:vote,judges:scores.map(o=>o.stats),games:pool.battles});
  if(vote){parent=g;best=m;archive.push(m);mean=keys(best).map((v,i)=>.6*v+.4*mean[i])}
  save('reports/fine.json',{initial,archive,champion:best,parent,info,rounds,completed:g,games:pool.battles});
  console.log('F'+g, (vote?'promote':'retain'),'champion',parent,'v parent',a.wins,a.losses,a.draws,'v base',d.wins,d.losses,d.draws,'games',pool.battles,Math.round((Date.now()-start)/1000)+'s')
 }
 await pool.close()
}
run().catch(e=>{console.error(e);process.exit(1)})
