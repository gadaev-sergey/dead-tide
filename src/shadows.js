import * as T from 'three'
import {cols,rows,count} from './light-shader.js'
import {V,uniform,mesh} from './render.js'

// One square for each projector. The moon occupies four squares in the
// bottom left. Hardware comparison samplers interpolate visibility, not z.
function location(i){
 if(i===count)return [0,0,2]
 const k=i-2*(cols-2)
 return k<0?[2+i%(cols-2),Math.floor(i/(cols-2)),1]:[k%cols,2+Math.floor(k/cols),1]
}
function buffer(){
 const t=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,generateMipmaps:false})
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 depth.compareFunction=T.LessEqualCompare
 depth.magFilter=depth.minFilter=T.LinearFilter
 t.depthTexture=depth
 return t
}
function depthMaterial(skin){
 return new T.ShaderMaterial({
  uniforms:skin?{pose:skin.pose,buildX:skin.buildX,opacity:skin.opacity}:{},
  colorWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1.55,polygonOffsetUnits:3,
  vertexShader:skin?`
   uniform mat4 pose[46];
   uniform float buildX;
   attribute vec4 joint;
   attribute vec3 rest;
   void main(){
    vec3 pos=position,anchor=rest;
    if(joint.x==1.)pos.x*=buildX;
    else if(joint.z==1.)anchor.x+=(rest.x-position.x)*(buildX-1.);
    vec4 p=mix(pose[int(joint.x)]*vec4(pos,1.),pose[int(joint.z)]*vec4(anchor,1.),joint.w);
    gl_Position=projectionMatrix*viewMatrix*p;
   }`:`void main(){
    vec3 transformed=position;
    #include <project_vertex>
   }`,
  fragmentShader:skin?`
   uniform float opacity;
   void main(){
    if(opacity<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>opacity)discard;
    gl_FragColor=vec4(0.);
   }`:`void main(){gl_FragColor=vec4(0.);}`
 })
}
// Use the body's existing two-weight skin, including fingers and clothing.
// A closed skull, jaw and hair mass replace thousands of sub-texel strands.
function silhouette(source,fullHair){
 const g=new T.BufferGeometry(),pos=[],bind=[],bones=[],indices=[]
 function shell(bone,x,y,z,w,h,d){
  const sphere=new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z)
  const base=pos.length/3
  pos.push(...sphere.attributes.position.array)
  bind.push(...sphere.attributes.position.array)
  for(let i=0;i<sphere.attributes.position.count;i++)bones.push(bone,0,bone,0)
  for(const a of sphere.index.array)indices.push(a+base)
  sphere.dispose()
 }
 shell(2,0,.032,.006,.094,.132,.115)
 shell(3,0,-.055,.046,.069,.059,.069)
 if(fullHair)shell(2,0,.003,-.04,.113,.163,.098)
 const base=pos.length/3
 for(const i of source.index.array)indices.push(i+base)
 for(const [key,prefix,size] of [['position',pos,3],['rest',bind,3],['joint',bones,4]]){
  const data=source.attributes[key].array
  const attr=new Float32Array(prefix.length+data.length)
  attr.set(prefix);attr.set(data,prefix.length)
  g.setAttribute(key,new T.BufferAttribute(attr,size))
 }
 g.setIndex(indices);g.boundingSphere=new T.Sphere(V(0,.83,0),2.1)
 return g
}
// Fit small ellipsoids to Girl's clothing, hair and limbs in bone space.
// Each projector sees one instanced draw instead of seven skinned meshes.
function girlShadow(scene,avatar,material){
 const shells=[],matrix=new T.Matrix4()
 function fit(name,x,z,rx,ry,rz){
  const bone=avatar.getObjectByName(name)
  shells.push({bone,local:new T.Matrix4().makeScale(rx,ry,rz).setPosition(x,0,z)})
 }
 fit('pelvis',.014,.005,.14,.166,.106)
 fit('spine_02',.047,0,.159,.124,.091)
 fit('spine_04',.072,.016,.166,.157,.102)
 fit('neck_01',.032,.005,.09,.06,.06)
 fit('head',.057,-.004,.129,.099,.108)
 // X runs along each limb, with opposite signs in the mirrored chains.
 for(const side of ['l','r']){
  const s=side==='r'?1:-1
  fit('upperarm_'+side,-s*.119,0,.176,.052,.054)
  fit('lowerarm_'+side,-s*.12,0,.155,.037,.039)
  fit('hand_'+side,-s*.053,0,.071,.036,.03)
  fit('thigh_'+side,s*.176,0,.296,.086,.093)
  fit('calf_'+side,s*.209,0,.251,.052,.057)
  fit('foot_'+side,s*.04,-s*.057,.046,.039,.123)
 }
 const proxy=new T.InstancedMesh(new T.SphereGeometry(1,8,6),material,shells.length)
 proxy.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(proxy)
 return {proxy,sync(){
  avatar.updateWorldMatrix(true,true)
  for(let i=0;i<shells.length;i++){
   const {bone,local}=shells[i]
   proxy.setMatrixAt(i,matrix.multiplyMatrices(bone.matrixWorld,local))
  }
  proxy.instanceMatrix.needsUpdate=true
  proxy.computeBoundingSphere()
 }}
}
export function shadows(renderer,U,platform,loot){
 const still=new T.Scene(),moving=new T.Scene()
 const fixed=buffer(),live=buffer(),hand=buffer()
 const rigid=depthMaterial()
 mesh(still,platform.structure.geometry,rigid)
 const pickups=[],actors=new Map(),types=new Map()
 for(const {obj} of platform.packs)collect(obj)
 for(const {root} of loot)collect(root)
 function collect(root){
  root.traverse(obj=>{
   if(!obj.isMesh)return
   const proxy=mesh(moving,obj.geometry,rigid)
   proxy.matrixAutoUpdate=false
   pickups.push({root,obj,proxy})
  })
 }
 function sync(enemies){
  for(const {proxy,root,obj} of pickups){
   proxy.visible=root.visible
   if(!proxy.visible)continue
   obj.updateWorldMatrix(true,false)
   proxy.matrix.copy(obj.matrixWorld);proxy.matrixWorldNeedsUpdate=true
  }
  for(const proxy of actors.values())proxy.visible=false
  for(const e of enemies){
   if(!e.root.visible||e.material.uniforms.opacity.value<.005)continue
   const hair=e.identity===2&&e.type!==2
   const id=e.outfit*2+Number(hair)
   if(!types.has(id))types.set(id,silhouette(e.bodyMesh.geometry,hair))
   let proxy=actors.get(e)
   if(!proxy){
    proxy=mesh(moving,types.get(id),depthMaterial(e.material.uniforms))
    proxy.matrixAutoUpdate=false
    actors.set(e,proxy)
   }
   proxy.geometry=types.get(id)
   proxy.visible=true
   proxy.matrix.copy(e.root.matrixWorld);proxy.matrixWorldNeedsUpdate=true
  }
  moving.updateMatrixWorld()
 }
 const spots=U.cones.value.map((axis,i)=>{
  const cam=new T.PerspectiveCamera(Math.acos(axis.w)*360/Math.PI+2,1,.21,22)
  cam.position.copy(U.lamps.value[i])
  cam.lookAt(cam.position.clone().add(axis))
  return cam
 })
 const moon=new T.OrthographicCamera(-34,34,17,-17,.2,104)
 const centre=V(-3.5,3.8,0)
 moon.position.copy(centre).addScaledVector(V(.255,.36,-.9).normalize(),55)
 moon.lookAt(centre);spots.push(moon)
 const torch=new T.PerspectiveCamera(62,1,.084,29)
 const matrix=c=>{c.updateMatrixWorld();return new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)}
 const tiles=spots.map((cam,i)=>location(i))
 const size=new T.Vector4()
 Object.assign(U,{
  staticDepth:uniform(fixed.depthTexture),actorDepth:uniform(live.depthTexture),handDepth:uniform(hand.depthTexture),
  lightVP:uniform(spots.map(matrix)),handVP:uniform(new T.Matrix4()),handPos:uniform(V()),
  shadowSize:uniform(size),shadowReady:uniform(0)
 })
 let tile=0,dynamic=0,bake=true
 function resize(low){
  const max=Math.min(1024,Math.floor(renderer.capabilities.maxTextureSize/cols))
  const next=Math.min(low?320:640,max)
  if(next===tile)return
  tile=next;dynamic=Math.floor(tile*.5)
  fixed.setSize(cols*tile,rows*tile);live.setSize(cols*dynamic,rows*dynamic)
  const torchSize=low?512:1024
  hand.setSize(torchSize,torchSize)
  size.set(1/tile,1/dynamic,1/torchSize,low?0:1)
  bake=true
 }
 function atlas(target,scene,res){
  target.viewport.set(0,0,target.width,target.height)
  renderer.setRenderTarget(target);renderer.clear(false,true,false)
  for(let i=0;i<spots.length;i++){
   const [x,y,w]=tiles[i]
   target.viewport.set(x*res,y*res,w*res,w*res)
   renderer.setRenderTarget(target)
   renderer.render(scene,spots[i])
  }
 }
 const target=V()
 let girl
 function render(view,enemies,avatar,muzzle){
  if(bake){atlas(fixed,still,tile);bake=false}
  if(avatar&&!girl)girl=girlShadow(moving,avatar,rigid)
  if(girl)girl.proxy.visible=!!avatar
  if(avatar)girl.sync()
  sync(enemies)
  atlas(live,moving,dynamic)
  // Keep the handheld light and gunfire at the muzzle as the camera moves.
  if(muzzle)torch.position.copy(muzzle)
  else torch.position.set(.32,-.21,-.12).applyQuaternion(view.quaternion).add(view.position)
  torch.lookAt(target.copy(muzzle||view.position).addScaledVector(U.aim.value,6.1))
  torch.updateMatrixWorld()
  U.handVP.value.multiplyMatrices(torch.projectionMatrix,torch.matrixWorldInverse)
  U.handPos.value.copy(torch.position)
  renderer.setRenderTarget(hand);renderer.clear(false,true,false)
  renderer.render(still,torch);renderer.render(moving,torch)
  renderer.setRenderTarget(null)
  U.shadowReady.value=1
 }
 return {resize,render}
}
