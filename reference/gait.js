// A separate animation study. The curves are in metres, seconds and radians.
// Coordinates are those of the production skeleton (+Z is the direction of travel).
import {Euler,Quaternion} from 'three'
import {V,PI,TAU,smooth,clamp,mix} from '../src/render.js'
import {solve} from '../src/stride.js'
import {express,fixate,followHair} from '../src/expression.js'
import {fingers,contactFingers} from '../src/hands.js'

export const duration=4.8,strideLength=1.32,period=duration/4
const fract=x=>x-Math.floor(x)
const S=Math.sin,C=Math.cos
const curve=(x,knots)=>{
 let i=0
 while(i<knots.length-2&&knots[i+1][0]<x)i++
 const [a,y,m=0]=knots[i],[b,z,n=0]=knots[i+1],d=b-a,t=clamp((x-a)/d)
 return mix(y,z,smooth(t))+d*t*(1-t)*((1-t)*m-t*n)
}
// Periodic Hermite curves. The asymmetric down and passing poses carry
// weight for longer on the sound leg. The short second step almost buckles.
const height=[[0,.845,-.42],[.091,.81],[.26,.88],[.36,.867,-.184],[.48,.84,-.16],
 [.548,.824,-.405],[.66,.774],[.743,.812,.602],[.871,.876],[.938,.866,-.18],[1,.845,-.42]]
const sway=[[0,.004,-.44],[.195,-.06],[.32,-.054,.16],[.49,-.015,.34],[.625,.039,.34],[.737,.056],[.91,.039,-.24],[1,.004,-.44]]
const pitch=[[0,.287,.45],[.143,.357],[.31,.27,-.32],[.47,.226],[.568,.252,.35],
 [.69,.417],[.78,.372,-.82],[.924,.267],[1,.287,.45]]
const shoulder=[[0,.19,.63],[.078,.221],[.265,.08,-1.52],[.448,-.202,-.79],
 [.562,-.248],[.72,-.081,1.48],[.854,.082,.92],[1,.19,.63]]
const momentum=[[0,0,1.47],[.16,.241,1.36],[.36,.458,.96],[.48,.575,1.12],
 [.57,.694,1.58],[.705,.916,1.49],[.84,1.114,1.29],[1,1.32,1.47]]
// Blend the two impact poses over a short window so the pelvis
// follows an arc through loading response, without a sudden velocity change.
function softened(u,keys,span){
 let total=0,sum=0
 for(let i=-6;i<=6;i++){
  const w=Math.exp(-.125*i*i)
  total+=w;sum+=w*curve(fract(u+span*i*.5),keys)
 }
 return sum/total
}
const normalSwing=[[0,0],[.15,.048,.73],[.4,.375,1.88],[.67,.837,1.17],[.91,.994,.14],[1,1]]
const dragSwing=[[0,0],[.18,.065,.69],[.37,.257,1.39],[.66,.743,1.48],[.889,.965,.57],[1,1]]
const heel=[[0,-.196],[.093,0],[.442,0],[.542,.178,3.54],[.646,.645,3.1],
 [.729,.747],[.815,.489,-5],[.946,-.134,-2.14],[1,-.196]]
const scuff=[[0,-.054],[.063,0],[.341,0],[.471,.258,3.54],[.572,.486],[.718,.26,-1.8],
 [.88,.015,-.88],[.964,-.061],[1,-.054]]
const liftA=[[0,0],[.19,.043,.15],[.39,.061],[.62,.044,-.1],[.856,.026,-.175],[1,0]]
const liftB=[[0,0],[.126,.005],[.26,.002],[.38,.004,.046],[.675,.044],[.865,.021,-.207],[1,0]]
const squash=(x,t,w)=>Math.exp(-(((((x-t+.5)%1+1)%1-.5)/w)**2))
const at=(x,t,w)=>Math.exp(-(((x-t)/w)**2))
const wrap=(t,centre,width)=>squash(t/4,centre/4,width/4)
const pulse=(x,a,b,c,d)=>smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)))
const arch=new Euler(),body=new Quaternion(),tmp=new Quaternion(),end=new Quaternion()
const terrain=V(),knee=V(),delta=V()
// A hesitant beat before the turn, then a short acceleration into
// the reach. The same clock drives root travel, joints, splashes and sound.
const beat=[[0,0,.987],[.6,.588,.946],[1.24,1.161,.894],[1.68,1.598,1.056],
 [2.28,2.211,1.046],[2.98,2.998,1.093],[3.57,3.586,.908],[4,4,.987]]
