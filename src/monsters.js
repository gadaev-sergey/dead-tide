import {limbs} from './limbs.js'
import * as T from 'three'
import {V,TAU,group,shadow,Batch,mix,clamp,mesh,rng,vec} from './render.js'
import {crewMaterial,bindCrew} from './crew-material.js'
import {crew,portrait} from './portraits.js'
import {pose,resetMotion} from './motion.js'
const black=0x171b1e,leather=0x312a25,dirty=0x56574c,tape=0xc4bc97,steel=0x778389
export const breeds=[
 {dyes:[0xc65023,0xa7341e,0xd66a25,0xad482e],size:1,speed:1.55,hp:3,power:16},
 {dyes:[0x355675,0x36626e,0x304354,0x4b6984],size:.94,speed:2.99,hp:2,power:12},
 {dyes:[0xb88631,0xc79132,0xc2a45d,0xaf7c21],size:1.13,speed:1.35,hp:7,power:24}
]
// Elliptical sections follow a centreline. Parallel transport keeps the
// collar and neck continuous where the axis changes direction.
function sculpt(batch,colour,rings,sides=10,roughness=.07){
 const pos=[],indices=[]
 let side=V(1,0,0)
 const path=rings.map(r=>V(...r.slice(0,3)))
 for(let i=0;i<rings.length;i++){
  const [x,y,z,rx,rz=rx]=rings[i]
  const tangent=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize()
  if(Math.abs(tangent.dot(side))>.96)side=V(0,0,1)
  const front=V().crossVectors(tangent,side).normalize()
  side=V().crossVectors(front,tangent).normalize()
  for(let j=0;j<sides;j++){
   const a=j*TAU/sides
   const warp=1+roughness*(Math.sin(a*3+2*y)+.56*Math.cos(5*a+3*z)+.73*Math.cos(a*7+i*.5))
   const v=V(x,y,z).addScaledVector(side,rx*warp*Math.cos(a)).addScaledVector(front,rz*warp*Math.sin(a))
   pos.push(v.x,v.y,v.z)
   if(i){
    const u=(i-1)*sides+j,k=(i-1)*sides+(j+1)%sides
    indices.push(u,k,u+sides,k,k+sides,u+sides)
   }
  }
 }
 for(let i=1;i<sides-1;i++){
  const k=(rings.length-1)*sides
  indices.push(0,i+1,i,k,k+i,k+i+1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals()
 batch.add(g,colour,0,0,0)
}

// Named pivots are shared by the animation and hit-volume code.
function model(style,heavy){
 const root=new T.Group(),b=new Batch(true),skin=0xffffff,suit=0xffffff
 const rand=rng(391+style*41+Number(heavy)),slicker=style===1,vest=style===3
 const boneAt=(name,parent,...args)=>{const obj=group(parent,...args);obj.name=name;return obj}
 const hips=boneAt('hips',root),chest=boneAt('chest',hips),head=boneAt('head',chest,0,.68,.11)
 boneAt('jaw',head)
 function put(parent,kind=0,flex=''){
  const piece=b.finish(parent,null)
  piece.userData.kind=kind;piece.userData.flex=flex
  return piece
 }
 // Coverall sections. Extra rings form compressed folds along the seams.
 function drape(c,rows,amount=.008,segments=16){
  const path=[]
  for(let i=0;i<rows.length;i++){
   const [y,w,d,z=0]=rows[i]
   if(i){
    const [y0,w0,d0,z0=0]=rows[i-1]
    if(Math.abs(y-y0)>.052){
     const u=.41+rand()*.16
     path.push([0,mix(y0,y,u),mix(z0,z,u),mix(w0,w,u)+amount,mix(d0,d,u)+amount])
     path.push([0,mix(y0,y,u+.15),mix(z0,z,u+.15),mix(w0,w,u)-amount*.41,mix(d0,d,u+.15)-amount*.36])
    }
   }
   path.push([0,y,z,w,d])
  }
  sculpt(b,c,path,segments,.027)
 }
 drape(suit,[[-.093,.138,.094],[-.061,.176,.129],[.029,.19,.132],[.122,.16,.098]])
 drape(leather,[[.019,.191,.144],[.043,.193,.143],[.077,.183,.137]],0)
 b.box(steel,0,.049,.147,.079,.047,.015,0,0,0,.004)
 b.box(black,0,.049,.155,.05,.028,.008)
 for(const q of [-1,1]){
  b.box(q>0?black:leather,q*.159,.034,.093,.092,.146,.069,.04,q*.51,q*.07,.014)
  b.box(dirty,q*.163,.052,.109,.098,.062,.059,0,q*.51,q*.07,.009)
 }
 put(hips)
 drape(suit,[[.045,.171,.124],[.124,.185,.126],[.189,.169,.112],[.29,.19,.125,-.006],
  [.36,.21,.139,-.012],[.438,.221,.146,-.015],[.515,.224,.117,-.022],[.547,.201,.105,-.01],[.595,.11,.08,.019]],.009,24)
 put(chest,5)
 if(style===0){
  drape(tape,[[.225,.189,.134],[.266,.194,.134]],0)
  drape(black,[[.267,.192,.13],[.279,.194,.13]],0)
 }
 // Raised storm collar, stitched shoulder trim, radio or ID badge.
 for(const side of [-1,1]){
  const h=slicker?.622:.582
  b.curve(slicker?black:suit,[[0,.45,.128],[side*.082,.515,.114],[side*.106,h,.064],[side*.079,h,-.052],[0,h-.006,-.08]],slicker?.019:.015)
  if(vest||slicker){
   b.box(black,side*.137,.555,.008,.058,.022,.122,-.27,0,side*-.24,.008)
   b.box(tape,side*.137,.564,.011,.043,.01,.084,-.27,0,side*-.24,.003)
  }
  if(style===2){
   b.curve(tape,[[side*.174,.437,.071],[side*.157,.517,.072],[side*.141,.55,.009],[side*.171,.484,-.103]],.012)
   for(let k=0;k<6;k++)b.box(steel,side*.158,.337+.019*k,.089,.004,.011,.008,0,side*.5)
  }
 }
 if(style===1||style===2||heavy){
  const x=style===2?.117:-.124
  b.box(black,x,.434,.119,.068,.109,.045,.085,x*1.6,-.15,.007)
  b.cyl(black,x+.013,.521,.119,.005,.111)
  for(let j=0;j<6;j++)b.box(dirty,x,.431+.006*j,.145,.041,.0027,.006,0,x*1.6)
  b.box(-0xb5250a,x+.012,.402,.144,.006,.005,.004)
 }else{
  b.box(0xbdb6a0,.089,.415,.143,.069,.093,.007,.12,0,.17)
  b.box(0x46525b,.081,.43,.151,.031,.04,.006)
  for(let j=0;j<4;j++)b.box(black,.089,.39+j*.006,.151,.048,.002,.003,0,0,.17)
 }
 if(heavy){
  if(!vest)for(let i=0;i<4;i++)b.box(black,0,.177+.043*i,.123,.233,.044,.059,0,0,0,.012)
  for(const s of [-1,1]){
   b.cyl(0x696b64,s*.068,.345,-.211,.064,.412)
   b.cyl(black,s*.068,.441,-.211,.068,.047)
   b.curve(black,[[s*.069,.54,-.208],[s*.19,.573,-.111],[s*.143,.364,.128]],.012)
  }
 }
 if(style===2){
  for(const s of [-1,1]){
   b.curve(black,[[.096*s,.545,.08],[.058*s,.488,.128],[0,.451,.132]],.008)
   b.curve(suit,[[.096*s,.552,.086],[.057*s,.507,.141],[.032*s,.479,.139]],.017)
  }
 }
 put(chest)
 // Tendons rise out of the continuous neck surface.
 sculpt(b,skin,[[0,.478,.071,.042],[0,.537,.052,.091,.074],[0,.571,.069,.083,.073],
   [0,.607,.085,.071,.068],[0,.639,.099,.068,.071],[0,.684,.111,.066],[0,.727,.117,.061]],36,.018)
 const neck=b.pieces.at(-1),pos=neck.attributes.position
 for(let i=0;i<pos.count;i++){
  const t=clamp((pos.getY(i)-.528)/.157)
  const bulge=Math.exp(-(((Math.abs(pos.getX(i))-.019-.041*t)/.011)**2))
  if(pos.getZ(i)>.107)pos.setZ(i,pos.getZ(i)+.0053*bulge*Math.sin(t*Math.PI))
 }
 neck.computeVertexNormals()
 put(chest,1)
 if(heavy){
  b.add(new T.SphereGeometry(1,24,8,0,TAU,0,Math.PI*.527).scale(.131,.094,.145),vest?0xb8963f:0xbb7d23,0,.118,0)
  b.ball(0x905e1c,0,.112,.034,.152,.011,.182,.042)
  for(let x of [-.04,0,.04])b.ball(0xb28134,x,.177,-.007,.014,.042,.109)
  if(vest){
   b.cyl(black,0,.151,.149,.032,.04,Math.PI/2)
   b.cyl(-0xffae56,0,.151,.171,.023,.008,Math.PI/2)
  }else{
   b.box(black,0,.151,.144,.101,.054,.041,.08,0,0,.006)
   b.box(-0xffae56,0,.153,.168,.069,.022,.008)
  }
  for(let s of [-1,1]){
   b.box(black,s*.119,.034,-.012,.037,.112,.084,.04,0,0,.014)
   b.curve(black,[[s*.113,.058,.032],[s*.078,-.053,.055],[s*.021,-.08,.085]],.008)
  }
  put(head)
 }
 limbs({b,put,boneAt,chest,hips,heavy,style,rand})
 return bindCrew(root)
}
// Two meshes share a pose. Combining independent heads and outfits here
// keeps mesh memory constant even as the population grows.
export function horde(scene,U,nav){
 const bodies=[0,1,2,3,1,3].map((style,k)=>model(style,k>=4))
 const heads=crew.map((_,id)=>portrait(id)),live=[],pool=[]
 const faces=[],outfits=[[],[],[]]
 function draw(bag,values,last){
  if(!bag.length){
   bag.push(...values)
   for(let i=bag.length-1;i>0;i--){
    const j=Math.floor((i+1)*Math.random())
    ;[bag[i],bag[j]]=[bag[j],bag[i]]
   }
   if(bag.at(-1)===last)bag.push(bag.shift())
  }
  return bag.pop()
 }
 const lastOutfit=[]
 let lastFace
 function spawn(x,z,type,age=0,y=0){
  const dna=breeds[type]
  const id=lastFace=draw(faces,crew.keys(),lastFace)
  const outfit=lastOutfit[type]=draw(outfits[type],type===2?[4,5]:[0,1,2,3],lastOutfit[type])
  const profile=crew[id],body=bodies[outfit]
  let e=pool.find(m=>m.type===type)
  if(e)pool.splice(pool.indexOf(e),1)
  else{
   const obj=body.rig.clone(),root=group(scene)
   root.add(obj);obj.scale.setScalar(dna.size)
   e={obj,root,type,dna,support:nav.support,shade:shadow(root,0,0,1.56,1.36),parts:{}}
   obj.traverse(o=>{if(o.name)e.parts[o.name]=o})
   e.material=crewMaterial(U,e.parts)
   e.bodyMesh=mesh(root,body.geometry,e.material)
   e.headMesh=mesh(root,heads[id],e.material)
  }
  e.identity=id;e.outfit=outfit;e.gape=profile.gape
  e.bodyMesh.geometry=body.geometry;e.headMesh.geometry=heads[id]
  const u=e.material.uniforms
  u.helmet.value=type===2?1:0
  u.dye.value.copy(vec(dna.dyes[Math.floor(Math.random()*dna.dyes.length)]))
  u.cloth.value=outfit===4?1:outfit===5?3:outfit
  u.complexion.value.copy(vec(profile.skin))
  u.hairTint.value.copy(vec(profile.hair)).multiplyScalar(.77+Math.random()*.53)
  u.features.value.set(profile.eyes,[.19,.126,.112,.115,.114,.154][id],id===1?.51:.91,Math.random())
  e.root.visible=true;e.shade.position.set(0,.014,0);e.shade.scale.set(1.56,1.36,1)
  const width=profile.build*(type===2?1.074:.993)*(.98+Math.random()*.04)
  // Move the sockets instead of scaling a parent of the arm bones.
  // Nonuniform parent scales change link lengths as a limb turns.
  u.buildX.value=width
  for(const s of [-1,1])e.parts['arm'+s].position.x=s*.212*width
  e.parts.head.scale.fromArray(profile.head)
  Object.assign(e,{x,z,y,waypoint:null,hp:dna.hp,angle:0,death:0,age,step:Math.random()*4,attack:0,cool:0,stagger:0,
   speed:dna.speed*(.92+Math.random()*.16),roar:Math.random()*3,landed:false})
  resetMotion(e)
  live.push(e);pose(e,0,0,0,0)
  // Re-anchor on the first terrain sample after placement.
  for(const foot of e.feet)foot.phase=-1
 }
 function release(i){
  const e=live.splice(i,1)[0];e.root.visible=false;pool.push(e)
 }
 function animate(e,dt,distance,player,deferHands=false){
  const dx=.28*Math.sin(e.angle),dz=.28*Math.cos(e.angle)
  const slope=clamp((nav.level(e.x+dx,e.z+dz)-nav.level(e.x-dx,e.z-dz))/.56,-.56,.56)
  const look=clamp(Math.atan2(e.y+1.56*e.dna.size-player.y-(player.eyeHeight??1.67)+.07,Math.hypot(player.x-e.x,player.z-e.z)),-.46,.46)
  pose(e,dt,distance,slope,look,deferHands)
 }
 return {live,spawn,release,animate,clear(){
  while(live.length)release(0)
  faces.length=0
  for(const bag of outfits)bag.length=0
 }}
}
