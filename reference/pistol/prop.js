import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {group,object,box,plate,cyl,ring,materials,wrapUV,loft,texture} from '../revolver/prop.js'
import {muzzleEffects} from '../rifle/flash.js'
import {sample,angle,stroke,unlock,exchange,ejection,emissions,split,slowRate,ramp} from './motion.js'
import {upper,barrel} from './slide.js'
import {lower} from './frame.js'

const V=(...a)=>new T.Vector3(...a),pi=Math.PI
function finishes(){
 const m=materials()
 const metal=(hex,r=.408,s=.89)=>{
  const o=m.frame.clone()
  o.color.setHex(hex);o.roughness=r;o.metalness=s;o.roughnessMap=null
  return o
 }
 m.slide=metal(0x8997a2,.384,.91)
 m.slate=metal(0x677381,.39)
 m.poly=metal(0x333a43,.601,.23)
 m.graphite=metal(0x292f35,.535,.41)
 m.navy=metal(0x17202b,.484,.67)
 m.iron=metal(0x414c56,.412,.81)
 m.barrel=metal(0x8e7961,.337,.86)
 m.tan=metal(0x8a6c4a,.42)
 m.sand=metal(0xccad75,.348)
 m.orange=m.signal.clone();m.orange.emissiveIntensity=.9
 m.green=m.signal.clone();m.green.color.set(0x3cce91);m.green.emissive.set(0x1ad078);m.green.emissiveIntensity=.72
 // Fine honing bands break the reflected strips at grazing angles.
 let seed=5059
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const patina=texture(1024,1024,(ctx,w,h)=>{
  const data=ctx.createImageData(w,h)
  for(let y=0;y<h;y++){
   const k=201+rand()*19
   for(let x=0;x<w;x++){
    const t=k+rand()*31-8*Math.sin(.014*x+.024*y)*Math.sin(.019*x-.011*y)
    const i=4*(x+y*w)
    data.data[i]=data.data[i+1]=data.data[i+2]=t;data.data[i+3]=255
   }
  }
  ctx.putImageData(data,0,0)
  for(let j=0;j<3200;j++){
   const x=rand()*w,y=rand()*h,a=(rand()-.5)*(j%7?.15:3.14),s=rand()**4*96+3
   ctx.strokeStyle=j%3?'#1f1a181f':'#ffffff4a'
   ctx.lineWidth=.4+rand();ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+s*Math.cos(a),y+s*Math.sin(a));ctx.stroke()
  }
 },true)
 patina.colorSpace=T.NoColorSpace
 m.slide.roughnessMap=patina;m.slide.bumpMap=patina;m.slide.bumpScale=.003
 return m
}

// Join pieces only within a single moving part. Preserve the individually
// mapped stippling on the grip and the parametrisation of lathed surfaces.
function bake(part){
 part.updateWorldMatrix(true,true)
 const inverse=part.matrixWorld.clone().invert(),buckets=new Map()
 part.traverse(o=>{
  if(!o.isMesh||o.material.transparent||!o.castShadow)return
  const g=o.geometry
  if(o.material.map&&!o.userData.noWrap)wrapUV(g,2.38)
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
  const list=buckets.get(o.material)||[]
  list.push(o);buckets.set(o.material,list)
 })
 for(const [mat,list] of buckets){
  object(part,mergeGeometries(list.map(o=>o.geometry)),mat)
  for(const o of list){o.removeFromParent();o.geometry.dispose()}
 }
}

function cartridge(parent,m,spent){
 const o=group(parent,spent?'Гильза':'Патрон')
 const turn=(mat,profile)=>loft(o,mat,profile.map(([x,r])=>[x,0,r]))
 turn(m.brass,[[-.525,.209],[-.526,.24],[-.512,.251],[.282,.261],[.331,.261],[.379,.224],
  [.407,.224],[.42,.262],[.478,.262],[.494,.251],[.494,.099]])
 cyl(o,m.bronze,.492,0,0,.129,.012,'x')
 cyl(o,m.bright,.501,0,0,.09,.009,'x')
 ring(o,m.bronze,.495,0,0,.216,.009,'x')
 ring(o,m.sand,.499,0,0,.14,.006,'x')
 if(spent){
  cyl(o,m.iron,.509,0,0,.031,.009,'x')
  turn(m.bronze,[[.223,.192],[-.47,.221],[-.526,.221],[-.526,.244]])
  cyl(o,m.pit,.042,0,0,.216,.022,'x')
 }else{
  turn(m.copper,[[-1.017,.002],[-1.012,.063],[-.979,.107],[-.908,.151],[-.776,.192],[-.61,.226],[-.449,.23]])
 }
 bake(o)
 return o
}

