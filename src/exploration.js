import * as T from 'three'
import {characterModel} from './character-model.js'
import {V,shadow,common,lighting,clamp} from './render.js'
import {characterPose} from './character-pose.js'
import {shoulderCamera} from './shoulder-camera.js'
import {thirdWeapon} from './third-weapon.js'

export function exploration(scene,boxes,embedded,ui,U,guns){
 const root=new T.Group(),body=new T.Group()
 root.name='Girl'
 root.visible=false
 root.add(body)
 scene.add(root)
 const contact=shadow(root,0,0,1.05,.68)
 const view=shoulderCamera(boxes),weapon=thirdWeapon(scene,guns)
 const sky=new T.HemisphereLight(0xb9d8ff,0xa26b4a,.76)
 const moon=new T.DirectionalLight(0xb2d7ff,2.1)
 moon.position.set(-2.2,4,1.9)
 moon.target=root
 root.add(sky,moon)
 let loading,model,animation
 async function load(){
  try{
   const {avatar,clips}=await characterModel(embedded)
   animation=characterPose(avatar,clips)
   // The deck, zombies and post-processing expect display-referred colours.
   // Use the same moon, deck lamps, shadows and lightning on the skinned mesh.
   avatar.traverse(o=>{
    if(!o.isSkinnedMesh)return
    o.frustumCulled=false
    const mat=o.material
    mat.defines={...mat.defines,PROJECTORS:1,GIRL:1}
    mat.onBeforeCompile=shader=>{
     for(const k of ['aim','eye','noiseMap','time','flash','dawn','bang','lamps','tint','cones','shadowSize','lightVP','handVP','handPos','shadowReady','staticDepth','actorDepth','handDepth'])shader.uniforms[k]=U[k]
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
   body.add(avatar)
   model=avatar
  }catch(error){
   console.error('Character',error)
   ui.info('Не удалось загрузить персонажа',3)
  }
 }
 const prepare=()=>loading??=load()
 return {
  prepare,
  get active(){return root.visible},
  get avatar(){return root.visible?model:null},
  get muzzle(){return root.visible?weapon.muzzle:null},
  reset(){
   root.visible=false
   view.reset()
   weapon.reset()
   animation?.reset()
  },
  follow(dt,p,camera,enabled){
   if(enabled&&!loading)prepare()
   root.visible=enabled&&!!model
   if(!root.visible){
    view.reset()
    weapon.reset()
    return
   }
   root.position.set(p.x,p.y,p.z)
   const drop=p.down?clamp((1.67-p.eyeHeight)/1.28):0
   body.rotation.set(1.47*drop,p.yaw,0,'YXZ')
   body.position.set(-Math.sin(p.yaw)*.82*drop,.19*drop,-Math.cos(p.yaw)*.82*drop)
   body.updateWorldMatrix(true,false)
   contact.visible=p.grounded
   moon.intensity=2.1+U.flash.value*3.1
   // Leave the fall animation to the body. The camera follows from above.
   camera.position.y+=drop*.95
   view.update(dt,camera,p)
  },
  aim(time,p,pose,target){
   return weapon.aim(time,p,pose,target,body.matrixWorld)
  },
  update(dt,time,p,pose,target,x,z){
   weapon.update(dt,time,p,pose,target,body.matrixWorld)
   animation.update(dt,time,p,x,z,weapon)
  }
 }
}
