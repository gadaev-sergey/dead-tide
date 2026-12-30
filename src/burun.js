import * as T from 'three'
import {rifle} from '../reference/rifle/prop.js'
import {sample,recoil,ejection,slide,seatTime} from '../reference/rifle/motion.js'
import {burunHands} from './a30-hands.js'
import {A30,A30_CAP} from './a30-cycle.js'
import {expose} from './prop-render.js'
import {V,PI,Batch,group,clamp,smooth,mix,surface} from './render.js'
import {magazineTime} from './magazine-cycle.js'
import {viewFX,flight} from './viewfx.js'
import {braceWeapon} from './surge.js'

const scale=.054
// Collapse sub-pixel features on the rotating pickup. The visible envelope
// and colours come from the assembled reference, including its stock cutout.
function pickup(root,U){
 root.updateMatrixWorld(true)
 const batch=new Batch(true),pt=V()
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.castShadow)return
  const p=o.geometry.attributes.position,f=o.geometry.index
  const vertices=[],ids=[],map=new Map(),table=new Uint32Array(p.count)
  for(let i=0;i<p.count;i++){
   pt.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
   const id=(Math.round(pt.x*10)*512+Math.round(pt.y*10))*512+Math.round(pt.z*10)
   if(!map.has(id)){map.set(id,vertices.length/3);vertices.push(pt.x,pt.y,pt.z)}
   table[i]=map.get(id)
  }
  for(let i=0;i<(f?.count??p.count);i+=3){
   const a=table[f?f.getX(i):i],b=table[f?f.getX(i+1):i+1],c=table[f?f.getX(i+2):i+2]
   if(a!==b&&b!==c&&c!==a)ids.push(a,b,c)
  }
  if(!ids.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(ids);g.computeVertexNormals()
  batch.add(g,o.material.color.getHex(),0,0,0)
 })
 const display=batch.finish(new T.Group(),surface(U))
 display.geometry.translate(.9,1,0).scale(scale,scale,scale)
 return display
}

export function burun(U,environment){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.012,3)
 const body=group(scene),mount=group(body)
 const model=rifle({studioFX:false}),{root,cases}=model
 const display=pickup(root,U)
 root.traverse(o=>{
  if(o.material?.isMeshStandardMaterial&&!o.material.isMeshPhysicalMaterial)
   o.material.onBeforeCompile=shader=>expose(shader,U,scale)
 })
 const brass=flight(scene,root,cases,scale,ejection)
 mount.add(root);mount.rotation.y=-PI/2;mount.scale.setScalar(scale)
 const hands=group(root)
 hands.rotation.y=PI/2;hands.scale.setScalar(1/scale)
 const hold=burunHands(hands,model,U,scale)
 const fx=viewFX(scene,hands,surface(U,'weapon'),-10.505*scale,A30)
 const dot=root.getObjectByName('a30-dot')
 const sight=dot.getWorldPosition(V()).y
 const sky=new T.HemisphereLight(0xb9d8ff,0xa26b4a,.76)
 const moon=new T.DirectionalLight(0xb2d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 const deck=new T.DirectionalLight(0xffad6a,1.73)
 deck.position.set(3.1,1.3,-1.2)
 const flash=new T.PointLight(0xff9137,0,1.14,1.5)
 flash.position.set(-.04,.035,-10.65*scale);hands.add(flash)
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
  flash.intensity=U.bang.value*.97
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
  s.remaining=loading&&when<seatTime?Math.min(A30_CAP,p.reserve[A30]+p.ammo):p.ammo
  if(loading){
   s.previous=p.magStart
   if(p.magStart)s.bolt*=smooth(when/.225)
  }else{
   // Superimpose the recoil tails of actual shots. A tap never schedules
   // another round, and the finger holds the trigger through a long burst.
   s.kick=s.rise=s.yaw=0
   for(const {age:a,seq} of brass.pool){
    if(a>.43)continue
    const impulse=recoil(a)
    s.kick+=impulse;s.yaw+=impulse*Math.sin(5.3*seq+1.3)
    s.rise+=.117*smooth(a/.08)*(1-smooth((a-.105)/.325))
   }
   s.kick*=1.08-.62*ads;s.rise*=1-.8*ads;s.yaw*=.77-.54*ads
   s.wind=1-smooth((age-.098)/.067)
   s.bolt=p.ammo?slide(age):Math.max(slide(age),smooth(age/.042))
  }
  model.pose(s)
  const step=Math.sin(p.step)*p.walk
  dx=mix(dx,clamp(p.lookX,-.12,.12),1-Math.exp(-dt*12))
  dy=mix(dy,clamp(p.lookY,-.12,.12),1-Math.exp(-dt*12))
  const bob=.003*p.vy-.27*p.landing+.008*Math.sin(p.step*2)*p.walk+.0026*Math.sin(time*2.7)+dy*.13
  const side=Math.min(1,camera.aspect/.94),run=p.run*free
  const lift=loading?smooth((when-.172)/.45)*(1-smooth((when-1.49)/.552)):0
  body.position.set(mix((.164+.01*step+dx*.145+.0022*Math.sin(time*1.35))*free,.104+.018*lift,tilt)*side,
   mix(-.147*free-sight*ads+bob*free-.07*run+.007*s.kick,.004+.048*lift+bob*.3+.011*tap,tilt),
   mix(-.403+.088*ads+.017*run+.018*s.kick,-.515-.061*lift,tilt)-.058*(1-side))
  body.rotation.set(mix(.053*free-.296*run,.097+.05*lift,tilt),
   mix(.19*free+.297*run+.01*step*free,.812+.05*lift,tilt),
   mix(-.092*free-.23*run+.018*step*free-.026*s.kick,-.637-.198*lift-.028*tap,tilt),'YXZ')
  if(place)place(body,tilt)
  else braceWeapon(body,fall)
  root.updateWorldMatrix(true,false)
  const wrists=hold(s,loading?when:-1,p)
  brass.move()
  if(fired){fx.flash();fired=false}
  fx.update(dt,age,place?null:wrists)
  light()
 }
 return {scene,camera,body,fx,brass,update,pickup:display,fire(){fired=true},
  reset(){fired=false;age=10;dx=dy=0;brass.reset();fx.reset()}}
}
