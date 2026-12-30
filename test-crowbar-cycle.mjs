import assert from 'node:assert/strict'
import {Euler,Quaternion,Vector3,Ray,Sphere} from 'three'
import {BAR,BAR_CONTACT,BAR_INTERVAL,BAR_REACH,BAR_DAMAGE} from './src/crowbar-cycle.js'
import {AXE,AXE_CONTACT,AXE_INTERVAL,AXE_REACH,AXE_DAMAGE,MELEE,updateMelee,meleeSweep} from './src/melee.js'

function player(weapon){
 const p={weapon,life:100,meleeAge:10,meleeHit:false,cool:0}
 const cues=[],sound={melee:(slot,event)=>{assert.equal(slot,weapon);cues.push(event)}}
 function step(dt,pressed=false){
  p.cool-=dt
  return updateMelee(p,dt,pressed,sound)
 }
 return {p,cues,step}
}

function killTime(slot,dt,hp,scale,expected){
 const {step,cues}=player(slot)
 const {contact,interval,damage}=MELEE[slot]
 let elapsed=0,hits=0
 while(hp>0&&elapsed<14){
  elapsed+=dt
  if(!step(dt,true))continue
  const error=elapsed-(contact+hits*interval)
  assert.ok(error>=-1e-8&&error<=dt+1e-8)
  hp-=damage*scale;hits++
 }
 assert.equal(hits,expected)
 assert.equal(cues.length,hits)
 return elapsed
}

for(const dt of [1/144,1/60,1/45,1/30,.047,.1]){
 for(const slot of [BAR,AXE]){
  const {p,step,cues}=player(slot)
  let count=0
  for(let frame=0;frame*dt<2*MELEE[slot].interval;frame++){
   if(step(dt,frame===0)){count++;p.meleeHit=true}
  }
  assert.equal(count,1)
  assert.deepEqual(cues,['swing'])
  assert.equal(p.meleeAge,10)
  assert.equal(p.meleeHit,false)
 }
 // Holding the attack carries partial frames into the next stroke.
 for(const [hp,body,head] of [[2,[4,2],[2,1]],[3,[5,3],[2,1]],[7,[12,6],[4,2]]]){
  for(const scale of [1,3]){
   const [barHits,axeHits]=scale===1?body:head
   assert.ok(killTime(AXE,dt,hp,scale,axeHits)<killTime(BAR,dt,hp,scale,barHits))
  }
 }
}

const rotation=new Quaternion().setFromEuler(new Euler(.21,1.3,-.08))
function sweep(slot,x,y,z,blocked=false){
 const sphere=new Sphere(new Vector3(x,y,z).applyQuaternion(rotation),.1)
 const ray=new Ray(),point=new Vector3()
 let casts=0
 const result=meleeSweep(slot,rotation,(dir,damage,reach)=>{
  casts++
  assert.equal(damage,slot===BAR?BAR_DAMAGE:AXE_DAMAGE)
  assert.equal(reach,slot===BAR?BAR_REACH:AXE_REACH)
  if(blocked)return 'wall'
  ray.direction.copy(dir)
  if(ray.intersectSphere(sphere,point)&&point.length()<=reach)return 'target'
 })
 if(blocked||x===0&&y===0&&result)assert.equal(casts,1)
 return result
}
for(const [slot,interval,contact] of [[BAR,BAR_INTERVAL,BAR_CONTACT],[AXE,AXE_INTERVAL,AXE_CONTACT]]){
 assert.equal(MELEE[slot].interval,interval)
 assert.equal(MELEE[slot].contact,contact)
 for(const state of [{switching:.42},{down:true},{life:0}]){
  const {p,step}=player(slot)
  assert.equal(step(contact-.02,true),false)
  Object.assign(p,state)
  assert.equal(step(.04,true),false)
 }
 assert.equal(sweep(slot,0,0,-1.2),'target')
 assert.equal(sweep(slot,.42,.17,-1.2,true),'wall')
 assert.equal(sweep(slot,0,0,-1.56),null)
 assert.equal(sweep(slot,0,0,1.2),null)
 assert.equal(sweep(slot,1.1,0,-.8),null)
 for(const side of [-1,1]){
  assert.equal(sweep(slot,side*.47,side*.19,-1.2),slot===BAR?'target':null)
  assert.equal(sweep(slot,side*.29,side*.45,-1.2),slot===AXE?'target':null)
 }
}
console.log('Crowbar and fire axe timing, kill times, cancellation, reach and arcs passed')
