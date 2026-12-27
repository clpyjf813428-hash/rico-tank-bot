/* Appended to a self-contained Node.js bot after the shared engine. */
if (require.main===module){
 const argv=process.argv.slice(2),arg=(name,fallback)=>{const i=argv.indexOf('--'+name);if(i<0)return fallback;if(!argv[i+1])throw Error('Missing --'+name);return argv[i+1]};
 if(argv.includes('--help')){
  console.log('node rico.cjs --as rico --vs base --maps 32 --seed 2000');
  console.log('node rico.cjs --vs ./my-bot.cjs --maps 8 --seed 7');
  console.log('profiles: '+module.exports.profiles.join(', '));
  process.exit(0)
 }
 const side=name=>{
   if(!name.endsWith('.cjs'))return name;
   const api=require(require('node:path').resolve(name));if(typeof api!=='function')throw Error('A bot must export a factory');return api
 };
 const left=arg('as','rico'),right=arg('vs','base');
 const result=module.exports.compete(side(left),side(right),{maps:Number(arg('maps',16)),seed:Number(arg('seed',20261227))});
 console.log(JSON.stringify({left,right,...result},null,2))
}
