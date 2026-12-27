'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const os=require('node:os'),fs=require('node:fs'),path=require('node:path');
const A=require('../engine/arena'),D=require('../engine/duel');
if(!isMainThread){
 const cache=new Map();
 function board(seed){if(cache.has(seed))return cache.get(seed);if(cache.size>=1024)cache.clear();const board=A.map(seed);cache.set(seed,board);return board}
 parentPort.on('message',({id,job})=>{
  const {p,vs,seeds,detail}=job,s=D.stats(),records=[];
  for(const seed of seeds){
   const b=board(seed);for(let side=0;side<=1;side++){
    const r=side?D.play(b,vs,p):D.play(b,p,vs);D.add(s,r,side);
    if(detail)records.push([seed,side,r.winner===2?0:r.winner===side?1:-1,r.ticks,r.shots[side],r.shots[1-side],r.bank,r.self?1:0])
   }
  }
  parentPort.postMessage({id,s,records});
 })
}
class Pool{
 constructor(n=Math.min(7,Math.max(1,(os.availableParallelism()*.46)|0))){
  this.n=n;this.queue=[];this.running=new Map();this.seq=0;this.battles=0;this.workers=[];
  for(let i=0;i<n;i++){
   const w=new Worker(__filename);this.workers.push(w);
   w.on('error',err=>{console.error(err);process.exit(1)});
   w.on('message',({id,s,records})=>{const cb=this.running.get(id);this.running.delete(id);this.battles+=s.wins+s.losses+s.draws;cb({s,records});w.busy=false;this.pump(w)})
  }
 }
 pump(w){if(w.busy||this.queue.length===0)return;const {job,id,resolve}=this.queue.shift();w.busy=true;this.running.set(id,resolve);w.postMessage({job,id})}
 run(job){return new Promise(resolve=>{this.queue.push({resolve,id:this.seq++,job});for(const w of this.workers)this.pump(w)})}
 async batches(p,vs,seeds,detail=false){
  const tasks=[];
  for(let k=0;k<seeds.length;k+=5)tasks.push(this.run({p,vs,seeds:seeds.slice(k,k+5),detail}));
  const s=D.stats(),rows=[];for(const part of await Promise.all(tasks)){sum(s,part.s);if(detail)rows.push(...part.records)}
  return {stats:s,records:rows}
 }
 async close(){await Promise.all(this.workers.map(w=>w.terminate()))}
}
function sum(out,s){for(const k in out)out[k]+=s[k];return out}
function save(file,o){fs.mkdirSync(path.dirname(file),{recursive:true});const t=file+'.new';fs.writeFileSync(t,JSON.stringify(o,null,2)+'\n');fs.renameSync(t,file)}
function read(file){return JSON.parse(fs.readFileSync(file,'utf8'))}
function seeds(start,n){return Array.from({length:n},(_,i)=>start+i)}
module.exports={Pool,sum,save,read,seeds}
