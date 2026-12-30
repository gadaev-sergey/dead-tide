import {V} from './render.js'
import {resources,projects,equipment,recipe,affordable} from './expedition.js'

const paths={
 metal:'M2 14l5-8h14l-5 8H2l2 4h13l5-8-1-4M16 14l1 4M9 10h6',
 wood:'M2 15L15 3l6 1 1 6L9 21l-6-1zM2 15l6 1 1 5m-1-5L21 4M6 14l5-4',
 cloth:'M4 13l7-9c2-3 10 0 9 5l-7 10M5 18l7 3c2-1 3-5 0-8-3-3-7-2-8 0-2 4 5 7 6 4 1-2-2-3-3-2M11 7l4 2',
 food:'M5 5a7 2.5 0 1 0 14 0 7 2.5 0 1 0-14 0v14a7 2.5 0 0 0 14 0V5M5 10c4 2 10 2 14 0M5 16c4 2 10 2 14 0',
 bandage:'M3 6h18v15H3zM8 6V3h8v3M12 10v7m-3.5-3.5h7',
 platform:'M2 12h20v3H2zM5 15l-1 6m15-6 1 6M7 12l2-9h5l2 9M6 6h11M2 9h20M8 15l8 6m0-6-8 6',
 boat:'M2 12h20l-4 6H5zM6 12l2-5h7l3 5M12 7V3M2 21h20',
 heli:'M2 10l7 2 3-4h5c4 0 6 9 3 9h-8l-3-3-7-2V7m12 1V4M6 4h16M16 8v5h5m-4 4v3m-6 0h10',
 ammo:'M4 21V8l2-5 2 5v13zm6 0V8l2-5 2 5v13zm6 0V8l2-5 2 5v13zM4 15h16',
 shotgun:'M2 12h4l4-3h12m-5 0v3h-7l-4 4H2zm8 0v2h2v-2',
 rifle:'M2 10h8V8h7v2h5m-4 0v3H7l-5 3zm6 3-1 4m5-4 2 5 3-1-2-4'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const routes={
 boat:'Лодка на востоке. Следуйте по жёлтым стрелкам вдоль южного борта к причалу E.',
 heli:'Вертолёт на западе. Пройдите через площадку B по мосту на палубу D.'
}
const keys={food:'G',bandage:'H'}
const ids=[...Object.keys(projects),...Object.keys(equipment)]
const $=sel=>document.querySelector(sel)
function inventory(buttons){
 return Object.entries(resources).map(([k,r])=>{
  const usable=buttons&&keys[k],tag=usable?'button':'div'
  return '<'+tag+' data-kind="'+k+'" style="--ink:'+r.color+'" title="'+r.name+'">'+icon(k)+
   '<span>'+r.name+'</span><strong>0</strong>'+(usable?'<kbd>'+keys[k]+'</kbd>':'')+'</'+tag+'>'
 }).join('')
}
function counter(el,p){
 for(const node of el.children){
  const k=node.dataset.kind,count=String(p.stock[k])
  const text=node.querySelector('strong')
  if(text.textContent!==count)text.textContent=count
  if(node.tagName==='BUTTON')node.disabled=!p.stock[k]
 }
}
export function workshop(make,use,interact,close){
 const panel=$('#workshop'),belt=$('#belt'),stock=$('#stores'),hint=$('#bench-hint')
 let player=null
 belt.innerHTML=inventory(true)
 stock.innerHTML=inventory(false)
 $('#work-close').onclick=close
 $('#interact').onclick=interact
 for(const button of belt.querySelectorAll('button'))button.onclick=()=>use(button.dataset.kind)
 function refresh(){
  counter(stock,player)
  for(const [i,id] of ids.entries()){
   const item=recipe(player,id)
   const {name,detail,cost,done,locked}=item
   const repair=!!projects[id],can=!locked&&affordable(player.stock,cost)
   const row=$('#recipe-'+id)
   row.disabled=!can
   row.classList.toggle('done',!!done)
   row.classList.toggle('locked',!!locked)
   let status=''
   if(done)status='✓'
   else if(locked)status='<svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>'
   else for(const [k,n] of Object.entries(cost)){
    const r=resources[k],missing=player.stock[k]<n
    status+='<span class="cost'+(missing?' missing':'')+'" title="'+r.name+'" style="--ink:'+r.color+'">'+icon(k)+n+'</span>'
   }
   const progress=repair?'<i style="--progress:'+100*player.repairs[id]+'%"></i>':''
   row.innerHTML='<kbd>'+(i+1)+'</kbd>'+icon(id)+'<div>'+name+progress+'<small>'+detail+'</small></div><b>'+status+'</b>'
   row.setAttribute('aria-label',name+' · '+detail+(locked?' · Нужна исправная платформа':cost?' · '+Object.entries(cost).map(([k,n])=>resources[k].name+' '+n).join(', '):''))
  }
 }
 function choose(id){
  if(!id||!player||!make(id))return
  const p=player
  let message=equipment[id]?.name+'  ·  Готово'
  if(projects[id]){
   if(p.repairs[id]<1)message=projects[id].name+'  ·  Ремонт на 50%'
   else message=id==='platform'?'Питание D и E восстановлено. Выберите транспорт.':routes[id]
  }
  if(id==='ammo')message='Боезапас пополнен для всех стволов в арсенале'
  hint.textContent=message
  refresh()
 }
 for(const id of ids){
  const row=document.createElement('button')
  row.id='recipe-'+id;row.onclick=()=>choose(id)
  $(projects[id]?'#repairs':'#equipment').append(row)
 }
 function open(p){
  player=p
  hint.textContent=p.destination?routes[p.destination]:p.repairs.platform===1?'Почините лодку или вертолёт.':'Восстановите платформу, чтобы открыть ремонт транспорта.'
  refresh()
  panel.showModal()
  $('#work-close').focus({preventScroll:true})
 }
 panel.oncancel=e=>{e.preventDefault();close()}
 function key(e){
  if(e.code==='Escape'||e.code==='KeyB'){e.preventDefault();close()}
  else if(/^Digit[1-7]$/.test(e.code))choose(ids[Number(e.code[5])-1])
 }
 const guide=$('#guide'),target=$('#target-name'),goal=$('#objective'),direction=$('#guide svg'),action=$('#interact')
 const markers=[],point=V()
 function marker(i,camera,x,y,z,label,color,kind){
  point.set(x,y,z).project(camera)
  if(point.z<0||point.z>1||Math.abs(point.x)>.88||point.y>.61||point.y<-.77)return i
  if(!markers[i]){
   const el=document.createElement('div')
   el.className='pin'
   $('#pins').append(el)
   markers.push(el)
  }
  const el=markers[i]
  if(el.dataset.label!==label){
   el.innerHTML=icon(kind)+'<span>'+label+'</span>';el.dataset.label=label
   el.style.color=color
  }
  el.hidden=false
  el.style.left=50*(1+point.x)+'%';el.style.top=50*(1-point.y)+'%'
  return i+1
 }
 function expedition(p,time,camera,cargo,bench,sites,near){
  counter(belt,p)
  const {destination,repairs,repairTarget}=p
  const job=repairs.platform<1?'platform':repairTarget
  const costs=(job?[job]:['boat','heli']).map(id=>recipe(p,id).cost)
  const ready=costs.some(cost=>affordable(p.stock,cost))
  const distance=item=>Math.hypot(item.x-p.x,item.z-p.z)
  const escape=!!destination
  let to=escape?sites[destination]:bench
  let label=escape?projects[destination].name:'Верстак'
  const route=destination==='boat'?'Причал E · восток':'Палуба D · запад'
  const title=escape?(distance(to)<6?'Эвакуация':route):
   job==='platform'?'Ремонт платформы  '+repairs.platform*100+'%':job?projects[job].name+'  ·  50%':'Лодка или вертолёт'
  // Guide the player out of the workbench area around container 245.
  // Leave the transport pin in place as a distant landmark.
  if(destination==='boat'&&p.x>-6&&p.x<48&&p.y<.4){
   if(p.x<3&&p.z>=6&&p.z<14.8){
    to={x:1.2,z:15.56};label='Южный борт'
   }else if(p.z>=14.8){
    to={x:48.66,z:15.56};label='Поворот к лодке'
   }
  }else if(destination==='heli'&&p.x>-19&&p.x<3&&p.z>4.9){
   if(p.x>=-2&&p.z>6.8){
    to={x:-1.3,z:6.15};label='Лестница B'
   }else if(p.z<=6.8){
    to={x:-20,z:6.15};label='За мостом'
   }
  }
  let count=0,nearest=Infinity
  const show=p.ads<.43&&!p.down&&!(p.thirdPerson&&(p.reload||p.inspect))
  for(const item of cargo){
   if(!item.active)continue
   const {kind,x,z}=item,r=resources[kind],d=distance(item)
   if(!escape&&!ready&&d<36&&d<nearest&&costs.some(cost=>p.stock[kind]<cost[kind])){
    to=item;label=r.name;nearest=d
   }
   if(show&&item.landed&&d<14&&!escape){
    count=marker(count,camera,x,.83,z,r.name+' +'+r.amount,r.color,kind)
   }
  }
  if(show&&near!=='bench'&&!escape&&distance(bench)<22)count=marker(count,camera,bench.x,2.48,bench.z,'Верстак','#ffb34e','platform')
  for(const [id,s] of Object.entries(sites)){
   const d=distance(s)
   if(show&&near!==id&&(d<13||repairs[id]===1))count=marker(count,camera,s.x,s.y+1.65,s.z,projects[id].name+'  '+(repairs[id]===1?'✓':repairs[id]*100+'%'),repairs[id]===1?'#70edbf':'#ffb34e',id)
  }
  for(;count<markers.length;count++)markers[count].hidden=true
  guide.hidden=p.down
  const waiting=!escape&&!ready&&nearest===Infinity
  const line=waiting?'Собирайте припасы у борта':label+'  ·  '+Math.round(distance(to))+' м'
  if(goal.textContent!==title)goal.textContent=title
  if(target.textContent!==line)target.textContent=line
  direction.toggleAttribute('hidden',waiting)
  direction.style.transform='rotate('+(Math.atan2(to.x-p.x,p.z-to.z)+p.yaw)+'rad)'
  const prompt=near==='bench'?'Верстак':near&&repairs[near]===1?(near==='boat'?'Спустить лодку':'Взлететь'):near?'Нужен ремонт':''
  action.hidden=!prompt||!show||!!p.warning
  action.classList.toggle('loading',p.reload>0)
  if(prompt&&action.lastElementChild.textContent!==prompt)action.lastElementChild.textContent=prompt
  const boost=$('#boost')
  boost.hidden=p.boost<=0
  if(p.boost>0)boost.textContent='Бег +  '+Math.ceil(p.boost)+' с'
 }
 return {open,key,expedition}
}
