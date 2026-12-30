import {Quaternion,Matrix4} from 'three'
import {fingers,contactFingers} from './hands.js'
import {V,clamp} from './render.js'
import {capsule,bounds,nearby,overlap,hit,remember} from './contact.js'
import {solve} from './stride.js'
import {floorPole} from './recovery.js'

// Split the positional correction before posing either actor. The navigation
// constraints may reject one displacement at a wall. Later passes give the
// unblocked actor the remaining space. Keep the attacker's feet near its mark.
export function separate(live,p,nav){
 for(let pass=0;pass<5;pass++){
  let worst=0
  for(let i=0;i<live.length;i++){
   const a=live[i]
   if(a.hp<=0)continue
   for(let j=0;j<i;j++){
    const b=live[j]
    if(b.hp<=0||Math.abs(a.y-b.y)>1.1)continue
    let x=a.x-b.x,z=a.z-b.z
    const radius=((a.down||b.down) ? .597 : .444)*(a.dna.size+b.dna.size)
    if(x*x+z*z>=radius*radius)continue
    const d=Math.hypot(x,z),depth=radius-d
    if(d>.00001){x/=d;z/=d}else{x=1;z=0}
    const wa=(a.attack?.34:1)/a.dna.size,wb=(b.attack?.34:1)/b.dna.size
    const impulse=depth/(wa+wb)
    nav.move(a,x*impulse*wa,z*impulse*wa,.32)
    nav.move(b,-x*impulse*wb,-z*impulse*wb,.32)
    worst=Math.max(worst,depth)
   }
   if(a.age<=.7||Math.abs(a.y-p.y)>1.02*a.dna.size)continue
   const x=p.x-a.x,z=p.z-a.z,gap=.31+.91*a.dna.size,d=Math.hypot(x,z)
   if(d>=gap||!nav.clear(a.x,a.z,p.x,p.z,.06))continue
   const nx=d>.001?x/d:0,nz=d>.001?z/d:1
   nav.move(a,-nx*(gap-d),-nz*(gap-d),.32)
   const left=gap-Math.hypot(p.x-a.x,p.z-a.z)
   if(left>.01)nav.move(p,nx*left,nz*left,.38)
   worst=Math.max(worst,gap-d)
  }
  if(worst<.0005)break
 }
 // Reserve space for the toe ahead of each step. A moving foot may
 // not land in the neighbour's stance, even when both actors turn in.
 for(const a of live){
  a.close.length=0
  if(a.hp<=0)continue
  for(const b of live){
   if(b===a||b.hp<=0||Math.abs(a.y-b.y)>1.05)continue
   const x=b.x-a.x,z=b.z-a.z
   if(x*x+z*z<3.6)a.close.push(b)
  }
 }

}
const identity=new Quaternion(),rotation=new Quaternion(),temp=new Quaternion(),axis=V()
const lever=V(),plane=V(),target=V(),pole=V()
function build(e){
 const parts=e.parts,k=e.dna.size,segments=[],chains=[]
 function add(r,chain=null,index=0){
  const c=capsule(r*k)
  c.chain=chain;c.index=index
  segments.push(c)
  return c
 }
 const body=add(.189),head=add(e.type===2?.165:.144)
 for(const s of [-1,1])for(const leg of [false,true]){
  const a=parts[(leg?'leg':'arm')+s],b=parts[(leg?'calf':'elbow')+s],c=parts[(leg?'foot':'hand')+s]
  const l={a,b,c,leg,s,k,turn:new Quaternion(),rest:new Quaternion(),bend:0,
   inv:new Quaternion(),gradient:V(),base:V(),sole:new Quaternion()}
  l.upper=add(leg?.111:.084,l)
  l.lower=add(leg?.087:.066,l,1)
  l.end=add(leg?.081:.046,l,2)
  chains.push(l)
 }
 return {segments,chains,body,head,neighbours:[]}
}
function update(l){
 const {a,b,c,upper,lower,end,leg}=l
 upper.a.setFromMatrixPosition(a.matrixWorld)
 lower.a.setFromMatrixPosition(b.matrixWorld)
 upper.b.copy(lower.a)
 lower.b.setFromMatrixPosition(c.matrixWorld)
 end.a.copy(lower.b)
 if(leg)end.a.set(0,-.013,-.012).applyMatrix4(c.matrixWorld)
 end.b.set(0,leg?-.017:-.076,leg?.146:.006).applyMatrix4(c.matrixWorld)
 bounds(upper);bounds(lower);bounds(end)
}
function start(e,dt){
 const rig=e.contacts??=build(e)
 const {body,head,chains}=rig
 body.a.setFromMatrixPosition(e.parts.hips.matrixWorld)
 body.b.set(0,.485,0).applyMatrix4(e.parts.chest.matrixWorld)
 head.a.set(0,.035,.01).applyMatrix4(e.parts.head.matrixWorld)
 head.b.set(0,.074,.04).applyMatrix4(e.parts.head.matrixWorld)
 bounds(body);bounds(head)
 for(const l of chains){
  const {a,b,c,leg,s}=l
  l.fixed=e.hp<=0
  l.planted=leg&&(e.down||e.feet[+(s>0)].planted)
  l.mobility=leg?(l.planted?.065:.37):e.attack?.84:1
  l.inv.setFromRotationMatrix(tempMatrix.extractRotation(a.parent.matrixWorld)).invert()
  l.rest.copy(a.quaternion)
  l.flex=b.rotation.x
  if(leg){
   l.sliding=e.down
   l.base.setFromMatrixPosition(c.matrixWorld)
   l.sole.copy(a.quaternion).multiply(b.quaternion).multiply(c.quaternion)
  }
  if(!l.fixed&&l.active){
   const keep=Math.exp(-dt*(leg?19:14))
   l.turn.slerp(identity,1-keep);l.bend*=keep
   a.quaternion.premultiply(l.turn);b.rotation.x+=l.bend
   fit(l)
  }
  update(l)
 }
 return rig
}
const tempMatrix=new Matrix4()
function fit(l){
 const {a,b,c,leg,k}=l
 const off=rotation.copy(a.quaternion).multiply(temp.copy(l.rest).invert())
 const max=leg?.53:1.48
 const angle=off.angleTo(identity)
 if(angle>max)a.quaternion.slerp(l.rest,1-max/angle)
 b.rotation.x=leg?clamp(b.rotation.x,.065,2.64):clamp(b.rotation.x,-2.54,-.055)
 if(leg){
  // Keep the sole level and above the same tread. Transfer most of a
  // planted knee's correction into its bend plane, not a sliding boot.
  a.updateMatrixWorld(true)
  target.setFromMatrixPosition(c.matrixWorld).sub(l.base)
  if(l.planted)target.clampLength(0,.026*k)
  target.y=clamp(target.y,0,(l.planted?.005:.13)*k)
  target.add(l.base).sub(plane.setFromMatrixPosition(a.matrixWorld)).divideScalar(k)
  const reach=Math.sqrt(Math.max(.001,.861**2-target.y**2))
  const factor=Math.min(1,reach/Math.max(.0001,Math.hypot(target.x,target.z)))
  target.x*=factor;target.z*=factor
  target.applyQuaternion(l.inv)
  pole.set(0,-1,0).applyQuaternion(a.quaternion)
  pole.addScaledVector(target,-pole.dot(target)/Math.max(.001,target.lengthSq()))
  pole.z=Math.max(.035,pole.z);pole.x=clamp(pole.x,-1.2*pole.z,1.2*pole.z)
  if(l.sliding)floorPole(target,pole,a.parent.position.y,l.s)
  solve(a,b,target,pole,.433,.429,1)
  c.quaternion.copy(a.quaternion).multiply(b.quaternion).invert().multiply(l.sole)
 }
 a.updateMatrixWorld(true)
}
// Angular gradients of the separation constraint. The shoulder/hip can
// rotate in three axes. The elbow/knee has a single flexion axis.
function weight(c,point,sign){
 const l=c.chain
 if(!l||l.fixed)return 0
 const {n}=hit
 l.gradient.crossVectors(lever.subVectors(point,l.upper.a),n)
 l.hinge=0
 if(c.index){
  axis.set(1,0,0).transformDirection(l.a.matrixWorld)
  l.hinge=plane.crossVectors(lever.subVectors(point,l.lower.a),n).dot(axis)
  const x=l.b.rotation.x
  if(sign*l.hinge<0?x<=(l.leg?.066:-2.539):x>=(l.leg?2.639:-.056))l.hinge=0
 }
 return (l.gradient.lengthSq()+l.hinge*l.hinge*1.65)*l.mobility
}
function deflect(l,f){
 const v=l.gradient.multiplyScalar(f*l.mobility).applyQuaternion(l.inv)
 const a=v.length()
 if(a>1e-8)l.a.quaternion.premultiply(rotation.setFromAxisAngle(v.divideScalar(a),Math.min(a,.24)))
 l.b.rotation.x+=clamp(l.hinge*1.65*f*l.mobility,-.19,.19)
 fit(l)
 update(l)
 l.active=true
}
function resolve(a,b){
 if(!nearby(a,b))return 0
 const depth=overlap(a,b,true)
 if(depth<.00015)return 0
 const wa=weight(a,hit.p,1),wb=weight(b,hit.q,-1)
 if(wa+wb<1e-7)return 0
 const f=(depth+.0004)*.96/(wa+wb+.00015)
 if(wa)deflect(a.chain,f)
 if(wb)deflect(b.chain,-f)
 return depth
}
function finish(e){
 const {chains,segments}=e.contacts
 for(const l of chains){
  if(l.fixed||!l.active)continue
  l.turn.copy(l.a.quaternion).multiply(temp.copy(l.rest).invert())
  l.bend=l.b.rotation.x-l.flex
  l.active=l.turn.angleTo(identity)>.0009||Math.abs(l.bend)>.0009
 }
 for(const c of segments)remember(c)
}

