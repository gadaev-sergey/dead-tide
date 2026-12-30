import {magazineTime} from './src/magazine-cycle.js'
import assert from 'node:assert/strict'
import {seatTime} from './reference/rifle/motion.js'
import {A30,A30_CAP,A30_INTERVAL,A30_DURATION,updateA30} from './src/a30-cycle.js'

const all=['cloth','release','out','in','seat','bolt','close']
function setup(ammo,reserve){
 const p={ammo,reserve:[36,6,reserve,12],run:1,reload:0,cool:-1,switching:0}
 const cues=[],sound={rifleReload:()=>cues.push('cloth'),rifleCue:key=>cues.push(key)}
 const step=(dt,reload=false)=>{
  p.cool-=dt
  updateA30(p,dt,{reload},sound)
  assert.equal(p.ammo+p.reserve[A30],ammo+reserve)
  assert.ok(p.ammo<=A30_CAP&&p.reserve[A30]>=0)
  return magazineTime(p)
 }
 return {p,cues,step}
}

for(const dt of [1/144,1/60,1/30,.05,.213]){
 for(const [ammo,reserve] of [[0,0],[0,30],[0,7],[1,1],[9,0],[18,30],[29,2],[30,30]]){
  const {p,step,cues}=setup(ammo,reserve)
  const added=Math.min(A30_CAP-ammo,reserve)
  let t=step(0,ammo>0)
  assert.equal(p.reload,added?A30_DURATION:0)
  if(added)assert.equal(p.magStart,ammo)
  for(let n=0;t!=null&&n<500;n++){
   assert.equal(p.ammo,t<seatTime?ammo:ammo+added)
   assert.equal(p.run,0)
   t=step(dt,n%3===0)
  }
  assert.equal(t,null)
  assert.equal(p.ammo,ammo+added)
  assert.deepEqual(cues,added?all:[])
 }
}

// A single request during recoil survives the remaining cooldown.
{
 const {p,cues,step}=setup(25,30)
 p.cool=A30_INTERVAL
 assert.equal(step(.02,true),null)
 assert.deepEqual(cues,[])
 assert.ok(step(.08)>0)
 assert.equal(p.startLoad,false)
 step(A30_DURATION)
 assert.deepEqual(cues,all)
}

// Lower the weapon at either side of the lock. The pose freezes during
// lowering, but the next equip must only use the rounds already seated.
for(const t of [.29,1.28,seatTime-.0001,seatTime,seatTime+.01,2.1]){
 const {p,cues,step}=setup(14,10)
 const elapsed=step(t,true)
 assert.equal(p.ammo,t<seatTime?14:24)
 assert.equal(cues.includes('seat'),t>=seatTime)
 p.magLowering=magazineTime(p)
 p.reload=0;p.switching=.42
 assert.equal(magazineTime(p),elapsed)
 p.switching=0;p.magLowering=null
 const count=cues.length
 assert.equal(step(.5),null)
 assert.equal(cues.length,count)
 step(A30_DURATION,true)
 assert.equal(p.ammo,24)
 assert.equal(cues.filter(k=>k==='seat').length,1)
}
console.log('A-30 cycle passed: manual and automatic reload, cues, seating, interruption and reserves')
