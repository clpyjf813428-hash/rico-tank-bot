const A=require('../engine/arena.js'),P=require('../engine/pilot.js'),D=require('../engine/duel');
const count=+process.argv[2]||48;
for(const opponent of ['base','direct','chaser']){
 const start=Date.now(),bad=[];
 const stats=D.pairs('base',opponent,Array.from({length:count},(_,i)=>i+1313),(r,j)=>{if(r.winner===2)bad.push([r.seed,j,r.shots,r.moved])});
 console.log(opponent,JSON.stringify(stats),'score',D.score(stats).toFixed(3),'ms per battle',((Date.now()-start)/count/2).toFixed(2),JSON.stringify(bad.slice(0,4)));
}
