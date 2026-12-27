const A=require('../engine/arena'),D=require('../engine/duel'),P=require('../engine/pilot'),R=require('../dist/rico.cjs');
const eq=require('node:assert/strict'),models=require('../reports/deployed.json');
let matches=0;
for(const name of ['base','direct','chaser','evolved','neutral','rico']){
 for(let k=0;k<16;k++){
  const seed=460001+k;
  const raw=D.play(seed,models.rico,models[name]);
  const test=R.run(seed,'rico',name);
  eq.deepStrictEqual(test,raw);
  const bot=R.createBot();const plugin=R.run(seed,bot,name);
  eq.deepStrictEqual(plugin,raw);
  const game=A.create(seed), o=R.inspect(game,0);o.units[0].x=0;o.walls[0].x0=3000;
  eq.notEqual(game.units[0].x,0);eq.notEqual(game.board.walls[0].x0,3000);
  matches++
 }
}
const test=R.run(35,'rico','base',true);
const game=A.create(35);
for(const [a,b] of test.commands)for(let i=0;i<A.STEP&&!game.ended;i++)A.step(game,a,b);
delete test.commands;eq.deepStrictEqual(D.result(game),test);
const sample=R.compete('rico',require('../example-bot.cjs'),{seed:50,maps:5});
eq.equal(sample.games,10);
console.log('PASS play/CLI/plugin parity on '+matches+' matches, command replay and custom opposite side',sample.wins,sample.losses,sample.draws);
