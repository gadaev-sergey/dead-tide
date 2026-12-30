import {Vector3,Group} from 'three'
import {studio,views,focus} from './studio.js'
import {sample,durations,emissions} from './motion.js'

const V=(...a)=>new Vector3(...a),clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const $=s=>document.querySelector(s)
const canvas=$('canvas'),bar=$('#bar'),speed=$('#speed'),play=$('#play'),fps=120
const dots=Array.from({length:30},()=>$('#dots').appendChild(document.createElement('i')))
const presets={beauty:'Общий',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',front:'Спереди',rear:'Сзади',receiver:'Корпус',port:'Выброс',mag:'Магазин',optic:'Прицел'}
const names={beauty:'Общий вид',receiver:'Ствольная коробка',port:'Окно выброса',optic:'Коллиматор',orbit:'Вращение'}
const seconds=t=>(t/Number(speed.value)).toFixed(2).replace('.',',')+' с'
const shots={
 beauty:[views.beauty,focus,19.94,9.23],
 left:[views.left,focus,21.5,8.8],right:[views.right,focus,21.5,8.8],
 top:[views.top,focus,21.5,3.8],bottom:[views.bottom,focus,21.5,3.8],
 front:[views.front,focus,4.7,8.84],rear:[views.rear,focus,4.7,8.84],
 receiver:[[-.33,.245,1],V(-.23,-.33,0),7.83,4.63],
 port:[[-.59,.138,-1],V(-.51,.27,-.82),6.17,4.12],
 mag:[[.34,-.277,1],V(-1.52,-2.83,0),6.37,6.42],
 optic:[views.optic,V(.51,1.679,0),4.4,2.77],
 shot:[[-.34,.173,1],V(-2.31,-.99,0),24.38,9.06],
 burst:[[-.415,.14,-1],V(-2.32,-.96,0),24.5,9.18],
 bolt:[[-.53,.152,-1],V(-.67,.532,-1.34),7.13,4.75],
 reload:[[.33,-.157,-1],V(-1.21,-2.41,0),9.2,8.15]
}
let clip='shot',playing=false,t=0,last=0,dirty=true,custom=false
let mode='beauty',orbit=false,zoom=1,width=1,roll=0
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
  if(!playing&&t===0)clip=({port:'bolt',mag:'reload',receiver:'shot',optic:'shot'})[key]||clip
 }
 $('nav').appendChild(b)
 return b
})
function reset(){
 view('beauty')
 clip='shot';playing=false;t=0
}
function start(key){
 clip=key;t=0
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
const clips=Object.keys(durations)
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
 if((e.target.tagName==='SELECT'&&e.code!=='Space'&&!e.code.startsWith('Digit'))||e.metaKey||e.altKey||e.ctrlKey)return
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
  const c=Math.cos(roll),s=Math.sin(roll)
  const az=Math.atan2(dir.x,dir.z)-.009*(dx*c-dy*s)
  const el=clamp(Math.asin(clamp(dir.y,-1,1))+.009*(dy*c+dx*s),-1.525,1.525)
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

function draw(app,pivot){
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
  const track=ramp(.22,.775)*(1-ramp(1.055,1.763))
  center.y-=1.177*track;center.x-=.4*track
  width=Math.max(w,(h+2.67*track)*aspect)
 }
 // In portrait, use the diagonal of the screen for the long silhouette.
 // Orthographic reference views always stay true to their axes.
 roll=0
 if((mode==='beauty'||mode==='shot'||mode==='burst')&&aspect<1.15){
  roll=clamp((1.15-aspect)*1.65,0,1.17)
  const c=Math.cos(roll),s=Math.sin(roll)
  width=Math.max(w*c+4.19*s,(w*s+8.45*c)*aspect)
 }
 pivot.quaternion.setFromAxisAngle(dir,roll)
 pivot.position.copy(center).applyQuaternion(pivot.quaternion).negate().add(center)
 app.frame(Math.round(W*scale),Math.round(H*scale),dir,1,{width:width/zoom,center:center.clone().add(pan)})
 bar.max=Math.round(limit()*fps);bar.value=Math.round(t*fps)
 bar.style.setProperty('--fill',100*t/limit()+'%')
 $('#clock').textContent=seconds(t)
 $('#duration').textContent=seconds(limit())
 $('#count').textContent=String(state.loaded).padStart(2,'0')+' / 30'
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
 await Promise.all(['20px Os','15px Plex','22px Anton'].map(f=>document.fonts.load(f,'Бурун А-30 DEAD TIDE')))
 const app=studio(canvas),pivot=new Group()
 app.scene.add(pivot);pivot.add(app.model.root)
 reset()
 function tick(now){
  if(playing){
   const next=Math.min(limit(),t+clamp((now-last)/1000,0,.1)*Number(speed.value))
   // Preserve the flash even if the device misses frames at double speed.
   const hit=emissions[clip].find(a=>a>t&&a+.022<next)
   t=hit===undefined?next:hit
   last=now;dirty=true
   if(t>=limit())playing=false
  }
  if(dirty){draw(app,pivot);dirty=false}
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
boot()
