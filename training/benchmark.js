'use strict';
// Strict held-out split. The training, promotion, prediction and selection modules do not use it.
const {Pool,save,read,seeds,sum}=require('./pool'),D=require('../engine/duel'),A=require('../engine/arena');
const fs=require('node:fs'),crypto=require('node:crypto');
const pool=new Pool(+process.argv[2]||6),model=read('reports/deployed.json');
const mapCount=600,firstSeed=1362000000;
const opponents=['neutral','base','evolved','direct','chaser',model.rico.strategy.mix?'plain':'predict'];
function percent(x){return +(x*100).toFixed(3)}
function metric(rows){
 const pairs=[];
 for(let i=0;i<rows.length;i+=2)pairs.push((rows[i][2]+rows[i+1][2]+2)/4);
 const mean=pairs.reduce((a,b)=>a+b,0)/pairs.length;
 const sd=Math.sqrt(pairs.reduce((s,x)=>s+(x-mean)**2,0)/(pairs.length-1)/pairs.length);
 const count=k=>rows.reduce((n,r)=>n+Number(r[2]===k),0);
 return {maps:pairs.length,winPoints:percent(mean),winPct:percent(count(1)/rows.length),lossPct:percent(count(-1)/rows.length),drawPct:percent(count(0)/rows.length),
  interval:[percent(Math.max(0,mean-1.96*sd)),percent(Math.min(1,mean+1.96*sd))],
  byMap:[0,1,2].map(t=>{const a=rows.filter(r=>r[0]%3===t);return percent(a.reduce((s,v)=>s+(v[2]+1)/2,0)/a.length)}),
  bySide:[0,1].map(t=>percent(rows.filter(r=>r[1]===t).reduce((s,v)=>s+(v[2]+1)/2,0)/pairs.length))}
}
async function run(){
 const checks={},rows=['map,side,result,ticks,shots,opponentShots,bounces,selfHit,opponent'];
 const sumHash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 const before=Object.fromEntries(['engine/arena.js','engine/pilot.js','engine/duel.js','engine/expert.js','engine/forecast.js','reports/deployed.json','reports/movement.json'].map(n=>[n,sumHash(n)]));
 for(const vs of opponents){
  const {stats,records}=await pool.batches(model.rico,model[vs],seeds(firstSeed,mapCount),true);
  checks[vs]={...stats,...metric(records)};
  rows.push(...records.map(row=>row.concat([vs]).join(',')));
  console.log(vs,'W L D',stats.wins,stats.losses,stats.draws,'points',checks[vs].winPoints,'CI',checks[vs].interval,'self',stats.mySuicides)
 }
 for(const [name,hash] of Object.entries(before))if(hash!==sumHash(name))throw Error('File changed '+name);
 const csv=rows.join('\n')+'\n';fs.writeFileSync('reports/heldout.csv',csv);
 save('reports/heldout.json',{firstSeed,mapCount,checks,order:opponents,battles:pool.battles,engineFiles:before,scoreSheet:sumHash('reports/heldout.csv')});
 await pool.close()
}
run().catch(e=>{console.error(e);process.exit(1)})
