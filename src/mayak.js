import * as T from 'three'
import {batch,expose} from './prop-render.js'
import {revolver} from '../reference/revolver/prop.js'
import {studioMap} from '../reference/revolver/studio.js'
import {discharge,impact,shotDuration} from '../reference/revolver/motion.js'
import {V,PI,group,clamp,smooth,mix,surface} from './render.js'
import {braceWeapon} from './surge.js'
import {gloves} from './r6-hands.js'
import {viewFX} from './viewfx.js'
import {reloadPose,WIND} from './r6-cycle.js'

const size=.052
export function mayak(U,renderer){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.012,3)
 const body=group(scene),mount=group(body)
 const model=revolver({studioFlash:false})
 const {root,drum,hammer,trigger,carrier,rounds}=model
 root.updateMatrixWorld(true)
 batch(root.getObjectByName('Рама'),[hammer,trigger])
 batch(drum,rounds)
 batch(hammer);batch(trigger)
 const tips=rounds.map(o=>o.children.at(-1))
 const hands=gloves(model,U,size)
 root.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial)o.material.onBeforeCompile=shader=>expose(shader,U)})
 mount.add(root)
 mount.rotation.y=-PI/2;mount.scale.setScalar(size)
 const axis=group(root,0,.597,0)
 axis.rotation.y=PI/2;axis.scale.setScalar(1/size)
 const fx=viewFX(scene,axis,surface(U,'weapon'),-6.26*size,3)
 const fill=new T.HemisphereLight(0xbcdcff,0x76513f,.64)
 const moon=new T.DirectionalLight(0xa6d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 const deck=new T.DirectionalLight(0xff9f58,1.57)
 deck.position.set(3.1,1.3,-1.2)
 const flash=new T.PointLight(0xff923d,0,1.1,1.55)
 flash.position.z=-.348;axis.add(flash)
 scene.add(fill,moon,deck)
 const bounce=V(),delta=V()
 function spill(){
  bounce.set(0,0,0)
  for(let i=0;i<U.lamps.value.length;i++){
   delta.subVectors(U.lamps.value[i],U.eye.value)
   const strength=16/(delta.lengthSq()+9)-.078
   if(strength>0)bounce.addScaledVector(U.tint.value[i],strength)
  }
  fill.color.setRGB(.43+bounce.x,.59+bounce.y,.85+bounce.z)
  deck.intensity=1.24+.82*bounce.x
 }
 const clear=renderer.autoClear
 renderer.autoClear=true
 try{scene.environment=studioMap(renderer)}finally{renderer.autoClear=clear}
 scene.environmentIntensity=.84
 let age=9,fired=false,dx=0,dy=0

 function update(dt,time,p,fall,place){
  const load=reloadPose(p)
  const {tilt,open,count,u,eject}=load
  if(!fired)age+=dt
  const shot=discharge(p.wind?impact*(1-p.wind/WIND):Math.min(shotDuration,impact+age*3.55))
  // Index to the next empty socket on the pull. Upon impact the new count
  // describes the same angle and the spent brass stays in the drum.
  shot.spin=p.wind?-shot.spin:0
  model.pose(open,count,u,shot)
  // Bring each fresh round up from below the viewport with the glove.
  if(u>0&&u<.21&&count<6){
   const drop=1.90*(1-smooth(u/.21)),a=drum.rotation.x
   rounds[count].position.y-=drop*Math.cos(a)
   rounds[count].position.z+=drop*Math.sin(a)
  }
  for(let i=0;i<6;i++){
   const round=rounds[i],spent=i>=count&&!(i===count&&u>0)
   tips[i].visible=!spent
   if(!spent)continue
   const e=clamp((eject-.018*i)/.89)
   round.visible=e<1
   if(!round.visible)continue
   round.position.x+=1.36*smooth(e/.41)+Math.max(0,e-.37)*3.9
   if(e>.41){
    const air=(e-.41)/.59
    const a=drum.rotation.x
    const dy=-6.93*air*air+.23*air,dz=air*(.84+i*.27)
    round.position.y+=dy*Math.cos(a)+dz*Math.sin(a)
    round.position.z+=dz*Math.cos(a)-dy*Math.sin(a)
    round.rotation.z+=air*(1.55+i*.68)
   }
  }
  const ads=p.ads,free=1-ads,swing=Math.sin(p.step)*p.walk,step=Math.sin(2*p.step)*p.walk
  dx=mix(dx,clamp(p.lookX,-.12,.12),1-Math.exp(-dt*12))
  dy=mix(dy,clamp(p.lookY,-.12,.12),1-Math.exp(-dt*12))
  const bob=.008*step+.0026*Math.sin(time*2.7)+dy*.13+.003*p.vy-.27*p.landing
  const press=u>0?Math.sin(PI*smooth((u-.56)/.27)):0
  const tiltBack=Math.sin(PI*eject)
  const side=Math.min(1,camera.aspect/.94)
  body.position.set(mix((.151+.009*swing+dx*.145+.0022*Math.sin(time*1.35))*free,.083,tilt)*side,
   mix(-.091+.0025*ads+free*bob-.05*p.run,-.041+bob*.29-.004*press,tilt),
   -.642+.162*ads+.048*p.run-.047*tilt+.007*press-.02*(1-side))
  body.rotation.set(.006*free+.031*ads-.37*p.run+.079*tilt+.175*tiltBack+.026*press,
   .257*free+.295*p.run+.54*tilt+.008*swing,
   -.104*free-.27*p.run-.14*tilt+.019*swing-.041*press,'YXZ')
  if(place)place(body,tilt)
  else braceWeapon(body,fall)
  const wrists=hands(load,p,shot.pull,shot.kick)
  if(fired){fx.flash();fired=false}
  fx.update(dt,age,place?null:wrists)
  flash.intensity=U.bang.value*.43
  spill()
  moon.intensity=2.1+U.flash.value*2.9
  scene.environmentIntensity=.84+.23*U.flash.value
 }
 return {scene,camera,body,fx,update,fire(){age=0;fired=true},
  reset(){age=9;fired=false;dx=dy=0;fx.reset()}}
}
