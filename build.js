'use strict';
const fs=require('node:fs'),path=require('node:path');
process.chdir(__dirname);
const file=p=>fs.readFileSync(p,'utf8'),json=p=>JSON.parse(file(p)),save=(n,t)=>fs.writeFileSync(n,t);
const code=['arena','pilot','forecast','expert','duel','api'].map(x=>file('engine/'+x+'.js')).join('\n;\n');
const models=json('reports/deployed.json');
const net=file('reports/movement.json');
const arena=code+'\n;globalThis.RicoNet='+net+';\nglobalThis.RicoModels='+JSON.stringify(models)+';\nglobalThis.Rico=globalThis.RicoLibrary(globalThis.Arena,globalThis.Pilot,globalThis.Duel,globalThis.RicoModels);\n';
fs.mkdirSync('dist',{recursive:true});
save('dist/rico.cjs',"'use strict';\nmodule.exports=(function(){const module=undefined,globalThis={};\n"+arena+"\nreturn globalThis.Rico;})();\n"+file('training/cli-tail.js'));
save('dist/example-bot.cjs',file('example-bot.cjs'));
save('dist/rico-policy.json',JSON.stringify(models.rico,null,2));
if(!fs.existsSync('ui/page.html')||!fs.existsSync('reports/heldout.json')||!fs.existsSync('ui/client.js'))process.exit(0);
const ck=json('reports/league/checkpoint.json'),tune=json('reports/fine.json'),fit=json('reports/movement-fit.json');
const stats={rounds:ck.log.length,stage2:tune.completed,matches:ck.games+tune.games,main:ck.archive.at(-1).gen,
 promoted:ck.archive.map(x=>x.gen),fin:tune.parent,features:fit.layers[0],samples:fit.trainRows,
 eval:json('reports/heldout.json'),predict:!!models.rico.strategy.mix};
const html=file('ui/page.html').replace('<!--STYLES-->',()=>'<style>'+file('ui/style.css')+'</style>')
 .replace('<!--SCRIPTS-->',()=>'<script id="core">'+arena+'</script>\n<script>\nwindow.RicoResults='+JSON.stringify(stats)+';\n'+file('ui/mouse.js')+'\n;\n'+file('ui/draw.js')+'\n;\n'+file('ui/client.js')+'\n</script>');
save('dist/RICO-坦克对练.html',html);fs.mkdirSync('docs',{recursive:true});save('docs/index.html',html);save('docs/.nojekyll','');
console.log('Packed: '+Buffer.byteLength(html)+' bytes');
