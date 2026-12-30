// The inventory, magazine reserves and repair milestones belong to one run.
export const resources={
 metal:{name:'Металл',color:'#87dafa',amount:3},
 wood:{name:'Дерево',color:'#ffc17a',amount:3},
 cloth:{name:'Ткань',color:'#c6aeff',amount:2},
 food:{name:'Еда',color:'#cee881',amount:1},
 bandage:{name:'Бинты',color:'#76e7bb',amount:1}
}
export const projects={
 platform:{name:'Платформа',steps:[
  ['Укрепить настил',{wood:3,metal:2}],
  ['Подать питание на D и E',{metal:3,cloth:1}]
 ]},
 boat:{name:'Лодка',steps:[
  ['Заделать корпус',{wood:4,cloth:1}],
  ['Собрать мотор',{metal:3,wood:2}]
 ]},
 heli:{name:'Вертолёт',steps:[
  ['Заменить лопасти',{metal:4,cloth:1}],
  ['Восстановить двигатель',{metal:3,cloth:1}]
 ]}
}
export const equipment={
 ammo:{name:'Боеприпасы',detail:'По магазину для каждого ствола',cost:{metal:2}},
 shotgun:{name:'Дробовик',detail:'Шквал П-6 · 6 патронов',slot:1,cost:{metal:2,wood:2}},
 rifle:{name:'Автомат',detail:'Бурун А-30 · 30 патронов',slot:2,cost:{metal:4,wood:1}},
 bandage:{name:'Бинт',detail:'До 40 ед. здоровья',cost:{cloth:1}}
}
export function supply(){
 return {
  stock:Object.fromEntries(Object.keys(resources).map(k=>[k,0])),
  repairs:{platform:0,boat:0,heli:0},reserve:[36,6,30,12,0,0],boost:0,
  collected:0,crafted:0,repairTarget:null,destination:null
 }
}
export function recipe(p,id){
 const project=projects[id]
 if(project){
  const level=p.repairs[id]
  const step=project.steps[Math.round(level*project.steps.length)]
  if(!step)return {name:project.name,detail:id==='platform'?'Питание восстановлено':'Можно отправляться',done:true}
  return {name:project.name,detail:step[0],cost:step[1],locked:id!=='platform'&&p.repairs.platform<1}
 }
 const item=equipment[id]
 if(item?.slot&&p.owned[item.slot])return {name:item.name,detail:'В арсенале',done:true}
 return item
}
export function affordable(stock,cost){
 return !!cost&&Object.entries(cost).every(([k,n])=>stock[k]>=n)
}
export function craft(p,id,guns){
 const item=recipe(p,id)
 if(!item||item.done||item.locked||!affordable(p.stock,item.cost))return false
 for(const [k,n] of Object.entries(item.cost))p.stock[k]-=n
 if(projects[id]){
  p.repairs[id]+=1/projects[id].steps.length
  if(id!=='platform'){
   p.repairTarget=id
   if(p.repairs[id]===1)p.destination=id
  }
 }else if(item.slot)p.owned[item.slot]=true
 else if(id==='ammo'){
  guns.forEach(({cap},i)=>{if(p.owned[i])p.reserve[i]+=cap})
 }else p.stock.bandage++
 p.crafted++
 return true
}
export function useSupply(p,kind){
 if(p.down||p.life<=0)return
 const food=kind==='food'
 if(!food&&kind!=='bandage')return
 if(!p.stock[kind])return 'Нет в запасе'
 if(food?p.boost>0:p.life>=100)return food?'Ускорение уже действует':'Здоровье полное'
 const gain=Math.min(100-p.life,food?15:40)
 p.life+=gain
 p.stock[kind]--
 if(food)p.boost=15
 return (gain?'Здоровье +'+gain:'')+(food?(gain?'  ·  ':'')+'Быстрый бег на 15 с':'')
}
export function interaction(p,bench,sites){
 if(p.down||!p.grounded||p.life<=0)return null
 if(p.y<.3&&Math.hypot(Math.max(0,Math.abs(p.x-bench.x)-bench.w),Math.max(0,Math.abs(p.z-bench.z)-bench.d))<=1.9)return 'bench'
 for(const [id,s] of Object.entries(sites)){
  if(Math.abs(p.y-s.y)<.45&&Math.hypot(p.x-s.x,p.z-s.z)<=2.35)return id
 }
 return null
}
