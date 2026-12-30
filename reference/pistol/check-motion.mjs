import assert from 'node:assert/strict'
import {sample,durations,emissions,slowRate,stroke,seatTime,ejection,exchange,split,slideAt} from './motion.js'

function near(v,x,e=1e-6){
 assert.ok(Math.abs(v-x)<e,v+' vs '+x)
}
for(const [clip,end] of Object.entries(durations)){
 const shots=emissions[clip]
 const after=sample(clip,end)
 assert.equal(after.loaded,12-shots.length)
 for(const key of ['kick','trigger','tilt','slide','release','tap','catchDown'])near(after[key],0)
 assert.deepEqual(sample(clip,-1),sample(clip,0))
 assert.deepEqual(sample(clip,end+1),after)
 const snapshots=[]
 for(let i=0;i<end*120;i++){
  const pose=sample(clip,i/120)
  for(const x of Object.values(pose))if(typeof x==='number')assert.ok(Number.isFinite(x))
  snapshots.push(pose)
 }
 for(let i=snapshots.length-1;i>=0;i--)assert.deepEqual(sample(clip,i/120),snapshots[i])
 const r=clip==='slide'?slowRate:1
 for(const [i,t] of shots.entries()){
  assert.equal(sample(clip,t-.00001).loaded,12-i)
  assert.equal(sample(clip,t).loaded,11-i)
  near(sample(clip,t).trigger,1)
  near(sample(clip,t+.045/r).slide,1)
  near(sample(clip,t+.115/r).slide,0,.001)
  const before=ejection(split-1e-9,i),after=ejection(split+1e-9,i)
  for(const key of Object.keys(before))near(before[key],after[key])
  assert.ok(after.z<-.6)
  // Check a conservative swept envelope against the lip of the open
  // window. No sideways motion until the mouth clears the barrel hood.
  for(let n=150;n<=410;n++){
   const a=n/10000,k=ejection(a,i),dx=stroke*slideAt(a)
   if(k.z<0)assert.ok(k.x-.526>1.115)
   if(k.z<-.29){
    assert.ok(k.y-.262-.526*Math.sin(k.rz)>-.338)
    assert.ok(k.x+.51+.262*Math.sin(k.rz)<1.078+dx)
    assert.ok(k.x-.56>-.935+dx)
   }
  }
  assert.ok(ejection(.08,i).ry!==0)
 }
}
for(let n=0;n<=1950;n++){
 const t=n/1000
 const old=exchange(t,false),fresh=exchange(t,true)
 assert.ok(old.opacity<=.001||fresh.opacity<=.001)
 assert.equal(sample('reload',t).loaded,t<seatTime?0:12)
 for(const mag of [old,fresh]){
  if(mag.y> -5.34){
   for(const a of ['x','z','rx','ry','rz'])near(mag[a],0)
   near(mag.opacity,1)
  }
 }
}
near(sample('reload',0).slide,1)
near(sample('reload',seatTime).slide,1)
near(exchange(seatTime,true).y,0)
near(sample('reload',1.68).slide,0)
console.log('P-12 passed: reversible timelines at 120 fps, clearance during ejection and exchange, ammunition, slide return')
