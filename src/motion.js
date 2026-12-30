import {phaseAt,path,advance,strideLength,period,hips,upperBody} from './walk.js'
import {fallContacts} from './contact.js'
import {recoverPose,catchPose} from './recovery.js'
import {resetStride,stride,solve} from './stride.js'
import {resetGrasp,reach as grasp,fingers} from './hands.js'
import * as T from 'three'
import {V,PI,TAU,smooth,clamp,mix} from './render.js'
import {joints} from './crew-material.js'
import {resetExpression,wince,express,followHair,fixate} from './expression.js'
import {AXE,MELEE} from './melee.js'

// Wind-up, contact and recovery use the same timeline as the damage check.
export const attackProfile=[
 {wind:.323,contact:.474,recover:1.04,stride:strideLength},
 {wind:.184,contact:.313,recover:.79,stride:1.82,stance:.42},
 {wind:.461,contact:.627,recover:1.28,stride:strideLength}
]
export function impact(e,part,point,dir,slot,nav){
 const f=e.parts,hit=f[part].worldToLocal(point.clone())
 const side=part.endsWith('-1')?-1:part.endsWith('1')?1:Math.sign(hit.x)||1
 const melee=MELEE[slot]
 const power=(melee?melee.power:slot===1?1.38:slot===2?.88:slot===3?1.46:1)/e.dna.size
 if(!melee){
  const index=joints.indexOf(part)
  const slotIndex=e.wound++%6
  e.material.uniforms.wounds.value[slotIndex].set(hit.x,hit.y,hit.z,index)
  e.material.uniforms.paths.value[slotIndex].copy(dir).transformDirection(new T.Matrix4().copy(f[part].matrixWorld).invert())
 }
 const head=part==='head',leg=/^(leg|calf|foot)/.test(part),arm=/^(arm|elbow|hand)/.test(part)
 wince(e,side,power*(head?1.3:leg?.66:arm?.87:1.04))
 const boost=slot===1?.56:1
 const j=e.jolt
 j.spine+=power*(head?-.84:leg?.66:-1.27)*boost
 j.twist+=power*side*(arm?1.72:1.03)*boost
 j.roll+=power*side*(leg?-1.26:.79)*boost
 j.neck+=power*(head?-3.24:.83)*boost
 if(arm||head)j[side<0?'left':'right']+=2.56*power*boost
 if(leg){e.limp=1.18;e.badLeg=side;j.knee+=power*2.35*boost}
 if(slot===AXE&&!leg){
  // The downward chop compresses the stance and drags the shoulder across.
  j.knee+=power*1.98
  j.spine+=power*1.46
  j.roll-=power*(dir.x*Math.cos(e.angle)-dir.z*Math.sin(e.angle))
  if(head)j.neck+=power*3.86
 }
 e.push.addScaledVector(dir,power*(slot===1?1.32:1.08)).clampLength(0,3.8)
 if(e.hp<=0){
  e.body=fallingBody(e,part,side,dir,power,nav,e.flow)
  e.flow=null;e.down=false
 }else{
  e.stagger=(leg?.365:arm?.24:.186)+(slot===AXE?.085:0)
  if(e.attack>0&&e.attack<attackProfile[e.type].contact){e.attack=0;e.cool=.34}
 }
}
export function swept(e,flow,nav){
 const {nx,nz,force}=flow
 const lateral=nx*Math.cos(e.angle)-nz*Math.sin(e.angle)
 flow.side=Math.abs(lateral)>.16?Math.sign(lateral):e.leading
 flow.forward=nx*Math.sin(e.angle)+nz*Math.cos(e.angle)>0
 const along=flow.forward?1:-1
 flow.angle=Math.atan2(nx*along,nz*along)
 e.hp-=flow.damage
 e.attack=0;e.cool=flow.duration+.26;e.waypoint=null;e.push.set(0,0,0)
 wince(e,flow.side,force*1.23)
 if(e.hp<=0){
  e.body=fallingBody(e,'chest',flow.side,V(nx,0,nz),force,nav,flow)
  e.down=false;e.flow=null
 }else if(flow.down){
  e.contacts=null
  flow.start=catchPose(e)
  for(const foot of e.feet)foot.phase=-1
 }else{
  e.stagger=.41*force
  e.jolt.roll-=lateral*force*2.7
  e.jolt.spine+=along*force*2.5
  e.jolt.neck-=along*force*2.2
 }
}
export function resetMotion(e){
 e.contacts=null
 e.flow=null;e.down=false;e.dryAt=0
 e.jolt={spine:0,twist:0,roll:0,neck:0,left:0,right:0,knee:0}
 e.velocity={...e.jolt}
 e.push=V();e.body=null;e.sway=0;e.gait=1;e.limp=0;e.badLeg=1
 e.breath=Math.random()*TAU;e.leading=Math.random()<.5?1:-1
 e.wound=0;e.stanceSide=e.leading;e.motionTime=0
 e.lastPose??=Object.fromEntries(joints.map(key=>[key,V()]))
 const u=e.material.uniforms
 u.salt.value=Math.random()*7;u.opacity.value=1
 for(const w of u.wounds.value)w.w=-1
 resetExpression(e);resetGrasp(e);resetStride(e)
}
function impulse(e,dt){
 for(const key in e.jolt){
  const v=e.jolt[key],x=e.velocity[key]
  // Damped angular spring, integrated in closed form for short impacts.
  const omega=key==='neck'?19:14,d=omega*.65
  const s=Math.sin(omega*dt),c=Math.cos(omega*dt),decay=Math.exp(-d*dt)
  e.velocity[key]=clamp((x*c+(v*6+d*x)*s/omega)*decay,-1.02,1.02)
  e.jolt[key]=(v*c-(x*(omega*omega+d*d)/6+d*v)*s/omega)*decay
 }
 return e.velocity
}
// Scale the root displacement to the current pursuit speed. At close
// range a walking worker uses the original cadence, even during the hitch.
export function travel(e,dt,speed,range){
 if(e.type===1)return dt*speed
 const scale=e.dna.size/(1+.43*clamp(Math.abs(e.sway)*2.1))
 const pace=mix(strideLength/period*e.dna.size/e.speed,1,smooth((range-6)/3))
 const t=e.step*period
 const metres=dt*speed*pace
 return mix(scale*(path(t+metres*period/(scale*strideLength))-path(t)),metres,clamp(Math.abs(e.sway)*2.1))
}
export function pose(e,dt,distance,slope,look,deferHands=false){
 if(dt>0){
  for(const key of joints)e.lastPose[key].setFromMatrixPosition(e.parts[key].matrixWorld)
  e.motionTime=dt
 }
 const f=e.parts,profile=attackProfile[e.type],fast=e.type===1,heavy=e.type===2
 const speed=distance/Math.max(.0001,dt*e.dna.size)
 e.limp=Math.max(0,e.limp-dt)
 e.gait=mix(e.gait,clamp(speed/(fast?.83:.44)),1-Math.exp(-dt*13))
 e.sway=e.feet[0].phase<0?slope:mix(e.sway,slope,1-Math.exp(-dt*10))
 const metres=distance*(1+.43*clamp(Math.abs(e.sway)*2.1))/e.dna.size
 // Even cadence on stairs avoids rushing a tread during the hesitation.
 const even=e.step+metres/profile.stride
 e.step=fast?even:mix(advance(e.step*period,metres)/period,even,clamp(Math.abs(e.sway)*2.1))
 e.phase=fast?e.step:phaseAt(e.step*period)
 const j=impulse(e,dt)
 const u=e.phase*TAU,idle=e.age+e.breath,drive=e.gait
 const t=e.attack,wind=smooth(t/profile.wind),swing=smooth((t-profile.wind)/(profile.contact-profile.wind))
 const through=smooth((t-profile.contact-.042)/.146),recover=smooth((t-profile.contact-.095)/(profile.recover-profile.contact-.095))
 const raise=wind-swing,hit=swing-recover,follow=through-recover
 e.stanceSide=mix(e.stanceSide,e.leading,1-Math.exp(-dt*12))
 const l=e.leading,twist=l*(heavy?raise*.26-hit*.18-follow*.072:raise*.51-hit*.54-follow*.18)
 const breath=Math.sin(idle*3.59)
 const hitch=smooth(Math.sin(idle*3.27)*6-4.9)*Math.sin(idle*25.8)
 const weight=Math.sin(u+.52)*drive,drop=clamp(e.limp)*(.48+.52*Math.cos(u)*e.badLeg)
 const a=smooth(e.age/.78)
 e.root.position.set(e.x,e.y,e.z);e.root.rotation.y=e.angle
 e.obj.position.set(0,0,0);e.obj.rotation.set(0,0,0)
 e.shade.visible=true;e.shade.position.z=.09*hit
 const hipY=.883-.046*drive+.027*Math.cos(u*2+.45)*drive-.036*fast-.055*raise-.013*hit-.45*(1-a)-.084*drop-.071*j.knee
 f.hips.position.set(-.043*weight,hipY,.13*hit-.07*raise-.035*j.spine)
 f.hips.rotation.set(0,-.093*weight-.2*twist,-.032*weight+.028*drop*e.badLeg)
 // Keep gestures continuous through a stop. A blocked step, an impact
 // or the start of a real attack hands the rig back to combat animation.
 const reaction=Math.max(clamp(e.limp),smooth(e.face.age/.05)*(1-smooth(e.face.age/.43)),smooth(t/profile.wind)*(1-recover))
 const blend=smooth(drive)*a*(1-reaction)
 if(!fast)hips(f,e.phase,blend)
 if(e.down)for(const foot of e.feet)foot.phase=-1
 stride(e,profile,drive,dt)
 // Asymmetry in the stride travels up the spine a fraction of a step later.
 const pitch=.196+.176*fast+.06*heavy+.051*Math.sin(u*2-.5)*drive+.013*breath+.22*drop+
    .69*(1-a)-.235*raise+.258*hit+.081*follow+j.spine
 f.chest.rotation.set(pitch,.22*Math.sin(u-.46)*drive+twist+j.twist,
    .129*weight+e.stanceSide*.081+.067*raise-.18*l*hit+j.roll+.09*drop*e.badLeg,'YXZ')
 f.head.rotation.set(-pitch*.73+.118*Math.cos(u-.26)*drive+.045*breath+.091*hitch+j.neck+look-.14*raise+.12*hit,
    -.81*f.chest.rotation.y+.073*Math.sin(idle*2.82)+hitch*.096,
    -.63*f.chest.rotation.z-.097*e.stanceSide+.104*Math.sin(u*.5-.69)+hitch*.227+j.twist*.43,'YXZ')
 express(e,dt,profile)
 for(const s of [-1,1]){
  const k=Math.cos(u-.35)*s*drive,lead=s===l
  const arm=f['arm'+s],elbow=f['elbow'+s],hand=f['hand'+s]
  const flinch=s<0?j.left:j.right
  const rest=fast?-.47:-.67-.36*e.stanceSide*s
  const sweep=lead?hit:heavy?hit*.81:hit*.23
  const raised=lead||heavy?raise:raise*.14
  arm.position.y=.498+.028*raised+.012*sweep+.014*flinch
  arm.position.z=-.008+.035*sweep-.025*raised
  arm.rotation.set(mix(rest+k*(fast?.79:.49)+.11*breath-.17*drive,-2.36,raised)
     +sweep*(-1.95-rest-k*(fast?.79:.49))+.65*follow+flinch+.42*j.spine,
     s*(.08+.22*k+.36*sweep-.43*raised),s*(.244+.118*Math.sin(u+s)+.67*raised+.21*sweep+.52*flinch),'YXZ')
  const flex=.46+.47*fast+.22*k+.36*raised-.12*sweep+.57*flinch
  elbow.rotation.set(-clamp(flex,.085,2.1),-.061*s,s*.047)
  const lag=grasp(e,s,dt,raise,hit,follow,flinch,u)
  const pronation=1.57+.67*drive+.38*raise+.68*hit+.12*Math.sin(idle)
  hand.rotation.set(.16+lag-(lead||heavy?.37*(hit-follow):0),-s*pronation,s*(.064+.105*hitch-.17*raised),'YXZ')
 }
 upperBody(e,e.phase,blend*(fast?.38:1),Math.sign(look)*Math.max(0,Math.abs(look)-.036))
 if(e.down)recoverPose(e)
 e.root.updateMatrixWorld(true)
 fixate(e,dt)
 followHair(e,dt)
 if(hit>.001){
  // Carry the leading wrist across the victim after the wind-up. Solve in
  // shoulder-local space so a turn of the spine cannot make a swipe miss.
  for(const s of [-1,1]){
   if(!heavy&&s!==l)continue
   const arm=f['arm'+s],elbow=f['elbow'+s]
   // A two-handed grab lands on opposite shoulders. Crossing both
   // wrists like a single swipe would bring the sleeves through the chin.
   const reach=heavy?.195-.05*follow:.055-.48*follow
   const point=e.obj.localToWorld(V(s*reach,1.41-(heavy?.115:.33)*follow-look*.54,1.22-(heavy?.046:.14)*follow))
   const dir=f.chest.worldToLocal(point).sub(arm.position)
   dir.setLength(clamp(dir.length(),.37,.572-(heavy?.008:.04)*follow))
   const pole=V(.64*s,-1,-.38).applyQuaternion(f.chest.quaternion.clone().invert())
   solve(arm,elbow,dir,pole,.319,.261,-1,hit)
   arm.updateMatrixWorld(true)
  }
 }
 if(!deferHands)fingers(e,dt)
}