// Player torso, shoulders and forearms in player space. Kept
// independent of the view-model's projection, zoom, recoil and head bob.
function playerHull(){
 const hull=[capsule(.176),capsule(.114),capsule(.059),capsule(.056)]
 for(const c of hull)c.player=true
 return hull
}
function placePlayer(hull,p){
 const sin=Math.sin(p.yaw||0),cos=Math.cos(p.yaw||0)
 const scale=(p.eyeHeight??1.67)/1.67
 function point(v,x,y,z){v.set(p.x+x*cos-z*sin,p.y+y*scale,p.z-x*sin-z*cos)}
 point(hull[0].a,0,.91,0);point(hull[0].b,0,1.33,0)
 point(hull[1].a,-.192,1.362,.148);point(hull[1].b,.192,1.362,.148)
 const lift=.24*Math.sin(p.pitch||0)
 point(hull[2].a,.186,1.165,.141);point(hull[2].b,.091,1.368+lift,.398)
 point(hull[3].a,-.179,1.168,.147);point(hull[3].b,.017,1.35+lift,.412)
 for(const c of hull)bounds(c)
}

// If a finger is blocked all the way back to its base, pass the
// unresolvable part of the contact to the arm instead of stretching it.
function wristContact(g,l){
 let depth=.00035,blocked,obstacle
 for(const u of g.links)for(const c of g.near){
  if(!nearby(u,c))continue
  const d=overlap(u,c)
  if(d>depth){depth=d;blocked=u;obstacle=c}
 }
 if(!blocked)return false
 overlap(blocked,obstacle)
 const w=weight(l.end,hit.p,1)
 if(w<.00001)return false
 deflect(l,(depth+.0004)/w)
 return true
}
function pairHands(a,b){
 for(const g of a.grasp){
  const pos=a.contacts.chains[g.s>0?2:0].end.a
  for(const h of b.grasp){
   const other=b.contacts.chains[h.s>0?2:0].end.a
   if(pos.distanceToSquared(other)>.45*.45)continue
   a.contacts.neighbours.push(h.links)
   b.contacts.neighbours.push(g.links)
  }
 }
}

