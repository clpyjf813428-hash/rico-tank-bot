'use strict';
/* Paired, recursive population self-play. Candidates are evaluated on the SAME maps
   and face the same opponents from both sides. Fresh maps at each elimination stage.
   The promotion gate is independent of all three selection stages. */
const A=require('../engine/arena'),P=require('../engine/pilot'),D=require('../engine/duel');
const {Pool,sum,save,read,seeds}=require('./pool');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const args=process.argv.slice(2),arg=(s,f)=>args.includes('--'+s)?args[args.indexOf('--'+s)+1]:f;
const name=arg('run','league'),generations=+arg('gens',36),population=+arg('pop',32),workers=+arg('workers',7);
if(!/^[\w-]{1,48}$/.test(name)||generations<1||generations>250||population<10||population>100||workers<1||workers>24)throw Error('invalid arguments');
const out=path.join(__dirname,'..','reports',name);fs.mkdirSync(out,{recursive:true});
const seed=+arg('seed',101427),offset=+arg('offset',10000000),restart=+arg('resume',0);
const pool=new Pool(workers),startTime=Date.now(),archive=[{gen:0,genes:P.zero()}],log=[];
let champion=archive[0],mean=P.zero(),noGain=0,prevGames=0;
const q=a=>a.map(v=>+A.clamp(v,-2.65,2.65).toFixed(5));
const sc=s=>+D.score(s).toFixed(5);
function line(r){return r.wins+'-'+r.losses+'-'+r.draws}
if(restart){
 const c=read(path.join(out,'checkpoint.json'));
 if(c.seed!==seed||c.offset!==offset||c.population!==population)throw Error('resume arguments mismatch')
 archive.splice(0,1,...c.archive);log.push(...c.log);mean=c.mean;champion=archive.at(-1);noGain=c.noGain;prevGames=c.games;
}else if(fs.existsSync(path.join(out,'checkpoint.json'))){throw Error('This run already exists. Use --resume 1 or --run newname')}
save(path.join(out,'gen-000.json'),archive[0]);
function summaries(p,vs,keys){return pool.batches(p,vs,keys).then(r=>r.stats)}
async function main(){
 console.log('Training',name,'workers',workers,'generations',generations,'pop',population,'training seed block',offset);
 for(let gen=log.length+1;gen<=generations;gen++){
  const rnd=A.rand(seed^Math.imul(gen,0x49c3a72b)),G=offset+gen*10000;
  const gauss=()=>Math.sqrt(-2*Math.log(1-rnd()))*Math.cos(A.TAU*rnd());
  const pick=()=>archive[Math.floor(rnd()*Math.max(1,archive.length-1))];
  const perm=Array.from({length:P.DIM},()=>1);
  const sigma=(.59+Math.min(5,noGain)*.105)*Math.max(.35,1-.027*gen);
  const propose=[];
  for(let i=0;i<population;i++){
   let origin;
   if(i===0)origin=champion.genes;
   else if(i===1)origin=mean;
   else if(i<population*.46)origin=champion.genes;
   else if(i<population*.83)origin=mean;
   else if(i===population-1)origin=P.zero();
   else {const old=pick().genes;origin=champion.genes.map((v,j)=>rnd()<.27?old[j]:v)}
   const scale=i<2?0:i===population-1?1.12:i%5===0?sigma*1.8:i%5===1?sigma*.44:sigma;
   const genes=q(origin.map((v,j)=>v+(i%5===2&&rnd()<.69?0:gauss()*scale*perm[j])));
   propose.push({i,genes,record:D.stats(),stages:[]})
  }
  const league=[champion,champion,champion,pick(),pick(),archive[0],'direct'];
  async function stage(candidates,phase,amounts,keep){
   const tests=amounts.map((n,i)=>[league[i],seeds(G+phase*1000+i*112,n)]);
   await Promise.all(candidates.map(async c=>{
    const results=await Promise.all(tests.map(([op,list])=>summaries(c.genes,op,list)));
    const current=D.stats();for(const s of results){sum(c.record,s);sum(current,s)}
    // Terminal outcomes dominate. Self-inflicted deaths only break close ties.
    const games=c.record.wins+c.record.losses+c.record.draws;
    c.stages.push(sc(current));
    c.value=(c.record.wins+.5*c.record.draws-.035*c.record.mySuicides)/games;
   }));
   return candidates.sort((a,b)=>b.value-a.value||a.i-b.i).slice(0,keep)
  }
  const round1=await stage(propose,0,[5,3,2,3,2,2,1],12);
  const round2=await stage(round1,1,[10,8,6,5,4,5,2],5);
  const finals=await stage(round2,2,[24,15,12,11,10,10,6],5);
  const c=finals[0],parent=champion.gen;
  const mix=[.36,.27,.18,.12,.07];
  mean=q(mean.map((v,i)=>.25*v+.75*finals.reduce((a,p,j)=>a+mix[j]*p.genes[i],0)));
  const gates=await Promise.all([summaries(c.genes,champion,seeds(G+4000,116)),summaries(c.genes,pick(),seeds(G+4500,48)),summaries(c.genes,archive[0],seeds(G+4700,40))]);
  const promote=sc(gates[0])>=.534&&sc(gates[1])>=.49&&sc(gates[2])>=.5&&c.i!==0;
  if(promote){champion={gen,genes:c.genes};archive.push(champion);noGain=0;mean=q(mean.map((v,i)=>.53*v+.47*c.genes[i]))}
  else {noGain++;if(noGain>4)mean=q(mean.map((v,i)=>.65*v+.35*champion.genes[i]))}
  const report={gen,parent,champion:champion.gen,promote,sigma:+sigma.toFixed(4),candidate:c.genes,candidateIndex:c.i,rounds:c.stages,gates,fitness:+c.value.toFixed(5),best:champion.genes,
   archiveOpponents:league.map(p=>p.gen??p),games:prevGames+pool.battles};
  log.push(report);
  save(path.join(out,'gen-'+String(gen).padStart(3,'0')+'.json'),report);
  save(path.join(out,'checkpoint.json'),{seed,offset,population,archive,mean,noGain,log,games:report.games,geneNames:P.geneNames});
  save(path.join(out,'champion.json'),champion);
  console.log('G'+gen,(promote?'PROMOTE':'retain '),'best G'+champion.gen,'vs previous',line(gates[0]),'vs base',line(gates[2]),'games',report.games,Math.round((Date.now()-startTime)/1000)+'s')
 }
 await pool.close()
}
main().catch(e=>{console.error(e);process.exit(1)})
