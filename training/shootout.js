const {Pool,save,read,seeds,sum}=require('./pool'),P=require('../engine/pilot'),D=require('../engine/duel');
const pool=new Pool(+process.argv[2]||5);
const champ=read('reports/league/champion.json'),candidate={genes:champ.genes,strategy:{nudge:.114,trigger:205,guard:180}};
const options=[candidate.strategy,{nudge:.08,trigger:160,guard:200,late:1}];
for(const nudge of [.09,.14,.18])for(const mix of [.68,1.0,1.32])options.push({nudge,mix,trigger:nudge>.12?215:145,guard:254,edge:.7});
for(const guard of [0,145,220])options.push({nudge:.125,mix:.94,trigger:245,guard,edge:.88,late:1});
(async()=>{
 let results=[];
 for(const [i,strategy] of options.entries()){
  const model={genes:champ.genes,strategy};
  const tests=await Promise.all([pool.batches(model,candidate,seeds(61030000,96)),pool.batches(model,champ,seeds(61034000,60)),pool.batches(model,'base',seeds(61037000,50))]);
  const total=tests.reduce((s,p)=>sum(s,p.stats),D.stats());
  const score=D.score(total);
  results.push({i,model,tests:tests.map(t=>t.stats),total,score});
  console.log(i,JSON.stringify(strategy),tests.map(t=>(100*D.score(t.stats)).toFixed(1)).join(' / '),total.wins,total.losses,total.draws,score.toFixed(4));
  save('reports/shootout.json',{champ,results,games:pool.battles});
 }
 results.sort((a,b)=>b.score-a.score);
 save('reports/shootout-winner.json',results[0].model);
 await pool.close()
})().catch(e=>{console.error(e);process.exit(1)})
