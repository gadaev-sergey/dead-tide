import {Euler,Quaternion} from 'three'
import {V,mix,smooth,clamp} from './render.js'
import {solve} from './stride.js'

// Poses in unscaled actor space. The first boot is the one brought under
// the body to stand. Both paths finish on the same staggered stance.
// t, pelvis height/fore, chest pitch, front and rear ankle z/y,
// palm z/y/width, trunk roll and counter-rotation at the neck.
const rise=[
 [.65,.472,-.054, .94, .294,.086,-.517,.181, .54,.192,.33, .164,-.59],
 [.76,.612, .028, .69, .294,.086,-.489,.186, .54,.53, .31, .092,-.46],
 [.86,.803, .051, .47, .294,.086,-.221,.166, .51,.84, .33,-.105,-.42],
 [.94,.882, .006, .19, .151,.086,-.114,.088, .49,1.04,.27,-.052,-.15],
 [1,  .87,     0, .23, .144,.086,-.139,.086, .47,.99, .32, .052,-.18]
]
const forward=[
 [0,  .86,0, .24, .12,.09,-.14,.09, .49,.96, .31,.04,-.16],
 [.07,.80,.02,.49, .19,.11,-.28,.135,.58,1.05,.48,.14,-.38],
 [.15,.57,.05,.97, .01,.19,-.55,.194,.77,.44, .44,.09,-.53],
 [.22,.29,.04,1.29,-.53,.21,-.76,.227,.81,.084,.39,.02,-.35],
 [.27,.194,0,1.44,-.778,.257,-.83,.21,.76,.063,.355,.035,-.08],
 [.34,.224,0,1.41,-.774,.302,-.83,.24,.735,.071,.38,.064,-.22],
 [.42,.202,0,1.43,-.781,.247,-.82,.21,.68,.069,.36,.056,-.18],
 [.51,.281,-.06,1.09,-.63,.179,-.82,.214,.57,.08,.356,.139,-.62],
 [.575,.42,-.104,.99,-.181,.144,-.701,.184,.56,.091,.337,.182,-.46],
 ...rise
]
const backward=[
 [0, .86,0,.24,.12,.09,-.14,.09,.49,.96,.31,.04,-.16],
 [.075,.772,-.06,-.17,.23,.09,-.11,.139,.41,1.36,.53,-.17,.24],
 [.145,.486,-.103,-.55,.47,.19,.29,.12,.28,.97,.66,-.24,.39],
 [.216,.19,-.04,-1.02,.66,.28,.58,.149,-.49,.148,.54,-.068,.43],
 [.274,.172,0,-1.61,.781,.279,.82,.162,-.52,.092,.62,.034,.18],
 [.34,.183,0,-1.47,.74,.134,.82,.094,-.49,.071,.59,.071,.31],
 [.416,.167,0,-1.49,.636,.089,.81,.091,-.43,.074,.54,.11,.34],
 [.51,.224,-.06,-.69,.351,.087,.58,.128,-.396,.077,.44,.231,.51],
 [.588,.293,-.12,.31,.31,.086,.084,.165,.108,.13,.494,.28,-.055],
 ...rise
]
const row=new Float64Array(13)
function sample(keys,t){
 let i=1
 while(i<keys.length-1&&keys[i][0]<t)i++
 const a=keys[i-1],b=keys[i],prev=keys[i-2]||a,next=keys[i+1]||b
 const dt=b[0]-a[0],u=clamp((t-a[0])/dt)
 for(let j=1;j<row.length;j++){
  const m=(b[j]-prev[j])*dt/(b[0]-prev[0])
  const n=(next[j]-a[j])*dt/(next[0]-a[0])
  row[j]=mix(a[j],b[j],smooth(u))+u*(1-u)*((1-u)*m-u*n)
 }
}
const q=new Quaternion(),angles=new Euler(),target=V(),pole=V(),inv=new Quaternion()
const end=new Quaternion(),offset=V(),hip=V(),rest=V(),restQ=new Quaternion()
const normal=V(),radial=V(),sideways=V()
// A knee can only move around the hip-ankle axis. Rotate its bend
// direction around that circle when the unconstrained knee hits steel.
export function floorPole(target,pole,height,s){
 const length=target.length()
 if(length>.861)return
 const a=(.433**2-.429**2+length**2)/(2*Math.max(.001,length))
 const radius=Math.sqrt(Math.max(.00001,.433**2-a*a))
 radial.copy(target).normalize()
 pole.addScaledVector(radial,-pole.dot(radial)).normalize()
 const needed=(.102-height-a*radial.y)/radius
 if(pole.y>=needed)return
 normal.set(0,1,0).addScaledVector(radial,-radial.y)
 if(normal.lengthSq()<.0001)return
 normal.normalize()
 sideways.crossVectors(normal,radial)
 if(sideways.x*s<0)sideways.negate()
 const k=clamp(needed/normal.y,-1,1)
 pole.copy(normal).multiplyScalar(k).addScaledVector(sideways,Math.sqrt(1-k*k))
}

