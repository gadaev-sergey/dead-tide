import {resetFibres,stepFibres} from './fibres.js'
import {V,clamp,smooth,mix} from './render.js'

// Controls shared by the head mesh and the skin/eye shader. Both sides of
// the face are driven from the same clock as the body and the damage check.
export function resetExpression(e){
 const u=e.material.uniforms
 u.mimic.value.set(0,0,0,0)
 u.eyes.value.set(0,0,0,0)
 u.mouthPose.value.set(0,0,0,0)
 u.vision.value.set(.465,.00022,0,0)
 u.lips.value.set(0,0,0)
 u.lag.value.set(0,0,0)
 u.hairFloor.value=-100
 resetFibres(e)
 e.face={age:10,power:0,side:0,jaw:.052,phase:e.breath,
  anchor:V(),velocity:V(),swing:V(),fresh:true,blink:1.75+e.breath*.47}
}

export function wince(e,side,power){
 const f=e.face
 // Multiple pellets from the same blast produce a single reflex.
 const old=f.age<.045?f.power:0
 f.side=old>0?mix(f.side,side,power/(old+power)):side
 f.power=Math.min(1.13,Math.max(power,old)+.1*old)
 f.age=0
}
const ramp=(t,a,b)=>smooth((t-a)/(b-a))
function pulse(t,a,b,c,d){return ramp(t,a,b)*(1-ramp(t,c,d))}

export function express(e,dt,profile){
 const f=e.face,u=e.material.uniforms
 f.age+=dt
 const dead=e.hp<=0,t=e.attack,life=e.age+f.phase
 const variant=u.features.value.w
 const {wind,contact,recover}=profile
 const focus=pulse(t,0,.62*wind,contact+.025,recover)
 const bite=pulse(t,.47*wind,contact-.036,contact+.042,recover-.075)
 const draw=pulse(t,.04*wind,wind*.85,wind,contact+.024)
 const tense=f.power*pulse(f.age,0,.067,.103,.42)
 const recoil=f.power*pulse(f.age,.068,.145,.198,.49)
 const still=dead?ramp(e.death,.09,.78):0
 const lifeWeight=dead?1-ramp(e.death,0,.23):1
 const breath=Math.sin(life*3.59)
 const blinkAt=(life+.24*Math.sin(life*.53))%f.blink
 const blink=pulse(blinkAt,.018,.062,.088,.182)*(1-focus)*lifeWeight
 const side=f.side*tense
 const brow=(.12+.05*breath+focus*.85)*lifeWeight+.3*tense
 const snarl=(.065+.035*Math.sin(life*2.7)+.63*draw+.94*bite)*lifeWeight+.38*recoil
 const pull=(.11*Math.sin(life*1.83)+e.leading*draw*.4)*lifeWeight+side*.94
 // A reflex begins on the struck side. The opposite eyelid lags behind.
 const shut=s=>{
  const k=.5+.5*f.side*s
  const reflex=(.73+.54*k)*f.power*pulse(f.age,.018-.018*k,.076-.03*k,.123+.023*k,.323+.07*k)
  const rest=clamp(.65+.32*variant+s*.16*Math.sin(f.phase))
  const droop=mix(.6,rest,ramp(e.death,.22,1.15))
  return clamp(Math.max(blink,reflex)+(.32*draw-.31*bite+.064*s*Math.sin(life*2.23))*lifeWeight
   +droop*(dead?ramp(e.death,.12,.47):0),-.35,1)
 }
 // Counter-rotate the pupils during head roll and yaw. During collapse
 // the unfocused gaze drifts up and stops, independent of the camera.
 const dtFactor=dt>0?1-Math.exp(-dt*38):1
 const eyes=u.eyes.value
 const head=e.parts.head.rotation,chest=e.parts.chest.rotation
 const gx=clamp(-2.2*(head.y+chest.y)+.08*Math.sin(6.7*life),-.95,.95)
 const gy=clamp(1.4*(head.x+chest.x)+.05*breath,-.82,.82)
 const lost=dead?ramp(e.death,.026,.29):0
 eyes.set(shut(-1),shut(1),mix(eyes.z,mix(gx,.26*Math.sin(f.phase),lost)-.47*side,dtFactor),
  mix(eyes.w,mix(gy,.83+.27*variant,lost)+.39*tense,dtFactor))
 u.mimic.value.set(clamp(brow),clamp(snarl),clamp(tense),still)
 u.lips.value.set(pull,clamp(recoil),clamp(bite*lifeWeight))
 const idle=.063+.038*breath+.024*Math.cos(life*8.9)
 const gape=e.gape*(idle*(1-.83*draw)+(.252+.044*variant)*bite)
 const slack=.08+.123*variant+.059*Math.sin(e.death*14)*Math.exp(-e.death*3.4)
 const target=mix(gape,slack,dead?ramp(e.death,.014,.45):0)
 f.jaw=mix(f.jaw,clamp(target*(1-.97*tense)+.117*recoil,0,.38),
  dt>0?1-Math.exp(-dt*(tense>.1?48:dead?12:28)):1)
 // The tongue retracts during the intake of breath, cups as the jaw
 // drops, and advances a fraction of a beat after the head's lunge.
 const m=u.mouthPose.value
 const lift=pulse(t,wind*.64,contact+.019,contact+.089,recover-.042)
 const curl=pulse(t,wind*.93,contact+.095,contact+.16,recover-.015)
 const ease=dt>0?1-Math.exp(-dt*23):1
 m.x=mix(m.x,(.072*breath+lift-.33*draw)*lifeWeight-.17*tense,ease)
 m.y=mix(m.y,(curl-.56*draw)*lifeWeight-.38*tense,ease)
 m.z=mix(m.z,(.26*Math.sin(life*5.2)+.4*e.leading*curl)*lifeWeight+.68*side,ease)
 // Once a moisture thread separates it stays broken until the jaws meet.
 m.w=f.jaw<.043?0:Math.max(f.jaw,m.w)
 u.vision.value.w=f.jaw
 e.parts.jaw.rotation.set(f.jaw,.04*pull,.053*side+.018*pull)
}

