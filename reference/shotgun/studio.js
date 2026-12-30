import * as T from 'three'
import {studioMap} from '../revolver/studio.js'
import {shotgun} from './prop.js'

const V=(...a)=>new T.Vector3(...a)
export const views={
 beauty:[-6,3.8,10],left:[0,0,1],right:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],
 front:[-1,0,0],rear:[1,0,0],port:[.41,.2,-1],fore:[-.4,-.23,-1],gate:[.24,-1,-.38]
}
export const focus=V(-1.1,-.86,0)
export function studio(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.localClippingEnabled=true
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const model=shotgun(),scene=new T.Scene()
 scene.environment=studioMap(renderer);scene.environmentIntensity=.96
 scene.add(model.root)
 function panel(x,y,z,tint,intensity,shadows){
  const light=new T.DirectionalLight(tint,intensity)
  light.position.set(x,y,z);light.castShadow=!!shadows
  if(shadows){
   light.shadow.mapSize.set(2048,2048)
   Object.assign(light.shadow.camera,{left:-13,right:13,bottom:-13,top:13,near:.1,far:60})
   light.shadow.camera.updateProjectionMatrix();light.shadow.normalBias=.009;light.shadow.bias=-.00015;light.shadow.radius=3
  }
  scene.add(light)
 }
 panel(-6,16,12,0xffeee0,2.77,true);panel(3,10,-10,0xb6d8ff,3.54,true)
 panel(8,-6,4,0xffc393,1.18);panel(-10,-5,-4,0xdbefff,1.02)
 scene.add(new T.HemisphereLight(0xffffff,0x697280,.38))
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,110)
 function frame(W,H,dir='beauty',ratio=.87,opt={}){
  if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false)
  const d=(dir.isVector3?dir.clone():V(...(Array.isArray(dir)?dir:views[dir]))).normalize()
  camera.up.set(0,1,0)
  if(Math.abs(d.y)>.999)camera.up.set(0,0,-Math.sign(d.y))
  camera.position.copy(focus).addScaledVector(d,43)
  camera.lookAt(focus);camera.updateMatrixWorld(true)
  model.root.updateWorldMatrix(true,true)
  model.bolt.userData.cut.setComponents(-1,0,0,.32).applyMatrix4(model.root.matrixWorld)
  const center=V()
  let w
  if(opt.width){
   w=opt.width
   center.copy(opt.center||focus).applyMatrix4(camera.matrixWorldInverse)
  }else{
   const bounds=new T.Box3(),matrix=new T.Matrix4(),point=V()
   model.root.traverseVisible(o=>{
    if(!o.isMesh)return
    matrix.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld)
    const a=o.geometry.attributes.position
    for(let i=0;i<a.count;i++)bounds.expandByPoint(point.fromBufferAttribute(a,i).applyMatrix4(matrix))
   })
   const size=bounds.getSize(point)
   w=opt.scale?W/opt.scale:Math.max(size.x,size.y*W/H)/ratio
   bounds.getCenter(center)
  }
  const h=w*H/W
  camera.left=center.x-w/2;camera.right=center.x+w/2
  camera.top=center.y+h/2;camera.bottom=center.y-h/2
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
 }
 return {frame,model,renderer,scene,camera}
}
