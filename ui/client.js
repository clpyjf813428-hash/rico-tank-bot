(()=>{
'use strict';
const A=window.Arena,D=window.Duel,R=window.Rico,models=window.RicoModels,stats=window.RicoResults;
const $=id=>document.getElementById(id), $$=x=>Array.from(document.querySelectorAll(x));
const icons={
 chart:'M4 4v16h16M8 15v-4m5 4V6m5 9V9',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1.4-2 2.8m0 3h.01',
 mute:'M3 9h4l6-5v16l-6-5H3zM17 10l5 5m0-5-5 5',audio:'M3 9h4l6-5v16l-6-5H3zM17 8q4 4 0 8m3-11q6 7 0 14',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',collapse:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
 cross:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
 cpu:'M6 7h12a2 2 0 0 1 2 2v9H4V9a2 2 0 0 1 2-2ZM12 7V3m-2 0h4M1 11v4m22-4v4m-15-4v3m8-3v3M9 21h6',
 pause:'M8 5v14m8-14v14',play:'M6 4v16l14-8z',again:'M3 10a9 9 0 1 1 2 8M3 4v6h6',review:'m12 6-9 6 9 6zm9 0-9 6 9 6z',
 map:'m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
 shuffle:'M3 6h3c5 0 5 12 11 12h4m-3-3 3 3-3 3M3 18h3c2 0 3-1 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3',
 down:'m6 9 6 6 6-6',arrow:'M4 12h16m-7-7 7 7-7 7',up:'M5 19 19 5H8m11 0v11',
 path:'M3 18 10 6l5 9 6-10M16 5h5v5',target:'M4 8V4h4m8 0h4v4m0 8v4h-4M8 20H4v-4M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 close:'M5 5l14 14M5 19 19 5'
};
function icon(id){return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'}
$$('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const canvas=$('pitch'),pitch=Pitch.viewport(canvas),modal=$('dialog');
Pitch.badge($('tank'));
const label={rico:'RICO 镜像',neutral:'加强规则版',base:'初始规则版',direct:'直射闪避',chaser:'预判追击',evolved:'第 '+stats.main+' 代',plain:'关闭预测器',predict:'开启预测器'};
const activeModels=['base','neutral','evolved',stats.predict?'plain':'predict','direct','chaser','rico'];
for(const k of activeModels)$('opponent').add(new Option(label[k],k));
const statLine=stats.eval.checks.base;
$('desc').textContent=(stats.matches/10000).toFixed(1)+' 万局训练与选拔';
$('verdict').innerHTML='<strong>'+statLine.wins+'</strong> 胜　<strong>'+statLine.draws+'</strong> 平　<strong>'+statLine.losses+'</strong> 负';
$('bar').innerHTML=[statLine.wins,statLine.draws,statLine.losses].map(v=>'<i style="flex:'+v+'"></i>').join('');
$('split').textContent='独立测试 · '+stats.eval.mapCount+' 张地图，双方各打一次';
const coarse=()=>matchMedia('(pointer:coarse)').matches||innerWidth<=820;
let audioOn=false,ac=null,noise=null,level=null;
function initSound(){
 if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;ac=new C();level=ac.createGain();level.gain.value=.37;level.connect(ac.destination);
 noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const data=noise.getChannelData(0);
 const rand=A.rand(2906);for(let i=0;i<data.length;i++)data[i]=rand()*2-1}
 if(ac.state==='suspended')ac.resume().catch(()=>{});return true
}
function fxSound(kind,side=0){
 if(!audioOn||!ac)return;
 const t=ac.currentTime;
 const blast=kind==='hit',tap=kind==='bounce',lit=kind==='shot';
 const duration=blast?.58:tap?.079:lit?.17:.055;
 const b=ac.createBufferSource(),filter=ac.createBiquadFilter(),g=ac.createGain();
 b.buffer=noise;filter.type=tap?'bandpass':'lowpass';filter.frequency.value=blast?580:tap?3550:lit?1950:2870;
 filter.Q.value=tap?3:.7;
 if(blast||lit)filter.frequency.exponentialRampToValueAtTime(130,t+duration);
 g.gain.setValueAtTime(blast?.94:tap?.19:lit?.6:.22,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
 b.connect(filter).connect(g).connect(level);b.start(t,tap?.21:.03);b.stop(t+duration);
 const osc=ac.createOscillator(),k=ac.createGain();osc.type=tap?'triangle':'sine';
 osc.frequency.setValueAtTime(tap?1540+190*side:blast?145:lit?218:570,t);osc.frequency.exponentialRampToValueAtTime(tap?590:blast?29:lit?42:285,t+duration*.67);
 k.gain.setValueAtTime(blast?.65:tap?.085:lit?.42:.12,t);k.gain.exponentialRampToValueAtTime(.0001,t+duration);
 osc.connect(k).connect(level);osc.start(t);osc.stop(t+duration)
}
let msgTimer;
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');clearTimeout(msgTimer);msgTimer=setTimeout(()=>t.classList.remove('show'),2100)}
$('sound').onclick=()=>{
 try{if(!initSound())return toast('此浏览器不支持音频');audioOn=!audioOn;if(!audioOn)level.gain.value=0;else level.gain.value=.37;$('sound').innerHTML=icon(audioOn?'audio':'mute');$('sound').title=audioOn?'关闭音效':'开启音效';$('sound').setAttribute('aria-label',$('sound').title);$('sound').setAttribute('aria-pressed',audioOn);fxSound('click')}catch{toast('此浏览器未启用声音')}
};
$('full').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast('请使用浏览器全屏功能')}};
document.addEventListener('fullscreenchange',()=>{$('full').innerHTML=icon(document.fullscreenElement?'collapse':'expand');pitch.resize()});
window.addEventListener('resize',()=>{pitch.resize();syncPads()});
let mode='watch',opponent='base',seed=531,number=1,g,agents,commands,snap,score=[0,0],counters={shots:0,bounce:0},highWater;
let phase='running',showTime=0,finishTime=0,countLeft=0,paused=false,hidden=document.hidden;
let scale=1,gauge=false,guide=true,held=false,aimPoint=null,mouseLive=false,joyAim=null,joyDx=0,joyDy=0;
let past=[],fx=[],review=null,lastTime=performance.now(),carry=0;
const keys=new Set(),keyList=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'];
const MAX_HISTORY=220,driver=MouseRoute.driver();let moving=false,lastGoal=null;
function ammo(p,node){
 let live=0;for(const b of g.bullets)if(b.owner===p.side)live++;
 const val=live*2+Number(p.cooldown>0);
 if(node.dataset.v===String(val))return;node.dataset.v=val;
 node.innerHTML=Array.from({length:A.CAP},(_,i)=>'<b class="'+(i<A.CAP-live?'':'dark')+'"></b>').join('');
 node.title='场内 '+live+' / '+A.CAP+' 发'
}
function updateHUD(){
 const t=Math.max(0,Math.ceil((A.LIMIT-g.tick)/A.HZ));
 const content='00:'+String(t).padStart(2,'0');if($('clock').textContent!==content)$('clock').textContent=content;
 $('clock').classList.toggle('warn',t<=5);
 $('round').textContent='第 '+number+' 局';
 $('blueScore').textContent=score[0];$('orangeScore').textContent=score[1];
 $('shots').textContent=counters.shots+g.units[1].shots;$('banks').textContent=counters.bounce+highWater;
 $('ko').textContent=score[1];ammo(g.units[0],$('blueAmmo'));ammo(g.units[1],$('orangeAmmo'));
 $('review').disabled=past.length<15&&!review;$('brake').disabled=!driver.path.length||!!review;$('brake').textContent=driver.path.length?'停车':'已停';
 let a=snap.plan[1],status='规划路线';
 if(g.ended)status=g.winner===1?'本局胜出':g.winner===0?'本局落败':'本局平局';
 else if(a){
  if(a.move.near<.43||a.move.hit<.5)status='规避炮弹';
  else if(a.forecast)status='防范反击';
  else if(a.aim.shoot||g.units[1].cooldown>18)status=a.aim.hops?'反弹射击':'直射';
  else if(a.aim.hops)status='寻找反弹角';
  else if(a.aim.sight)status='跟踪目标';
  else status='绕墙接近'
 }
 if($('act').textContent!==status)$('act').textContent=status
}
function syncPads(){
 $('pads').hidden=mode!=='human';$('pads').style.display='';$('brake').hidden=mode!=='human'||coarse();
 $('playerHelp').innerHTML=coarse()?'<p>左手移动 · 右手瞄准</p><p>推住方向持续开火</p>':'<div class="keys"><kbd>右键</kbd> 移动 <kbd>左键</kbd> 开火</div><p>鼠标瞄准 · 右键点自己停车</p>'
}
function modeUI(){
 const human=mode==='human';
 $('watch').classList.toggle('sel',!human);$('human').classList.toggle('sel',human);
 $('watch').setAttribute('aria-pressed',!human);$('human').setAttribute('aria-pressed',human);
 $('blueName').textContent=human?'你':label[opponent];
 $('opponent').value=opponent;$('oppLabel').hidden=human;$('opponent').parentElement.hidden=human;
 $('playerHelp').hidden=!human;$('guide').hidden=!human;$('rate').disabled=human;$('rate').hidden=human;$('brake').hidden=!human||coarse();$('rate').textContent=scale+'×';
 $('mainAction').innerHTML='<span>'+(human?'换图再战':'挑战 RICO')+'</span>'+icon(human?'shuffle':'arrow');
 canvas.classList.toggle('human',human);
 $('hint').textContent=human?(coarse()?'推住右侧摇杆可持续开火。炮弹反弹后也能命中自己。':'右键点地自动绕墙，左键按住连射。中键或右键点自己停车。'):'右键点场地即可接管蓝车。右键移动，左键开火，反弹后也会命中自己。';
 syncPads()
}

function cleanInput(){
 held=false;keys.clear();moving=false;lastGoal=null;driver.stop();joyAim=null;joyDx=joyDy=0;for(const id of ['movePad','aimPad']){const el=$(id);el.dataset.finger='';el.querySelector('i').style.transform='none'}
}
function setPause(v){
 if(review){endReview();return}
 if(phase==='done'&&mode==='human'&&v){continueHuman();return}
 paused=v;cleanInput();$('play').innerHTML=icon(v?'play':'pause');$('play').title=v?'继续 P':'暂停 P';$('play').setAttribute('aria-label',v?'继续':'暂停');
 $('cover').hidden=!v;$('bigtext').textContent='已暂停';$('subtext').textContent='地图 '+seed+'　·　第 '+number+' 局';$('resume').textContent='继续对局';
 lastTime=performance.now();carry=0
}
function begin(newSeed,withCue=true){
 seed=newSeed>>>0;g=A.create(seed);pitch.setMap(g.board);pitch.resize();past=[];fx=[];review=null;highWater=0;
 commands=[A.idle,A.idle];agents=[mode==='human'?null:D.bot(models[opponent],D.key(seed,0)),D.bot(models.rico,D.key(seed,1))];
 snap=Pitch.frame(g,agents);past.push(snap);
 phase=withCue?'count':'running';countLeft=withCue?1.37:0;finishTime=0;carry=0;lastTime=performance.now();
 aimPoint=null;held=false;mouseLive=false;cleanInput();
 $('cover').hidden=true;$('endcard').hidden=true;$('replayMark').hidden=true;
 $('mapLabel').textContent=['环线','回廊','开阔'][g.board.kind]+'  '+String(seed).padStart(4,'0');
 $('count').hidden=!withCue;$('count').textContent='3';$('review').disabled=true;setPause(false);modeUI();updateHUD();
}
function reset(target=mode,which=seed,cue=true){
 mode=target;number=1;score=[0,0];counters={shots:0,bounce:0};scale=1;
 begin(which,cue)
}
function advance(){
 const over=Math.max(...score)>=3;
 if(over){reset(mode,randomSeed(),mode==='human');return}
 counters.shots+=g.units[1].shots;counters.bounce+=highWater;
 number++;begin((seed+1)>>>0,mode==='human')
}
function randomSeed(){let x=(Math.random()*999999)|0;return x===seed?x+1:x}
function continueHuman(){if(phase==='done')advance()}
function restart(){
 if(phase==='done'&&g.winner!==2)score[g.winner]--;
 begin(seed,mode==='human')
}
$('watch').onclick=()=>{if(mode!=='watch')reset('watch',seed,false)};
$('human').onclick=()=>{if(mode!=='human')reset('human',seed,true)};
$('opponent').onchange=()=>{opponent=$('opponent').value;reset('watch',seed,false)};
$('mainAction').onclick=()=>{if(mode==='watch')reset('human',seed,true);else reset('human',randomSeed(),true)};
$('brake').onclick=()=>{driver.stop();moving=false;lastGoal=null;updateHUD()};$('restart').onclick=restart;$('play').onclick=()=>setPause(!paused);$('resume').onclick=()=>setPause(false);
$('shuffle').onclick=()=>reset(mode,randomSeed(),mode==='human');
$('insight').onclick=()=>{gauge=!gauge;$('insight').setAttribute('aria-checked',gauge);if(gauge)toast('虚线显示弹道，短实线显示 Bot 的移动方向')};
$('guide').onclick=()=>{guide=!guide;$('guide').setAttribute('aria-checked',guide)};
$('rate').onclick=()=>{if(mode==='human')return;scale=scale===1?2:scale===2?.5:1;$('rate').textContent=scale+'×'};

function playerCmd(){
 const p=g.units[0];const axis=k=>keys.has(k)?1:0;
 let aim=p.angle;
 if(joyAim!==null)aim=joyAim;
 else if(mouseLive&&aimPoint)aim=Math.atan2(aimPoint.y-p.y,aimPoint.x-p.x);
 let dx=joyDx+(axis('KeyD')||axis('ArrowRight'))-(axis('KeyA')||axis('ArrowLeft'));
 let dy=joyDy+(axis('KeyS')||axis('ArrowDown'))-(axis('KeyW')||axis('ArrowUp'));
 if(dx||dy)driver.stop();
 else{
  const cmd=driver.command(g.board,p);if(cmd){dx=cmd.dx;dy=cmd.dy}
 }
 return {dx,dy,aim,fire:held||keys.has('Space')||joyAim!==null}
}
function captureAim(e){mouseLive=true;aimPoint=pitch.coords(e.clientX,e.clientY)}
function moveHere(e,drag=false){
 const to=pitch.coords(e.clientX,e.clientY);
 if(drag&&lastGoal&&Math.hypot(to.x-lastGoal.x,to.y-lastGoal.y)<6)return;
 driver.set(g.board,g.units[0],to);lastGoal=to
}
const mouseOK=()=>mode==='human'&&!paused&&!review&&!modal.open&&phase!=='done';
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('auxclick',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{
 if(e.button>2||review||modal.open)return;
 e.preventDefault();
 if(paused){setPause(false);return}
 if(mode==='watch'){
  if(e.button===2){reset('human',seed,true)}
  else {if(e.button===0)setPause(true);return}
 }
 if(phase==='done'){if(e.button===0)continueHuman();return}
 if(e.button===2){
  moving=true;moveHere(e);if(!held)captureAim(e)
 }else if(e.button===1){moving=false;driver.stop();lastGoal=null}
 else {held=true;captureAim(e)}
});
canvas.addEventListener('mousemove',e=>{
 if(!mouseOK())return;
 if(!(e.buttons&2))moving=false;
 if(!(e.buttons&1))held=false;
 if(moving)moveHere(e,true);
 if(!moving||!held)captureAim(e)
});
window.addEventListener('mouseup',e=>{
 if(e.button===0)held=false;
 if(e.button===2){moving=false;lastGoal=null}
});
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'||e.button!==0||review)return;
 e.preventDefault();if(paused){setPause(false);return}
 if(mode==='watch'){setPause(true);return}
 if(phase==='done'){continueHuman();return}
 canvas.setPointerCapture(e.pointerId);captureAim(e);held=true
});
canvas.addEventListener('pointermove',e=>{
 if(e.pointerType!=='mouse'&&mouseOK())captureAim(e)
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
 if(e.pointerType!=='mouse')held=false;
 if(name==='pointercancel'){moving=false;held=false;lastGoal=null}
});
canvas.addEventListener('pointerleave',()=>{if(!held)aimPoint=null;moving=false});
function pad(id,fire){
 const box=$(id),dot=box.querySelector('i');
 function control(e){
   e.preventDefault();if(box.dataset.finger!==String(e.pointerId))return;
   const b=box.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
   const distance=Math.hypot(x,y),limit=b.width*.31,k=limit/Math.max(limit,distance);
   dot.style.transform='translate('+(x*k)+'px,'+(y*k)+'px)';
   if(fire){joyAim=distance>limit*.22?Math.atan2(y,x):null;mouseLive=false;aimPoint=null}
   else{joyDx=distance>limit*.14?x*k/limit:0;joyDy=distance>limit*.14?y*k/limit:0}
 }
 box.addEventListener('pointerdown',e=>{
  if(box.dataset.finger||paused||review)return;
  if(phase==='done'){continueHuman();return}
  box.dataset.finger=String(e.pointerId);box.setPointerCapture(e.pointerId);control(e)
 });
 box.addEventListener('pointermove',control);
 function off(e){if(box.dataset.finger!==String(e.pointerId))return;box.dataset.finger='';dot.style.transform='none';if(fire)joyAim=null;else joyDx=joyDy=0}
 for(const event of ['lostpointercapture','pointerup','pointercancel'])box.addEventListener(event,off)
}
pad('movePad',false);pad('aimPad',true);
window.addEventListener('keydown',e=>{
 if(modal.open||e.altKey||e.metaKey||e.ctrlKey||e.target.tagName==='INPUT')return;
 if(e.target.tagName==='SELECT'&&['Space','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code))return;
 if(keyList.includes(e.code)){
  if(e.code==='Space'&&mode==='watch'&&e.target.tagName==='BUTTON')return;
  e.preventDefault();
  if(mode==='watch'&&e.code==='Space'){if(!e.repeat)setPause(!paused);return}
  if(mode==='watch'){if(!e.repeat)reset('human',seed,true)}
  if(mode==='human'&&phase==='done'&&e.code==='Space'&&!e.repeat&&!review){continueHuman();return}
  if(!paused&&!review)keys.add(e.code)
 }
 if(e.repeat)return;
 if(e.code==='KeyP'||e.code==='Escape')setPause(!paused);
 if(e.code==='KeyN')reset(mode,randomSeed(),mode==='human');
 if(e.code==='KeyR')restart();
 if(e.code==='KeyT')$('insight').click();
 if(e.code==='KeyV')$('review').click()
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{cleanInput();if(mode==='human'&&!paused&&!modal.open&&phase!=='done'&&!review)setPause(true)});
document.addEventListener('visibilitychange',()=>{hidden=document.hidden;lastTime=performance.now();carry=0;cleanInput()});
function finish(){
 phase='done';finishTime=0;
 if(g.winner!==2)score[g.winner]++;
 const k=g.kills[0],draw=g.winner===2,win=g.winner===1?'RICO':$('blueName').textContent;
 const whole=Math.max(...score)>=3;
 const condition=draw?g.kills.length?'同时命中':'时间到':k.victim===k.owner?'反弹自伤':k.bounces?('反弹 '+k.bounces+' 次命中'):'直射命中';
 $('endline').textContent='第 '+number+' 局　/　'+condition;
 $('endtitle').textContent=draw?'平局':win+(whole?' 赢下本场':' 赢得本局');
 $('endcard').classList.toggle('blueEnd',g.winner===0);$('endcard').hidden=false;
 $('enddesc').textContent=mode==='human'?(coarse()?'点场地继续':'左键点击场地继续 · 点击回看可慢放'):'即将进入'+(whole?'新一场':'下一局')+' · 点击回看可慢放';
 cleanInput();
 if(mode==='human'){$('play').innerHTML=icon('play');$('play').title='开始下一局';$('play').setAttribute('aria-label','开始下一局')}if(k)fxSound('hit');updateHUD()
}
function stepGame(){
 if(g.tick%A.STEP===0){
   if(agents[0])commands[0]=agents[0].think(g,0);
   commands[1]=agents[1].think(g,1);
 }
 if(mode==='human')commands[0]=playerCmd();
 A.step(g,commands[0],commands[1]);
 for(const e of g.events){if(e.type==='shot'){fxSound('shot',e.side);continue}
  if(e.side===1)highWater++;fx.push({...e,start:g.tick});fxSound('bounce',e.side)
 }
 for(const k of g.kills){const p=g.units[k.victim];fx.push({type:'hit',side:k.victim,id:k.id,start:g.tick,x:p.x,y:p.y})}
 while(fx.length&&fx[0].start<g.tick-MAX_HISTORY-60)fx.shift();
 snap=Pitch.frame(g,agents);past.push(snap);
 if(past.length>MAX_HISTORY)past.shift();
 if(g.ended)finish()
}
function endReview(){
 if(!review)return;
 $('replayMark').hidden=true;$('review').innerHTML=icon('review')+'<span>回看</span>';
 $('review').title='回看最近的对决';
 $('endcard').hidden=phase!=='done';$('cover').hidden=!paused;review=null;
 if(phase==='done')finishTime=.45;carry=0;lastTime=performance.now()
}
$('review').onclick=()=>{
 if(review){endReview();return}
 if(past.length<15)return;
 review={cursor:0};cleanInput();$('replayMark').hidden=false;$('endcard').hidden=true;
 $('cover').hidden=true;$('review').innerHTML=icon('close')+'<span>退出</span>';
 $('review').title='退出回看'
};
function cycle(now){
 const d=Math.min(.075,Math.max(0,(now-lastTime)*.001));lastTime=now;
 if(!hidden&&!modal.open){
  let picture=snap,after=0;
  if(review){
   review.cursor+=d*A.HZ*.5;
   picture=past[Math.min(past.length-1,Math.floor(review.cursor))];
   after=Math.max(0,review.cursor-past.length);
   if(review.cursor>=past.length+13)endReview()
  }else if(!paused){
   if(phase==='count'){
    countLeft-=d;$('count').textContent=countLeft>.91?'3':countLeft>.45?'2':'1';
    if(countLeft<=0){phase='running';$('count').hidden=true;fxSound('tap')}
   }else if(phase==='running'){
    carry+=d*scale;let limit=0;
    while(carry+1e-9>=A.DT&&limit++<11&&!g.ended){stepGame();carry-=A.DT}
    picture=snap;
   }else{
    finishTime+=d;after=finishTime*A.HZ;
    if(mode==='watch'&&finishTime>2.25){advance();picture=snap;after=0}
   }
  }else after=finishTime*A.HZ;
  if(now-showTime>105){updateHUD();showTime=now}
  pitch.render(picture,{aim:review?null:aimPoint,player:mode==='human',route:!review&&mode==='human'?driver.path:[],guide:guide&&!review,tactics:gauge||!!review,labels:picture.tick<96||phase==='count',fx,after})
 }
 requestAnimationFrame(cycle)
}
let worker=null;
function close(){modal.close()}
modal.addEventListener('close',()=>{if(worker){worker.terminate();worker=null}carry=0;lastTime=performance.now();cleanInput()});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
function show(title,html){
 cleanInput();
 $('modal').innerHTML='<div class="modal-top"><h2 id="dialogTitle">'+title+'</h2><button aria-label="关闭" id="closeModal">'+icon('close')+'</button></div>'+html;
 $('closeModal').onclick=close;modal.showModal();modal.scrollTop=0
}
function help(){
 show('怎么和 RICO 对战', '<p>蓝色是你或陪练，橙色是 RICO。击中一发就能拿下本局。每局 30 秒，先赢 3 局拿下本场，超时或同时被击中算平局。</p>'+
 '<div class="summary"><strong>上手方法</strong>鼠标指向哪里就瞄向哪里。右键点地移动，遇墙自动绕行。按住右键拖动可改变目的地，松开后继续走，移动鼠标即可独立瞄准。左键持续开火，右键点自己、按中键或点「停车」都能停下。也可以用 WASD 或方向键接管移动、空格开火。手机左侧摇杆移动，右侧摇杆推住瞄准并射击。</div>'+
 '<h3>弹道与躲避</h3><p>绿色路线指示移动目标，青色虚线预览炮弹轨迹。右键点到墙上时，目标会吸附到旁边的空地。炮塔转向有速度上限，转到目标方向才会开火。每辆车场内最多 4 发，炮弹最多反弹 5 次，3.2 秒消失。反弹后能击中自己。</p>'+
 '<p>先贴着掩体观察，等橙方开火再侧移，趁它装填时向前切。你可以关闭辅助线，也可按 T 查看双方弹道预测。</p>'+
 '<h3>对练和回放</h3><p>观战可切换对手和速度。点击地图编号可按种子复现。回看会用半速播放刚才最多约 3.7 秒的实际对局。按 V 可随时退出回看。</p>'+
 '<p><kbd>P</kbd> 暂停　<kbd>R</kbd> 重开本局　<kbd>N</kbd> 换图　<kbd>V</kbd> 回看　<kbd>T</kbd> 战术视图</p>'+
 '<h3>自己的 Bot</h3><p>在训练战报里可以导入本地策略参数。要接入独立代码，使用配套的 rico.cjs 接口，说明和例子在源码包里。</p>')
}
function chooseMap(){
 show('指定场地','<p>同一个地图编号会生成相同的墙体与出生点。切换后重新计分。</p><div class="row-buttons"><input aria-label="场地编号" id="seedInput" type="number" step="1" min="0" max="4294967295" value="'+seed+'"><button id="applySeed" class="prime">载入场地</button></div><p class="muted" id="errMap">输入 0 到 4294967295 之间的整数。</p>');
 $('applySeed').onclick=()=>{const n=$('seedInput').valueAsNumber;if(!Number.isInteger(n)||n<0||n>4294967295){$('errMap').textContent='请检查编号，需要一个有效整数。';return}close();reset(mode,n,mode==='human')};
 $('seedInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();$('applySeed').click()}}
}

const times=n=>Number(n).toLocaleString('zh-CN');
function report(){
 const ev=stats.eval;
 const rows=ev.order.map(key=>{const s=ev.checks[key];return '<tr><td>'+label[key]+'</td><td>'+s.wins+'</td><td>'+s.draws+'</td><td>'+s.losses+'</td><td>'+s.winPct.toFixed(1)+'%</td><td>'+s.winPoints.toFixed(1)+'%</td></tr>'}).join('');
 show('RICO 训练战报',
 '<p>第一轮 '+stats.rounds+' 代，第二轮 '+stats.stage2+' 代，共 '+times(stats.matches)+' 局候选训练与晋级赛。主策略取自第 '+stats.main+' 代，晋级路径为 '+stats.promoted.join(' → ')+'。</p>'+
 '<div class="summary"><strong>独立测试　'+times(ev.battles)+' 局</strong>'+ev.mapCount+' 张新地图，每张都交换出生点，各对手 '+times(ev.mapCount*2)+' 局。胜计 1 分，平计 0.5 分，得分率按所有对局计算。</div>'+
 '<table><thead><tr><th>蓝方对手</th><th>胜</th><th>平</th><th>负</th><th>胜率</th><th>得分率</th></tr></thead><tbody>'+rows+'</tbody></table>'+
 '<p class="muted">表中均为 RICO 换边后的合计结果。加强规则版保留相同的近战应对，去掉进化权重和走位预测器。关闭预测器组只关掉神经网络。精确地图编号从 '+ev.firstSeed+' 到 '+(ev.firstSeed+ev.mapCount-1)+'，不包含真人对战。</p>'+
 '<h3>本机快速复测</h3><p>选择对手，在 20 张随机新图上换边打 40 局。复测不会改写已训练的参数。</p>'+
 '<div class="row-buttons"><select id="testOp" aria-label="复测对手"></select><button id="trialBtn" class="prime">跑 40 局</button></div><p id="trial" aria-live="polite">就绪</p>'+
 '<details><summary>训练方法与公平性</summary><p class="muted">每秒 60 次物理更新。两名 Bot 都每 5 次更新做一个决定，使用相同的视野、转速、移速与弹药规则。用墙面镜像求反射角，按时间预测来弹，再比较不同方向的风险。自我对弈调整 20 个决策参数，另用 '+times(stats.samples)+' 个样本拟合下一步走位。输入不包含玩家的按键、鼠标或未来指令。</p></details>'+
 '<div class="row-buttons"><button id="exportPolicy">导出策略 JSON</button><button id="importPolicy">导入对手 JSON</button><input hidden type="file" id="policyFile" accept=".json,application/json"></div><p class="muted">仅导入同格式的数值参数，不会执行文件中的代码。</p>');
 for(const k of activeModels)$('testOp').add(new Option(label[k],k));
 $('testOp').value=opponent;
 $('trialBtn').onclick=runTrial;
 $('exportPolicy').onclick=()=>{
  const link=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(models.rico,null,2)],{type:'application/json'}));
  link.href=u;link.download='rico-policy.json';link.click();setTimeout(()=>URL.revokeObjectURL(u),2000)
 };
 $('importPolicy').onclick=()=>$('policyFile').click();
 $('policyFile').onchange=async ev=>{
   try{
    const file=ev.target.files[0];if(!file)return;
    if(file.size>8192)throw Error('文件过大');
    const data=JSON.parse(await file.text());if(!data||typeof data!=='object')throw Error('格式错误');const safe=R.policy(data);
    if(!safe||!Array.isArray(safe.genes))throw Error('策略格式不正确');
    models.custom=safe;label.custom='导入的策略';
    if(!activeModels.includes('custom')){activeModels.push('custom');$('opponent').add(new Option(label.custom,'custom'))}
    opponent='custom';close();reset('watch',seed,false);toast('已让导入策略操控蓝方')
   }catch(e){$('trial').textContent='导入失败。请使用本工具导出的 JSON 参数。'}
 }
}
function runTrial(){
 if(worker){worker.terminate();worker=null;$('testOp').disabled=false;$('trialBtn').textContent='跑 40 局';$('trial').textContent='已停止本次复测';return}
 const first=100000000+Math.floor(Math.random()*80000000);
 const source=$('core').textContent+'\n;self.onmessage=function(e){const k=e.data.name;if(e.data.custom)self.RicoModels.custom=e.data.custom;const d=self.Duel,r=self.RicoModels,stats=d.stats();for(let i=0;i<20;i++){const b=self.Arena.map(e.data.seed+i);d.add(stats,d.play(b,r.rico,r[k]),0);d.add(stats,d.play(b,r[k],r.rico),1);postMessage({n:i+1,stats:stats})}}';
 const url=URL.createObjectURL(new Blob([source],{type:'application/javascript'}));
 try{
  worker=new Worker(url);
  $('trialBtn').textContent='停止';$('trial').textContent='本机计算中…';$('testOp').disabled=true;
  worker.onmessage=e=>{
    const {n,stats:s}=e.data;
    $('trial').textContent=(n===20?'完成':'已打 '+n*2+' 局')+'　'+s.wins+' 胜　'+s.draws+' 平　'+s.losses+' 负　·　首图 '+first;
    if(n===20){worker.terminate();worker=null;$('trialBtn').textContent='再跑 40 局';$('testOp').disabled=false}
  };
  worker.onerror=()=>{if(worker)worker.terminate();worker=null;$('testOp').disabled=false;$('trialBtn').textContent='重试';$('trial').textContent='浏览器未能运行复测。可用配套命令行进行换边赛。'};
  worker.postMessage({seed:first,name:$('testOp').value,custom:models.custom});
 }catch(e){$('trial').textContent='浏览器不支持本机后台复测。可改用命令行。'}
 finally{URL.revokeObjectURL(url)}
}
document.addEventListener('click',e=>{
 const o=e.target.closest('[data-open]');if(!o)return;
 if(o.dataset.open==='report')report();else if(o.dataset.open==='help')help();else chooseMap()
});
begin(seed,false);
requestAnimationFrame(cycle);
})();
