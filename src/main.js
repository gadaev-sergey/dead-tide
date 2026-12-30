import {workshop} from './workshop.js'
import {game,formatTime,GUNS} from './game.js'
import {R6} from './r6-cycle.js'
import {P6} from './p6-cycle.js'
import {AXE} from './melee.js'
import {sound} from './sound.js'
import {clamp,rng} from './render.js'

const $=sel=>document.querySelector(sel)
const main=$('main'),hud=$('#hud'),modal=$('#modal'),world=$('#world')
const input={keys:{},cycle:0,slot:null,dx:0,dy:0,stickX:0,stickY:0}
const character=typeof DEAD_TIDE_CHARACTER==='undefined'?null:DEAD_TIDE_CHARACTER
const preferences={thirdPerson:!!character,sense:100,audio:72,quality:'auto',blur:70,shake:true,flashes:true,survivalBest:0}
try{
 const saved=JSON.parse(localStorage.deadTide||'{}')
 // The previous setting enabled exploration only and defaulted to false.
 if(!saved.combatView)delete saved.thirdPerson
 Object.assign(preferences,saved)
}catch{}
preferences.combatView=true
const save=()=>{try{localStorage.deadTide=JSON.stringify(preferences)}catch{}}
const fx=sound(preferences)
const touch=matchMedia('(pointer:coarse)').matches
let state='menu',instance=null,locked=false,loading=false,wasTouch=false
let lastTime=performance.now(),menuFrame=0
let previousBest=0,hitTime=0,infoTime=0
const reticle=$('#reticle'),hit=$('#hit'),bearings=$('#bearing'),notice=$('#notice')
for(const a of [reticle,hit]){
 a.innerHTML='<i></i>'.repeat(4)+(a===reticle?'<b></b>':'')
 Array.from(a.children).forEach((el,i)=>el.style.setProperty('--angle',90*i+'deg'))
}
const life=$('#life'),mag=$('#mag'),reload=$('#reload')
const surf=$('#surge'),surfLabel=$('#surge span'),surfBar=$('#surge i')
const digits=$('#clock span'),killCount=$('#kills span')
const pointers=[]
for(let j=0;j<12;j++){const el=document.createElement('i');pointers.push(el);bearings.append(el)}
function closeWorkshop(){
 if(state!=='workshop')return
 $('#workshop').close()
 pointer()
 screenState('play')
 lastTime=performance.now()
}
const bench=workshop(id=>instance.make(id),kind=>instance.use(kind),()=>instance.interact(),closeWorkshop)
const ui={
 workshop(p){
  state='workshop'
  clearInput()
  if(document.pointerLockElement)document.exitPointerLock()
  bench.open(p)
 },
 expedition:bench.expedition,
 marker(slot,visible,pos,d){
  const el=$('#stash'+slot)
  el.hidden=!visible
  if(!visible)return
  el.style.left=50*(1+pos.x)+'%';el.style.top=50*(1-pos.y)+'%'
  el.textContent=GUNS[slot].name+'  '+Math.round(d)+' м'
 },
 reset(){previousBest=preferences.survivalBest;hitTime=infoTime=0;notice.textContent=''},
 hit(head,dead){hitTime=.17;hit.style.color=dead?'#ff3d1c':head?'#ffb025':'#fff'},
 info(text,secs){notice.textContent=text;infoTime=secs},
 hud(p,time,enemies,dt){
  infoTime-=dt;hitTime-=dt
  notice.style.opacity=clamp(infoTime*2)
  digits.textContent=formatTime(time)
  if(Math.floor(time)>preferences.survivalBest){preferences.survivalBest=Math.floor(time);save()}
  const cfg=GUNS[p.weapon],melee=!!cfg.melee
  if(mag.dataset.slot!==String(p.weapon)){
   mag.dataset.slot=p.weapon
   $('#weapon').textContent=(p.weapon+1)+' / '+cfg.name
   mag.classList.toggle('melee',melee)
   $('#ammo').hidden=$('#replace').hidden=melee
   $('#melee').hidden=!melee
   const axe=p.weapon===AXE,icon=axe?'#axe':melee?'#crowbar':'#target'
   if(melee)$('#melee use').setAttribute('href',icon)
   $('#shoot use').setAttribute('href',icon)
   $('#shoot').setAttribute('aria-label',axe?'Удар пожарным топором':melee?'Удар ломом':'Огонь')
   if(!melee)mag.style.setProperty('--tick',100/cfg.cap+'%')
  }
  if(!melee){
   $('#reserve').textContent=p.reserve[p.weapon]
   mag.querySelector('strong').textContent=String(p.ammo).padStart(2,'0')
  }
  const fraction=melee?clamp(1-p.cool/cfg.interval):p.ammo/cfg.cap
  mag.style.setProperty('--pct',fraction*100+'%')
  mag.classList.toggle('low',!melee&&fraction<=.25)
  killCount.textContent=p.points
  life.querySelector('strong').textContent=p.life
  life.style.setProperty('--pct',p.life+'%')
  life.classList.toggle('low',p.life<=30)
  surf.hidden=!p.down&&!p.warning
  if(!surf.hidden){
   surf.classList.toggle('down',p.down)
   const progress=p.down?p.flow.age/p.flow.duration:p.warning
   surfLabel.textContent=p.down?(progress<.5?'Сбило волной  −'+p.flow.damage:'Подъём'):'Волна! Прыгайте'
   surfBar.style.transform='scaleX('+progress+')'
  }
  reload.hidden=melee||p.reload<=0||!surf.hidden
  const label=p.weapon===R6?'Барабан':p.weapon===P6?'Зарядка':''
  reload.classList.toggle('cylinder',!!label)
  if(!reload.hidden){
   reload.firstChild.nodeValue=label?label+'  '+p.ammo+' / '+cfg.cap:'Перезарядка'
   reload.firstElementChild.style.transform='scaleX('+(1-p.reload/p.duration)+')'
  }
  const gap=7+p.recoil*420+p.run*6+p.heat*18+(p.weapon===1?10:0)
  reticle.style.setProperty('--gap',gap*(p.thirdPerson?1-.44*p.ads:1)+'px')
  reticle.style.opacity=p.down||p.reload&&p.weapon===R6?0:melee||p.thirdPerson?1:clamp(1-p.ads*1.25)
  hit.style.opacity=clamp(hitTime*10)
  $('#pain').style.opacity=Math.max(p.damage,p.life<30?.27+.11*Math.sin(time*5):0)
  let k=0
  for(const e of enemies){
   const dx=e.x-p.x,dz=e.z-p.z,dist=Math.hypot(dx,dz)
   const angle=Math.atan2(dx,-dz)+p.yaw
   if(e.hp>0&&dist<7.8&&Math.cos(angle)<.71&&k<pointers.length){
    const s=pointers[k++].style;s.setProperty('--angle',angle+'rad');s.opacity=clamp((8-dist)*.28,.2,1)
   }
  }
  for(;k<pointers.length;k++)pointers[k].style.opacity=0
 },
 finish(time,p,transport){
  if(transport){
   fx.cancel();fx.escape();screenState('escaped')
   $('#status').textContent=transport==='boat'?'ЭВАКУАЦИЯ НА ЛОДКЕ':'ЭВАКУАЦИЯ НА ВЕРТОЛЁТЕ'
   $('#result h2').textContent='Вы спаслись'
   const best=Math.min(Math.ceil(time),preferences.escapeBest||Infinity)
   preferences.escapeBest=best;save()
   stats([['Время',formatTime(Math.ceil(time))],['Лучшее',formatTime(best)],['Припасы',p.collected],['Зомби',p.points]])
   return
  }
  fx.cancel();fx.end();screenState('dead')
  if(Math.floor(time)>previousBest)$('#status').textContent='НОВЫЙ ЛИЧНЫЙ РЕКОРД'
  stats([['Время',formatTime(time)],['Рекорд',formatTime(preferences.survivalBest)],['Зомби',p.points],['Точность',Math.round(p.hits/Math.max(1,p.shots)*100)+'%']])
 }
}
function stats(items){
 $('#stats').innerHTML=items.map(([key,value])=>'<div>'+key+'<b>'+value+'</b></div>').join('')
}
function screenState(next){
 state=next
 const home=next==='menu',play=next==='play',pause=next==='pause'
 clearInput()
 main.hidden=play;hud.hidden=!play
 main.classList.toggle('overlay',!home)
 $('#result').hidden=home;$('#title').hidden=!home
 $('#actions #home').hidden=home;$('#controls').hidden=$('#settings').hidden=!(home||pause)
 $('#start span').textContent=home?'Начать игру':pause?'Продолжить':'Ещё раз'
 $('#result #status').textContent=pause?'ПЛАТФОРМА 07':'СВЯЗЬ ПОТЕРЯНА'
 $('#result h2').textContent=pause?'Пауза':'Вы погибли'
 $('#result p').hidden=true
 $('#stats').hidden=pause
 $('#record').textContent=preferences.escapeBest?'ЛУЧШАЯ ЭВАКУАЦИЯ':'РЕКОРД ВЫЖИВАНИЯ'
 $('footer strong').textContent=formatTime(preferences.escapeBest||preferences.survivalBest)
 if(pause||home)fx.pause()
 if(!play&&document.pointerLockElement)document.exitPointerLock()
 if(home)resizeRain()
}
function clearInput(){
 Object.assign(input,{keys:{},cycle:0,slot:null,dx:0,dy:0,fire:false,jump:false,tap:false,aim:false,reload:false,inspect:false,stickX:0,stickY:0})
 $('#stick i').style.transform=''
}
function pointer(){
 if(!touch&&!wasTouch&&world.requestPointerLock&&!document.pointerLockElement){
  try{world.requestPointerLock()?.catch(()=>{})}catch{}
 }
}
function begin(){
 if(loading||state==='play')return
 fx.start().catch(()=>{})
 pointer()
 if(state==='pause'){screenState('play');lastTime=performance.now();return}
 async function launch(){
  try{
   if(!instance)instance=game(preferences,fx,input,ui,character)
   if(preferences.thirdPerson&&instance.prepare)await instance.prepare()
   instance.reset();instance.update(0);instance.draw()
   screenState('play');lastTime=performance.now()
  }catch(error){
   console.error(error)
   $('#error').hidden=false
   $('#error').textContent='Не удалось запустить 3D. Включите аппаратное ускорение и WebGL 2 в браузере.'
   if(document.pointerLockElement)document.exitPointerLock()
   $('#start span').textContent='Повторить'
  }
  loading=false
 }
 loading=true;$('#start span').textContent='Загрузка…'
 requestAnimationFrame(()=>requestAnimationFrame(launch))
}
function pause(){if(state==='play')screenState('pause')}
$('#start').onclick=begin
$('#home').onclick=()=>screenState('menu')
$('#suspend').onclick=pause
document.addEventListener('pointerlockchange',()=>{
 if(locked&&!document.pointerLockElement)pause()
 locked=!!document.pointerLockElement
})
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('keydown',e=>{
 if(state==='workshop'){if(!e.repeat)bench.key(e);return}
 if(modal.open)return
 if(e.code==='Escape'){
  if(!locked)pause();return
 }
 if(state!=='play'){
  if(e.code==='Enter'&&!e.repeat&&document.activeElement===document.body)begin()
  return
 }
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
 input.keys[e.code]=true
 if(e.code==='Space'&&!e.repeat)input.jump=true
 if(!e.repeat&&/^Digit[1-6]$/.test(e.code))input.slot=Number(e.code[5])-1
 if(e.code==='KeyE'&&!e.repeat)input.tap=true
 if(!e.repeat&&e.code==='KeyQ')input.cycle=1
 if(e.code==='KeyV'&&!e.repeat)input.inspect=true
 if(character&&e.code==='KeyC'&&!e.repeat){
  const field=$('#thirdPerson')
  field.checked=!field.checked
  field.oninput()
  ui.info(field.checked?'Вид от третьего лица':'Вид от первого лица',1.8)
 }
 if(e.code==='KeyR'&&!e.repeat)input.reload=true
 if(!e.repeat&&e.code==='KeyB')instance.interact()
 if(!e.repeat&&e.code==='KeyH')instance.use('bandage')
 if(!e.repeat&&e.code==='KeyG')instance.use('food')
 if(e.code==='KeyF'&&!e.repeat)fullscreen()
 if(e.code==='KeyP'&&!e.repeat)pause()
})
addEventListener('keyup',e=>{input.keys[e.code]=false})
addEventListener('contextmenu',e=>e.preventDefault())
addEventListener('mousemove',e=>{
 if(state!=='play'||wasTouch)return
 if(locked||!touch){input.dx+=e.movementX;input.dy+=e.movementY}
})
world.addEventListener('mousedown',e=>{
 if(state!=='play'||wasTouch)return
 if(!locked)pointer()
 if(e.button===0)input.fire=input.tap=true
 if(e.button===2)input.aim=true
})
addEventListener('mouseup',e=>{if(e.button===0)input.fire=false;if(e.button===2)input.aim=false})
let finger=null,tx=0,ty=0
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')wasTouch=true})
world.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||state!=='play')return
 finger=e.pointerId;tx=e.clientX;ty=e.clientY;world.setPointerCapture(finger)
})
world.addEventListener('pointermove',e=>{
 if(finger!==e.pointerId)return
 const factor=1350/Math.max(innerWidth,innerHeight)
 input.dx+=(e.clientX-tx)*factor;input.dy+=(e.clientY-ty)*factor;tx=e.clientX;ty=e.clientY
})
world.onlostpointercapture=()=>finger=null
function joystick(e){
 const b=$('#stick').getBoundingClientRect()
 const x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,m=Math.max(Math.hypot(x,y),b.width*.36)
 input.stickX=x/m;input.stickY=y/m
 $('#stick i').style.transform='translate('+input.stickX*80+'%,'+input.stickY*80+'%)'
}
$('#stick').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);joystick(e)}
$('#stick').onpointermove=e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))joystick(e)}
$('#stick').onlostpointercapture=()=>{input.stickX=input.stickY=0;$('#stick i').style.transform=''}
if(touch){
 const watch=$('#clock')
 watch.style.pointerEvents='auto'
 watch.setAttribute('aria-label','Осмотреть руку')
 watch.onpointerdown=()=>{input.inspect=true}
}
$('#shoot').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);input.tap=input.fire=true}
$('#shoot').onlostpointercapture=()=>input.fire=false
$('#scope').onpointerdown=()=>input.aim=!input.aim
$('#jump').onpointerdown=()=>input.jump=true
$('#swap').onpointerdown=()=>input.cycle=1
addEventListener('wheel',e=>{if(state==='play'&&e.deltaY)input.cycle=Math.sign(e.deltaY)})
$('#replace').onpointerdown=()=>input.reload=true
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen()
 else document.documentElement.requestFullscreen?.().catch(()=>{})
}
$('#full').hidden=!document.fullscreenEnabled;$('#full').onclick=fullscreen
document.onfullscreenchange=()=>$('#full use').setAttribute('href',document.fullscreenElement?'#shrink':'#expand')
let previous=72
function volume(){
 $('#sound use').setAttribute('href',preferences.audio?'#volume':'#mute')
 $('#audio').value=preferences.audio;$('#audio').nextElementSibling.value=preferences.audio+'%'
 fx.volume()
}
$('#sound').onclick=()=>{
 if(preferences.audio){previous=preferences.audio;preferences.audio=0}
 else preferences.audio=previous
 save();volume()
}
if(!character)$('#camera-option').style.display='none'
for(const key of ['sense','audio','blur','shake','flashes','quality','thirdPerson']){
 const el=$('#'+key)
 if(el.type==='checkbox')el.checked=preferences[key]
 else el.value=preferences[key]
 el.oninput=()=>{
  preferences[key]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
  if(el.nextElementSibling)el.nextElementSibling.value=preferences[key]+'%'
  volume();save()
 }
 el.oninput()
}
$('#help').innerHTML=(touch?[
 ['Верстак и посадка','Кнопка при подходе'],['Еда и бинты','Значки припасов'],['Осмотр руки','Таймер'],['Движение','Левый стик'],['Обзор','Проведите по экрану'],['Прыжок','Стрелка вверх'],['Огонь или удар','Мишень, лом или топор'],['Прицел','Рамка'],['Перезарядка','Круговая стрелка'],['Смена оружия','Две стрелки']
]:[
 ['Верстак и посадка','B'],['Еда / бинт','G / H'],['Движение','W A S D'],['Обзор','Мышь'],['Прыжок','Пробел'],['Огонь или удар','ЛКМ / E'],['Прицел','ПКМ'],['Перезарядка','R'],['Смена оружия','1–6 / Q / Колесо'],['Бег','Shift'],['Осмотр руки','V'],...(character?[['Смена камеры','C']]:[]),['На весь экран','F'],['Пауза','Esc / P']
]).map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('')
function dialog(help){
 $('#instructions').hidden=!help;$('#prefs').hidden=help;modal.showModal()
}
$('#controls').onclick=()=>dialog(true);$('#settings').onclick=()=>dialog(false)
$('#close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal&&(e.clientX<modal.offsetLeft||e.clientX>modal.offsetLeft+modal.offsetWidth||e.clientY<modal.offsetTop||e.clientY>modal.offsetTop+modal.offsetHeight))modal.close()}
function logo(){
 const c=$('#logo'),ctx=c.getContext('2d'),random=rng(3873)
 ctx.font='400 530px Anton, Impact, sans-serif';ctx.textBaseline='alphabetic'
 const title='DEAD TIDE',box=ctx.measureText(title)
 ctx.save();ctx.scale(1788/box.width,469/(box.actualBoundingBoxAscent+box.actualBoundingBoxDescent))
 ctx.fillStyle='#f1f0e9';ctx.fillText(title,2,box.actualBoundingBoxAscent+4)
 ctx.restore()
 ctx.globalCompositeOperation='destination-out'
 for(let i=0;i<22000;i++){
  const x=random()*1800,y=random()*480,g=random()
  ctx.fillStyle='rgba(0,0,0,'+(.15+random()*.72)+')'
  ctx.fillRect(x,y,g*3.6,g*3.6)
  if(i%38===0){
   for(let j=0;j<27;j++)ctx.fillRect(x+random()*15,y+random()*6,random()*2,random()*4)
  }
  if(i%161===0){ctx.save();ctx.translate(x,y);ctx.rotate(-.8+random()*.33);ctx.fillRect(0,0,random()*78,random()*2.2);ctx.restore()}
 }
}
document.fonts.load('530px Anton').then(logo)
const rain=$('#rain'),ctx=rain.getContext('2d'),streaks=Array.from({length:260},()=>[Math.random(),Math.random(),Math.random()])
function resizeRain(){rain.width=innerWidth;rain.height=innerHeight}
addEventListener('resize',resizeRain)
function menu(t){
 if(t-menuFrame<.033)return
 menuFrame=t
 const w=rain.width,h=rain.height;ctx.clearRect(0,0,w,h)
 for(const [x,y,a] of streaks){
  const u=(x-t*(.16+.1*a)%1+1)%1*w,v=(y+t*(1.22+a))%1*h
  ctx.strokeStyle='rgba(178,214,241,'+(.036+a*.16)+')'
  ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(u-a*8,v+a*37);ctx.stroke()
 }
 const l=t%11.8
 $('#light').style.opacity=preferences.flashes?Math.max(0,.66-Math.abs(l-5.8)*7,.37-Math.abs(l-6.12)*2):0
}
function frame(now){
 requestAnimationFrame(frame)
 const elapsed=(now-lastTime)/1000;lastTime=now
 if(state==='play'){
  instance.performance(elapsed)
  let dt=clamp(elapsed,0,.1)
  while(dt>0&&state==='play'){const step=Math.min(dt,1/45);instance.update(step);dt-=step}
  instance.draw()
 }else if(state==='menu')menu(now/1000)
}
screenState('menu')
requestAnimationFrame(frame)
