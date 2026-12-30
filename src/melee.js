import {Vector3} from 'three'
import {BAR,BAR_INTERVAL,BAR_CONTACT,BAR_REACH,BAR_DAMAGE} from './crowbar-cycle.js'

export const AXE=5,AXE_INTERVAL=.92,AXE_CONTACT=.32,AXE_REACH=1.45,AXE_DAMAGE=1.36

// Two screen-space vectors follow the edge and span its width. Test the
// crosshair first, then sample the rest of the sweep outwards.
function arc(dx,dy,wx,wy){
 const rays=[]
 for(let i=-4;i<=4;i++)for(let j=-1;j<=1;j++){
  rays.push(new Vector3(i*dx+j*wx,i*dy+j*wy,-1).normalize())
 }
 return rays.sort((a,b)=>a.z-b.z)
}

const common={melee:true,cap:0,kick:0,duration:0}
export const MELEE={
 [BAR]:{...common,name:'Лом',interval:BAR_INTERVAL,contact:BAR_CONTACT,reach:BAR_REACH,damage:BAR_DAMAGE,
  arc:arc(.106,.106*.41,0,.117),impulse:new Vector3(-.49,-.31,-.82).normalize(),power:.89},
 [AXE]:{...common,name:'Пожарный топор',interval:AXE_INTERVAL,contact:AXE_CONTACT,reach:AXE_REACH,damage:AXE_DAMAGE,
  arc:arc(.07,.101,-.096,.067),impulse:new Vector3(-.37,-.63,-.69).normalize(),power:1.26}
}

// Keep the clock running through recovery even if the player releases the
// button. Sample the target on contact, so it can move during the wind-up.
export function updateMelee(p,dt,pressed,sound){
 if(p.switching||p.down||p.life<=0)return false
 const {interval,contact}=MELEE[p.weapon]
 let before=p.meleeAge
 if(before>=interval){
  if(!pressed||p.cool>0)return false
  before=0
 }
 let age=before+dt
 if(age>=interval){
  if(!pressed){
   p.meleeAge=10;p.meleeHit=false
   return false
  }
  age-=interval
  before=0
 }
 if(!before){p.queued=0;p.meleeHit=false}
 p.meleeAge=age;p.cool=interval-age
 const swish=contact-.135
 if(before<swish&&age>=swish)sound.melee(p.weapon,'swing')
 return before<contact&&age>=contact
}

export function meleeSweep(slot,orientation,trace){
 const {arc,damage,reach}=MELEE[slot]
 const dir=new Vector3()
 for(const axis of arc){
  const hit=trace(dir.copy(axis).applyQuaternion(orientation),damage,reach)
  // A blocked ray ends the swing just like a hit on a moving limb.
  if(hit)return hit
 }
 return null
}
