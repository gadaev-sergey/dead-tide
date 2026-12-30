import assert from 'node:assert/strict'
import {seatAt} from './reference/shotgun/motion.js'
import {P6,P6_CAP,P6_RATE,P6_INTERVAL,p6Duration,p6Pose,updateP6} from './src/p6-cycle.js'

function player(ammo,reserve){
 const p={ammo,reserve:[36,reserve,30,12],reload:0,run:1,queued:0,p6Age:10,cool:-1}
 const cues=[],sound={shkval:cue=>cues.push(cue)}
 function step(dt,reload=false,firing=false){
  p.cool-=dt
  updateP6(p,dt,{reload},firing,sound)
  assert.equal(p.ammo+p.reserve[P6],ammo+reserve)
  assert.ok(p.ammo<=P6_CAP&&p.reserve[P6]>=0)
  return p6Pose(p)
 }
 return {p,cues,step}
}

for(const dt of [1/144,1/60,1/30,.047,.245]){
 // A manual request during recoil waits for the pump and never restarts it.
 const {p,cues,step}=player(5,1)
 p.p6Age=0;p.cool=P6_INTERVAL
 const events=[[.45,'back'],[.7,'eject'],[.95,'forward']]
 for(let frame=0;frame<1000;frame++){
  const {age}=step(dt,!frame)
  if(p.reload)break
  assert.deepEqual(cues,events.filter(([t])=>age*P6_RATE+.2>=t).map(([,name])=>name))
 }
 assert.equal(p.duration,p6Duration(1))
 assert.deepEqual(cues,['back','eject','forward'])
 while(p.reload)step(dt)
 assert.deepEqual(cues,['back','eject','forward','lift','insert'])
 assert.equal(p.ammo,6)

 for(const [ammo,reserve] of [[0,0],[0,2],[0,6],[1,3],[4,9],[6,9]]){
  const {p,cues,step}=player(ammo,reserve)
  const count=Math.min(P6_CAP-ammo,reserve)
  let pose=step(0,ammo>0)
  assert.equal(p.reload,count?p6Duration(count):0)
  for(let n=0;p.reload&&n<1000;n++){
   pose=step(dt)
   assert.ok(pose.tilt>=0&&pose.tilt<=1)
   if(pose.feeding){
    assert.ok(pose.u>=0&&pose.u<1)
    assert.equal(pose.tilt,1)
    assert.equal(p.ammo,ammo+pose.i+Number(pose.u>=seatAt))
   }
  }
  assert.equal(p.reload,0)
  assert.equal(pose.tilt,0)
  assert.equal(p.ammo,ammo+count)
  assert.deepEqual(cues,Array.from({length:count},()=>['lift','insert']).flat())
 }
}

// Interruption can reverse an empty hand, but not a round already in it.
for(const [ammo,t,insertions] of [[2,.19,0],[0,.09,1],[1,.54,1],[1,.95,1],[1,1.58,2],[2,3.37,4]]){
 const {p,step,cues}=player(ammo,4)
 const before=step(t,true)
 const after=step(0,false,true)
 assert.ok(Math.abs(before.tilt-after.tilt)<1e-8)
 assert.ok(Math.abs(before.u-after.u)<1e-8)
 assert.equal(before.feeding,after.feeding)
 for(let i=0;p.reload&&i<100;i++){
  assert.equal(p.queued,0)
  step(.016)
 }
 assert.equal(p.reload,0)
 assert.ok(p.queued>0)
 assert.equal(p.ammo,ammo+insertions)
 assert.equal(cues.filter(c=>c==='insert').length,insertions)
}
console.log('P-6 cycle passed: pump timing, seating, reserves, interrupted reload and queued fire')
