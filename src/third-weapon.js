import {Euler,Matrix4,Quaternion} from 'three'
import {V,group,clamp,mix,smooth} from './render.js'
import {P12} from './p12-cycle.js'
import {P6} from './p6-cycle.js'
import {A30} from './a30-cycle.js'
import {R6} from './r6-cycle.js'

// Grip centres in the authored hand frames, in metres. The support frame
// travels with the fore-end, magazine, cylinder or shell during a reload.
const grips={
 [P12]:{scale:.56,right:V(0,-.116,.091),left:V(-.039,-.149,.119),reach:.514},
 [P6]: {scale:.70,right:V(0,-.093,.138),left:V(-.012,.009,.083),reach:.35,stock:true},
 [A30]:{scale:.78,right:V(0,-.11,.083),left:V(-.012,-.007,.034),reach:.345,stock:true},
 [R6]: {scale:.53,right:V(0,-.128,.112),left:V(-.044,-.159,.135),reach:.532}
}

// A single set of moving parts is shared by the two views. The sleeves
// stay in the viewmodel scene. Ejected brass and smoke have world parents
// of their own so a turn after firing cannot swing them around the player.
function holder(gun){
 const {body,scene,fx,brass}=gun
 const trigger=body.getObjectByName('Правая перчатка')
 const support=body.getObjectByName('Левая перчатка')
 const bore=fx?.muzzle.getWorldPosition(V())
 const materials=new Set()
 body.traverse(o=>{if(o.material?.isMeshStandardMaterial&&!o.material.envMap)materials.add(o.material)})
 return {
  bore,trigger:trigger.parent,support:support?.parent,
  move(parent){
   const world=!!parent,destination=parent||scene
   trigger.visible=!world
   if(support)support.visible=!world
   destination.add(body)
   if(!world)body.scale.setScalar(1)
   for(const material of materials){
    material.envMap=world?scene.environment:null
    material.needsUpdate=true
   }
   if(fx){
    destination.add(fx.smoke)
    fx.reset()
   }
   if(brass)for(const c of brass.pool){
    destination.add(c.obj)
    c.loose=false
   }
  }
 }
}
const lowering=p=>smooth(1-Math.abs(1-p.switching/.21))
const inspecting=p=>p.inspect?smooth(p.inspect/.48)*smooth((2.62-p.inspect)/.48)*p.releaseHand:0

