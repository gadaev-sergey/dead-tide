import * as T from 'three'
import {revolver} from './prop.js'

const V=(...a)=>new T.Vector3(...a)
const pi=Math.PI
export function studioMap(renderer){
 const env=new T.Scene()
 env.background=new T.Color(.31,.36,.44)
 function panel(x,y,z,w,h,r,g,b){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(r,g,b)}))
  o.position.set(x,y,z);o.lookAt(0,0,0)
  env.add(o)
 }
 panel(-3,4,3,7,2,6.1,6.6,7.7)
 panel(.9,-3.1,-3,6,.8,2.1,2.35,2.8)
 panel(3,3,-4,9,3,5.1,5.7,6.7)
 panel(2,-2.7,4,8,2,.07,.07,.08)
 panel(3,.8,4,1.4,6,2.4,1.91,1.48)
 panel(-6,1,-1,1,7,4,5,7)
 panel(-2,-4,1,12,1,1.74,1.27,.83)
 panel(0,4,.7,10,2,.1,.1,.1)
 panel(.4,0,-4,14,.67,.059,.069,.089)
 const pmrem=new T.PMREMGenerator(renderer)
 const rt=pmrem.fromScene(env,.02,.1,28)
 pmrem.dispose();env.children.forEach(o=>{o.geometry.dispose();o.material.dispose()})
 return rt.texture
}
export const views={
 left:[0,0,1],right:[0,0,-1],top:[0,1,0],bottom:[0,-1,0],front:[-1,0,0],rear:[1,0,0],
 beauty:[-5,2.2,9],open:[8,3,5],reverse:[-7,1.9,6.8],face:[1,.11,.08],fps:[1,.098,.16],side:[6,5,-8]
}
export const focus=V(-.96,-1.47,0)
export function studio(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 const model=revolver()
 const scene=new T.Scene()
 scene.environment=studioMap(renderer);scene.environmentIntensity=.92
 scene.add(model.root)
 function light(x,y,z,tint,power,shadow=false){
  const l=new T.DirectionalLight(tint,power)
  l.position.set(x,y,z)
  l.castShadow=shadow
  if(shadow){
   l.shadow.mapSize.set(2048,2048)
   Object.assign(l.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.1,far:41})
   l.shadow.camera.updateProjectionMatrix();l.shadow.normalBias=.008;l.shadow.bias=-.0002;l.shadow.radius=4
  }
  scene.add(l);return l
 }
 light(-3,8,6,0xffeee0,2.55,true);light(1,4,-5,0xb6d8ff,3.54,true)
 light(4,-3,2,0xffc393,1.05);light(-5,0,-2,0xdbefff,.89)
 const hemi=new T.HemisphereLight(0xffffff,0x697280,.38)
 scene.add(hemi)
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,93)
 function frame(W,H,dir='beauty',ratio=.87,opt={}){
  if(canvas.width!==W||canvas.height!==H)renderer.setSize(W,H,false)
  const d=Array.isArray(dir)?V(...dir):V(...views[dir])
  d.normalize()
  camera.up.set(0,1,0)
  if(Math.abs(d.y)>.999)camera.up.set(0,0,-Math.sign(d.y))
  camera.position.copy(focus).addScaledVector(d,30)
  camera.lookAt(focus);camera.updateMatrixWorld(true)
  model.root.updateMatrixWorld(true)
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
