import assert from 'node:assert/strict'
import {sample,durations,emissions,exchange,ejection,slowRate} from './motion.js'

function near(v,x,e=1e-6){
 assert.ok(Math.abs(v-x)<e,v+' vs '+x)
}
for(const [clip,end] of Object.entries(durations)){
 const shots=emissions[clip]
 const after=sample(clip,end)
 assert.equal(after.loaded,30-shots.length)
 for(const key of ['kick','wind','yaw','tilt','bolt','latch','release','tap','rise'])near(after[key],0)
 assert.deepEqual(sample(clip,-1),sample(clip,0))
 assert.deepEqual(sample(clip,end+1),after)
 const snapshots=[]
 for(let i=0;i<end*120;i++){
  const pose=sample(clip,i/120)
  for(const x of Object.values(pose))if(typeof x==='number')assert.ok(Number.isFinite(x))
  snapshots.push(pose)
 }
 for(let i=snapshots.length-1;i>=0;i--)assert.deepEqual(sample(clip,i/120),snapshots[i])
 const r=clip==='bolt'?slowRate:1
 for(const [i,t] of shots.entries()){
  assert.equal(sample(clip,t-.00001).loaded,30-i)
  assert.equal(sample(clip,t).loaded,29-i)
  near(sample(clip,t+.045/r).bolt,1)
  near(sample(clip,t+.0919/r).bolt,0,.001)
  const before=ejection(.034-1e-9,i),after=ejection(.034+1e-9,i)
  for(const key of Object.keys(before))near(before[key],after[key])
  assert.ok(after.z<-.64)
  for(let n=16;n<=40;n++){
   const k=ejection(n/1000,i)
   near(k.rx,0);near(k.ry,0);near(k.rz,0)
   if(k.z<-.33){
    assert.ok(k.x-.456> -2.17)
    assert.ok(k.x+.456<-.12)
   }
  }
  assert.ok(ejection(.08,i).ry!==0)
 }
}
for(let n=0;n<=2390;n++){
 const t=n/1000
 const old=exchange(t,false),fresh=exchange(t,true)
 assert.ok(!old.opacity||!fresh.opacity)
 assert.equal(sample('reload',t).loaded,t<1.63?0:30)
 for(const mag of [old,fresh]){
  if(mag.y> -1.32){
   for(const a of ['x','z','rx','ry','rz'])near(mag[a],0)
   near(mag.opacity,1)
  }
 }
}
near(sample('reload',0).bolt,1)
near(sample('reload',1.63).bolt,1)
near(exchange(1.63,true).y,0)
console.log('All four timelines, spent cases and both magazine paths passed')
