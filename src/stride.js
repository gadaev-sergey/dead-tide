import {boot,strideLength} from './walk.js'
import {Matrix4,Quaternion,Euler} from 'three'
import {V,mix,smooth,clamp,PI} from './render.js'

const basis=new Matrix4(),up=V(),front=V(),across=V(),bendAxis=V(1,0,0)
const q=new Quaternion(),rx=new Quaternion(),inv=new Quaternion(),angles=new Euler()
// Two-link analytic IK. The pole fixes the hinge plane, so the knees bend
// forward, the elbows back and out, even when the spine is rotated.
export function solve(upper,lower,target,pole,a,b,sign,amount=1){
 const dist=clamp(target.length(),Math.abs(a-b)+.02,a+b-.00045)
 const bend=Math.acos(clamp((dist*dist-a*a-b*b)/(2*a*b),-.91,.998))
 const turn=Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend))
 up.copy(target).negate().normalize()
 across.crossVectors(up,pole).multiplyScalar(sign)
 if(across.lengthSq()<1e-8)across.set(1,0,0)
 across.normalize();front.crossVectors(across,up).normalize()
 q.setFromRotationMatrix(basis.makeBasis(across,up,front))
 q.multiply(rx.setFromAxisAngle(bendAxis,-sign*turn))
 upper.quaternion.slerp(q,amount)
 lower.quaternion.slerp(rx.setFromAxisAngle(bendAxis,sign*bend),amount)
}

