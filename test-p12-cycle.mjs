import assert from 'node:assert/strict'
import {magazineTime} from './src/magazine-cycle.js'
import {seatTime} from './reference/pistol/motion.js'
import {P12,P12_CAP,P12_DURATION,updateP12} from './src/p12-cycle.js'

const tactical=['grip','release','out','in','seat']
const empty=[...tactical,'slide','close']
function setup(ammo,reserve){
 const p={ammo,reserve:[reserve,6,30,12],run:1,reload:0,cool:-1,switching:0}
 const cues=[]
 const sound={pistolReload:()=>cues.push('grip'),pistolCue:key=>cues.push(key)}
 function step(dt,reload=false){
  p.cool-=dt
  updateP12(p,dt,{reload},sound)
  assert.equal(p.ammo+p.reserve[P12],ammo+reserve)
  assert.ok(p.ammo<=P12_CAP&&p.reserve[P12]>=0)
  return magazineTime(p)
 }
 return {p,cues,step}
}

for(const dt of [1/144,1/60,1/30,.05,.213,P12_DURATION]){
 for(const [ammo,reserve] of [[0,0],[0,36],[0,4],[1,1],[9,0],[5,18],[11,2],[12,36]]){
  const {p,step,cues}=setup(ammo,reserve)
  const added=Math.min(P12_CAP-ammo,reserve)
  let t=step(0,ammo>0)
  assert.equal(p.reload,added?P12_DURATION:0)
  if(added)assert.equal(p.magStart,ammo)
  for(let n=0;t!=null&&n<500;n++){
   assert.equal(p.ammo,t<seatTime?ammo:ammo+added)
   assert.equal(p.run,0)
   t=step(dt,n%3===0)
  }
  assert.equal(t,null)
  assert.equal(p.ammo,ammo+added)
  assert.deepEqual(cues,!added?[]:ammo?tactical:empty)
 }
}

// Permit R during recoil and preserve the short lock-open pose on empty.
for(const ammo of [0,6]){
 const {p,cues,step}=setup(ammo,36)
 p.cool=.191
 assert.equal(step(.02,ammo>0),null)
 assert.deepEqual(cues,[])
 const t=step(.18)
 if(!ammo){
  assert.equal(t,null)
  assert.ok(step(.09)>0)
 }else assert.ok(t>0)
 assert.equal(p.startLoad,false)
 step(P12_DURATION)
 assert.deepEqual(cues,ammo?tactical:empty)
}

for(const t of [.29,.82,1.28,seatTime-.0001,seatTime,seatTime+.01,1.68]){
 const {p,cues,step}=setup(4,6)
 const elapsed=step(t,true)
 assert.equal(p.ammo,t<seatTime?4:10)
 assert.equal(cues.includes('seat'),t>=seatTime)
 p.magLowering=magazineTime(p)
 p.reload=0;p.switching=.42
 assert.equal(magazineTime(p),elapsed)
 p.switching=0;p.magLowering=null
 const count=cues.length
 assert.equal(step(.5),null)
 assert.equal(cues.length,count)
 step(P12_DURATION,true)
 assert.equal(p.ammo,10)
 assert.equal(cues.filter(k=>k==='seat').length,1)
}
console.log('P-12 passed tactical and empty reloads, cues, seating, interruption and reserves')
