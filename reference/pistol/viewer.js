import {Vector3} from 'three'
import {studio,views,focus} from './studio.js'
import {sample,durations,emissions} from './motion.js'

const V=(...a)=>new Vector3(...a),clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const $=s=>document.querySelector(s)
const canvas=$('canvas'),bar=$('#bar'),speed=$('#speed'),play=$('#play'),fps=120
const dots=Array.from({length:12},()=>$('#dots').appendChild(document.createElement('i')))
const presets={beauty:'Общий',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',front:'Спереди',rear:'Сзади',receiver:'Корпус',port:'Выброс',mag:'Магазин',optic:'Прицел'}
const names={beauty:'Общий вид',receiver:'Затвор и рамка',port:'Окно выброса',optic:'Прицельные приспособления',orbit:'Вращение'}
const seconds=t=>(t/Number(speed.value)).toFixed(2).replace('.',',')+' с'
const shots={
 beauty:[views.beauty,V(-.18,-2.39,0),10.75,8.15],
 left:[views.left,focus,11.56,8.18],right:[views.right,focus,11.56,8.18],
 top:[views.top,focus,11.65,4.22],bottom:[views.bottom,focus,11.65,4.22],
 front:[views.front,focus,3.2,8.5],rear:[views.rear,focus,3.2,8.5],
 receiver:[[-.26,.19,1],V(.32,-.837,0),7.42,4.4],
 port:[[-.3,.51,-1],V(1.22,.31,-.42),6,4.12],
 mag:[[.31,-.38,1],V(2.84,-3.82,0),6.32,6.53],
 optic:[[1,.005,0],V(1,.348,0),3.49,2.29],
 shot:[[-.42,.155,1],V(-1.35,-1.73,0),15.39,9.52],
 pair:[[-.39,.242,-1],V(-1.41,-1.59,0),15.85,9.96],
 slide:[[-.343,.436,-1],V(1.45,.565,-.53),7.08,5.08],
 reload:[[-.34,-.143,1],V(.42,-2.35,0),12.65,8.57]
}
let clip='shot',playing=false,t=0,last=0,dirty=true,custom=false
let mode='beauty',orbit=false,zoom=1,width=1
const dir=V(),pan=V(),center=V()
const limit=()=>durations[clip]
function view(key){
 mode=key;dir.set(...shots[key][0]).normalize()
 pan.set(0,0,0);zoom=1;orbit=false;custom=key!=='beauty';dirty=true
}
const buttons=Object.entries(presets).map(([key,title])=>{
 const b=document.createElement('button')
 b.textContent=title;b.title=names[key]||title;b.dataset.view=key
 b.onclick=()=>{
  view(key)
  if(!playing&&t===0)clip=({port:'slide',mag:'reload',receiver:'shot',optic:'shot'})[key]||clip
 }
 $('nav').appendChild(b)
 return b
})
function reset(){
 view('beauty')
 clip='shot';playing=false;t=0;bar.value=0
}
function start(key){
 clip=key;t=0;bar.value=0
 // Once a view is chosen explicitly, even successive clips keep that view.
 if(!custom){view(key);custom=false}
 playing=true;last=performance.now();dirty=true
}
function toggle(){
 if(playing){playing=false;dirty=true;return}
 if(!t&&mode==='beauty'&&!custom)return start(clip)
 if(t>=limit())t=0
 playing=true;last=performance.now();dirty=true
}
function seek(k){
 t=k>=Math.round(limit()*fps)?limit():clamp(k/fps,0,limit())
 playing=false;dirty=true
}
const clips=Object.keys(durations),repeat=$('#repeat')
let loop=false
repeat.onclick=()=>{
 loop=!loop
 repeat.setAttribute('aria-pressed',String(loop))
 repeat.title=loop?'Отключить повтор':'Повторять анимацию'
 repeat.setAttribute('aria-label',repeat.title)
}
for(const key of clips)$('#'+key).onclick=()=>start(key)
play.onclick=toggle
bar.oninput=()=>seek(+bar.value)
speed.onchange=()=>{dirty=true}
$('#prev').onclick=()=>seek(Math.round(t*fps)-1)
$('#next').onclick=()=>seek(Math.round(t*fps)+1)
$('#reset').onclick=reset
$('#plus').onclick=()=>magnify(1.2)
$('#minus').onclick=()=>magnify(1/1.2)
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.altKey||e.ctrlKey)return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  e.preventDefault();seek(Math.round(t*fps)+(e.code==='ArrowLeft'?-1:1))
 }
 if(['1','2','3','4'].includes(e.key)&&!e.repeat)start(clips[+e.key-1])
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
 zoom=next;dirty=true;custom=true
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
  const az=Math.atan2(dir.x,dir.z)-.009*dx
  const el=clamp(Math.asin(clamp(dir.y,-1,1))+.009*dy,-1.525,1.525)
  dir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  orbit=true
 }
 dirty=true;custom=true
}
canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onwheel=e=>{
 e.preventDefault()
 magnify(Math.exp(-e.deltaY*.0011),e.offsetX-canvas.clientWidth/2,e.offsetY-canvas.clientHeight/2)
}
canvas.ondblclick=()=>{pan.set(0,0,0);zoom=1;dirty=true}
window.addEventListener('resize',()=>{dirty=true})

function draw(app){
 const W=Math.max(1,canvas.clientWidth),H=Math.max(1,canvas.clientHeight),aspect=W/H
 const scale=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(2350000/(W*H)))
 const state=sample(clip,t)
 app.model.pose(state)
 const [,target,w,h]=shots[mode]
 center.copy(target)
 width=Math.max(w,h*aspect)
 // Follow the exchange in the automatic shot. The separate magazine
 // preset holds the socket still for comparisons and frame stepping.
 if(mode==='reload'){
  const ramp=(a,b)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)}
  const track=ramp(.16,.737)*(1-ramp(.86,1.47))
  center.y-=3.32*track;center.x+=.56*track
  width=Math.max(w,(h+7.13*track)*aspect)
 }
 app.frame(Math.round(W*scale),Math.round(H*scale),dir,1,{width:width/zoom,center:center.clone().add(pan)})
 bar.max=Math.round(limit()*fps);bar.value=Math.round(t*fps)
 bar.style.setProperty('--fill',100*t/limit()+'%')
 $('#clock').textContent=seconds(t)
 $('#duration').textContent=seconds(limit())
 $('#count').textContent=String(state.loaded).padStart(2,'0')+' / 12'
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
 await Promise.all(['20px Os','15px Plex','22px Anton'].map(f=>document.fonts.load(f,'Риф П-12 DEAD TIDE')))
 const app=studio(canvas)
 reset()
 function tick(now){
  if(playing){
   if(t>=limit()&&loop)t=0
   const next=Math.min(limit(),t+clamp((now-last)/1000,0,.1)*Number(speed.value))
   // Preserve the flash even if the device misses frames at double speed.
   const hit=emissions[clip].find(a=>a>t&&a+.022<next)
   t=hit===undefined?next:hit
   last=now;dirty=true
   if(t>=limit()&&!loop)playing=false
  }
  if(dirty){draw(app);dirty=false}
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
boot()
