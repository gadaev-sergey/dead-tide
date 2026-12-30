import * as T from 'three'
import {studio,views,focus} from './studio.js'
import {sequence,start,span,duration,cameraFrame,caption,playbackRate,discharge,shotFrame,shotDuration,closeUps} from './motion.js'
const $=s=>document.querySelector(s)
const presets={beauty:'Общий',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',front:'Спереди',rear:'Сзади',open:'Барабан',muzzle:'Срез',action:'Самовзвод'}
const canvas=$('canvas'),bar=$('#bar'),go=$('#go'),fire=$('#fire')
const V=(...a)=>new T.Vector3(...a),clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
let t=0,mode='beauty',zoom=1,playing=false,then=0,az=0,el=0,dirty=true,base
let firing=false,shotIndex=0,ready=true
const length=()=>firing?shotDuration:duration
function state(){
 if(firing)return discharge(t,shotIndex)
 const p=sequence(t)
 if(ready)p.n=p.loaded=6
 return p
}
const speed=$('#speed')
speed.value=String(playbackRate)
speed.onchange=()=>{dirty=true}
const seconds=time=>(time/Number(speed.value)).toFixed(2).replace('.',',')+' с'
const dots=Array.from({length:6},()=>$('#dots').appendChild(document.createElement('i')))
const meters=[]
function button(parent,label,fn){
 const b=document.createElement('button')
 b.textContent=label;b.onclick=fn;$(parent).appendChild(b)
 return b
}
const buttons=Object.entries(presets).map(([key,title])=>[key,button('nav',title,()=>choose(key))])
function showDrum(n){
 playing=ready=firing=false
 t=start+n*span;zoom=1;mode='open';dirty=true
}
for(let n=0;n<=6;n++){
 const b=button('.mag',n,()=>showDrum(n))
 b.setAttribute('aria-label','Патронов в барабане — '+n)
 meters.push(b)
}
function pause(){
 playing=false;dirty=true
}
function choose(key){
 pause()
 if(key==='open')return showDrum(state().loaded)
 mode=key;zoom=1
}
function toggle(shot=firing){
 if(playing&&shot===firing){pause();return}
 if(shot!==firing||t>=length()){
  shotIndex=shot&&firing?(shotIndex+1)%6:0
  t=0
 }
 ready=false;firing=shot
 if(!shot||(!closeUps[mode]&&mode!=='orbit')){
  mode='auto';zoom=1
 }
 playing=true;then=performance.now();dirty=true
}
function seek(frame){
 ready=false;t=clamp(frame/60,0,length())
 pause()
 if(!firing||(!closeUps[mode]&&mode!=='orbit')){mode='auto';zoom=1}
}
go.onclick=()=>toggle(false)
fire.onclick=()=>toggle(true)
bar.oninput=()=>seek(+bar.value)
$('#prev').onclick=()=>seek(Math.round(t*60)-1)
$('#next').onclick=()=>seek(Math.round(t*60)+1)
$('#reset').onclick=()=>{t=0;ready=true;firing=false;shotIndex=0;choose('beauty')}
function magnify(factor){zoom=clamp(zoom*factor,.48,3.8);dirty=true}
$('#plus').onclick=()=>magnify(1.19)
$('#minus').onclick=()=>magnify(1/1.19)
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT')return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  e.preventDefault();seek(Math.round(t*60)+(e.code==='ArrowLeft'?-1:1))
 }
})
const down=new Map()
function dist(){
 const [a,b]=Array.from(down.values())
 return Math.hypot(a.x-b.x,a.y-b.y)
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId)
 down.set(e.pointerId,{x:e.clientX,y:e.clientY})
 if(!base)return
 const dir=base.dir
 az=Math.atan2(dir.x,dir.z);el=Math.asin(clamp(dir.y,-1,1))
}
canvas.onpointermove=e=>{
 const a=down.get(e.pointerId)
 if(!a||!base)return
 const dx=e.clientX-a.x,dy=e.clientY-a.y
 const prev=down.size===2?dist():0
 a.x=e.clientX;a.y=e.clientY
 if(prev>4){magnify(dist()/prev);return}
 az-=dx*.009;el=clamp(el+dy*.009,-1.568,1.568)
 mode='orbit';dirty=true
}
canvas.onlostpointercapture=e=>down.delete(e.pointerId)
canvas.onpointercancel=e=>down.delete(e.pointerId)
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0011))}
canvas.ondblclick=()=>{zoom=1;dirty=true}
window.addEventListener('resize',()=>{dirty=true})
function draw(app){
 const a=canvas.clientWidth/Math.max(1,canvas.clientHeight)
 const scale=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(2350000/(canvas.clientWidth*canvas.clientHeight)))
 const w=Math.round(scale*canvas.clientWidth),h=Math.round(scale*canvas.clientHeight)
 const p=state()
 app.model.pose(p.open,p.n,p.u,p)
 let dir=p.direction,frame=firing?shotFrame(p,a):cameraFrame(p,a)
 if(mode==='orbit'){
  dir=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
  frame=base.frame
 }else if(closeUps[mode]){
  const view=closeUps[mode],center=view.center.clone()
  if(mode==='muzzle')app.model.root.localToWorld(center)
  dir=V(...view.dir).normalize()
  frame={center,width:Math.max(view.width,view.height*a)}
 }else if(mode==='open'){
  dir=V(1,.217,.43).normalize()
  frame={center:V(.23,-.27,1.05),width:Math.max(5.5,4.21*a)}
 }else if(views[mode]){
  dir=V(...views[mode]).normalize()
  const end=mode==='front'||mode==='rear',flat=mode==='top'||mode==='bottom'
  const center=focus.clone();if(p.open>.1)center.z=.68*p.open
  frame={center,width:Math.max(end?5.7:12.42,(flat?4.4:7.89)*a)}
 }
 base={frame,dir}
 app.frame(w,h,dir.toArray(),1,{width:frame.width/zoom,center:frame.center})
 const k=Math.round(t*60)
 const limit=length()
 bar.max=limit*60;bar.value=k;bar.style.setProperty('--fill',100*t/limit+'%')
 $('#clock').textContent=seconds(t)
 $('#duration').textContent=seconds(limit)
 $('#count').textContent='0'+p.loaded+' / 06'
 let label=mode==='beauty'?'Общий вид':presets[mode]||'Вращение'
 if(firing&&(playing||mode==='auto'||mode==='action'||mode==='muzzle'))label=p.label
 else if(mode==='auto')label=caption(t,p.n)
 $('#state').textContent=label.toUpperCase()
 dots.forEach((b,i)=>b.classList.toggle('full',i<p.loaded))
 meters.forEach((b,i)=>b.classList.toggle('on',i===p.loaded))
 buttons.forEach(([key,b])=>b.classList.toggle('on',key===mode))
 const active=firing?fire:go
 fire.classList.toggle('active',firing);go.classList.toggle('inactive',firing)
 fire.classList.toggle('pause',playing&&firing);go.classList.toggle('pause',playing&&!firing)
 const action=playing?'Пауза':t>0&&t<limit?'Продолжить':null
 const replay=t>=duration?'Повторить':'Перезарядка'
 const reloadText=active===go?action||replay:'Перезарядка'
 const fireText=active===fire?action||(shotIndex===5&&t>=limit?'Новая серия':'Выстрел'):'Выстрел'
 if(go.textContent!==reloadText)go.textContent=reloadText
 if(fire.textContent!==fireText){fire.textContent=fireText;fire.setAttribute('aria-label',fireText)}
}
async function boot(){
 await Promise.all(['20px Os','15px Plex','22px Anton'].map(f=>document.fonts.load(f,'Маяк Р-6 DEAD TIDE')))
 const app=studio(canvas)
 function tick(now){
  if(playing){
   t=Math.min(length(),t+Math.max(0,Math.min(.1,(now-then)/1000))*Number(speed.value))
   then=now
   if(t===length())pause()
   dirty=true
  }
  if(dirty){draw(app);dirty=false}
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
boot()
