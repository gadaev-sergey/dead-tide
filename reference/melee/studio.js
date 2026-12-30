import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {studioMap} from '../revolver/studio.js'

const V=(...a)=>new T.Vector3(...a)

// Measure an asymmetric silhouette after the portrait roll. Use the actual
// vertices, since the corners of a box around a curved tool are mostly empty.
function fitOutline(root,orientation,dir,grip,rest,aspect,fill){
 const inverse=orientation.clone().invert()
 const right=V().crossVectors(V(0,1,0),dir).normalize(),up=V().crossVectors(dir,right)
 right.applyQuaternion(inverse);up.applyQuaternion(inverse)
 const bounds=new T.Box3(),point=V(),screen=V()
 root.updateWorldMatrix(true,true)
 const local=root.matrixWorld.clone().invert(),matrix=new T.Matrix4()
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  matrix.multiplyMatrices(local,mesh.matrixWorld)
  const positions=mesh.geometry.attributes.position
  for(let i=0;i<positions.count;i++){
   point.fromBufferAttribute(positions,i).applyMatrix4(matrix)
   bounds.expandByPoint(screen.set(point.dot(right),point.dot(up),0))
  }
 })
 const center=bounds.getCenter(point),size=bounds.getSize(screen)
 rest.copy(grip).addScaledVector(right,-center.x).addScaledVector(up,-center.y)
 return Math.max(size.x/fill[0],size.y*aspect/fill[1])
}

export function showcase(canvas,make,grip,views,frame){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.07
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,105)
 scene.environment=studioMap(renderer);scene.environmentIntensity=.92
 function light(x,y,z,color,intensity,shadows=false){
  const panel=new T.DirectionalLight(color,intensity)
  panel.position.set(x,y,z)
  panel.castShadow=shadows
  if(shadows){
   panel.shadow.mapSize.set(2048,2048)
   Object.assign(panel.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:.1,far:45})
   panel.shadow.camera.updateProjectionMatrix();panel.shadow.normalBias=.007;panel.shadow.bias=-.00015
  }
  scene.add(panel)
 }
 light(-6,16,12,0xffeee0,2.73,true)
 light(3,10,-10,0xb6d8ff,3.49,true)
 light(8,-6,4,0xffc393,1.15)
 light(-10,-5,-4,0xdbefff,.89)
 scene.add(new T.HemisphereLight(0xffffff,0x697280,.38))
 const {root}=make()
 const display=new T.Group(),wrist=new T.Group()
 root.position.copy(grip).negate()
 scene.add(display);display.add(wrist);wrist.add(root)
 const controls=new OrbitControls(camera,canvas)
 controls.zoomToCursor=true;controls.minZoom=.35;controls.maxZoom=9;controls.rotateSpeed=.75
 const dir=V(),rest=V()
 let mode
 function resetPan(){
  camera.position.sub(controls.target)
  controls.target.setScalar(0)
  camera.zoom=1;camera.updateProjectionMatrix()
  controls.update()
 }
 function fit(){
  const W=Math.max(1,canvas.clientWidth),H=Math.max(1,canvas.clientHeight),aspect=W/H
  const scale=Math.min(2,Math.max(1,devicePixelRatio),Math.sqrt(3000000/(W*H)))
  renderer.setSize(Math.round(W*scale),Math.round(H*scale),false)
  const [,,w,h]=views[mode]
  let width=Math.max(w,h*aspect)
  display.quaternion.identity()
  if(!w){
   // Use the diagonal in portrait. Keep the six elevations axis-aligned.
   const {tilt,width:span,fill}=frame(mode,aspect,H)
   const pitch=Math.atan2(-dir.x*dir.y,dir.z)
   display.quaternion.setFromAxisAngle(dir,-tilt-pitch)
   width=fill?fitOutline(root,display.quaternion,dir,grip,rest,aspect,fill):span
  }
  camera.left=-width/2;camera.right=width/2
  camera.top=width/(2*aspect);camera.bottom=-camera.top
  camera.updateProjectionMatrix()
 }
 function view(key){
  mode=key
  const [direction,center]=views[key]
  dir.set(...direction).normalize()
  rest.copy(grip).sub(center)
  camera.position.copy(dir).multiplyScalar(44)
  controls.target.setScalar(0)
  fit();resetPan()
 }
 function render(twist,yaw,sweep,reach){
  wrist.rotation.set(twist,yaw,sweep,'ZYX')
  wrist.position.copy(rest)
  if(views[mode][2]){
   // In a detail shot, track the selected surface through the swing.
   wrist.position.applyQuaternion(wrist.quaternion)
  }
  if(mode==='swing')wrist.position.x-=reach
  renderer.render(scene,camera)
 }
 return {controls,view,fit,resetPan,render,renderer,camera}
}
