import {clamp,smooth,mix} from '../../src/math.js'

export function viewer(studio,details,{contact,interval,reach,damage}){
 const $=s=>document.querySelector(s)
 const canvas=$('canvas'),bar=$('#bar'),speed=$('#speed'),play=$('#play')
 const app=studio(canvas)
 const views={beauty:'Общий',left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',front:'Спереди',rear:'Сзади',...details}
 // Ordinary worker, full health (breeds[0].hp in src/monsters.js).
 const hits=Math.ceil(3/damage),killTime=(hits-1)*interval+contact
 const contacts=Array.from({length:hits},(_,i)=>i*interval+contact)
 const dots=contacts.map(()=>$('#dots').appendChild(document.createElement('i')))
 const durations={hit:interval,miss:interval,series:hits*interval,inspect:3.2}
 const clips=Object.keys(durations),fps=100
 const number=n=>n.toFixed(2).replace('.',',')
 const seconds=t=>number(t/Number(speed.value))+' с'
 let clip='hit',mode='beauty',orbit=false,manual=false,dirty=true,t=0,last=0,playing=false

 // The swing accelerates into the contact frame. A glancing rebound and
 // an uninterrupted follow-through share the same wind-up.
 function motion(age){
  if(clip==='inspect'){
   const p=smooth(age/durations.inspect)
   app.render(p*Math.PI*2,.24*Math.sin(p*2*Math.PI),0,0)
   return 'Осмотр'
  }
  const lift=contact*.53
  const wind=smooth(age/lift)
  const stroke=clamp((age-lift)/(contact-lift))**2
  const dt=Math.max(0,age-contact)
  const miss=clip==='miss'
  const through=miss?1-(1-clamp(dt/.17))**3:0
  const settle=1-smooth((dt-.17)/(interval-contact-.17))
  const rebound=miss?0:.18*(1-Math.exp(-dt*22))-.039*Math.sin(dt*66)*Math.exp(-dt*17)
  const twist=mix(-.29*wind,.07,stroke)+.36*through
  const sweep=mix(-.455*wind,.121,stroke)+.429*through-rebound
  const yaw=mix(-.14*wind,.053,stroke)+.228*through
  const advance=mix(-.24*wind,.636,stroke)+.28*through-1.42*rebound
  app.render(twist*settle,yaw*settle,sweep*settle,advance*settle)
  if(age<lift)return 'Замах'
  if(age<contact)return 'Взмах'
  if(dt<.085)return miss?'Промах':'Попадание'
  if(dt<.18)return miss?'Инерция':'Отскок'
  return 'Возврат'
 }

 function view(key){
  if(key==='beauty'&&t>0&&t<durations[clip])key=clip==='inspect'?'inspect':'swing'
  mode=key
  app.view(key)
  orbit=false;manual=key!=='beauty'&&key!=='swing'&&key!=='inspect'
  dirty=true
 }
 const buttons=Object.entries(views).map(([key,title])=>{
  const b=document.createElement('button')
  b.textContent=title;b.dataset.view=key;b.onclick=()=>view(key)
  $('nav').appendChild(b)
  return b
 })
 app.controls.addEventListener('change',()=>{orbit=true;manual=true;dirty=true})
 canvas.ondblclick=()=>{app.resetPan();dirty=true}
 $('#plus').onclick=()=>app.controls.dollyIn(1/1.2)
 $('#minus').onclick=()=>app.controls.dollyOut(1/1.2)
 addEventListener('resize',()=>{app.fit();dirty=true})
 function reset(){
  clip='hit';playing=false;t=0
  view('beauty')
 }
 function start(key){
  clip=key;t=0
  if(!manual)view(key==='inspect'?'inspect':'swing')
  playing=true;last=performance.now();dirty=true
 }
 function toggle(){
  if(playing){playing=false;dirty=true;return}
  if(!t||t>=durations[clip])return start(clip)
  playing=true;last=performance.now();dirty=true
 }
 function seek(frame){
  if(!manual&&mode==='beauty')view(clip==='inspect'?'inspect':'swing')
  t=clamp(frame/fps,0,durations[clip])
  playing=false;dirty=true
 }
 const step=n=>seek(Math.round(t*fps)+n)
 for(const key of clips)$('#'+key).onclick=()=>start(key)
 play.onclick=toggle
 bar.oninput=()=>seek(+bar.value)
 speed.onchange=()=>{dirty=true}
 $('#prev').onclick=()=>step(-1)
 $('#next').onclick=()=>step(1)
 $('#reset').onclick=reset
 document.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
  if(e.target!==speed&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
   e.preventDefault();step(e.code==='ArrowLeft'?-1:1)
  }
  if(!e.repeat&&['1','2','3','4'].includes(e.key))start(clips[+e.key-1])
 })
 function draw(){
  const limit=durations[clip],series=clip==='series'
  const done=t>=limit,count=series?contacts.filter(at=>at<=t+1e-8).length:0
  const age=series?(done?interval:t%interval):t
  const phase=motion(age+1e-9)
  const title=orbit?'Вращение':mode==='beauty'?'Общий вид':views[mode]
  const state=series&&count===hits?'Цель поражена':!t&&title?title:done?'Готово':phase
  $('#state').textContent=state.toUpperCase()
  $('#count').textContent=series?count+' / '+hits+' В КОРПУС'+(count===hits?' · '+number(killTime)+' С':''):'ДОСЯГАЕМОСТЬ '+number(reach)+' М'
  $('#dots').style.display=series?'':'none'
  dots.forEach((b,i)=>b.classList.toggle('full',i<count))
  bar.max=Math.round(limit*fps);bar.value=Math.round(t*fps)
  bar.style.setProperty('--fill',100*t/limit+'%')
  bar.style.setProperty('--contact',100*(series?killTime:contact)/limit+'%')
  bar.classList.toggle('mark',clip==='hit'||series)
  $('#clock').textContent=seconds(t)
  $('#duration').textContent=seconds(limit)
  for(const b of buttons){
   const active=!orbit&&b.dataset.view===(views[mode]?mode:'beauty')
   b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active))
  }
  for(const key of clips){
   const b=$('#'+key)
   b.classList.toggle('active',clip===key);b.setAttribute('aria-pressed',String(clip===key))
  }
  play.classList.toggle('pause',playing)
  play.title=playing?'Пауза':done?'Повторить':t?'Продолжить':'Воспроизвести'
  play.setAttribute('aria-label',play.title)
 }
 function tick(now){
  if(playing){
   const next=Math.min(durations[clip],t+clamp((now-last)/1000,0,.1)*Number(speed.value))
   // Don't skip a contact frame at low refresh rates.
   const key=clip==='inspect'?null:contacts.find(a=>t<a&&a+.022<next)
   t=key??next;last=now;dirty=true
   if(t>=durations[clip])playing=false
  }
  if(dirty){draw();dirty=false}
  requestAnimationFrame(tick)
 }
 reset()
 requestAnimationFrame(tick)
}
