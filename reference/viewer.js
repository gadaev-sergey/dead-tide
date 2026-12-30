import {stage} from './stage.js'
import {duration} from './gait.js'

const get=selector=>document.querySelector(selector)
const canvas=get('canvas'),seek=get('#seek'),toggle=get('#toggle'),status=get('#wait')
const nominalFPS=60,frames=Math.round(duration*nominalFPS)
const pretty=n=>n.toFixed(2).replace('.',',')
function select(group,button){
 for(const b of group.children)b.setAttribute('aria-pressed',String(b===button))
}
async function start(){
 const oldRandom=Math.random
 let app
 try{app=stage(canvas,4,4)}finally{Math.random=oldRandom}
 const maps=app.actor.material.uniforms
 await Promise.all(['faceMap','hideMap','clothesMap'].map(name=>new Promise((resolve,reject)=>{
  const texture=maps[name].value
  if(texture.image?.complete)return resolve()
  const limit=performance.now()+15000
  function ready(){
   if(texture.image?.complete)resolve()
   else if(performance.now()>limit)reject(new Error('Ошибка при загрузке текстуры'))
   else requestAnimationFrame(ready)
  }
  ready()
 })))
 let last=0,t=0,yaw=-.62,target=yaw,rate=1,playing=true,dirty=true
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  const factor=Math.min(devicePixelRatio,Math.sqrt(2304000/Math.max(1,w*h)),2)
  app.resize(Math.max(1,Math.round(w*factor)),Math.max(1,Math.round(h*factor)))
  dirty=true
 }
 new ResizeObserver(resize).observe(canvas)
 resize()
 function play(v){
  playing=v
  const name=v?'Пауза':'Воспроизвести'
  toggle.dataset.play=String(v)
  toggle.title=name+' (пробел)'
  toggle.setAttribute('aria-label',name)
 }
 function go(frame){
  play(false)
  t=frame/nominalFPS
  dirty=true
 }
 function step(n){
  const next=Math.round(t*nominalFPS)+n
  go(next<0?frames-1:next>frames?1:next)
 }
 toggle.onclick=()=>play(!playing)
 get('#prev').onclick=()=>step(-1)
 get('#next').onclick=()=>step(1)
 seek.max=frames
 seek.oninput=()=>go(+seek.value)
 seek.onpointerdown=()=>play(false)
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Space'){if(!e.repeat)play(!playing)}
  else if(e.code==='ArrowRight')step(1)
  else if(e.code==='ArrowLeft')step(-1)
  else return
  e.preventDefault()
 })
 for(const b of get('#speeds').children)b.onclick=()=>{
  select(b.parentElement,b)
  rate=+b.dataset.rate
 }
 for(const b of get('#views').children)b.onclick=()=>{
  select(b.parentElement,b)
  target=+b.dataset.angle
  yaw-=2*Math.PI*Math.round((yaw-target)/(2*Math.PI))
 }
 let startX,startYaw
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  startX=e.clientX
  target=startYaw=yaw
 }
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  select(get('#views'),null)
  yaw=target=startYaw-(e.clientX-startX)*5/canvas.clientWidth
  dirty=true
 }
 function loop(now){
  const dt=last?Math.min(.1,(now-last)/1000):0
  last=now
  if(playing){
   t=(t+dt*rate)%duration
   dirty=true
  }
  if(target!==yaw){
   yaw+= (target-yaw)*(1-Math.exp(-17*dt))
   if(Math.abs(target-yaw)<.0008)yaw=target
   dirty=true
  }
  if(dirty){
   canvas.dataset.angle=String(yaw)
   app.draw(t,yaw,1,1.08,.85,.155)
   seek.value=Math.round(t*nominalFPS)
   seek.style.setProperty('--progress',t/duration*100+'%')
   get('#time').value=pretty(t)
   seek.setAttribute('aria-valuetext',pretty(t)+' с')
   dirty=false
  }
  requestAnimationFrame(loop)
 }
 loop(0)
 status.hidden=true
}
start().catch(e=>{
 console.error(e)
 status.innerHTML='Для просмотра модели нужен WebGL 2.<br><a href="Dead-Tide-Walk.mp4">Открыть видеозапись</a>'
})
