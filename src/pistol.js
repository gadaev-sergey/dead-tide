import * as T from 'three'
import {pistol as rif} from '../reference/pistol/prop.js'
import {sample,recoil,ejection,split,slideAt,ramp,arc,seatTime} from '../reference/pistol/motion.js'
import {P12,P12_CAP} from './p12-cycle.js'
import {magazineTime} from './magazine-cycle.js'
import {pistolHands} from './grips.js'
import {viewFX,flight} from './viewfx.js'
import {expose} from './prop-render.js'
import {braceWeapon} from './surge.js'
import {V,PI,group,clamp,mix,surface} from './render.js'

const scale=.038
export function pistol(U,environment){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.012,3)
 const body=group(scene),mount=group(body)
 const model=rif({studioFX:false}),{root,cases}=model
 root.traverse(o=>{
  if(o.material?.isMeshStandardMaterial)o.material.onBeforeCompile=shader=>expose(shader,U,scale)
 })
 // A third shell covers the overlap when the next shot arrives just
 // before the first case clears the view. Shared buffers, independent pose.
 cases.push(cases[0].clone())
 const brass=flight(scene,root,cases,scale,(age,seq)=>ejection(age,seq%2),split)
 mount.add(root);mount.rotation.y=-PI/2;mount.scale.setScalar(scale)
 const axis=group(root)
 axis.rotation.y=PI/2;axis.scale.setScalar(1/scale)
 const hold=pistolHands(axis,model,U,scale)
 const fx=viewFX(scene,axis,surface(U,'weapon'),-5.322*scale,P12)
 // Align the actual sight marks with the ray from the screen centre.
 const front=root.getObjectByName('p12-front').getWorldPosition(V())
 const rear=root.getObjectByName('p12-rear').getWorldPosition(V())
 const pitch=Math.atan2(rear.y-front.y,rear.z-front.z)
 const height=front.y*Math.cos(pitch)-front.z*Math.sin(pitch)
 const sky=new T.HemisphereLight(0xb9d8ff,0xa26b4a,.76)
 const moon=new T.DirectionalLight(0xb2d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 const deck=new T.DirectionalLight(0xffad6a,1.73)
 deck.position.set(3.1,1.3,-1.2)
 const flash=new T.PointLight(0xff9137,0,1.03,1.5)
 flash.position.set(-.017,.041,-5.7*scale);axis.add(flash)
 scene.add(sky,moon,deck)
 scene.environment=environment
 const bounce=V(),delta=V()
 function light(){
  bounce.setScalar(0)
  for(let i=0;i<U.lamps.value.length;i++){
   delta.subVectors(U.lamps.value[i],U.eye.value)
   const strength=16/(delta.lengthSq()+9)-.078
   if(strength>0)bounce.addScaledVector(U.tint.value[i],strength)
  }
  sky.color.setRGB(.42+bounce.x,.59+bounce.y,.84+bounce.z)
  deck.intensity=1.28+.78*bounce.x
  flash.intensity=U.bang.value*.57
  moon.intensity=2.15+U.flash.value*3.1
  scene.environmentIntensity=.87+.28*U.flash.value
 }
 let fired=false,age=10,dx=0,dy=0
 function update(dt,time,p,fall,place){
  for(const c of brass.pool)c.age+=dt
  age+=dt
  if(fired){brass.emit();age=0}
  const when=magazineTime(p),loading=when!=null
  const s=loading?sample('reload',when):sample('shot',.15+age)
  const {tilt,tap}=s,ads=p.ads*(1-tilt),free=1-ads
  s.remaining=loading&&when<seatTime?Math.min(P12_CAP,p.reserve[P12]+p.ammo):p.ammo
  if(loading){
   s.previous=p.magStart
   if(p.magStart){
    // Leave the slide closed on a tactical reload.
    s.slide=s.catchDown=0
    s.chambered=true
   }
  }else{
   // Use actual discharge times, even for irregularly spaced taps.
   s.kick=0
   for(const c of brass.pool)if(c.age<.36)s.kick+=recoil(c.age)
   s.kick*=1-.53*ads
   s.slide=p.ammo?slideAt(age):Math.max(slideAt(age),ramp(age,0,.042))
  }
  model.pose(s)
  const step=Math.sin(p.step)*p.walk
  dx=mix(dx,clamp(p.lookX,-.12,.12),1-Math.exp(-dt*12))
  dy=mix(dy,clamp(p.lookY,-.12,.12),1-Math.exp(-dt*12))
  const bob=.003*p.vy-.27*p.landing+.008*Math.sin(p.step*2)*p.walk+.0026*Math.sin(time*2.7)+dy*.13
  const side=Math.min(1,camera.aspect/.94),run=p.run*free
  const lift=loading?arc(when,.056,.495,1.228,1.727):0
  body.position.set(mix((.148+.01*step+dx*.145+.0022*Math.sin(time*1.35))*free,.094+.034*lift,tilt)*side,
   mix(-.099*free-height*ads+bob*free-.065*run+.009*s.kick,.053+.052*lift+bob*.3+.012*tap,tilt),
   mix(-.625+.163*ads+.027*run+.029*s.kick,-.579-.072*lift,tilt)-.071*(1-side))
  body.rotation.set(mix(.023*free+pitch*ads-.312*run,.129+.042*lift,tilt),
   mix(.228*free+.297*run+.013*step*free,.784+.142*lift,tilt),
   mix(-.092*free-.23*run+.018*step*free-.026*s.kick,-.479-.152*lift-.028*tap,tilt),'YXZ')
  if(place)place(body,tilt)
  else braceWeapon(body,fall)
  const wrists=hold(s,loading?when:-1,p)
  brass.move()
  if(fired){fx.flash();fired=false}
  fx.update(dt,age,place?null:wrists)
  light()
 }
 return {scene,camera,body,fx,brass,update,fire(){fired=true},
  reset(){fired=false;age=10;dx=dy=0;brass.reset();fx.reset()}}
}
