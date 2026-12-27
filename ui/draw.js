'use strict';
globalThis.Pitch=(()=>{
 const A=globalThis.Arena,{TAU,W,H,R,clamp}=A,PAD=14,WIDTH=W+PAD*2,HEIGHT=H+PAD*2;
 const cos=Math.cos,sin=Math.sin;
 const palettes=[
   {core:'#64e7ff',light:'#dbfcff',mid:'#10b9ef',shade:'#12668e',back:'#124763',glow:'rgba(43,201,255,',tag:'青方'},
   {core:'#ffae58',light:'#fff0c9',mid:'#ff8437',shade:'#b34319',back:'#632b1e',glow:'rgba(255,134,41,',tag:'橙方'}
 ];
 function rr(c,x,y,w,h,r,fill,edge,size=1){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=size;c.stroke()}}
 function disk(c,x,y,r,col,edge,width=1){c.beginPath();c.arc(x,y,r,0,TAU);if(col){c.fillStyle=col;c.fill()}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}}
 function line(c,x,y,X,Y,col,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=col;c.stroke()}
 function poly(c,pts,fill,stroke,width=1){c.beginPath();for(let j=0;j<pts.length;j+=2)j?c.lineTo(pts[j],pts[j+1]):c.moveTo(pts[j],pts[j+1]);c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}}
 function fade(c,x,y,r,a,alpha){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,a+alpha+')');g.addColorStop(.44,a+(alpha*.42)+')');g.addColorStop(1,a+'0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 function ramp(c,x,y,X,Y,...colors){const g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function layer(w,h,scale=2){let el=document.createElement('canvas');el.width=w*scale;el.height=h*scale;const ctx=el.getContext('2d');ctx.scale(scale,scale);return ctx}
 function field(board){
  const c=layer(WIDTH,HEIGHT),rng=A.rand(board.seed+376);
  c.fillStyle='#0c151d';c.fillRect(0,0,WIDTH,HEIGHT);c.translate(PAD,PAD);
  rr(c,-10,-10,W+20,H+20,8,'#223343','#36495b',2);
  c.fillStyle=ramp(c,86,0,W*.73,H,'#142531','#192d3b','#152733','#13242e');c.fillRect(0,0,W,H);
  for(let i=0;i<12;i++)for(let j=0;j<8;j++){
   const x=i*80,y=j*80;
   if(rng()<.5){c.fillStyle='rgba(5,18,29,'+(rng()*.082)+')';c.fillRect(x,y,80,80)}
   if(rng()<.14){rr(c,x+23,y+30,34,20,3,'#14253166','#33506261');for(let n=0;n<5;n++)line(c,x+30+5*n,y+34,x+30+5*n,y+46,'#0b19233c',2.3)}
  }
  for(let i=0;i<4900;i++){c.fillStyle=rng()>.5?'#bae2ed0b':'#000d170e';c.fillRect(rng()*W,rng()*H,1+rng()*2,1)}
  for(let i=0;i<=W;i+=20)line(c,i,0,i,H,i%80?'#9abfc50c':'#9ebfd319',i%80?.65:1);
  for(let i=0;i<=H;i+=20)line(c,0,i,W,i,i%80?'#9abfc50c':'#9ebfd319',i%80?.65:1);
  for(let x=80;x<W;x+=80)for(let y=80;y<H;y+=80){line(c,x-4,y,x+4,y,'#7494a452');line(c,x,y-4,x,y+4,'#7494a452')}
  c.save();c.translate(W/2,H/2);c.setLineDash([5,6]);disk(c,0,0,89,null,'#6f97a644',1.5);c.setLineDash([]);
  disk(c,0,0,80,null,'#6994a730',2);disk(c,0,0,36,null,'#6e97b135');
  for(let i=0;i<4;i++){c.rotate(Math.PI/2);line(c,71,0,92,0,'#7897ac5f',1.4)}
  c.restore();
  for(let i=0;i<2;i++){
    const px=A.cx(board.spawn[i]),py=A.cy(board.spawn[i]),pal=palettes[i];
    fade(c,px,py,113,pal.glow,.11);
    c.save();c.translate(px,py);c.strokeStyle=pal.core+'35';c.lineWidth=1.7;c.setLineDash([5,5]);disk(c,0,0,28,null,pal.core+'50',1.4);
    c.setLineDash([]);for(let j=0;j<4;j++){c.rotate(Math.PI/2);line(c,29,0,36,0,pal.core+'7e',2.1)}
    c.restore()
  }
  // Connected steel wall passes. Its top surface is aligned to the true collider.
  c.save();c.lineJoin='round';
  function slabs(expand,off,c1,c2,edge){
   for(const w of board.walls){const x=w.x0,y=w.y0,l=w.x1-x,h=w.y1-y;
    rr(c,x-expand,y-expand+off,l+expand*2,h+expand*2,2.8+expand,w.outer?c2:c1,edge)
   }
  }
  slabs(3,4.5,'#07131c48','#08151c52');slabs(1.7,4,'#091824bb','#06131a');slabs(1,2.9,'#293e51','#192c37');slabs(.7,.1,'#142936','#0c1d29');
  slabs(0,-.4,'#8297aa','#657f91');
  for(const w of board.walls){
    const x=w.x0,y=w.y0,wid=w.x1-x,h=w.y1-y,vertical=w.axis===0;
    const fill=vertical?ramp(c,x,y,x+wid,y,'#9bb1c2','#798fa1','#61778a'):ramp(c,x,y,x,y+h,'#94acbd','#7991a2','#637b8e');
    rr(c,x+.45,y-.45,wid-.9,h-.95,2.4,w.outer?'#597386':fill);
    if(vertical){
     line(c,x+1.15,y+2,x+1.15,y+h-2,'#c7d8e490',1.2);line(c,x+wid-1,y+2,x+wid-1,y+h-2,'#23384780',1.4)
    }else{
     line(c,x+2,y+.3,x+wid-2,y+.3,'#d0dfe79c',1.35);line(c,x+2,y+h-1.3,x+wid-2,y+h-1.3,'#25384680',1.4)
    }
    const n=(vertical?h:wid)-12;
    for(let t=40;t<n;t+=80){
      c.save();c.translate(x+6+(vertical?0:t),y+5.6+(vertical?t:0));if(vertical)c.rotate(Math.PI/2);
      if(w.outer||rng()<.22){
       rr(c,-12,-2.5,24,5,1.2,w.outer?'#2c4351':'#415669');
       for(let k=-9;k<10;k+=5)line(c,k-1,1.65,k+1,-1.65,w.outer?'#90abb4':'#b0c1ca',2)
      }else {line(c,0,-5,0,5,'#253f5388',1.35);line(c,1.2,-4,1.2,4,'#cee0e770',1);for(const s of [-1,1])disk(c,s*4,-.2,1,'#475b6b')}
      c.restore()
    }
  }
  const joints=new Map();
  for(const w of board.walls){
   for(const [x,y] of [[w.x0+6,w.y0+6],[w.x1-6,w.y1-6]]){
    const key=x+':'+y;const info=joints.get(key)||[x,y,0];info[2]++;joints.set(key,info)
   }
  }
  for(const [x,y,arms] of joints.values()){
    const end=x===0||y===0||x===W||y===H;
    rr(c,x-6.3,y-6.7,12.6,12.6,2.35,end?'#485f71':'#738b9e','#334e61',1);
    rr(c,x-4.6,y-5.1,9.2,8.8,1.8,end?'#7590a1':'#9eb2bf');
    disk(c,x,y-.6,1.95,'#405569');
    if(!end&&arms===1)disk(c,x,y-.6,1.1,'#e6d6a1')
  }
  c.restore();
  for(const x of [0,W])for(const y of [0,H]){
    c.save();c.translate(x,y);c.scale(x?-1:1,y?-1:1);
    for(let n=0;n<5;n++){line(c,12+n*7,-3.5,9+n*7,2.5,'#f6c16d',2.7);line(c,-3.5,12+n*7,2.5,9+n*7,'#f6c16d',2.7)}
    c.restore();
  }
  return c.canvas;
 }
 function drawTank(c,x,y,body,angle,index,phase=0,recoil=0,alive=true){
   const pal=palettes[index];
   if(alive)fade(c,x,y,31,pal.glow,.23);
   c.save();c.translate(x,y);c.rotate(body);
   const outline='#071119';
   c.lineJoin='round';c.lineCap='round';
   for(const s of [-1,1]){
    rr(c,-14.5,s*12-5,29,10,3,'#0a141b',outline,1.55);
    rr(c,-13.3,s*12-3.6,26.6,7.2,2,'#273947');
    for(let j=0;j<7;j++){const xx=-12.4+((j*3.7+phase)%26+26)%26;
     if(xx>12.5)continue;
     line(c,xx,s*12-3,xx,s*12+3,'#617987',1.45);
     line(c,xx+.95,s*12-3,xx+.95,s*12+3,'#13232b',1);
    }
    if(alive){rr(c,-8,s*10.7-2.85,15.8,5.7,1.4,pal.shade,outline,.75);rr(c,-7.75,s*10.7-1.8,15.5,3.6,1.35,pal.mid)}
   }
   if(!alive){rr(c,-13,-9,26,18,4,'#373332',outline,2);disk(c,0,0,8,'#100f15','#715349',1);c.restore();return}
   poly(c,[-15,-8,-10,-11,10,-11,16,-7,16,7,10,11,-10,11,-15,8],pal.shade,outline,1.6);
   poly(c,[-14,-7,-9,-9.5,10,-9.5,14.8,-6,14.8,6,10,9.5,-9,9.5,-14,7],ramp(c,0,-10,0,10,pal.core,pal.mid,pal.shade));
   for(const s of [-1,1]){
    rr(c,-13,s*6-2,2.6,4,1,'#283846');rr(c,11.3,s*6.2-1.4,3.1,2.8,.65,'#fff7c7');
    line(c,-8,s*9,8,s*9,pal.light+'b5',1);
   }
   for(let j=0;j<3;j++)line(c,-12+j*1.7,-2.4,-12+j*1.7,2.4,'#293a41',1.2);
   c.rotate(angle-body);c.translate(-recoil*2,0);
   disk(c,0,1,10.6,'#08111b');
   rr(c,5,-4.35,19.5,8.7,1.9,'#0a1521',outline,1.2);
   rr(c,7.7,-2.8,15.7,5.6,1.1,ramp(c,0,-3,0,3,'#b5c6c9','#516e83','#25333c'));
   rr(c,18.8,-4.1,7.2,8.2,1.1,pal.back,outline,1.2);
   rr(c,19.2,-3.2,4.9,6.4,.65,pal.mid);line(c,20,-2.5,23,-2.5,pal.light,1);
   disk(c,0,0,9.75,pal.shade,outline,1.25);
   disk(c,0,-.65,8.7,ramp(c,-4,-8,6,6,pal.light,pal.core,pal.mid),pal.core,1.15);
   disk(c,-.8,-.15,5.9,pal.back);
   poly(c,[-3.5,-3.55,3.8,0,-3.5,3.55,-2.3,0],pal.light);
   c.restore()
 }
 function badge(canvas,index=1){
  const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
  c.save();c.scale(canvas.width/148,canvas.height/120);c.translate(72,60);c.scale(2.35,2.35);
  c.shadowColor='#000a';c.shadowBlur=11;c.shadowOffsetY=9;disk(c,0,0,16,'#08151c');c.shadowBlur=0;c.shadowOffsetY=0;
  drawTank(c,0,0,-.68,-.59,index);c.restore();
 }

 function trail(c,legs,start,end,col,width,dashed){
  if(end<=start)return;
  c.save();c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';
  if(dashed)c.setLineDash([5,7]);
  for(let j=0;j<legs.length;j++){
   const l=legs[j],a=Math.max(start,l.start),b=Math.min(end,l.end);
   if(a>=b)continue;
   c.beginPath();c.moveTo(l.x+(a-l.start)*l.vx,l.y+(a-l.start)*l.vy);c.lineTo(l.x+(b-l.start)*l.vx,l.y+(b-l.start)*l.vy);c.stroke()
  }
  c.restore()
 }
 function frame(g,agents){
  return {tick:g.tick,units:g.units.map((p,i)=>({x:p.x,y:p.y,body:p.body,angle:p.angle,side:i,alive:p.alive,distance:p.distance,cooldown:p.cooldown,shots:p.shots})),
    bullets:g.bullets.map(b=>({owner:b.owner,x:b.x,y:b.y,a:b.a,path:b.path,i:b.i})),
    events:g.events.slice(),kills:g.kills.slice(),winner:g.winner,ended:g.ended,
    plan:agents.map(a=>a?.brain?.last||null)}
 }
 function viewport(canvas){
  const c=canvas.getContext('2d',{alpha:false});let ground=null,board,lastScale=0;
  function setMap(map){board=map;ground=field(map)}
  function resize(){
   const w=canvas.clientWidth||988;
   const scale=Math.max(1,Math.min(2.4,(devicePixelRatio||1)*w/WIDTH*1.25));
   if(Math.abs(lastScale-scale)>.035){
    canvas.width=Math.round(WIDTH*scale);canvas.height=Math.round(HEIGHT*scale);lastScale=scale;
   }
  }
  function coords(x,y){
   const b=canvas.getBoundingClientRect();
   return {x:(x-b.left)*WIDTH/b.width-PAD,y:(y-b.top)*HEIGHT/b.height-PAD};
  }
  function render(s,opts){
   if(!ground||!s)return;
   const sf=canvas.width/WIDTH;
   c.setTransform(sf,0,0,canvas.height/HEIGHT,0,0);
   c.fillStyle='#09121b';c.fillRect(0,0,WIDTH,HEIGHT);
   c.drawImage(ground,0,0,WIDTH,HEIGHT);
   c.translate(PAD,PAD);c.lineJoin='round';
   if(opts.route?.length&&!s.ended){
    const end=opts.route.at(-1);
    c.save();c.lineCap='round';c.beginPath();c.moveTo(s.units[0].x,s.units[0].y);
    for(const waypoint of opts.route)c.lineTo(waypoint.x,waypoint.y);
    c.lineWidth=5.8;c.strokeStyle='#07242cb0';c.stroke();
    c.lineWidth=2.25;c.strokeStyle='#68f7bbce';c.stroke();
    for(const p of opts.route)disk(c,p.x,p.y,3.1,'#6ff5b8');
    disk(c,end.x,end.y,11+2*Math.sin(s.tick*.13),'#25ce8970','#80fbbe',1.6);
    disk(c,end.x,end.y,3.75,'#f5fff0','#124433',1.3);c.restore()
   }
   for(const b of s.bullets)if(opts.tactics){
    trail(c,b.path,b.a,Math.min(b.a+1.05,A.LIFE),palettes[b.owner].core+'68',1.6,true)
   }
   for(const p of s.units){
    if(!p.alive)continue;
    const i=p.side,clr=palettes[i],plan=s.plan[i];
    if(opts.tactics&&plan){
     const move=plan.move;
     const x=p.x+move.dx*A.V*.23,y=p.y+move.dy*A.V*.23;
     line(c,p.x,p.y,x,y,clr.core+'55',3.2);disk(c,x,y,3,clr.core+'bb');
     if(plan.prediction){
      const opp=s.units[1-i];disk(c,opp.x+plan.prediction.vx*.085,opp.y+plan.prediction.vy*.085,7,null,clr.core+'8c',1.2)
     }
    }
    if((opts.player&&i===0&&opts.guide)||opts.tactics){
     const path=A.trace(board,p.x,p.y,p.angle,opts.tactics?1.75:1.12,opts.tactics?3:1);
     const shade=opts.player&&i===0?'c5':'6b';
     trail(c,path,.05,1.75,clr.core+shade,opts.player&&i===0?2.1:1.55,true);
     for(const l of path)if(l.axis&&l.end<(opts.tactics?1.74:1.1)){
      disk(c,l.X,l.Y,4,'#142a34',clr.core+shade,1.7)
     }
    }
   }
   for(const p of s.units){
    const i=p.side,col=palettes[i],h=p.angle,recoil=clamp((p.cooldown-18)/7,0,1);
    if(p.alive){
     c.save();c.translate(p.x+1.6,p.y+2.6);c.rotate(p.body);rr(c,-16,-17.5,34,35,7,'#020912b0');c.restore();
     if(opts.player&&i===0||opts.tactics){
      c.beginPath();c.strokeStyle=col.core+'8a';c.lineWidth=1.4;c.arc(p.x,p.y,23,h+.44,h+TAU-.44);c.stroke();
     }
    }
    drawTank(c,p.x,p.y,p.body,h,i,p.distance*.92,recoil,p.alive);
    if(!p.alive)continue;
    if(p.cooldown>=22){
     const x=p.x+27*cos(h),y=p.y+27*sin(h);
     fade(c,x,y,22,col.glow,.58);disk(c,x,y,2.5+recoil*2,'#fff4cd')
    }
    if(opts.labels){
      c.save();const text=i?'RICO':opts.player?'你':'对手';
      c.font='bold 12px "Microsoft YaHei UI",sans-serif';const wid=c.measureText(text).width+19;
      const y=p.y>56?p.y-40:p.y+39,x=clamp(p.x,wid*.52,W-wid*.52);
      rr(c,x-wid/2,y-10,wid,20,5,'#09141ee8',col.core+'aa',.95);
      c.fillStyle=col.core;c.textAlign='center';c.textBaseline='middle';c.fillText(text,x,y+.45);
      c.restore()
    }
   }
   for(const b of s.bullets){
    const pal=palettes[b.owner],x=b.x,y=b.y;
    trail(c,b.path,Math.max(0,b.a-.091),b.a,pal.mid+'51',6);
    trail(c,b.path,Math.max(0,b.a-.057),b.a,pal.core+'c2',3.15);
    fade(c,x,y,14,pal.glow,.74);disk(c,x,y,4.05,pal.core,'#142630',.9);
    disk(c,x-.3,y-.3,2.6,'#fffce4')
   }
   for(const o of opts.fx||[]){
    const t=(s.tick-o.start+opts.after)/60;
    if(t<0)continue;
    const big=o.type==='hit',time=big?.78:.22;
    if(t>=time)continue;
    const a=1-t/time,col=palettes[o.side];
    c.save();c.globalAlpha=a;
    if(big){
     fade(c,o.x,o.y,65+31*t,'rgba(255,137,50,',a*.8);
     disk(c,o.x,o.y,7+47*(1-a*a),null,'#ffcf88',3*a+.5);
     if(t<.13)disk(c,o.x,o.y,Math.max(0,21-t*139),'#fff5cc')
    }
    for(let k=0;k<(big?24:5);k++){
     const angle=o.id*2.37+k*2.4, vel=(big?100:48)*(1.04+.67*sin(k*15.2+o.id));
     const r=(big?9:1)+vel*t*(1-.53*t),dr=big?6.5:3.8;
     const x=o.x+cos(angle)*r,y=o.y+sin(angle)*r+(big?44:24)*t*t;
     line(c,x,y,x+dr*a*cos(angle),y+dr*a*sin(angle),k%3?big?'#ffca76':col.core:'#fff6db',big?2.8:1.7)
    }
    c.restore()
   }
   if(opts.aim&&opts.player&&!s.ended){
    const x=opts.aim.x,y=opts.aim.y;c.save();c.shadowBlur=2;c.shadowColor='#000';
    disk(c,x,y,7,null,'#d6faff',1.3);disk(c,x,y,1.6,'#fff');
    for(let j=0;j<4;j++){const a=j*Math.PI*.5;line(c,x+cos(a)*9,y+sin(a)*9,x+cos(a)*14,y+sin(a)*14,'#fff',1.5)}c.restore()
   }
  }
  resize();return {render,setMap,resize,coords}
 }
 return {viewport,frame,badge,palettes}
})();
