'use strict'
const eq=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const j=f=>JSON.parse(fs.readFileSync(f,'utf8')),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const test=j('reports/heldout.json'),profiles=j('reports/deployed.json');
for(const [f,expected] of Object.entries(test.engineFiles))eq.equal(hash(f),expected,f);
eq.equal(hash('reports/heldout.csv'),test.scoreSheet);
const rows=fs.readFileSync('reports/heldout.csv','utf8').trim().split(/\r?\n/).slice(1).map(r=>r.split(','));
eq.equal(rows.length,test.battles);eq.equal(rows.length,7200);
const keys=new Set(),tallies={};
for(const [seed,side,res,ticks,shots,op,bank,self,name] of rows){
 const k=[seed,side,name].join(':');eq.ok(!keys.has(k));keys.add(k);
 eq.ok(+seed>=test.firstSeed&&+seed<test.firstSeed+test.mapCount);eq.ok(['0','1'].includes(side));
 eq.ok(['0','1','-1'].includes(res));eq.ok(+ticks>0&&+ticks<=1800);eq.ok(+bank<=5&&+bank>=-1);
 const s=tallies[name]??={wins:0,draws:0,losses:0,shots:0,enemyShots:0,ticks:0,bankWins:0,mySuicides:0};
 s[res==='0'?'draws':res==='1'?'wins':'losses']++;s.shots+= +shots;s.enemyShots+= +op;s.ticks+= +ticks;
 if(+bank>0&&res==='1'&&self==='0')s.bankWins++;
 if(res==='-1'&&self==='1')s.mySuicides++;
}
for(const name of test.order){
 const s=tallies[name]; for(const k of Object.keys(s))eq.equal(s[k],test.checks[name][k],name+' '+k);
 eq.equal(s.wins+s.draws+s.losses,2*test.mapCount);eq.equal(+((s.wins+s.draws*.5)/test.mapCount*50).toFixed(3),test.checks[name].winPoints)
}
eq.deepEqual(j('dist/rico-policy.json'),profiles.rico);
const ck=j('reports/league/checkpoint.json'),fine=j('reports/fine.json');
eq.equal(ck.games+fine.games,186552);
eq.deepEqual(ck.archive.map(c=>c.gen),[0,2,5,11,29]);
eq.equal(fine.completed,18);
eq.deepEqual(profiles.rico.genes,ck.archive.at(-1).genes);
console.log('PASS',keys.size,'distinct held-out rows, 600 paired maps x 6 opponents, training ledger, scores, deployed weights and source hashes')
