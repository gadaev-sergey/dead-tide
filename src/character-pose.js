import {AnimationClip,AnimationMixer,LoopOnce,Matrix4,Quaternion,Vector3} from 'three'
import {clamp,mix,smooth} from './math.js'
import {P6} from './p6-cycle.js'
import {A30} from './a30-cycle.js'
import {MELEE} from './melee.js'

const V=(...a)=>new Vector3(...a),Q=()=>new Quaternion()
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
const half=Math.PI/2
const rotate=(axis,angle)=>Q().setFromAxisAngle(axis,angle)
const headRest=rotate(Z,half).multiply(rotate(X,Math.PI))

// The Girl skeleton has mirrored arm chains: local X points down the
// left arm and up the right. Local Y is the hinge axis on both elbows.
function arm(nodes,side){
 const bone=name=>nodes[name+(side>0?'_r':'_l')]
 const upper=bone('upperarm'),lower=bone('lowerarm'),hand=bone('hand')
 const twist=[bone('lowerarm_twist_02'),bone('lowerarm_twist_01')]
 const bind=hand.quaternion.clone().invert(),socket=upper.position.clone()
 const a=lower.position.length(),b=hand.position.length()
 const grip=rotate(Y,-half).multiply(rotate(Z,side>0?0:Math.PI))
 const support=rotate(Y,.44).multiply(rotate(X,half))
 const stockGrip=rotate(X,-.34).multiply(grip)
 const shoulder=V(),wrist=V(),direction=V(),pole=V(),hinge=V(),elbow=V(),axis=V(),normal=V()
 const frame=new Matrix4(),parent=Q(),handQ=Q(),world=Q(),turn=Q()
 function align(bone,from,to){
  axis.subVectors(to,from).normalize().multiplyScalar(-side)
  normal.crossVectors(axis,hinge).normalize()
  world.setFromRotationMatrix(frame.makeBasis(axis,hinge,normal))
  bone.quaternion.copy(parent.invert()).multiply(world)
  parent.copy(world)
 }
 return function solve(p,body,weapon,load,inspect){
  const right=side>0,long=p.weapon===A30||p.weapon===P6
  const under=!right&&long?1-load:0
  handQ.copy(right&&p.weapon===P6?stockGrip:grip).slerp(support,under)
  handQ.premultiply(weapon.orientation)
  if(!right&&MELEE[p.weapon])handQ.copy(body).multiply(grip)
  if(!right&&inspect){
   const angle=smooth((p.inspect-.52)/.67)*(1-smooth((p.inspect-1.6)/.62))
   handQ.slerp(turn.copy(body).multiply(grip).multiply(rotate(X,1.8*angle-.5)),inspect)
  }
  // Wrist-to-palm vector measured in the rig's hand frame. The support
  // hand turns palm-up under a fore-end and follows the magazine on load.
  wrist.set(side*.074,0,-side*.024).applyQuaternion(handQ).add(right?weapon.right:weapon.left)
  upper.position.copy(socket)
  shoulder.copy(socket).applyMatrix4(upper.parent.matrixWorld)
  upper.parent.getWorldQuaternion(parent)
  direction.subVectors(wrist,shoulder)
  const reach=direction.length()
  direction.normalize()
  // Let the shoulder come forward before the arm reaches full extension.
  const shift=clamp(reach-a-b+.018,0,.068)
  if(shift){
   shoulder.addScaledVector(direction,shift)
   upper.position.addScaledVector(axis.copy(direction).applyQuaternion(turn.copy(parent).invert()),shift)
  }
  const d=clamp(reach-shift,.04,a+b-.001)
  wrist.copy(shoulder).addScaledVector(direction,d)
  const along=(a*a-b*b+d*d)/(2*d)
  pole.set(side*(right?.64:.43),-1,.28).applyQuaternion(body)
  pole.addScaledVector(direction,-pole.dot(direction)).normalize()
  hinge.crossVectors(direction,pole).normalize()
  elbow.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  align(upper,shoulder,elbow)
  align(lower,elbow,wrist)
  hand.quaternion.copy(parent.invert()).multiply(handQ)
  turn.copy(hand.quaternion).multiply(bind)
  const roll=2*Math.atan2(turn.x,turn.w)
  const angle=Math.atan2(Math.sin(roll),Math.cos(roll))
  for(let i=0;i<2;i++)twist[i].quaternion.setFromAxisAngle(X,angle*(i+1)/3)
 }
}

