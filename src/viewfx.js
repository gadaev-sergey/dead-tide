import * as T from 'three'
import {V,PI,canvas,rng,group,glow,clamp} from './render.js'
import {gloveMaterial} from './glove-material.js'
import {sleeves} from './sleeves.js'

export function viewFX(scene,body,mat,z,slot){
 const poseSleeves=sleeves(scene,body,gloveMaterial(mat.uniforms),slot)
 const muzzle=group(body,0,.003,z)
 glow(muzzle,0,0,0,0xff721a,.39,1)
 glow(muzzle,0,0,0,0xfff9cd,.21,1)
 const rand=rng(682)
 const flare=canvas(256,256,ctx=>{
  ctx.translate(128,128)
  const g=ctx.createRadialGradient(0,0,4,0,0,120)
  g.addColorStop(0,'#ffffde');g.addColorStop(.21,'#ffd575')
  g.addColorStop(.55,'#ff630789');g.addColorStop(1,'#ff310400')
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<29;i++){
   ctx.rotate(rand()*PI);ctx.fillStyle=g
   const len=38+rand()*90, off=rand()*25-12
   ctx.beginPath();ctx.moveTo(-12,10);ctx.lineTo(-14,-18)
   ctx.quadraticCurveTo(off,-len*.76,off-4,-len);ctx.lineTo(13,-9)
   ctx.fill()
  }
 })
 const flame=new T.Sprite(new T.SpriteMaterial({map:flare,depthWrite:false,blending:T.AdditiveBlending}))
 flame.scale.setScalar(slot===1?.71:slot===2?.49:.32);muzzle.add(flame)
 const vapor=canvas(128,128,ctx=>{
  for(let i=0;i<170;i++){
   const x=64+(rand()+rand()-1)*41,y=64+(rand()+rand()-1)*45
   const g=ctx.createRadialGradient(x,y,0,x,y,17)
   g.addColorStop(0,'#d4e5e74b');g.addColorStop(1,'#8ba0b700')
   ctx.fillStyle=g;ctx.fillRect(x-18,y-18,36,36)
  }
 })
 const smoke=new T.Sprite(new T.SpriteMaterial({map:vapor,depthWrite:false,transparent:true,opacity:0}))
 scene.add(smoke)
 let lit=false
 return {
  muzzle,smoke,
  reset(){lit=smoke.visible=muzzle.visible=false},
  flash(){lit=true;smoke.position.copy(muzzle.getWorldPosition(V()));flame.material.rotation=rand()*PI*2},
  update(dt,age,hands){
   muzzle.visible=age<.062
   muzzle.scale.setScalar(.45+clamp(1-age/.062)*.56)
   smoke.visible=lit&&age<.55
   if(smoke.visible){
    smoke.material.rotation+=dt*1.6
    smoke.position.add(V(.065,.19,-.2).multiplyScalar(dt))
    smoke.scale.setScalar(.084+age*.39)
    smoke.material.opacity=.29*Math.max(0,1-age/.55)
   }
   if(hands)poseSleeves(hands,mat.uniforms.time.value)
  }}
}

// Each casing has its own release transform. A later shot, camera sway or
// reload must not drag the brass that has already cleared the moving port.
export function flight(scene,root,cases,scale,ejection,split=.034){
 const spin=new T.Quaternion(),euler=new T.Euler()
 const pool=cases.map(obj=>{
  scene.add(obj);obj.scale.setScalar(scale)
  return {obj,age:10,base:V(),q:new T.Quaternion(),scale:V()}
 })
 let serial=0
 return {
  pool,
  reset(){serial=0;for(const c of pool){c.age=10;c.obj.visible=false}},
  emit(){const c=pool[serial%pool.length];c.age=0;c.seq=serial++;c.loose=false},
  move(){
   for(const c of pool){
    const age=c.age,h=c.obj
    h.visible=age>=.016&&age<.425
    if(!h.visible)continue
    if(!c.loose){
     root.getWorldPosition(c.base);root.getWorldQuaternion(c.q)
     root.getWorldScale(c.scale)
     c.loose=age>=split
    }
    const k=ejection(age,c.seq)
    h.scale.copy(c.scale)
    h.position.set(k.x,k.y,k.z).multiply(c.scale).applyQuaternion(c.q).add(c.base)
    h.quaternion.copy(c.q).multiply(spin.setFromEuler(euler.set(k.rx,k.ry,k.rz)))
   }
  }
 }
}
