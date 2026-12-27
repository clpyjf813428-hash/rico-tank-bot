const {Pool,read,save,seeds}=require('./pool'),D=require('../engine/duel');
const pool=new Pool(+process.argv[3]||4),n=+process.argv[2]||60;
const champ=read('reports/league/champion.json');
const sets=[{trigger:110,guard:0,nudge:.065},{trigger:0,guard:156},{trigger:175,guard:165,nudge:.06},{trigger:150,guard:0,nudge:.035},{trigger:125,guard:260,nudge:.09},{trigger:152,guard:220,nudge:.078,late:1},{trigger:205,guard:180,nudge:.114},{trigger:88,guard:145,nudge:.043},{trigger:180,guard:0,nudge:0},{trigger:260,guard:258,nudge:.074,edge:.4}];
(async()=>{
 const results=await Promise.all(sets.map(async strategy=>{
  const {stats}=await pool.batches({genes:champ.genes,strategy},champ,seeds(60403000,n));
  return {strategy,stats,score:D.score(stats)};
 }));
 results.sort((a,b)=>b.score-a.score);save('reports/trial-'+champ.gen+'.json',{champ,results});
 console.log('anchor G',champ.gen);for(const r of results)console.log(JSON.stringify(r.strategy),r.stats.wins,r.stats.losses,r.stats.draws,r.score.toFixed(3));
 await pool.close()
})().catch(e=>{console.error(e);process.exit(1)})