function magazine(parent,m,full,studioFX){
 const mag=group(parent,full?'Снаряжённый магазин':'Пустой магазин')
 const body=group(mag,'Корпус магазина')
 const windows=[]
 box(body,m.iron,0,-1.908,0,1.707,4.646,.963,.123)
 for(const s of [-1,1]){
  const z=s*.48
  const lip=plate(body,m.slate,[[-.724,.36],[-.755,.142],[.662,.074],[.8,.134],[.792,.786],
   [.676,.829],[.142,.838],[.057,.573],[-.121,.427]],.079,.368*s,.023)
  lip.rotation.x=-s*.12
  box(body,m.iron,.491,.737,.301*s,.605,.114,.117,.045)
  for(const x of [-.583,.117]){
   box(body,m.navy,x,-1.968,z,.154,3.717,.024,.011)
   box(body,m.slate,x+.035,-1.975,s*.489,.036,3.647,.011,.005)
  }
  for(let j=0;j<6;j++){
   cyl(body,m.black,.513,-.352-j*.641,s*.484,.107,.016)
   ring(body,m.slate,.513,-.352-j*.641,s*.489,.104,.008)
   cyl(body,m.pit,.513,-.352-j*.641,s*.493,.073,.014)
   if(full||!studioFX){
    const row=windows[j]??=group(mag,'Окно '+j)
    cyl(row,m.brass,.513,-.352-j*.641,s*.498,.073,.014)
   }
  }
  box(body,m.black,-.643,-.264,z,.331,.17,.026,.008)
 }
 box(body,m.graphite,0,.367,0,1.485,.213,.675,.079)
 const follower=box(mag,m.tan,.017,.508,0,1.397,.192,.511,.061)
 // The broad heel stops outside the bevel of the grip.
 box(body,m.navy,.025,-4.247,0,2.623,.132,1.493,.051)
 box(body,m.graphite,.025,-4.456,0,2.767,.351,1.639,.14)
 box(body,m.navy,.014,-4.6,0,2.566,.124,1.516,.061)
 box(body,m.iron,.043,-4.657,0,1.836,.039,1.112,.018)
 box(body,m.black,.031,-4.677,0,1.691,.033,.967,.015)
 cyl(body,m.graphite,.506,-4.7,0,.179,.035,'y')
 cyl(body,m.navy,.506,-4.722,0,.127,.016,'y')
 for(let j=0;j<5;j++)box(body,m.graphite,-.642+.145*j,-4.698,0,.079,.023,.803,.011)
 for(const s of [-1,1]){
  box(body,m.navy,-.055,-4.453,.822*s,1.896,.146,.019,.009)
  for(let j=0;j<9;j++)box(body,m.iron,.689-.184*j,-4.453,.836*s,.063,.151,.025,.01).rotation.z=-.38
 }
 bake(body)
 const round=full||!studioFX?cartridge(mag,m,false):null
 if(round){round.position.set(.2,.683,0);round.rotation.z=-.295}
 const mats=[]
 if(studioFX)mag.traverse(o=>{if(o.isMesh){o.material=o.material.clone();mats.push(o.material)}})
 return {mag,round,pose(t,count){
  follower.visible=!count
  if(round)round.visible=count>0
  for(let i=0;i<windows.length;i++)windows[i].visible=i*2<count
  const k=exchange(t,full)
  mag.position.set(k.x,k.y,k.z)
  mag.rotation.set(k.rx,k.ry,k.rz)
  mag.visible=k.opacity>.001
  if(mag.visible)for(const m of mats){
   if(m.transparent!==(k.opacity<1)){m.transparent=k.opacity<1;m.needsUpdate=true}
   m.opacity=k.opacity
  }
 }}
}

