import assert from 'node:assert/strict'
import {probes,elevation} from './src/swell.js'
import {surfSamples,surfVoice} from './src/surf-audio.js'

const eye={x:0,z:-15}
const rig=probes([{x:0,z:-14,w:1,d:1,base:0}])
const beam=rig.stations.find(s=>s.x===0&&s.z===-17)
assert.equal(beam.reach,2)
assert.ok(rig.stations.some(s=>s.x===26&&s.nx===-1))
assert.ok(probes([{x:0,z:-14,w:1,d:1,base:0,rail:true}]).stations
 .find(s=>s.j===beam.j).reach>6)

function sail(fps){
 rig.reset()
 const events=[],frames=[]
 for(let i=0;i<=12*fps;i++){
  rig.advance(i/fps,eye,(x,z,gain)=>events.push([x,z,gain]))
  if(i%fps===0)frames.push(rig.samples.slice())
 }
 return {events,frames}
}
const trace=sail(60)
for(const fps of [12,30,120])assert.deepEqual(sail(fps),trace)
const {frames,events}=trace,j=beam.j
assert.ok(frames[1][j]<0)
const at=frames[2][j]
assert.ok(at>1&&at<2&&frames[2][j+1]>.8&&frames[2][j+3]>0)
assert.ok(Math.abs(elevation(0,-17.42,at)+.74)<.01)
const heights=Array.from({length:288},(_,i)=>elevation(0,-17.42,i/24))
assert.ok(Math.max(...heights)-Math.min(...heights)>12)
assert.ok(events.some(([x,z,g])=>x===0&&z===-17&&g>.8))
assert.ok(events.every(([x,z,g])=>Number.isFinite(x+z+g)&&g>0&&g<=1))
const audio=surfSamples()
assert.ok(audio.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&audio.some(v=>Math.abs(v)>.2))
assert.ok(surfVoice(-1,1).pan<0&&surfVoice(1,1).pan>0)
assert.ok(surfVoice(0,.9).gain>surfVoice(0,.2).gain)
console.log('Hull impacts and audio OK at 12, 30, 60 and 120 fps')
