import {Vector4} from 'three'
import {V,vec,glow,smooth} from './render.js'

// The emitter, its glass, brackets and glare all use one local frame.
// Half angles include the soft part of each beam.
export function fixtures(scene,b){
 const lamps=[],tint=[],cones=[],flares=[]
 const frame=0x202c34,silver=0x889ba3
 function light(origin,target,colour,watt,half){
  const axis=V(...target).sub(origin).normalize()
  lamps.push(origin)
  tint.push(vec(colour).multiplyScalar(watt))
  cones.push(new Vector4(axis.x,axis.y,axis.z,Math.cos(half*Math.PI/180)))
 }
 function flood(x,y,z,target,colour,watt,half,width=1,bulbs=b){
  const base=V(x,y,z),forward=V(...target).sub(base).normalize()
  const right=V(forward.z,0,-forward.x).normalize()
  const up=V().crossVectors(forward,right)
  const rx=-Math.asin(forward.y),ry=Math.atan2(forward.x,forward.z)
  const point=(a,h,d)=>base.clone().addScaledVector(right,a*width).addScaledVector(up,h*width).addScaledVector(forward,d*width)
  function box(c,a,h,d,w,height,depth,batch=b){
   const p=point(a,h,d)
   batch.box(c,p.x,p.y,p.z,w*width,height*width,depth*width,rx,ry)
  }
  box(frame,0,0,0,1.08,.54,.27)
  box(0x606b6e,0,0,.131,1.02,.478,.039)
  box(0x162833,0,0,.148,.98,.44,.037)
  box(frame,0,.268,.073,1.15,.048,.5)
  for(let i=-5;i<=5;i++)box(frame,i*.086,0,-.17,.029,.42,.12)
  const hot=colour===0xff7936?0xffd692:0xd9fbff
  for(const s of [-1,1]){
   const pin=point(s*.554,0,0),joint=point(s*.59,-.34,-.16)
   b.beam(silver,pin.toArray(),joint.toArray(),.036*width)
   b.beam(frame,joint.toArray(),[x,y-.295*width,z],.05*width)
   b.ball(silver,pin.x,pin.y,pin.z,.052*width,.052*width,.052*width)
   for(let j=0;j<4;j++){
    const a=(j-1.5)*.232
    box(-colour,a,.101*s,.175,.213,.179,.023,bulbs)
    box(-hot,a,.101*s,.193,.181,.126,.016,bulbs)
    box(-0xffffff,a,.101*s,.204,.155,.051,.011,bulbs)
   }
  }
  const lamp=point(0,0,.22)
  light(lamp,target,colour,watt,half)
  const p=point(0,0,.263)
  const halo=glow(scene,p.x,p.y,p.z,colour,3.8*width,.6)
  const core=glow(scene,p.x,p.y,p.z,hot,1.11*width,.74,1.54)
  const streak=glow(scene,p.x,p.y,p.z,colour,.25*width,.42,15)
  flares.push({halo,core,streak,forward,p})
  if(bulbs!==b){
   const beam=tint.at(-1),full=beam.clone()
   return on=>{
    halo.visible=core.visible=streak.visible=on
    beam.copy(full).multiplyScalar(on?1:0)
   }
  }
 }
 function strip(x,y,z,target,c,watt,half){
  light(V(x,y,z),target,c,watt,half)
 }
 const facing=V()
 function update(eye){
  for(const {halo,core,streak,forward,p} of flares){
   const cosine=facing.subVectors(eye,p).normalize().dot(forward)
   const visible=smooth((cosine-.08)/.82)
   halo.material.opacity=.59*visible
   core.material.opacity=.74*visible
   streak.material.opacity=.51*visible*visible
  }
 }
 return {lamps,tint,cones,flood,strip,update}
}
