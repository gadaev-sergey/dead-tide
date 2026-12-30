import * as T from 'three'
import {MELEE} from './melee.js'
import {V,group,clamp,smooth,mix} from './render.js'
import {expose,batch} from './prop-render.js'
import {glove} from './glove.js'
import {gloveMaterial} from './glove-material.js'
import {sleeves} from './sleeves.js'
import {braceWeapon} from './surge.js'

function gloves(scene,body,U,slot){
 // Wrap each finger around the 37 mm taped section. The web and thumb
 // stay on the near side of the grip when the wrist rolls through contact.
 const digits=[
  [[40,39,-13],[11,39,-40],[-24,37,-29],[-32,36,1]],
  [[41,14,-14],[10,14,-41],[-25,12,-29],[-32,11,5]],
  [[40,-11,-13],[10,-12,-39],[-25,-13,-27],[-31,-14,4]],
  [[38,-34,-10],[11,-36,-35],[-20,-37,-27],[-31,-37,-1]],
  [[6,6,56],[-22,31,42],[-36,47,15],[-47,25,-16]]
 ]
 const right=glove(body,U,{side:1,size:.91,digits,wrist:[18,-35,76],bow:[17,0,9],thumb:[-.8,.57,.45]})
 const guard=group(scene)
 const fingers=[38,13,-12,-35].map((y,i)=>{
  const d=[0,5,0,-13][i]
  return [[-10,y,-68],[23+d,y+5,-95],[54+d,y+3,-93+i*4],[67+d,y-2,-72+i*6]]
 })
 fingers.push([[19,17,-4],[42,35,-19],[57,46,-45],[62,47,-69]])
 const fist=fingers.map(([k],i)=>i===4?[k,[34,38,-21],[56,29,-43],[60,13,-69]]:
  [k,[19,k[1],-87],[48,k[1],-70],[42,k[1],-40]])
 const left=glove(guard,U,{side:-1,size:.91,digits:fingers,wrist:[0,-18,18],bow:[-11,4,0],
  thumb:[.31,.86,.27]},[fist])
 const arms=sleeves(scene,body,gloveMaterial(U),slot)
 return (p,time,side,swing,bob)=>{
  guard.position.set(-(.194+.052*swing)*side,-.242-.077*swing-.04*p.run+bob,-.451+.034*swing)
  guard.rotation.set(.29+.29*swing,.24-.3*swing,-.73+.24*swing,'YXZ')
  left.weights[0]=.28+.72*swing
  arms([left.wrist(p),right.wrist()],time)
 }
}

export function meleeView(U,environment,slot,{root},grip,scale,pose){
 const {interval,contact}=MELEE[slot]
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.012,3)
 const body=group(scene),mount=group(body)
 root.updateMatrixWorld(true)
 batch(root)
 root.position.x=-grip
 root.traverse(o=>{
  if(o.isMesh)o.material.onBeforeCompile=shader=>expose(shader,U,scale)
 })
 mount.add(root);mount.scale.setScalar(scale)
 const hands=gloves(scene,body,U,slot)
 const sky=new T.HemisphereLight(0xb9d8ff,0xa26b4a,.76)
 const moon=new T.DirectionalLight(0xb2d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 const deck=new T.DirectionalLight(0xffad6a,1.73)
 deck.position.set(3.1,1.3,-1.2)
 scene.add(sky,moon,deck)
 scene.environment=environment
 const bounce=V()
 let dx=0,dy=0
 function update(dt,time,p,fall,place){
  const age=p.meleeAge,after=age-contact
  const settle=smooth((after-.18)/(interval-contact-.18))
  const swing=smooth(age/(contact-.13))*(1-settle)
  // Pull the elbow back before accelerating. Continue past the sightline
  // on a miss. On contact, brake at the target, then let the wrist rebound.
  const strike=age<contact?smooth((age-contact+.145)/.145*.76)/smooth(.76):1
  const wind=swing*(1-strike),reach=swing*strike
  const miss=p.meleeHit?0:smooth(after/.127)*reach
  const stop=p.meleeHit?smooth(after/.037)*reach:0
  const rebound=p.meleeHit?smooth((after-.031)/.134)*reach:0
  const jitter=stop*Math.sin(91*after)*Math.exp(-14*after)
  const drag=smooth((after-.10)/.27)*(1-smooth((age-interval+.2)/.2))
  const side=Math.min(1,camera.aspect/.94),free=1-swing
  const ads=free*p.ads,run=free*p.run,step=Math.sin(p.step)*p.walk
  dx=mix(dx,clamp(p.lookX,-.12,.12),1-Math.exp(-dt*12))
  dy=mix(dy,clamp(p.lookY,-.12,.12),1-Math.exp(-dt*12))
  const bob=.008*Math.sin(2*p.step)*p.walk+.0026*Math.sin(time*2.7)+dy*.13+.003*p.vy-.27*p.landing
  pose(body,mount,{step,dx,wind,reach,miss,stop,rebound,ads,side,bob,free,drag,run,jitter})
  if(place)place(body,swing)
  else{
   braceWeapon(body,fall)
   hands(p,time,side,swing,bob)
  }
  bounce.setScalar(0)
  for(let i=0;i<U.lamps.value.length;i++){
   const weight=16/(U.lamps.value[i].distanceToSquared(U.eye.value)+9)-.078
   if(weight>0)bounce.addScaledVector(U.tint.value[i],weight)
  }
  sky.color.setRGB(.42+bounce.x,.59+bounce.y,.84+bounce.z)
  deck.intensity=1.36+.84*bounce.x
  moon.intensity=2.2+U.flash.value*3.1
  scene.environmentIntensity=.87+.28*U.flash.value
 }
 return {scene,camera,body,update,reset(){dx=dy=0}}
}