export const phaseAt=t=>4*Math.floor(t/duration)+curve(fract(t/duration)*4,beat)
export function timeAt(phase){
 const index=Math.floor(phase/4)
 let lo=duration*index,hi=lo+duration
 for(let i=0;i<32;i++){
  const t=(lo+hi)*.5
  if(phaseAt(t)<phase)lo=t
  else hi=t
 }
 return (lo+hi)*.5
}
const scuffs=[-.016,-.024,.028,.008]
const rollOff=[.85,1.09,.98,.78]
const mod4=i=>(4+i%4)%4
export function path(t){
 const phase=phaseAt(t),step=Math.floor(phase),u=fract(phase)
 // A small loss and recovery of momentum accompanies the flinch. The
 // soles still land at the very same world positions on every pass.
 return step*strideLength+curve(u,momentum)-.039*wrap(phase,1.32,.16)+.049*wrap(phase,2.77,.25)
}
export function boot(t,s){
 const hurt=s===1,cycle=phaseAt(t)-(hurt?.57:0),index=Math.floor(cycle),u=fract(cycle)
 const stance=hurt?.486:.646,w=clamp((u-stance)/(1-stance))
 const progress=curve(w,hurt?dragSwing:normalSwing)
 const yaw=s*(hurt?.227:.073)+s*(hurt?.126:.066)*S(PI*w)**2
 const roll=curve(u,hurt?scuff:heel)
 const travel=hurt?mix(scuffs[mod4(index)],scuffs[mod4(index+1)],progress):0
 const z=index*strideLength+(hurt?.93:.346)+progress*strideLength+travel
 const x=s*((hurt?.107:.095)+(hurt?.071:.02)*S(PI*w)**2)
 // Piecewise rounded sole rotating about its actual loaded tread. The
 // instantaneous pivot moves to the last lug as the heel comes up.
 const r=C(roll),k=S(roll),pivot=roll<0?-.064:.168
 const dz=pivot*(1-r)+.083*k
 const clearance=curve(w,hurt?liftB:liftA)*(hurt?rollOff[mod4(index)]:1+.079*S(index*PI*.5))
 const y=Math.max(.0835*r+k*pivot,.0755*r+.183*k)
 const ankle=V(x+dz*S(yaw),y+clearance,z+dz*C(yaw))
 return {s,u,x,z,ankle,roll,yaw,clearance,w}
}