export function catchPose(e){
 const turns={}
 for(const [key,part] of Object.entries(e.parts))turns[key]=part.quaternion.clone()
 return {turns,position:e.parts.hips.position.clone()}
}
export function recoverPose(e){
 const flow=e.flow,t=flow.age/flow.duration,sign=flow.side
 const amount=smooth(t/.095)*(1-smooth((t-.856)/.144))
 const f=e.parts,{hips,chest,head}=f,faceDown=flow.forward
 if(t<.095){
  hips.position.copy(flow.start.position)
  for(const key in flow.start.turns)if(key!=='jaw')f[key].quaternion.copy(flow.start.turns[key])
 }
 rest.copy(hips.position);restQ.copy(hips.quaternion)
 sample(faceDown?forward:backward,t)
 const [,height,z,lean,frontZ,frontY,backZ,backY,reach,lift,width,bank,neck]=row
 const planted=smooth((t-.15)/.1)*(1-smooth((t-.46)/.22))
 const gather=smooth((t-.48)/.12)*(1-smooth((t-.68)/.16))
 const roll=sign*bank
 const wobble=.031*Math.sin(e.age*16)*planted
 hips.position.lerp(hip.set(-roll*.29,height,z),amount)
 hips.quaternion.slerp(q.identity(),amount)
 chest.quaternion.slerp(q.setFromEuler(angles.set(lean+wobble*.46,roll*.43,roll,'YXZ')),amount)
 head.quaternion.slerp(q.setFromEuler(angles.set(neck+wobble,sign*(.42*planted-.23*gather),-roll*.88,'YXZ')),amount)
 e.shade.scale.y=1.36+1.31*planted
 e.shade.position.z=(faceDown?.07:-.07)*planted
 const palm=smooth((t-.15)/.08)*(1-smooth((t-.62)/.12))
 for(const s of [-1,1]){
  const lead=s===sign
  const leg=f['leg'+s],calf=f['calf'+s],boot=f['foot'+s]
  // Blend ankle targets in actor space. Blending the thigh and shin
  // angles independently would sweep the boot below the floor.
  offset.copy(boot.position).applyQuaternion(calf.quaternion).add(calf.position)
   .applyQuaternion(leg.quaternion).add(leg.position).applyQuaternion(restQ).add(rest)
  const y=Math.max(.09+(faceDown?0:.029*planted),lead?frontY:backY)
  const footZ=lead?frontZ:backZ
  target.set(s*(.161+.1*planted+gather*(lead?.134:.04)),y,footZ)
  target.lerp(offset,1-amount)
  target.y=Math.max(target.y,.087)
  inv.copy(hips.quaternion).invert()
  target.sub(hips.position).applyQuaternion(inv).sub(leg.position)
  if(target.z<0&&height<.526){
   const span=Math.sqrt(Math.max(0,.433**2-(height-.105)**2))+Math.sqrt(.429**2-(y-.105)**2)
   const stretch=smooth(-target.z/.56)*smooth((.526-height)/.156)
   target.z=mix(target.z,Math.min(target.z,-Math.sqrt(Math.max(0,span*span-target.x**2))),stretch)
  }
  pole.set(s*(.31+.47*gather),faceDown?-1.6*planted:planted,1)
  floorPole(target,pole,hips.position.y,s)
  solve(leg,calf,target,pole,.433,.429,1)
  const toe=clamp((y-.087)*4.85,0,1)*amount-(faceDown?0:1.04*planted)
  end.copy(hips.quaternion).multiply(leg.quaternion).multiply(calf.quaternion).invert()
  boot.quaternion.copy(end).multiply(q.setFromEuler(angles.set(toe,s*(.16+.37*planted),0,'YXZ')))

  const arm=f['arm'+s],elbow=f['elbow'+s],hand=f['hand'+s]
  const delayed=lead?1:-1
  const heightDiff=lead?gather*.26:.011
  target.set(s*width,lift+heightDiff,reach+.091*delayed*planted)
  inv.copy(chest.quaternion).invert()
  target.sub(hips.position).applyQuaternion(inv).sub(arm.position)
  // Spread the elbows to absorb the landing. The free hand swings
  // forward while the opposite palm pushes the shoulder off the steel.
  pole.set(s*.97,-.62+.69*palm,-.58).applyQuaternion(inv)
  solve(arm,elbow,target,pole,.319,.261,-1,amount)
  end.copy(chest.quaternion).multiply(arm.quaternion).multiply(elbow.quaternion).invert()
  q.setFromEuler(angles.set(-1.51,s*.49,-s*.2,'YXZ'))
  hand.quaternion.slerp(end.multiply(q),palm*amount)
 }
}
