import * as T from 'three'
import {shotgun} from '../reference/shotgun/prop.js'
import {sample} from '../reference/shotgun/motion.js'
import {batch,expose} from './prop-render.js'
import {V,PI,Batch,group,clamp,smooth,mix,surface} from './render.js'
import {p6Pose,P6,P6_RATE} from './p6-cycle.js'
import {viewFX} from './viewfx.js'
import {braceWeapon} from './surge.js'
import {grips} from './p6-hands.js'

const scale=.058
// Reduce the resolution of the original carved surfaces for the pickup.
// The deck, shadow and reflection passes each see just one indexed mesh.
function pickup(model,U){
 const b=new Batch(true),m=model.materials
 model.root.traverseVisible(o=>{
  if(!o.isMesh)return
  const geo=o.geometry,mat=o.material
  geo.computeBoundingBox()
  const size=geo.boundingBox.getSize(V())
  if(size.length()<.22||geo.type==='TorusGeometry'||geo.type==='TubeGeometry')return
  let g
  if(geo.userData.columns){
   const stride=geo.userData.columns+1,rows=geo.attributes.position.count/stride-1
   const positions=[],indices=[],cols=16,steps=Math.min(88,Math.ceil(rows/2))
   for(let i=0;i<=steps;i++)for(let j=0;j<=cols;j++){
    const idx=Math.round(i*rows/steps)*stride+Math.round(j*(stride-1)/cols)
    positions.push(...V().fromBufferAttribute(geo.attributes.position,idx))
    const n=i*(cols+1)+j
    if(i&&j)indices.push(n-cols-2,n-cols-1,n-1,n-cols-1,n,n-1)
   }
   g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   g.setIndex(indices);g.computeVertexNormals()
  }else if(geo.type==='CylinderGeometry'){
   const {radiusTop,radiusBottom,height,openEnded}=geo.parameters
   g=new T.CylinderGeometry(radiusTop,radiusBottom,height,12,1,openEnded)
  }else g=geo.clone()
  const color=mat===m.walnut?0x9c4a24:mat===m.check?0x52281c:mat===m.signal?-0xff531e:mat.color.getHex()
  b.add(g.applyMatrix4(o.matrixWorld),color,0,0,0)
 })
 const display=b.finish(new T.Group(),surface(U))
 display.geometry.translate(1.15,.84,0).scale(scale,scale,scale)
 return display
}

export function shkval(U,environment){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.012,3)
 const body=group(scene),mount=group(body)
 const model=shotgun({studioFX:false}),{root,fore,bolt,trigger,gate,round,spent}=model
 root.updateMatrixWorld(true)
 const display=pickup(model,U)
 const moving=[fore,bolt,trigger,gate,round,spent]
 batch(root,moving)
 for(const part of moving)batch(part)
 root.traverse(o=>{
  if(o.material?.isMeshStandardMaterial)o.material.onBeforeCompile=shader=>expose(shader,U,scale)
 })
 mount.rotation.y=-PI/2;mount.scale.setScalar(scale)
 mount.add(root)
 // An unscaled, forward-facing coordinate frame for the gloves and sleeves.
 const hands=group(root)
 hands.rotation.y=PI/2;hands.scale.setScalar(1/scale)
 const hold=grips(hands,model,U,scale)
 const axis=group(hands,0,.24*scale,0)
 const fx=viewFX(scene,axis,surface(U,'weapon'),-11.86*scale,P6)
 const sky=new T.HemisphereLight(0xb9d8ff,0xa26b4a,.76)
 const moon=new T.DirectionalLight(0xb2d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 const deck=new T.DirectionalLight(0xffad6a,1.73)
 deck.position.set(3.1,1.3,-1.2)
 const flash=new T.PointLight(0xff9137,0,1.34,1.5)
 flash.position.set(-.04,.035,-11.91*scale);axis.add(flash)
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
  deck.intensity=1.36+.84*bounce.x
  flash.intensity=U.bang.value*1.35
  moon.intensity=2.2+U.flash.value*3.1
  scene.environmentIntensity=.87+.28*U.flash.value
 }
 let fired=false,dx=0,dy=0
 function update(dt,time,p,fall,place){
  const load=p6Pose(p),{age,tilt,u,i,feeding}=load
  const s=sample('shot',.2+age*P6_RATE)
  if(tilt){
   s.clip='reload';s.u=u;s.i=i
  }
  // The arms carry the prop during loading. Preserve the reference travel
  // and socket alignment in local space, with the recoil pivot at the stock.
  const ads=p.ads*(1-tilt),free=1-ads
  s.kick*=1.24-.48*ads
  model.pose(s)
  const {pump,kick}=s
  const step=Math.sin(p.step)*p.walk
  dx=mix(dx,clamp(p.lookX,-.12,.12),1-Math.exp(-dt*12))
  dy=mix(dy,clamp(p.lookY,-.12,.12),1-Math.exp(-dt*12))
  const bob=.008*Math.sin(2*p.step)*p.walk+.0026*Math.sin(time*2.7)+dy*.13+.003*p.vy-.27*p.landing
  const lift=feeding?Math.sin(PI*smooth((u-.35)/.48)):0
  const side=Math.min(1,camera.aspect/.96)
  body.position.set(mix((.164+.01*step+dx*.145+.0022*Math.sin(time*1.35))*free,.066,tilt)*side,
   mix(-.133+.078*ads+free*(bob-.068*p.run)-.017*pump+.011*kick,-.071+bob*.3+.007*lift,tilt),
   mix(-.477+.066*ads+.018*p.run+.038*kick+.022*pump,-.594+.012*lift,tilt)-.04*(1-side))
  body.rotation.set(mix(.071*free-.304*p.run-.039*pump,.139+.016*lift,tilt),
   mix(.206*free+.297*p.run+.01*step,.87-.048*lift,tilt),
   mix(-.136*free-.23*p.run+.019*step+.268*pump-.049*kick,-1.26-.059*lift,tilt),'YXZ')
  if(place)place(body,tilt)
  else braceWeapon(body,fall)
  root.updateWorldMatrix(true,false)
  bolt.userData.cut.setComponents(-1,0,0,.32).applyMatrix4(root.matrixWorld)
  const wrists=hold(load,s,p)
  if(fired){fx.flash();fired=false}
  fx.update(dt,age,place?null:wrists)
  light()
 }
 return {scene,camera,body,fx,update,pickup:display,fire(){fired=true},
  reset(){fired=false;dx=dy=0;fx.reset()}}
}
