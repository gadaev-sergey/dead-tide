import {Vector3,Group} from 'three'
import {studio,views,focus} from './studio.js'
import {sample,durations} from './motion.js'

const V=(...a)=>new Vector3(...a),clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const $=s=>document.querySelector(s)
const canvas=$('canvas'),bar=$('#bar'),speed=$('#speed'),play=$('#play')
const dots=Array.from({length:6},()=>$('#dots').appendChild(document.createElement('i')))
const presets={beauty:'Общий',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',front:'Спереди',rear:'Сзади',receiver:'Корпус',port:'Выброс',fore:'Цевьё',gate:'Лоток'}
const names={beauty:'Общий вид',receiver:'Ствольная коробка',port:'Окно выброса',gate:'Окно зарядки',orbit:'Вращение'}
const seconds=t=>(t/Number(speed.value)).toFixed(2).replace('.',',')+' с'

// Frame each detail around its own pivot. Manual camera changes survive
// playback, frame stepping, speed changes and replay with the play button.
const shots={
 beauty:[views.beauty,focus,21.5,7.5],
 left:[views.left,focus,23.5,5.7],right:[views.right,focus,23.5,5.7],
 top:[views.top,focus,23.5,4.2],bottom:[views.bottom,focus,23.5,4.2],
 front:[views.front,focus,4.9,5.6],rear:[views.rear,focus,4.9,5.6],
 receiver:[[-.35,.245,1],V(-.23,-.25,0),7.5,4.3],
 port:[views.port,V(-.68,.17,-.41),7.7,4.85],
 fore:[views.fore,V(-5.28,-.38,0),9.25,4.35],
 gate:[views.gate,V(-1,-.75,-.1),7,4.7],
 shot:[[-.32,.12,-1],V(-2.01,-.16,0),26.2,8.05],
 pump:[[-.42,.09,-1],V(-3.64,-.05,-.36),12.2,5.45],
 reload:[[.32,-.82,-.68],V(-1.23,-.76,0),6.5,5.15]
}
let clip='shot',playing=false,t=0,last=0,dirty=true,initial=true,fired=0
let mode='beauty',orbit=false,zoom=1,width=1,roll=0
const dir=V(),pan=V()
const limit=()=>durations[clip]
function view(key){
 mode=key;dir.set(...shots[key][0]).normalize()
 pan.set(0,0,0);zoom=1;orbit=false;initial=false;dirty=true
}
const buttons=Object.entries(presets).map(([key,title])=>{
 const b=document.createElement('button')
 b.textContent=title;b.title=names[key]||title;b.dataset.view=key
 b.onclick=()=>{
  view(key)
  // Choose the relevant demonstration on a fresh close-up. During
  // inspection never discard a pose selected by the user.
  if(!playing&&t===0){
   if(key==='receiver')clip='shot'
   if(key==='gate')clip='reload'
   if(key==='port'||key==='fore')clip='pump'
  }
 }
 $('nav').appendChild(b)
 return b
})
function reset(){
 view('beauty')
 clip='shot';playing=false;t=0;initial=true;fired=0
}
function start(key){
 fired=key==='shot'&&clip==='shot'?(fired+Number(t>=limit()-1/120))%6:0
 const close=key==='reload'?mode==='gate':mode==='receiver'||mode==='port'||mode==='fore'
 clip=key;t=0
 if(!close)view(key)
 playing=true;last=performance.now()
}
function toggle(){
 if(playing){playing=false;dirty=true;return}
 if(initial)return start(clip)
 if(t>=limit())t=0
 playing=true;last=performance.now();dirty=true
}
function seek(k){
 t=clamp(k/60,0,limit())
 playing=false;dirty=true;initial=false
}
const clips=Object.keys(durations)
for(const key of clips)$('#'+key).onclick=()=>start(key)
play.onclick=toggle
bar.oninput=()=>seek(+bar.value)
speed.onchange=()=>{dirty=true}
$('#prev').onclick=()=>seek(Math.round(t*60)-1)
$('#next').onclick=()=>seek(Math.round(t*60)+1)
$('#reset').onclick=reset
$('#plus').onclick=()=>magnify(1.2)
$('#minus').onclick=()=>magnify(1/1.2)
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT'||e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  e.preventDefault();seek(Math.round(t*60)+(e.code==='ArrowLeft'?-1:1))
 }
 if(['1','2','3'].includes(e.key)&&!e.repeat)start(clips[+e.key-1])
})
function screenOffset(dx,dy){
 const up=Math.abs(dir.y)>.999?V(0,0,-Math.sign(dir.y)):V(0,1,0)
 const right=V().crossVectors(up,dir).normalize()
 up.crossVectors(dir,right)
 return right.multiplyScalar(dx).addScaledVector(up,-dy).multiplyScalar(width/canvas.clientWidth)
}
function magnify(factor,x=0,y=0){
 const next=clamp(zoom*factor,.36,7)
 pan.addScaledVector(screenOffset(x,y),1/zoom-1/next)
 zoom=next;dirty=true;initial=false
}
const pointers=new Map()
function pair(){
 const [a,b]=pointers.values()
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
}
canvas.onpointermove=e=>{
 const a=pointers.get(e.pointerId)
 if(!a)return
 const dx=e.clientX-a.x,dy=e.clientY-a.y
 const prev=pointers.size===2?pair():null
 a.x=e.clientX;a.y=e.clientY
 if(!dx&&!dy)return
 if(prev){
  const next=pair(),r=canvas.getBoundingClientRect()
  pan.addScaledVector(screenOffset(next.x-prev.x,next.y-prev.y),-1/zoom)
  if(prev.d>4)magnify(next.d/prev.d,next.x-r.left-r.width/2,next.y-r.top-r.height/2)
 }else if(e.shiftKey||e.buttons===2){
  pan.addScaledVector(screenOffset(dx,dy),-1/zoom)
 }else{
  const c=Math.cos(roll),s=Math.sin(roll)
  const az=Math.atan2(dir.x,dir.z)-.009*(dx*c-dy*s)
  const el=clamp(Math.asin(clamp(dir.y,-1,1))+.009*(dy*c+dx*s),-1.525,1.525)
  dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  orbit=true
 }
 dirty=true;initial=false
}
canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{
 e.preventDefault()
 magnify(Math.exp(-e.deltaY*.0011),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2)
}
canvas.ondblclick=()=>{pan.set(0,0,0);zoom=1;dirty=true}
window.addEventListener('resize',()=>{dirty=true})