export function resetStride(e){
 e.close=[]
 e.feet=[-1,1].map(s=>({s,anchor:V(),start:V(),landing:V(),world:V(),target:V(),yaw:0,phase:-1,
  clip:{},planted:false,turn:0,roll:0,ground:0}))
}
const down=V(),delta=V(),knee=V(),hip=V()
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
function support(e,x,z,plant){
 const h=e.support(x,z,plant)
 return Math.abs(h-e.y)>.84?e.y:h
}
// Reserve the front of a boot, rather than only its ankle. Opposing
// walkers split the free space. A following walker can use more of it
// because the back of a boot is shorter and is moving away.
function room(e,point,sin,cos){
 for(const b of e.close){
  const x=b.x-e.x,z=b.z-e.z,d=Math.hypot(x,z)
  if(d<.001)continue
  const forward=(x*sin+z*cos)/d
  // Split a shared boundary using both headings. Reserve the rear heel
  // as well, so two walkers cannot plant into one another when braking.
  const facing=-(x*Math.sin(b.angle)+z*Math.cos(b.angle))/d
  const margin=e.dna.size*(.092+.146*Math.max(0,forward)+.019*Math.max(0,-forward))
  const limit=d*(.5+.064*(forward-facing))-margin
  const excess=((point.x-e.x)*x+(point.z-e.z)*z)/d-limit
  if(excess>0){
   point.x-=x*excess/d;point.z-=z*excess/d
  }
 }
}
// The ankle rotates around the actual heel or toe, not the inverse-kinematics
// target. When the sole is flat, anchor is fixed in world coordinates.
export function stride(e,profile,drive,dt){
 const p=e.parts,scale=e.dna.size,hips=p.hips
 const sin=Math.sin(e.angle),cos=Math.cos(e.angle)
 const slope=Math.min(1,Math.abs(e.sway)*2.1)
 const run=profile.stride/(1+.43*slope)
 const fast=e.type===1
 let height=hips.position.y
 for(const foot of e.feet){
  const {s,anchor,world,start,landing}=foot
  const m=foot.clip
  if(!fast)boot(e.phase,s,m)
  const t=fast?(e.step+(s<0?.5:0))%1:m.phase
  const stance=fast?profile.stance:m.stance
  const limp=s===e.badLeg?clamp(e.limp):0
  const walk=run*(1-.23*limp)
  const width=(fast?s*.109:m.width)+s*(.04*(1-drive)+.018*limp)
  const strideStart=walk*(stance*.5-.026)
  const back=fast?strideStart-t*walk:m.back*walk/strideLength
  const next=fast?strideStart+(1-t)*run:m.next*walk/strideLength
  function project(v,z){
   v.set(e.x+scale*(cos*width+sin*z),0,e.z+scale*(cos*z-sin*width))
   room(e,v,sin,cos)
   v.y=support(e,v.x+sin*.059*scale,v.z+cos*.059*scale,v)
  }
  const reset=foot.phase<0||Math.hypot(world.x-e.x,world.z-e.z)>1.25*scale
  const stopped=drive<.23
  const facing=e.angle+s*((fast?.088:s>0?.227:.073)+.087*limp)
  const wasOff=!foot.planted
  foot.strike=!reset&&!stopped&&t<foot.phase&&wasOff
  foot.scrape=!fast&&s===1&&!reset&&!stopped&&foot.phase<.634&&t>=.634
  if(reset||t<foot.phase||stopped&&wasOff){
   if(!reset&&stopped){
    start.copy(world);anchor.copy(world)
    room(e,anchor,sin,cos)
    anchor.y=support(e,anchor.x+sin*.059*scale,anchor.z+cos*.059*scale,anchor)
   }else if(!reset&&wasOff)anchor.copy(landing)
   else project(anchor,mix(.14*s*e.leading,back,drive))
   foot.yaw=facing;foot.planted=true
   foot.turn=!reset&&stopped?.001:0
   if(!foot.turn)world.copy(anchor)
  }
  const swing=clamp((t-stance)/(1-stance))
  if(t>=stance&&!stopped){
   if(foot.planted){
    start.copy(world);foot.planted=false;foot.turn=0
    if(reset&&fast)project(start,strideStart-stance*walk)
    // Choose the tread once at toe-off. A tiny change in heading must
    // not redirect the airborne boot by a whole stair.
    project(landing,mix(.15*s*e.leading,next,drive))
   }
   if(e.close.length){
    const x=landing.x,z=landing.z
    room(e,landing,sin,cos)
    if(x!==landing.x||z!==landing.z)landing.y=support(e,landing.x+sin*.059*scale,landing.z+cos*.059*scale,landing)
   }
   const stridePhase=fast?smooth(swing):mix(m.progress,smooth(swing),slope)
   world.lerpVectors(start,landing,stridePhase)
   if(!fast){
    world.x+=cos*m.outward*scale
    world.z-=sin*m.outward*scale
   }
   const change=landing.y-start.y
   // Clear the risers using one continuous arc. Sampling the height
   // directly below an airborne toe causes a pop at each vertical edge.
   const rise=smooth((swing-(change>0?0:.19))/.81)
   world.y=mix(start.y,landing.y,rise)
   foot.yaw+=angleDiff(facing,foot.yaw)*(fast?smooth(swing*1.35):smooth(swing*8))
  }else{
   // A changing heading or a shove can leave a foot outside its reach.
   // Take a short corrective step instead of skating or twisting a knee.
   const ax=(anchor.x-e.x)/scale,az=(anchor.z-e.z)/scale
   if((Math.hypot(ax,az)>.63||Math.abs(angleDiff(facing,foot.yaw))>1.03||
     s*(ax*cos-az*sin)<-.012)&&!foot.turn){
    start.copy(anchor);foot.turn=.001
    project(anchor,mix(.143*s*e.leading,back,drive))
   }
   if(foot.turn){
    foot.turn=Math.min(1,foot.turn+dt*6.8)
    world.lerpVectors(start,anchor,smooth(foot.turn))
    foot.yaw+=angleDiff(facing,foot.yaw)*foot.turn
    if(foot.turn===1)foot.turn=0
   }else world.copy(anchor)
  }
  foot.phase=t
  const arc=foot.planted?0:Math.sin(swing*PI)
  const clearance=fast?.196*arc:foot.planted?0:m.lift
  const lift=(mix(clearance,.173*arc,slope)+.087*limp*arc)*drive+.064*Math.sin(foot.turn*PI)
  const sprintRoll=foot.planted?-.185*(1-smooth(t/.123))+.36*smooth((t-stance+.12)/.12):
   mix(.36,-.185,smooth((swing-.13)/.8))+.28*arc
  foot.roll=(fast?sprintRoll:m.roll)*drive*(1-.91*slope)
  const pivot=foot.roll>0?.168:-.064
  const rollSin=Math.sin(foot.roll),rollCos=Math.cos(foot.roll)
  const z=pivot*(1-rollCos)+.083*rollSin
  const y=Math.max(.0835*rollCos+pivot*rollSin,.0755*rollCos+.183*rollSin)
  const toeOut=fast||foot.planted?0:m.turnOut-s*(s>0?.227:.073)
  const yaw=foot.yaw-e.angle+toeOut
  foot.relativeYaw=yaw
  delta.set((world.x-e.x)/scale,(world.y-e.y)/scale,(world.z-e.z)/scale)
  foot.ground=world.y
  foot.target.set(delta.x*cos-delta.z*sin+z*Math.sin(yaw),
   delta.y+y+lift,delta.z*cos+delta.x*sin+z*Math.cos(yaw))
  hip.copy(p['leg'+s].position).applyQuaternion(hips.quaternion)
  const dx=hip.x+hips.position.x-foot.target.x,dz=hip.z+hips.position.z-foot.target.z
  const ceiling=foot.target.y-hip.y+Math.sqrt(Math.max(.1,.857**2-dx*dx-dz*dz))
  const cushion=Math.max(0,.042-Math.abs(ceiling-height))
  height=Math.min(height,ceiling)-cushion*cushion/.168
 }
 hips.position.y=Math.max(.405,height)
 for(const {s,target,roll,relativeYaw,clip} of e.feet){
  const thigh=p['leg'+s],calf=p['calf'+s],foot=p['foot'+s]
  inv.copy(hips.quaternion).invert()
  // On steep stairs leave enough room for both thigh and shin as
  // the knee folds under the pelvis in the middle of the swing.
  target.y=Math.min(target.y,hips.position.y-.184)
  down.subVectors(target,hips.position).applyQuaternion(inv).sub(thigh.position)
  const pole=fast?.19:s>0?.236+.2*Math.sin(clip.swing*PI):.141
  knee.set(s*(pole+.23*(1-drive)),0,1).applyQuaternion(inv)
  solve(thigh,calf,down,knee,.433,.429,1)
  inv.copy(hips.quaternion).multiply(thigh.quaternion).multiply(calf.quaternion).invert()
  foot.quaternion.copy(inv).multiply(q.setFromEuler(angles.set(roll,relativeYaw,0,'YXZ')))
 }
}