// Track the player in the head frame. A short flash leaves a delayed
// constriction. During collapse, express() takes over the unfocused gaze.
const target=V()
export function fixate(e,dt){
 const u=e.material.uniforms,vision=u.vision.value,eyes=u.eyes.value
 const live=e.hp>0,focus=u.mimic.value.x
 const intensity=Math.min(1,u.bang.value+u.flash.value)
 vision.z=mix(vision.z,intensity,1-Math.exp(-dt*(intensity>vision.z?24:3.2)))
 const size=.438+.054*u.features.value.w-.085*focus-.128*vision.z+.118*u.mimic.value.w
 vision.x=mix(vision.x,size,1-Math.exp(-dt*9))
 if(!live)return
 e.parts.head.worldToLocal(target.copy(u.eye.value))
 target.y-=.05;target.z-=.09
 const distance=Math.max(.31,target.length())
 const fix=(.79+.2*focus)*(1-.83*u.mimic.value.z)*smooth((target.z/distance+.05)*2)
 const s=1-Math.exp(-dt*46)
 const dx=clamp(2.49*target.x/distance,-.9,.9)
 const dy=clamp(2.48*target.y/distance,-.78,.78)
 eyes.z=mix(eyes.z,dx,s*fix)
 eyes.w=mix(eyes.w,dy,s*fix)
 vision.y=mix(vision.y,Math.min(.00133,.013*u.features.value.x/distance),s)
}
// A point behind the crown captures angular as well as linear motion.
const crown=V(),speed=V()
export function followHair(e,dt){
 const f=e.face,u=e.material.uniforms,lag=u.lag.value
 const matrix=e.parts.head.matrixWorld
 crown.set(0,.15,-.065).applyMatrix4(matrix)
 if(dt<=0||f.fresh||crown.distanceToSquared(f.anchor)>.64){
  f.velocity.set(0,0,0);lag.set(0,0,0);f.swing.set(0,0,0)
 }else{
  speed.subVectors(crown,f.anchor).divideScalar(dt).clampLength(0,7)
  f.swing.addScaledVector(f.velocity,.38).addScaledVector(speed,-.38).clampLength(0,2.7)
  f.velocity.copy(speed)
  const omega=e.identity===2?21:32
  const steps=Math.ceil(dt*120),h=dt/steps
  for(let i=0;i<steps;i++){
   f.swing.addScaledVector(lag,-h*omega*omega).multiplyScalar(Math.exp(-h*omega*1.14))
   lag.addScaledVector(f.swing,h).clampLength(0,.061)
  }
 }
 stepFibres(e,dt)
 f.fresh=false;f.anchor.copy(crown)
}