// Sample only upper-body rotations from Aim and Reload. The original
// locomotion clips keep driving the pelvis and legs while the gun moves.
export function characterPose(avatar,clips){
 const nodes={}
 avatar.traverse(o=>{if(o.isBone)nodes[o.name]=o})
 const mixer=new AnimationMixer(avatar),actions={}
 const lower=/^(pelvis|thigh|calf|foot|ball)/
 const byName=Object.fromEntries(clips.map(c=>[c.name,c]))
 for(const clip of clips){
  if(clip.name==='Reload')continue
  const legs=clip.tracks.filter(t=>lower.test(t.name))
  const next=actions[clip.name]=mixer.clipAction(new AnimationClip(clip.name,clip.duration,legs))
  if(clip.name==='Land'||clip.name==='Jump'){
   next.setLoop(LoopOnce,1)
   next.clampWhenFinished=true
  }
 }
 const reload=new Map(byName.Reload.tracks.map(t=>[t.name,t]))
 const upper=[]
 for(const track of byName.Aim.tracks){
  const [name,property]=track.name.split('.')
  if(property!=='quaternion'||lower.test(name)||name.startsWith('ik_'))continue
  upper.push({bone:nodes[name],aim:track.createInterpolant(),load:reload.get(track.name)?.createInterpolant()})
 }
 const arms=[arm(nodes,-1),arm(nodes,1)]
 const spine=[nodes.spine_01,nodes.spine_02,nodes.spine_03,nodes.spine_04,nodes.spine_05]
 const q=Q(),parent=Q(),inverse=Q(),yaw=Q(),tilt=Q(),axis=V()
 let action,air=false,land=0,turn=0
 function gait(dt,p,x,z){
  const stride=Math.hypot(x,z),moving=stride>.05&&!p.down
  if(air&&p.grounded)land=.22
  air=!p.grounded
  land=Math.max(0,land-dt)
  const name=air?(p.vy>-.5?'Jump':'Fall'):land>0?'Land':
   !moving?(p.ads>.4?'Aim':'Idle'):p.run>.5?'Run':stride<.62||p.ads>.5?'Walk':'Jog'
  const next=actions[name]
  if(next!==action){
   next.reset().setEffectiveWeight(1).play()
   if(action)next.crossFadeFrom(action,.13,false)
   action=next
  }
  const reverse=z<-.05?-1:1
  const speed=name==='Land'?2:name==='Jump'?1.65:name==='Jog'?reverse*1.14:
   name==='Run'?reverse*1.2:name==='Walk'?reverse*clamp(stride*1.35,.55,1.35):1
  next.setEffectiveTimeScale(speed)
  mixer.update(dt)
  const heading=moving?clamp(Math.atan2(-x*reverse,Math.abs(z)),-1.28,1.09):0
  turn=mix(turn,heading,1-Math.exp(-dt*13))
  avatar.rotation.y=Math.PI+turn
 }
 function update(dt,time,p,x,z,weapon){
  gait(dt,p,x,z)
  const elapsed=p.duration-p.reload
  const load=p.reload?smooth(elapsed/.24)*smooth(p.reload/.27):0
  const inspect=smooth(p.inspect/.48)*smooth((2.62-p.inspect)/.48)*p.releaseHand
  const loadingTime=p.reload?byName.Reload.duration*elapsed/p.duration:0
  for(const {bone,aim,load:sample} of upper){
   bone.quaternion.fromArray(aim.evaluate(time%byName.Aim.duration))
   if(load&&sample)bone.quaternion.slerp(q.fromArray(sample.evaluate(loadingTime)),load)
   if(inspect&&bone.name.endsWith('_l')&&/^(middle|pinky|index|ring)_0/.test(bone.name)){
    const close=smooth((p.inspect-.92)/.44)*smooth((2.01-p.inspect)/.44)
    bone.quaternion.slerp(q.identity(),(1-close)*inspect*.94)
   }
  }
  // The GLB aim clip leaves the support fingers open. Wrap them round
  // the gripping hand and close the trigger finger during the shot.
  const brace=(1-load)*(1-inspect)
  const trigger=clamp(p.recoil*45+p.wind*7)
  nodes.index_02_r.rotateY((.26*trigger-.15)*brace)
  nodes.index_03_r.rotateY(.34*brace)
  nodes.index_01_l.rotateY(.59*brace)
  nodes.index_02_l.rotateY(.68*brace)
  nodes.middle_01_l.rotateY(.38*brace)
  nodes.ring_01_l.rotateY(.3*brace)
  nodes.pinky_01_l.rotateY(.21*brace)
  // Counter-rotate the moving hips over the whole spine instead of
  // twisting the shoulders round when strafing or walking backwards.
  const body=avatar.parent.quaternion
  inverse.copy(body).invert()
  nodes.spine_05.getWorldQuaternion(parent)
  axis.copy(Y).applyQuaternion(parent).applyQuaternion(inverse)
  const melee=MELEE[p.weapon]
  const swing=melee?Math.sin(Math.PI*clamp(p.meleeAge/melee.interval)):0
  const delta=Math.atan2(axis.z,axis.x)-.36-.08*p.ads+.31*load+.55*swing
  const bend=clamp(p.pitch,-1.2,1.2)*.35-.13*p.run-.06*load-.09*swing
  yaw.setFromAxisAngle(Y,Math.atan2(Math.sin(delta),Math.cos(delta))/spine.length)
  tilt.setFromAxisAngle(X,bend/spine.length)
  q.copy(body).multiply(tilt).multiply(yaw).multiply(inverse)
  nodes.pelvis.getWorldQuaternion(parent)
  for(const joint of spine){
   inverse.copy(parent).invert().multiply(q).multiply(parent)
   joint.quaternion.premultiply(inverse)
   parent.multiply(joint.quaternion)
  }
  nodes.head.parent.getWorldQuaternion(parent)
  tilt.setFromAxisAngle(X,.78*p.pitch-.09-.13*p.ads-.34*load-.13*inspect)
  yaw.setFromAxisAngle(Z,-.13*p.ads+.07*load)
  nodes.head.quaternion.copy(parent.invert()).multiply(body).multiply(tilt).multiply(yaw).multiply(headRest)
  nodes.clavicle_l.updateWorldMatrix(true,false)
  nodes.clavicle_r.updateWorldMatrix(true,false)
  for(const solve of arms)solve(p,body,weapon,load,inspect)
  avatar.updateMatrixWorld(true)
 }
 return {update,reset(){
  action=null;air=false;land=turn=0
  mixer.stopAllAction()
 }}
}
