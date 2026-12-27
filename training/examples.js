const fs=require('node:fs'),A=require('../engine/arena'),D=require('../engine/duel'),F=require('../engine/forecast');
const count=+process.argv[2]||2500,gen=+process.argv[3]||11;
const ptr=require('../reports/league/gen-'+String(gen).padStart(3,'0')+'.json');
const champion={genes:ptr.best};
fs.mkdirSync('training/samples',{recursive:true});
const strategies=[champion,champion,'base','direct',{...champion,strategy:{trigger:205,guard:180,nudge:.114}},{...champion,strategy:{trigger:152,guard:220,nudge:.078,late:1}},'chaser', {genes:require('../reports/league/gen-005.json').best}];
const rng=A.rand(7391209),T=Date.now();
for(const valid of [false,true]){
 const name=valid?'validation':'experience',n=valid?Math.max(220,Math.floor(count/8)):count;
 const dest=fs.openSync('training/samples/'+name+'.f32','w');
 let rows=0,used=0,w=0;
 const stride=F.N+2,data=new Float32Array(2048*stride);
 const flush=()=>{if(used){fs.writeSync(dest,Buffer.from(data.buffer,0,used*stride*4));used=0}};
 for(let index=0;index<n;index++){
  const seed=(valid?70100000:70000000)+index;
  const a=strategies[Math.floor(rng()*strategies.length)],b=strategies[Math.floor(rng()*strategies.length)];
  const s=D.init(seed,a,b);const g=s.g;
  while(!g.ended){
   const side=rng()<.5?0:1, p=g.units[side],e=g.units[1-side],x=e.x,y=e.y,t=g.tick;
   const dx=x-p.x,dy=y-p.y;
   const add=(dx*dx+dy*dy<315**2)&&(p.cooldown<=6||rng()<.28)&&A.visible(g.board.padded,p.x,p.y,x,y);
   let row,basis;
   if(add){row=data.subarray(used*stride,(used+1)*stride);basis=F.encode(g,side,row)}
   for(let i=0;i<A.STEP&&!g.ended;i++)D.tick(s);
   if(add){
    const [u,v]=basis,dl=(g.tick-t)*A.V/A.HZ;
    row[F.N]=((e.x-x)*u+(e.y-y)*v)/dl;
    row[F.N+1]=((e.y-y)*u-(e.x-x)*v)/dl;
    rows++;used++;if(used===2048)flush()
   }
  }
  if(index%500===499)console.log(name,index+1,rows,Math.round((Date.now()-T)*.001))
 }
 flush();fs.closeSync(dest);
 console.log('complete',name,n,rows);
}
