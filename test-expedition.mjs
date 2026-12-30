import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

// Use the real game and WebGL scene, driving only the public input and UI hooks.
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import {game,GUNS} from './src/game.js'
import {rng,V,clamp} from './src/render.js'
import {resources} from './src/expedition.js'
import {MAIN} from './src/layout.js'
import {BOAT,HELICOPTER} from './src/rescue-deck.js'
const check=(condition,message)=>{if(!condition)throw Error(message)}
const input={dx:0,dy:0,stickX:0,stickY:0}
const sound=new Proxy({},{get:()=>()=>{}})
let p,cargo,sites,near,enemies,opened,result
Math.random=rng(4137)
const stage=game({sense:100,quality:'low',shake:false,flashes:false,blur:0},sound,input,{
 info(){},hit(){},reset(){result=null;opened=false},
 workshop(){opened=true},finish(time,player,id){result=id||'dead'},
 hud(player,time,live){p=player;enemies=live},
 expedition(player,time,camera,items,bench,transport,target){
  cargo=items;sites=transport;near=target
 }
})
const tick=(frames=1)=>{for(let i=0;i<frames;i++)stage.update(1/30)}
// Full run with no grants, teleports, damage protection or changes to the horde.
// The pilot aims and walks with mouse and stick deltas and waits out the crests.
window.runRescue=id=>{
 Math.random=rng(id==='boat'?834:1109)
 Object.assign(input,{keys:{},fire:false,tap:false,slot:null,cycle:0,reload:false,stickX:0,stickY:0})
 stage.reset();stage.update(0)
 let frames=0
 function steer(x,z){
  const distance=e=>Math.hypot(e.x-p.x,e.z-p.z)
  const enemy=enemies.filter(e=>e.hp>0&&e.age>.78&&distance(e)<8).sort((a,b)=>distance(a)-distance(b))[0]
  let yaw=p.yaw
  input.fire=false
  if(enemy){
   const head=enemy.parts.head.localToWorld(V(0,.01,.04))
   const a=Math.atan2(p.x-head.x,p.z-head.z)-yaw
   const turn=Math.atan2(Math.sin(a),Math.cos(a))
   input.dx=-clamp(turn,-.17,.17)/.0022
   input.dy=(p.pitch-Math.atan2(head.y-p.y-1.67,distance(head)))/.0022
   yaw-=input.dx*.0022
   input.fire=Math.abs(turn)<.08
  }
  const dx=x-p.x,dz=z-p.z,d=Math.max(.2,Math.hypot(dx,dz))
  input.stickX=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d
  input.stickY=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d
  tick();frames++
  check(!result&&frames<60*30,'Run stopped '+JSON.stringify([result,id,p.x,p.z,p.stock,p.life,x,z]))
 }
 function go(x,z){
  while(Math.hypot(x-p.x,z-p.z)>.1)steer(x,z)
 }
 for(const t of [6.4,13.4,21.5,29.5]){
  while(frames/30<t)steer(0,10)
  const lane=cargo.filter(c=>c.active&&c.landed&&Math.abs(c.x)<MAIN.w&&c.z>0&&['metal','wood','cloth'].includes(c.kind))
  for(const item of lane.sort((a,b)=>b.x-a.x))go(item.x,item.z)
  go(-1,11.38)
  check(near==='bench','Returning to workbench')
  stage.interact()
  for(const job of ['platform',id])while(stage.make(job)){}
  if(p.destination)break
  go(0,10)
 }
 check(p.destination===id,'Missing parts: '+JSON.stringify([p.stock,p.repairs]))
 const site=sites[id]
 go(0,10)
 if(id==='boat'){
  // Follow the southern passage around the container and the isolation ward.
  go(0,15.6);go(18,15.6);go(site.x,15.6)
 }else{
  go(0,6.15);go(-20,6.15);go(-20,site.z)
 }
 go(site.x,site.z)
 check(near===id,'Missing boarding prompt '+id)
 stage.interact()
 check(result===id,'Boarding')
 return {result,seconds:frames/30,stock:p.stock,life:p.life,kills:p.points}
}
function start(){
 Math.random=rng(1279)
 Object.assign(input,{keys:{},fire:false,tap:false,slot:null,cycle:0,reload:false})
 stage.reset();stage.update(0)
 // Keep combat out of the economy and navigation assertions.
 for(const enemy of enemies)enemy.stagger=100
 p.inv=100
 check(!p.destination&&!p.crafted&&!p.collected&&!p.boost,'Stale progress')
 check(Object.values(p.stock).every(v=>v===0)&&Object.values(p.repairs).every(v=>v===0),'Stale inventory')
 check(!p.owned[1]&&!p.owned[2]&&p.ammo===12&&p.reserve[0]===36,'Stale arsenal')
 check(!cargo.some(c=>c.active||c.root.visible),'Stale cargo')
}
start()
window.ready=()=>['faceMap','hideMap','clothesMap'].every(name=>enemies[0].material.uniforms[name].value.image?.complete)
window.salvageTest=()=>{
 const landed=new Set(),wings=new Set()
 let flight,launchZ,peak=0,picked
 for(let i=0;i<360;i++){
  tick()
  if(!flight){
   flight=cargo.find(c=>c.active&&c.kind==='metal'&&Math.abs(c.x)<MAIN.w)
   if(flight)launchZ=flight.root.position.z
  }
  if(flight){
   peak=Math.max(peak,flight.root.position.y)
   if(flight.landed&&!picked){
    check(peak>1.05&&Math.abs(flight.z-launchZ)>2,'Cargo did not cross the rail')
    check(flight.root.visible&&flight.root.position.y<.1,'Cargo did not settle on deck')
    const before=p.collected
    Object.assign(p,{x:flight.x,z:flight.z,dryAt:100})
    tick()
    picked=resources.metal.amount
    check(p.stock.metal===picked&&p.collected===before+picked&&!flight.active&&!flight.root.visible,'Pickup')
    tick()
    check(p.collected===before+picked,'Duplicate pickup')
    Object.assign(p,{x:0,z:10})
   }
  }
  for(const item of cargo)if(item.active&&item.landed){
   if(Math.abs(item.x)<MAIN.w)landed.add(item.kind)
   else wings.add(item.x<0?'west':'east')
  }
 }
 check(picked&&Object.keys(resources).every(kind=>landed.has(kind)),'Missing supplies: '+[...landed])
 check(wings.size===2,'Missing outer deck deliveries, got '+[...wings])
 return {central:[...landed],wings:[...wings]}
}
function supplies(){
 Object.assign(p.stock,{metal:30,wood:20,cloth:10,food:2})
}
function reject(id){
 const before=JSON.stringify([p.stock,p.repairs,p.crafted])
 check(!stage.make(id)&&before===JSON.stringify([p.stock,p.repairs,p.crafted]),'Invalid craft '+id)
}
window.craftingTest=()=>{
 start()
 Object.assign(p,{x:0,z:0});supplies()
 reject('ammo');stage.interact();check(!opened,'Remote workbench')
 start()
 stage.interact();check(opened,'Workbench at spawn')
 reject('ammo');reject('platform')
 supplies()
 for(const id of ['shotgun','rifle']){
  check(stage.make(id),'Craft '+id);reject(id)
 }
 const reserve=p.reserve.slice()
 check(p.owned.every(Boolean)&&stage.make('ammo'),'Craft ammo')
 check(p.reserve.every((v,i)=>v===reserve[i]+GUNS[i].cap),'Reserve increment')
 check(stage.make('bandage')&&p.stock.bandage===1,'Craft bandage')
 stage.use('bandage');check(p.stock.bandage===1,'Wasted bandage')
 p.life=45;stage.use('bandage');check(p.life===85&&!p.stock.bandage,'Healing')
 stage.use('food');stage.use('food')
 check(p.life===100&&p.boost>0&&p.stock.food===1,'Food')
 tick();check(p.boost<15&&p.boost>14,'Boost timer')
}
function walk(key,condition,limit=240){
 input.keys[key]=true
 for(let i=0;i<limit&&!condition();i++)tick()
 input.keys[key]=false
 check(condition(),'Blocked '+key+' at '+[p.x,p.y,p.z])
}
window.escapeTest=id=>{
 start();supplies()
 reject(id)
 check(stage.make('platform')&&p.repairs.platform===.5,'Deck reinforcement')
 reject(id)
 check(stage.make('platform')&&p.repairs.platform===1,'Deck power')
 reject('platform')
 check(stage.make(id)&&p.repairs[id]===.5&&!p.destination,'First repair')
 check(stage.make(id)&&p.repairs[id]===1&&p.destination===id,'Second repair')
 check(p.crafted===4&&p.stock.metal===(id==='boat'?22:18)&&p.stock.wood===(id==='boat'?11:17)
  &&p.stock.cloth===(id==='boat'?8:7),'Incorrect repair cost '+id)
 reject(id)
 check(!result,'Won at workbench')
 const site=sites[id]
 if(id==='boat'){
  check(BOAT.x===52&&BOAT.y===0&&BOAT.z===8,'Boat is not at the east dock')
  check(site.x===49.6&&site.y===0&&site.z===8,'Boat access point')
  Object.assign(p,{x:-27.2,y:2.15,z:8});stage.interact()
  check(!result,'Boat still boards at the former west berth')
  Object.assign(p,{x:0,y:0,z:10})
  walk('KeyS',()=>p.z>=15.55)
  walk('KeyD',()=>p.x>=site.x,390)
  walk('KeyW',()=>Math.abs(p.z-site.z)<.12)
 }else{
  check(HELICOPTER.x===-25&&HELICOPTER.z===-8,'Helicopter moved from the west deck')
  walk('KeyW',()=>p.z<=6.21)
  walk('KeyA',()=>p.x<=-20)
  check(Math.abs(p.y-site.y)<.05,'Bridge height')
  walk('KeyW',()=>Math.abs(p.z-site.z)<.12)
  walk('KeyA',()=>p.x<=site.x)
 }
 check(near===id&&!result,'Boarding point '+id)
 stage.draw()
 p.grounded=false;stage.interact();check(!result,'Boarded in midair')
 p.grounded=true;stage.interact();check(result===id,'Evacuation '+id)
 start()
 Object.assign(p,site);stage.interact();check(!result,'Departed before repairs')
}
function select(slot){
 input.slot=slot;tick(15)
 check(p.weapon===slot&&!p.switching,'Select '+slot)
}
window.ammoTest=slot=>{
 start();supplies()
 if(slot===1||slot===2)check(stage.make(slot===1?'shotgun':'rifle'),'Craft gun')
 select(slot)
 p.ammo=0;p.reserve[slot]=2
 tick(98)
 check(p.ammo===2&&p.reserve[slot]===0&&!p.reload,'Partial reload '+slot)
 input.fire=true;tick(70);input.fire=false
 input.reload=true;tick()
 check(p.shots===2&&!p.reload&&!p.ammo&&!p.reserve[slot],'Reserve exhausted '+JSON.stringify({slot,shots:p.shots,ammo:p.ammo,reload:p.reload,feed:p.feedTime}))
 p.ammo=1;p.reserve[slot]=3;input.reload=true;tick(7)
 check(p.reload>0,'Manual reload')
 const single=slot===1||slot===3
 if(single){
  for(let i=0;i<50&&p.ammo===1;i++)tick()
  check(p.ammo===2&&p.reserve[slot]===2,'Round insertion')
 }
 select(slot===0?3:0);select(slot)
 check(!p.reload&&p.ammo===(single?2:1)&&p.ammo+p.reserve[slot]===4,'Switch interrupted reload '+slot)
 if(single){
  input.reload=true;tick(slot===3?32:6)
  input.tap=true;tick(47)
  check(p.shots===3&&!p.reload&&p.ammo+p.reserve[slot]===3,'Firing interrupted reload '+slot)
 }
 // Start a manual reload shortly before the first crest breaks at the north rail.
 start();p.owned[slot]=true;select(slot)
 Object.assign(p,{z:-14.8,ammo:1})
 p.reserve[slot]=5
 tick(26);input.reload=true;tick()
 check(p.reload>0,'Expected to be reloading before wave')
 for(let i=0;i<45&&!p.down;i++)tick()
 check(p.down&&!p.reload&&!p.feedTime&&p.ammo+p.reserve[slot]===6,'Wave interrupted reload '+slot)
}
`},write:false,bundle:true,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:960,height:600}})
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,600))})
 await page.setContent('<div id="world"></div>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 assert.deepEqual(failures,[])
 await page.waitForFunction(()=>window.ready())
 console.log('Wave deliveries',await page.evaluate(()=>window.salvageTest()))
 await page.evaluate(()=>window.craftingTest())
 for(const route of ['boat','heli']){
  await page.evaluate(id=>window.escapeTest(id),route)
  console.log(route,'evacuation and restart OK')
 }
 for(const slot of [0,2,3,1])await page.evaluate(i=>window.ammoTest(i),slot)
 console.log('Workshop, supplies and four finite ammunition reserves OK')
 for(const id of ['boat','heli'])console.log('Full run',await page.evaluate(k=>window.runRescue(k),id))
 assert.deepEqual(failures,[])
}finally{await browser.close()}