// A short position-based dynamics solve starts from the actual pose, including
// the attacking hand. Links preserve limb lengths and the shoulder/pelvis spans.
function fallingBody(e,hit,side,dir,power,nav,flow){
 const bones=e.parts,pts={},links=[],scale=e.dna.size
 const forward=V(Math.sin(e.angle),0,Math.cos(e.angle))
 const trip=/leg|calf|foot/.test(hit)
 const velocity=forward.clone().multiplyScalar(e.gait*e.speed*(trip?1.12:.32))
 const impulse=dir.clone().multiplyScalar(power*(hit==='head'?4.45:3.46))
 function point(key,part,r,offset=V()){
  const x=bones[part].localToWorld(offset)
  const torso=/^(hips|leg|arm|head|chest)/.test(key)
  const v=velocity.clone().addScaledVector(impulse,part===hit?1:torso?(trip?.09:.47):.032)
  const isFoot=part.startsWith('foot')
  if(e.motionTime>0&&key!=='chest'){
   const motion=V().setFromMatrixPosition(bones[part].matrixWorld).sub(e.lastPose[part]).divideScalar(e.motionTime)
   // Keep the momentum of a swinging arm without amplifying motion on stairs.
   v.addScaledVector(motion.sub(velocity).clampLength(0,3.8),/elbow|hand/.test(key)?.57:.15)
  }
  if(isFoot)v.multiplyScalar(.11)
  if(flow){
   v.x+=flow.vx*.71;v.z+=flow.vz*.71
  }
  if(trip&&key==='head')v.addScaledVector(forward,1.8)
  if(key==='head'){v.y+=.62*power;v.x+=.56*side}
  const p={x,floor:nav.support(x.x,x.z),prev:x.clone().addScaledVector(v,-1/90),r:r*scale,w:isFoot?.52:key==='chest'?.46:1}
  pts[key]=p
 }
 function link(a,b,tight=1){
  const A=pts[a],B=pts[b];links.push([A,B,A.x.distanceTo(B.x),tight])
 }
 point('hips','hips',.149);point('chest','chest',.183,V(0,.492,0));point('head','head',.14,V(0,.055,0))
 link('hips','chest');link('chest','head');link('hips','head',.46)
 for(const s of [-1,1]){
  for(const [name,r] of [['arm',.117],['elbow',.079],['hand',.065],['leg',.109],['calf',.092],['foot',.091]])point(name+s,name+s,r)
  for(const [a,b] of [['chest','arm'],['hips','arm'],['chest','leg'],['hips','leg'],['head','arm']])link(a,b+s)
  for(const [a,b] of [['arm','elbow'],['elbow','hand'],['leg','calf'],['calf','foot']])link(a+s,b+s)
  point('palm'+s,'hand'+s,.046,V(0,-.139,.021))
  point('toe'+s,'foot'+s,.058,V(0,-.023,.147))
  link('hand'+s,'palm'+s);link('foot'+s,'toe'+s)
  link('elbow'+s,'palm'+s,.13);link('calf'+s,'toe'+s,.095)
  link('leg'+s,'foot'+s,trip?.009:.019);link('arm'+s,'hand'+s,.006)
  // Hard flexion stops followed by softer contacts. No cross-body
  // link forces hands to mirror each other during an asymmetric hit.
  for(const [a,b,d] of [['arm','hand',.192],['leg','foot',.289],['elbow','palm',.316],
   ['calf','toe',.363],['elbow','leg',.177],['hand','calf',.127]]){
   links.push([pts[a+s],pts[b+s],d*scale,.73,true])
  }
  for(const key of ['elbow','hand','palm']){
   for(const core of ['head','chest','hips']){
    const a=pts[key+s],b=pts[core]
    links.push([a,b,a.r+b.r,.64,true])
   }
  }
  // Hip extension limits and thigh clearance keep the legs on the far
  // side of the pelvis even when the knees hit a railing or stair.
  links.push([pts.chest,pts['calf'+s],(trip?.71:.88)*scale,.28,true])
  links.push([pts.chest,pts['foot'+s],(trip?.96:1.215)*scale,.19,true])
  links.push([pts.head,pts['foot'+s],(trip?1.08:1.38)*scale,.18,true])
 }
 for(const s of [-1,1])link('arm'+s,'leg'+(-s),.35)
 link('arm1','arm-1');link('leg1','leg-1')
 links.push([pts.calf1,pts['calf-1'],.17*scale,.45,true])
 links.push([pts.foot1,pts['foot-1'],.145*scale,.58,true])
 links.push([pts.hand1,pts['hand-1'],.11*scale,.56,true])
 const nodes=Object.values(pts),delta=V(),plane=V(),line=V(),offset=V()
 const headBase=bones.head.getWorldQuaternion(new T.Quaternion())
 const neck=pts.chest.x.clone().sub(pts.head.x).normalize()
 const chains=[]
 for(const s of [-1,1]){
  for(const leg of [true,false]){
   const [a,b,c,d]=leg?['leg','calf','foot','toe']:['arm','elbow','hand','palm']
   const joint=bones[b+s],end=bones[c+s]
   chains.push({s,leg,a:bones[a+s],b:joint,c:end,A:pts[a+s],B:pts[b+s],C:pts[c+s],D:pts[d+s],
    start:end.quaternion.clone(),initial:joint.getWorldQuaternion(new T.Quaternion()),
    contact:leg?V(0,-.023,.147).normalize():V(0,-.139,.021).normalize()})
  }
 }
 // The knee must stay in front of the hip-ankle line. Distribute the
 // correction over all three masses instead of teleporting the joint.
 function knees(){
  plane.subVectors(pts.leg1.x,pts['leg-1'].x)
  plane.cross(delta.subVectors(pts.chest.x,pts.hips.x)).normalize()
  for(const {leg,A,B,C} of chains){
   if(!leg)continue
   line.subVectors(C.x,A.x).normalize()
   offset.copy(plane).addScaledVector(line,-plane.dot(line))
   if(offset.lengthSq()<.04)continue
   offset.normalize()
   const bend=delta.subVectors(B.x,A.x).dot(offset)
   if(bend>.019*scale)continue
   const push=(.019*scale-bend)*.43
   B.x.addScaledVector(offset,push)
   A.x.addScaledVector(offset,-.28*push)
   C.x.addScaledVector(offset,-.72*push)
  }
 }
 const contacts=fallContacts(e,chains)
 let delay=0,landed=false
 function step(){
  for(const a of nodes){
   delta.subVectors(a.x,a.prev).multiplyScalar(.989)
   a.prev.copy(a.x);a.x.add(delta);a.x.y-=9.81/8100
  }
  for(let i=0;i<5;i++){
   for(const [a,b,d,k,limit] of links){
    delta.subVectors(b.x,a.x)
    const length=delta.length()
    if(limit&&length>d)continue
    const stretch=(1-d/Math.max(length,.00001))*k/(a.w+b.w)
    a.x.addScaledVector(delta,a.w*stretch);b.x.addScaledVector(delta,-b.w*stretch)
   }
   if(i===1||i===3)contacts()
   knees()
   for(const a of nodes){
    const p=a.x
    if(i===4){
     const surface=nav.support(p.x,p.z)
     if(!nav.free(p.x,p.z,.052)||surface>Math.max(a.prev.y+.23,e.y+.33)||
       surface+1.17<(a.floor??e.y)){
      p.x=a.prev.x;p.z=a.prev.z
     }
     a.floor=nav.support(p.x,p.z)
    }
    const floor=(a.floor??e.y)+a.r
    if(p.y<floor){
     if(a===pts.chest&&a.prev.y-p.y>.012)landed=true
     p.y=floor
     a.prev.x=mix(a.prev.x,p.x,.24);a.prev.z=mix(a.prev.z,p.z,.24)
     a.prev.y=floor+(a.prev.y-floor)*.044
    }
   }
  }
 }
 const restAngle=new T.Euler()
 const identity=new T.Quaternion(),quat=new T.Quaternion(),inv=new T.Quaternion(),matrix=new T.Matrix4(),axis=V(),lateral=V(),front=V()
 function turn(key,q){
  const obj=bones[key]
  obj.quaternion.copy(obj.parent.getWorldQuaternion(inv).invert()).multiply(q)
  obj.updateMatrix();obj.matrixWorld.multiplyMatrices(obj.parent.matrixWorld,obj.matrix)
 }
 function align(key,span){
  lateral.subVectors(pts[span+1].x,pts[span+'-1'].x).normalize()
  front.crossVectors(lateral,axis).normalize();lateral.crossVectors(axis,front)
  turn(key,quat.setFromRotationMatrix(matrix.makeBasis(lateral,axis,front)))
 }
 return {simulate(dt){
  delay+=dt
  while(delay>=1/90){step();delay-=1/90}
  bones.hips.position.copy(e.obj.worldToLocal(pts.hips.x.clone()))
  axis.subVectors(pts.chest.x,pts.hips.x).normalize()
  align('hips','leg')
  const prone=smooth((-front.y-.27)/.64)
  align('chest','arm')
  delta.subVectors(pts.chest.x,pts.head.x).normalize()
  turn('head',quat.setFromUnitVectors(neck,delta).multiply(headBase))
  e.material.uniforms.hairFloor.value=(pts.head.floor??e.y)+.007
  for(const {s,leg,a,b,c,A,B,C,D,start,initial,contact} of chains){
   const parent=a.parent
   // Preserve the measured bend plane as well as both segment lengths.
   // Near extension the three masses are collinear, so use the last
   // anatomical hinge direction as a pole instead of allowing a flip.
   inv.copy(parent.getWorldQuaternion(quat)).invert()
   delta.setFromMatrixPosition(parent.matrixWorld)
   line.subVectors(C.x,delta).applyQuaternion(inv).divideScalar(scale).sub(a.position)
   offset.subVectors(B.x,A.x).applyQuaternion(inv).divideScalar(scale)
   offset.addScaledVector(line,-offset.dot(line)/Math.max(line.lengthSq(),.001))
   if(leg){
    offset.z=Math.max(.021,offset.z)
    offset.x=clamp(offset.x,-offset.z*.9,offset.z*.9)+s*.011
    // Let an extended thigh turn out at the hip on a face-down landing.
    // The ankle alone cannot accommodate that much external rotation.
    const relax=prone*smooth((line.length()-.56)/.24)
    offset.x=mix(offset.x,s*1.78*offset.z,relax)
   }else{
    plane.set(0,0,-1).applyQuaternion(initial).applyQuaternion(inv)
    offset.addScaledVector(plane,.023)
   }
   solve(a,b,line,offset,leg?.433:.319,leg?.429:.261,leg?1:-1)
   inv.premultiply(quat.copy(a.quaternion).invert()).premultiply(quat.copy(b.quaternion).invert())
   line.subVectors(D.x,C.x).normalize().applyQuaternion(inv)
   plane.copy(contact).applyQuaternion(start)
   quat.setFromUnitVectors(plane,line)
   const angle=quat.angleTo(identity)
   const limit=leg?.86:1.04
   if(angle>limit)quat.slerp(identity,1-limit/angle)
   c.quaternion.copy(quat).multiply(start)
   if(leg){
    const relax=smooth((e.death-.1)/.32)
    const pitch=clamp(c.rotation.x,-.43,.78)
    const yaw=clamp(c.rotation.y,-.32,.32)
    const bank=clamp(c.rotation.z,-.29,.29)
    c.rotation.set(mix(c.rotation.x,pitch,relax),mix(c.rotation.y,yaw,relax),mix(c.rotation.z,bank,relax))
    quat.setFromEuler(restAngle.set(.55+.16*s,.47*s,-s*.057,'YXZ'))
    c.quaternion.slerp(quat,prone*relax)
   }
   // Resolve remaining penetration after reconstruction. Rotate the sole
   // or palm about its own pivot, leaving the segment lengths untouched.
   b.updateWorldMatrix(true,false)
   offset.copy(c.position).applyMatrix4(b.matrixWorld)
   plane.copy(contact).applyQuaternion(c.quaternion).applyQuaternion(inv.invert())
   const span=(leg?.154:.142)*scale
   const floor=nav.support(offset.x+span*plane.x,offset.z+span*plane.z)
   const minY=clamp((floor+(leg?.062:.047)*scale-offset.y)/span,-1,.86)
   if(plane.y<minY){
    line.copy(plane);line.y=0
    line.setLength(Math.sqrt(1-minY*minY));line.y=minY
    inv.invert()
    quat.setFromUnitVectors(plane.applyQuaternion(inv),line.applyQuaternion(inv))
    c.quaternion.premultiply(quat)
   }
  }
  e.root.updateMatrixWorld(true)
  if(pts.chest.floor!==undefined){
   e.root.worldToLocal(e.shade.position.copy(pts.chest.x))
   e.shade.position.y=pts.chest.floor-e.y+.017
   e.shade.scale.set(1.52,2.44,1)
  }
  if(landed){landed=false;return true}
  return false
 }}
}
export function collapse(e,dt){
 express(e,dt,attackProfile[e.type])
 const landed=e.death<2.1&&e.body.simulate(dt)
 if(e.death<2.35){
  for(const s of [-1,1])grasp(e,s,dt,0,0,0,0,0)
  fingers(e,dt)
 }
 fixate(e,dt)
 if(e.death<2.35)followHair(e,dt)
 e.material.uniforms.opacity.value=1-smooth((e.death-4.4)/.86)
 e.shade.visible=e.death<4.64
 if(landed&&!e.landed){e.landed=true;return true}
 return false
}