const support=[-1,1]
export function perform(e,t,dt){
 const f=e.parts,phase=phaseAt(t),u=fract(phase),q=fract(phase/4)*4
 const inhale=S(q*PI+.2),scan=pulse(q,.38,.84,1.09,1.24),jolt=wrap(q,1.253,.069)
 const attention=pulse(q,1.083,1.263,3.458,3.96),reach=pulse(q,2.11,2.71,2.827,3.43)
 const fall=squash(u,.679,.094),settle=squash(u,.124,.091)
 const slump=.008*inhale-.013*jolt-.017*reach
 const h=f.hips,spine=f.chest
 e.age=t+12;e.breath=.59;e.leading=-1;e.gait=1;e.attack=0;e.step=phase
 e.root.position.set(.022*S(q*PI),0,path(t))
 e.root.rotation.set(0,0,0);e.shade.visible=false
 h.position.set(curve(u,sway),softened(u,height,.031)+slump,0)
 h.rotation.set(-.024,.103*C((u-.044)*TAU)+.017*inhale,.046*C((u-.165)*TAU)-.014-.04*fall,'YXZ')
 const feet=support.map(s=>boot(t,s))
 // Constrain the pelvis to the intersection of both reachable spheres
 // before solving the two leg hinges. Never stretch or slide a planted foot.
 for(const a of feet){
  const hip=terrain.copy(f['leg'+a.s].position).applyQuaternion(h.quaternion)
  delta.copy(a.ankle).sub(e.root.position).sub(hip)
  const length=Math.sqrt(Math.max(.01,.857**2-(delta.x-h.position.x)**2-delta.z**2))
  const ceiling=delta.y+length
  const soft=Math.max(0,.042-Math.abs(ceiling-h.position.y))
  h.position.y=Math.min(h.position.y,ceiling)-soft*soft/.168
 }
 body.copy(h.quaternion).invert()
 for(const a of feet){
  const s=a.s,thigh=f['leg'+s],calf=f['calf'+s],foot=f['foot'+s]
  delta.copy(a.ankle).sub(e.root.position).sub(h.position).applyQuaternion(body).sub(thigh.position)
  knee.set(s*(s>0?.236+.2*S(a.w*PI):.141),0,1).applyQuaternion(body)
  solve(thigh,calf,delta,knee,.433,.429,1)
  end.setFromEuler(arch.set(a.roll,a.yaw,0,'YXZ'))
  foot.quaternion.copy(h.quaternion).multiply(thigh.quaternion).multiply(calf.quaternion).invert().multiply(end)
 }
 const lean=softened(u,pitch,.024)+.026*inhale+.064*jolt-.061*attention+.072*reach
 const bank=.089*C((u-.205)*TAU)-.063-.076*fall+.058*jolt
 const twist=-.83*curve(u,shoulder)+.075*scan+.117*reach-.071*jolt
 tmp.setFromEuler(arch.set(lean,twist,bank,'YXZ'))
 spine.quaternion.copy(body).multiply(tmp)
 body.copy(tmp).invert()
 // Eyes acquire the target before the clavicles turn. The head resists
 // the sternum's drop, then catches up and settles with a second smaller nod.
 const gaze=.075+.118*(1-attention)+.067*scan-.111*jolt+.075*wrap(q,1.327,.055)
   +.121*squash(u,.746,.093)+.052*squash(u,.191,.088)+.028*inhale-.052*reach
 const yaw=.076*S((u-.14)*TAU)+.38*scan-.176*jolt-.067*attention+.084*S(q*PI*1.5)
 const tilt=-.153+.068*C((u-.315)*TAU)+.068*inhale+.176*jolt+.12*attention
 f.head.quaternion.copy(body).multiply(end.setFromEuler(arch.set(gaze,yaw,tilt,'YXZ')))
 for(const s of support){
  const arm=f['arm'+s],fore=f['elbow'+s],palm=f['hand'+s],loose=s>0
  const pendulum=C(TAU*(u-.063)),lag=C(TAU*(u-.145)),weight=C(TAU*(u-.224))
  const sag=squash(u,.797,.093),jerk=wrap(q,1.318,.084)
  const raise=loose?0:reach
  arm.position.y=.487+(loose?-.016:.018)-.022*sag+.021*raise+.009*jerk
  arm.position.z=.006+.036*raise+.012*jerk
  // The dropped shoulder swings past the hip. The opposite hand reaches
  // in short impulses and the fingers continue to curl after the wrist stops.
  const swing=loose?-.023-(.313+.081*inhale)*pendulum+.039*inhale+.13*sag-.077*jerk:
   -.517+(.171+.056*inhale)*pendulum-.059*inhale-.617*raise-.24*jerk+.085*sag
  const flex=loose?.263+.115*lag+.139*settle+.089*jolt:
   .548+.16*lag+.083*fall-.271*raise+.106*jerk
  const abduction=loose?.156+.074*lag+.108*sag:.246+.083*lag+.146*jerk-.024*raise
  const turn=loose?-.014+.117*lag:-.074+.128*lag+.218*raise
  arm.quaternion.copy(body).multiply(end.setFromEuler(arch.set(swing,turn,s*abduction,'YXZ')))
  fore.rotation.set(-flex,-.061*s,.024*s)
  const bend=loose?.17+.174*weight+.136*sag:.345+.159*weight-.272*raise+.27*jerk
  palm.rotation.set(bend,-s*(loose?1.56-.165*weight:1.885+.15*weight+.413*raise),s*(.106+.103*lag),'YXZ')
  const g=e.grasp[+(s>0)]
  g.hold=loose?.353+.091*weight+.175*sag+.126*jerk:
   .307+.082*lag+.247*jerk-.191*raise+.643*wrap(q,2.967,.156)
  g.fan=clamp(.17+.086*weight+.49*raise+.22*jerk)
 }
 express(e,dt,{wind:.32,contact:.48,recover:1.04})
 const U=e.material.uniforms
 U.mimic.value.set(.31+.18*attention+.14*fall,.215+.14*attention+.381*reach+.093*inhale,0,0)
 U.lips.value.x=.195+.195*inhale
 const jaw=.109+.039*inhale+.027*settle+.061*squash(u,.724,.089)+.091*reach
 f.jaw.rotation.set(jaw,.015*S(q*PI),-.04)
 U.vision.value.w=jaw;U.mouthPose.value.w=jaw
 e.root.updateMatrixWorld(true)
 fixate(e,dt)
 followHair(e,dt)
 fingers(e,dt)
 for(const g of e.grasp)contactFingers(e,g,[],false)
 return feet
}