export function crowd(live){
 const hull=playerHull(),pairs=[],active=[]
 function prepare(dt,p){
  placePlayer(hull,p)
  pairs.length=active.length=0
  for(const e of live){
   if(e.death>4.5)continue
   const rig=start(e,dt)
   rig.neighbours.length=0
   rig.player=e.hp>0&&Math.hypot(e.x-p.x,e.z-p.z)<2.05&&Math.abs(e.y-p.y)<1.6
   if(rig.player)rig.neighbours.push(hull)
   for(const other of active){
    const c=other.contacts
    if(rig.body.a.distanceToSquared(c.body.a)>2.65*2.65)continue
    rig.neighbours.push(c.segments);c.neighbours.push(rig.segments)
    pairHands(e,other)
    if(e.hp>0||other.hp>0)pairs.push(rig.segments,c.segments)
   }
   active.push(e)
  }
 }
 function project(passes){
  for(let k=0;k<passes;k++){
   let worst=0
   for(let i=0;i<pairs.length;i+=2){
    const left=pairs[i],right=pairs[i+1]
    for(const a of left)for(const b of right){
     if(!a.chain&&!b.chain)continue
     worst=Math.max(worst,resolve(a,b))
    }
   }
   for(const e of active){
    if(e.hp<=0)continue
    const {chains,body,head,player}=e.contacts
    const [arm,leg,other,opposite]=chains
    // Non-adjacent links only. The thighs and shoulder sockets are
    // intentionally close together where they join the trunk.
    for(const a of [arm.upper,arm.lower,arm.end])for(const b of [other.upper,other.lower,other.end])
     worst=Math.max(worst,resolve(a,b))
    for(const a of [leg.lower,leg.end])for(const b of [opposite.lower,opposite.end])
     worst=Math.max(worst,resolve(a,b))
    for(const l of [arm,other])for(const a of [l.lower,l.end]){
     for(const b of [body,head,leg.upper,opposite.upper,leg.lower,opposite.lower])
      worst=Math.max(worst,resolve(a,b))
     if(player)for(const b of hull)worst=Math.max(worst,resolve(a,b))
    }
   }
   if(worst<.00075)break
  }
 }
 return function contacts(dt,p,before){
  prepare(dt,p)
  before?.(active)
  project(7)
  for(const e of active)if(e.hp>0)fingers(e,dt)
  for(let k=0;k<5;k++){
   let adjusted=false
   for(const e of active){
    if(e.hp<=0)continue
    for(const g of e.grasp){
     contactFingers(e,g,e.contacts.neighbours,k>0)
     if(k<4&&g.pressure>0&&wristContact(g,e.contacts.chains[g.s>0?2:0]))adjusted=true
    }
   }
   if(!adjusted)break
   project(3)
  }
  for(const e of active)finish(e)
  for(const c of hull)remember(c)
 }
}