export function thirdWeapon(scene,guns){
 const root=group(scene),slots=guns.map(holder)
 root.name='Оружие героини'
 root.visible=false
 const muzzle=V(),right=V(),left=V(),orientation=new Quaternion()
 const base=new Matrix4(),inverse=new Matrix4(),heading=new Quaternion()
 const delta=V(),pivot=V(),local=V(),angles=new Euler(),turn=new Quaternion()
 let current
 function reset(){
  current?.move(null)
  current=null
  root.visible=false
 }

 // Evaluate the bore before discharge without stepping the action, so
 // ballistic rays and the prop use the same reference point.
 function aim(time,p,pose,aimPoint,body,firing=true){
  if(body)base.copy(body)
  else base.makeRotationY(p.yaw).setPosition(p.x,p.y+(pose?pose.height-1.67:0),p.z)
  heading.setFromRotationMatrix(base)
  const grip=grips[p.weapon],ads=p.ads,free=1-ads
  const sway=Math.sin(p.step)*p.walk,bob=Math.sin(2*p.step)*p.walk
  const lower=lowering(p),bend=smooth(-p.pitch/1.26)
  // A shot cancels the lowered carry instantly, even if the sprint or
  // inspection animation is still winding down.
  const ready=firing||p.cool>0||p.wind
  const carry=ready?0:Math.max(p.run,inspecting(p))
  // Follow the chest as the spine bends forward. Keep a little lateral
  // clearance between the cheek and the stock at steep downward angles.
  const cheek=grip?.stock ? .196 : .107
  const raised=grip&&!grip.stock?1.602:1.564-.068*smooth(p.pitch/.65)
  pivot.set(mix(.206,cheek,ads)+free*sway*.013+.046*bend,
   mix(1.425,raised,ads)+free*(.013*bob+.005*Math.sin(time*2.7))-.26*p.landing-.075*p.run-.11*lower,
   -.101-.182*bend)
  if(aimPoint){
   delta.copy(aimPoint).applyMatrix4(inverse.copy(base).invert()).sub(pivot)
   angles.set(Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),
    Math.atan2(-delta.x,-delta.z),0,'YXZ')
  }else angles.set(p.pitch,0,0,'YXZ')
  angles.x=clamp(angles.x,-1.34,grip?1.34:1.16)
  angles.x=mix(mix(angles.x,-.52,carry),grip?-.87:-.57,lower)
  angles.y=mix(clamp(angles.y,-.75,.75),grip?.stock ? .31 : .066,Math.max(lower,carry))
  angles.z=free*(-.068+.022*sway)-.21*p.run-.36*lower
  if(pose&&(!ready||p.down)){
   angles.x=angles.x*.48+pose.armPitch
   angles.y+=pose.armYaw
   angles.z+=pose.armRoll
  }
  turn.setFromEuler(angles)
  orientation.multiplyQuaternions(heading,turn)
  const reach=grip?grip.reach-(grip.stock ? .026 : .065)*free-.033*p.run-.035*lower:.48
  const depth=grip?slots[p.weapon].bore.z*grip.scale:0
  muzzle.set(0,0,depth-reach+.101).applyQuaternion(turn).add(pivot).applyMatrix4(base)
  return muzzle
 }
 function update(dt,time,p,pose,aimPoint,body){
  const slot=slots[p.weapon],gun=guns[p.weapon],grip=grips[p.weapon]
  if(current!==slot){
   reset()
   current=slot
   current.move(root)
  }
  root.visible=true
  aim(time,p,pose,aimPoint,body,false)
  // Place the receiver after the action is sampled and before the hand
  // sockets, clipping planes, flash and case release points are evaluated.
  gun.update(dt,time,p,pose,(receiver,tilt)=>{
   const {position,quaternion}=receiver,offset=position.y
   if(grip){
    left.copy(grip.left)
    receiver.scale.setScalar(grip.scale)
    position.copy(muzzle).sub(local.copy(slot.bore).multiplyScalar(grip.scale).applyQuaternion(orientation))
    quaternion.copy(orientation)
    if(tilt){
     if(grip.stock)left.z=mix(left.z,.009,tilt)
     // Turn the loading port towards the support hand and draw the
     // weapon in close to the chest, even when looking steeply up/down.
     const tuck=smooth(-p.pitch/1.22)
     local.set(.235+.028*tuck,1.48+.32*offset-.235*tuck,-.366-.042*tuck).applyMatrix4(base)
     position.lerp(local,tilt)
     turn.setFromEuler(angles.set(.19,p.weapon===P6?.59:.54,p.weapon===P6?-1.12:-.61,'YXZ'))
     quaternion.slerp(turn.premultiply(heading),tilt)
    }
   }else{
    // Keep the original contact and rebound timing of the axe and bar.
    // Their origins are already at the centre of the taped grip.
    position.set(position.x,1.53+position.y-.16*lowering(p),.78*position.z+pivot.z+.101)
    position.sub(pivot).applyQuaternion(turn).add(pivot).applyMatrix4(base)
    quaternion.premultiply(orientation)
    left.set(-.2-.058*tilt,1.23-.13*tilt,-.291+.06*tilt).applyMatrix4(base)
   }
  })
  if(grip){
   slot.trigger.localToWorld(right.copy(grip.right))
   slot.support.localToWorld(left)
   gun.fx.muzzle.getWorldPosition(muzzle)
   gun.fx.muzzle.getWorldQuaternion(orientation)
  }else{
   gun.body.getWorldPosition(right)
   gun.body.getWorldQuaternion(orientation)
  }
  if(p.inspect){
   left.lerp(local.set(-.163,1.475+.016*Math.sin(p.inspect*4),-.346).applyMatrix4(base),inspecting(p))
  }
 }
 return {root,aim,update,reset,muzzle,right,left,orientation}
}
