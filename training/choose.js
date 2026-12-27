'use strict';
const {Pool,save,read,seeds,sum}=require('./pool'),D=require('../engine/duel'),P=require('../engine/pilot');
const f=read('reports/fine.json'),pool=new Pool(+process.argv[2]||6);
if(f.completed!==f.rounds)throw Error('Wait for finetune to finish.');
const champion=f.champion,ablated={...champion,strategy:{...champion.strategy,mix:0}};
const evo=read('reports/league/champion.json');
const strongerRule={genes:P.zero(),strategy:{...champion.strategy,mix:0}};
const scores=rs=>rs.map(({stats})=>+D.score(stats).toFixed(5));
async function main(){
 const compare=await pool.batches(champion,ablated,seeds(82000000,320),true);
 const rivals=[strongerRule,'base',evo];
 const paired=await Promise.all([champion,ablated].map(m=>Promise.all(rivals.map((r,i)=>pool.batches(m,r,seeds(82001000+1000*i,160))))));
 const agg=paired.map(r=>r.reduce((s,c)=>sum(s,c.stats),D.stats()));
 // Fixed gate: extra complexity is justified only on positive head-to-head and
 // non-inferior league performance (at most 1 pp lower on the secondary metric).
 const enable=D.score(compare.stats)>.505&&D.score(agg[0])>=D.score(agg[1])-.01;
 const pick=enable?champion:ablated;
 const stats={withNet:champion,without:ablated,head:compare.stats,otherOpponents:['neutral+guard','base','evolved'],league:paired.map(a=>a.map(r=>r.stats)),points:[scores(paired[0]),scores(paired[1])],agg,games:pool.battles,enable};
 save('reports/selection.json',stats);save('reports/deployed.json',{rico:pick,neutral:strongerRule,plain:ablated,predict:champion,evolved:evo,base:'base',direct:'direct',chaser:'chaser'});
 console.log('Neural vs without',compare.stats,'points',stats.points,'deployed neural',enable,'games',pool.battles);await pool.close()
}
main().catch(e=>{console.error(e);process.exit(1)})
