import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {V,shadow,common,lighting} from './render.js'

// Optional offline avatar. No texture decoding or animation work in the
// default first-person view. Combat uses Dead Tide's existing weapon rigs.
export function exploration(scene,boxes,embedded,ui,U){
 const root=new T.Group()
 root.name='Girl'
 root.visible=false
 scene.add(root)
 const ray=new T.Ray(),hit=V(),arm=V(),wall=boxes.map(b=>b.clone().expandByScalar(.13))
 let loading=false,model,mixer,action,actions,contact
 let combat=0,land=0,air=false,turn=0
 async function load(){
  loading=true
  try{
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(embedded.textContent):
    Uint8Array.from(atob(embedded.textContent),c=>c.charCodeAt(0))
   const gltf=await new GLTFLoader().parseAsync(bytes.buffer,'')
   const avatar=gltf.scene
   mixer=new T.AnimationMixer(avatar)
   actions=Object.fromEntries(gltf.animations.map(a=>[a.name,mixer.clipAction(a)]))
   for(const name of ['Jump','Land']){
    actions[name].setLoop(T.LoopOnce,1)
    actions[name].clampWhenFinished=true
   }
   // The deck, zombies and post-processing expect display-referred colours.
   // Use the same moon, deck lamps, shadows and lightning on the skinned mesh.
   avatar.traverse(o=>{
    if(!o.isSkinnedMesh)return
    o.frustumCulled=false
    const mat=o.material
    mat.defines={...mat.defines,PROJECTORS:1}
    mat.onBeforeCompile=shader=>{
     for(const k of ['aim','flash','dawn','bang','lamps','tint','cones','shadowSize','lightVP','handVP','handPos','shadowReady','staticDepth','actorDepth','handDepth'])shader.uniforms[k]=U[k]
     shader.vertexShader='varying vec3 girlWorld;\n'+shader.vertexShader.replace(
      '#include <project_vertex>','#include <project_vertex>\ngirlWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
     shader.fragmentShader='varying vec3 girlWorld;\n'+common+lighting+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
       vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
       vec3 albedo=pow(max(diffuseColor.rgb,vec3(0.)),vec3(.4545));
       float detail=1.;
       #ifdef USE_AOMAP
        detail=mix(1.,texture2D(aoMap,vAoMapUv).r,aoMapIntensity);
       #endif
       vec3 deckLight=shade(girlWorld,nWorld,albedo,.09+.48*(1.-roughnessFactor)+.38*metalnessFactor,detail);
       outgoingLight=air(.72*deckLight+.14*albedo,distance(girlWorld,cameraPosition));
       #include <opaque_fragment>`)
    }
   })
   contact=shadow(root,0,0,1.05,.68)
   root.add(avatar)
   model=avatar
  }catch(error){
   console.error('Girl.glb',error)
   ui.info('Не удалось загрузить персонажа',3)
  }
 }
 function animate(dt,p,x,z){
  const moving=Math.hypot(x,z)>.05
  if(air&&p.grounded)land=.22
  air=!p.grounded
  land=Math.max(0,land-dt)
  const clip=air?(p.vy>-.5?'Jump':'Fall'):land>0?'Land':
   !moving?'Idle':p.run>.5?'Run':Math.hypot(x,z)<.62?'Walk':'Jog'
  const next=actions[clip]
  if(next!==action){
   next.reset().setEffectiveWeight(1).setEffectiveTimeScale(clip==='Land'?2:clip==='Jump'?1.65:1).play()
   if(action)next.crossFadeFrom(action,.13,false)
   action=next
  }
  mixer.update(dt)
  const heading=moving?Math.atan2(-x,z):0
  const delta=heading-turn
  turn+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*13))
  model.rotation.y=p.yaw+Math.PI+turn
  root.position.set(p.x,p.y,p.z)
  contact.visible=!air
 }
 return {
  get active(){return root.visible},
  reset(){
   root.visible=false
   combat=land=turn=0
   air=false
   mixer?.stopAllAction()
   action=null
  },
  update(dt,p,camera,enabled,x,z,busy){
   root.visible=false
   if(!enabled)return
   if(!loading)load()
   if(busy||p.ads>.04||p.cool>0||p.wind||p.queued||p.startLoad||p.reload||p.feedTime||p.switching||p.inspect||p.down||p.flow)combat=.62
   else combat=Math.max(0,combat-dt)
   if(!model||combat>0||p.life<=0)return
   // Pull the camera up to nearby walls. Fall back to the eyes if there
   // isn't enough room to show a character without clipping.
   arm.set(.56,.21,2.85).applyQuaternion(camera.quaternion)
   let reach=arm.length()
   ray.set(camera.position,arm.normalize())
   if(arm.y<0)reach=Math.min(reach,(camera.position.y-.28)/-arm.y)
   for(const box of wall){
    if(box.containsPoint(camera.position))return
    if(ray.intersectBox(box,hit))reach=Math.min(reach,hit.distanceTo(camera.position)-.06)
   }
   if(reach<.98)return
   camera.position.addScaledVector(arm,reach)
   camera.rotateX(-.135)
   animate(dt,p,x,z)
   root.visible=true
  }
 }
}