function draw(app,pivot){
 const W=Math.max(1,canvas.clientWidth),H=Math.max(1,canvas.clientHeight),aspect=W/H
 const scale=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(2350000/(W*H)))
 const state=sample(clip,t)
 if(clip==='shot'){
  state.loaded-=fired
  if(!state.loaded&&t>=limit())state.label='Магазин пуст'
 }
 $('#series').textContent=fired===5&&t>=limit()?'Новая серия':'Выстрел'
 app.model.pose(state)
 const [,center,w,h]=shots[mode]
 width=Math.max(w,h*aspect)
 // In portrait, use the diagonal of the screen for the long silhouette.
 // Orthographic reference views always stay true to their axes.
 roll=0
 if(mode==='beauty'&&aspect<1.15){
  roll=clamp((1.15-aspect)*1.65,0,1.17)
  const c=Math.cos(roll),s=Math.sin(roll)
  width=Math.max(21.3*c+4*s,(22*s+7.5*c)*aspect)
 }
 pivot.quaternion.setFromAxisAngle(dir,roll)
 pivot.position.copy(center).applyQuaternion(pivot.quaternion).negate().add(center)
 app.frame(Math.round(W*scale),Math.round(H*scale),dir,1,{width:width/zoom,center:center.clone().add(pan)})
 bar.max=Math.round(limit()*60);bar.value=Math.round(t*60)
 bar.style.setProperty('--fill',100*t/limit()+'%')
 $('#clock').textContent=seconds(t)
 $('#duration').textContent=seconds(limit())
 $('#count').textContent='0'+state.loaded+' / 06'
 const title=orbit?names.orbit:names[mode]||presets[mode]
 $('#state').textContent=(!playing&&!t&&title?title:state.label).toUpperCase()
 dots.forEach((b,i)=>b.classList.toggle('full',i<state.loaded))
 for(const b of buttons){
  const active=!orbit&&b.dataset.view===mode
  b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
 }
 for(const key of clips){
  const b=$('#'+key)
  b.classList.toggle('active',clip===key);b.setAttribute('aria-pressed',String(clip===key))
 }
 play.classList.toggle('pause',playing)
 play.title=playing?'Пауза':t>=limit()?'Повторить':t?'Продолжить':'Воспроизвести'
 play.setAttribute('aria-label',play.title)
}

async function boot(){
 await Promise.all(['20px Os','15px Plex','22px Anton'].map(f=>document.fonts.load(f,'Шквал П-6 DEAD TIDE')))
 const app=studio(canvas),pivot=new Group()
 app.scene.add(pivot);pivot.add(app.model.root)
 reset()
 function tick(now){
  if(playing){
   const next=Math.min(limit(),t+clamp((now-last)/1000,0,.1)*Number(speed.value))
   // Preserve the flash even if the device misses frames at double speed.
   t=clip==='shot'&&t<.2&&next>.237?.2:next
   last=now;dirty=true
   if(t>=limit())playing=false
  }
  if(dirty){draw(app,pivot);dirty=false}
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
boot()