const pivot=V(2.28,-2.62,0)
function displace(s,q,offset){
 q.setFromEuler(new T.Euler(.018*s.kick-.123*s.tilt,-.018*s.kick-.111*s.tilt,-.147*s.kick+.065*s.tilt-.032*s.tap))
 offset.copy(pivot).applyQuaternion(q).negate().add(pivot)
 offset.x+=.125*s.kick;offset.y+=.106*s.tap
}

export function pistol({studioFX=true}={}){
 const root=new T.Group(),m=finishes(),frame=group(root,'Основа')
 root.name='Риф П-12'
 const {trigger,blade,latch,button}=lower(frame,m)
 for(const o of [latch,button,trigger])root.add(o)
 const {slide,extractor}=upper(root,m),tube=barrel(root,m)
 slide.remove(extractor)
 trigger.remove(blade)
 for(const part of [frame,trigger,blade,latch,button,slide,extractor,tube])bake(part)
 slide.add(extractor);trigger.add(blade)
 const socket=group(root,'Ось магазина',2.31,-1.30,0)
 socket.rotation.z=angle
 const old=magazine(socket,m,false,studioFX),fresh=magazine(socket,m,true,studioFX)
 const cases=[cartridge(root,m,true),cartridge(root,m,true)]
 const feed=cartridge(root,m,false)
 const fx=studioFX?muzzleEffects(root,V(-5.3,0,0),V(1.71,.19,-.584)):null
 const launchQ=new T.Quaternion(),shift=V(),inverse=new T.Quaternion(),delta=new T.Quaternion()
 function pose(s=sample('shot',0)){
  const loading=s.clip==='reload'
  displace(s,root.quaternion,root.position)
  slide.position.x=stroke*s.slide
  const dip=unlock(s.slide)
  tube.position.x=-5.253+.087*dip
  tube.rotation.z=-.036*dip
  extractor.rotation.y=-.068*ramp(s.age,.019,.032)*(1-ramp(s.age,.033,.051))
  trigger.rotation.z=s.trigger*.364
  blade.rotation.z=.236*ramp(s.trigger,0,.75)
  button.position.z=.752-.127*s.release
  latch.rotation.z=loading&&!s.chambered?.111*(1-ramp(s.t,1.44,1.56))-.088*s.catchDown:0
  old.pose(loading?s.t:2,s.previous??0)
  fresh.pose(loading?s.t:2,s.remaining??(loading?12:s.loaded))
  // Carry the leading round from the moving magazine into the window.
  // Its duplicate inside the magazine remains hidden during this travel.
  const show=!s.chambered&&fresh.round.visible&&(loading?s.t>1.412&&s.t<1.681:s.age>=.012&&s.age<.115)
  if(show)fresh.round.visible=false
  feed.visible=show
  if(show){
   const f=s.feed,up=ramp(f,0,.77),p=fresh.round.position
   feed.position.copy(p).applyQuaternion(socket.quaternion).add(socket.position)
   // Keep the rim in front of the returning breech face. The round stays
   // low until the old casing lifts out of the way.
   feed.position.x=Math.min(.477+stroke*s.slide,feed.position.x+(.501-feed.position.x)*f)
   if(!loading)feed.position.y-=.271*(1-ramp(s.age,.029,.047))
   feed.position.y+=(-.025-feed.position.y)*up
   feed.rotation.z=-.05*(1-f)-.189*Math.sin(f*pi)
  }
  if(!studioFX)return
  inverse.copy(root.quaternion).invert()
  for(let i=0;i<cases.length;i++){
   const o=cases[i],age=s.ages[i]
   o.visible=age!=null&&age>=.015&&age<.664
   if(!o.visible)continue
   const c=ejection(age,i)
   o.position.set(c.x,c.y,c.z)
   o.rotation.set(c.rx,c.ry,c.rz)
   if(age>split){
    const t=emissions[s.clip][i]+split/(s.clip==='slide'?slowRate:1)
    displace(sample(s.clip,t),launchQ,shift)
    o.position.applyQuaternion(launchQ).add(shift).sub(root.position).applyQuaternion(inverse)
    o.quaternion.premultiply(delta.multiplyQuaternions(inverse,launchQ))
   }
  }
  fx?.(s.ages)
 }
 pose()
 return {root,pose,slide,trigger,barrel:tube,latch,button,socket,empty:old.mag,fresh:fresh.mag,cases,feed,materials:m}
}
