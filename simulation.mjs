import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Accelerated playthrough with the same game module and real damage, ammo and spawn rules.
const source=await build({stdin:{resolveDir:process.cwd(),contents:`
import {game} from './src/game.js'
import {rig} from './src/rig.js'
import {navigation,vertical} from './src/navigation.js'
import {perform,path as originalPath,duration as walkTime} from './reference/gait.js'
import {joints} from './src/crew-material.js'
import {impact,attackProfile,collapse,travel} from './src/motion.js'
import {stepFibres} from './src/fibres.js'
import {express,fixate} from './src/expression.js'
import {crowd,separate} from './src/crowd.js'
import {fingers,contactFingers} from './src/hands.js'
import {overlap,nearby,capsule,bounds} from './src/contact.js'
import {horde} from './src/monsters.js'
import {rng,V,clamp} from './src/render.js'
import {Scene,PerspectiveCamera,WebGLRenderer} from 'three'
import {optics} from './src/optics.js'
const settings={quality:'high',sense:100,shake:true,flashes:true}
const audio=new Proxy({}, {get:()=>()=>{}})
const stage=rig(new Scene(),{})
const nav=navigation(stage.obstacles)
const input={dx:0,dy:0,stickX:0,stickY:0,keys:{}}
let player,live,time,results={},largest=0
const ui={reset(){},info(){},hit(){},
 hud(p,t,arr){player=p;live=arr;time=t;largest=Math.max(largest,arr.length)},
 finish(t,p){results={dead:true,time:t,life:p.life,shots:p.shots,kills:p.points,headshots:p.critical,largest}}
}
const run=game(settings,audio,input,ui)
window.physics=()=>{
 const results=[]
 for(const [x,z,dx,dz] of [[8,6,0,-1],[8,-13.5,0,1],[-1.2,6.15,-1,0],[-9.45,12.4,0,-1]]){
  const p={x,z,y:0,vy:0,grounded:true,landing:0,grace:0,buffer:0}
  for(let n=0;n<42;n++){
   nav.move(p,dx*.14,dz*.14,.38);vertical(p,nav.level(p.x,p.z,.38),.02,false,audio)
  }
  results.push(p.y)
 }
 const p={x:4.3,z:8.05,y:0,vy:0,grounded:true,landing:0,grace:0,buffer:0}
 let max=0
 for(let n=0;n<55;n++){
  if(n<26)nav.move(p,0,-.093,.38)
  vertical(p,nav.level(p.x,p.z,.38),.02,n===0||n===10,audio)
  max=Math.max(max,p.y)
 }
 results.push(p.y,max)
 for(let n=0;n<50;n++){
  nav.move(p,0,-.093,.38)
  vertical(p,nav.level(p.x,p.z,.38),.02,false,audio)
 }
 results.push(p.y)
 return results
}
window.routes=()=>{
 const rnd=rng(2572)
 let failed=[],success=0
 for(let j=0;j<100;j++){
  const p={x:rnd()*41-16,z:rnd()*32-16}
  if(!nav.free(p.x,p.z,.4))continue
  nav.update(p)
  for(let i=0;i<30;i++){
   const k=rnd()*31-15.5,s=i%2?16.35:-16.35
   const e=i===0?{x:18.55,z:-2.65}:i===1?{x:19.2,z:5}:i%4<2?{x:k,z:s}:{x:s,z:k}
   if(!nav.free(e.x,e.z,.65))continue
   const start={...e}
   let n=0
   while((Math.hypot(e.x-p.x,e.z-p.z)>1.4||!nav.clear(e.x,e.z,p.x,p.z,.06)) && ++n<1850){
    const dir=nav.direction(e,p);nav.move(e,Math.sin(dir)*.055,Math.cos(dir)*.055,.32)
   }
   if(n>=1850)failed.push({p,start,e})
   else success++
  }
 }
 return [success,failed.length,failed.slice(0,4)]
}
const advance=t=>{for(let n=0;n<Math.round(t*60);n++)run.update(1/60)}
window.weapons=()=>{
 const state=[]
 const check=()=>state.push([player.weapon,player.ammo,player.reload>0])
 run.reset();run.update(0);check()
 input.slot=2;advance(.5);check()
 Object.assign(player,{x:-7.65,y:2.15,z:6.15});advance(.5);check()
 input.fire=true;advance(1.09);input.fire=false;advance(.7);check()
 input.reload=true;advance(.97);check()
 input.fire=true;advance(.04);input.fire=false;advance(.49);check()
 advance(.9);Object.assign(player,{x:18.55,y:5.7,z:-2.65});advance(.5);check()
 input.fire=true;advance(.55);input.fire=false;check()
 input.reload=true;advance(.85);check()
 input.slot=1;advance(.47);check()
 input.cycle=1;advance(.47);check()
 input.reload=true;advance(2.5);check()
 run.reset();run.update(0);check()
 return state
}
window.map=()=>{
 const points=[]
 for(const path of [[[0,10],[0,6.15],[-7.65,6.15]],[[0,10],[8,10],[8,-2.65],[18.55,-2.65],[19.1,-.28],[23.6,-.28],[23.6,12.86],[19.38,12.86],[19.38,5.15]]]){
  const p={x:0,z:10,y:0,vy:0,grounded:true,landing:0,grace:0,buffer:0}
  for(const [x,z] of path){
   for(let j=0;j<180;j++){
    const d=Math.hypot(x-p.x,z-p.z)
    if(d<.071)break
    nav.move(p,(x-p.x)*.098/d,(z-p.z)*.098/d,.38)
    vertical(p,nav.level(p.x,p.z,.38),.02,false,audio)
   }
   points.push([+p.x.toFixed(2),+p.z.toFixed(2),+p.y.toFixed(2),Math.hypot(x-p.x,z-p.z)<.1])
  }
 }
 return points
}
window.look=(name)=>{
 Math.random=rng(2572)
 run.reset();run.update(0)
 const shotgun=name.startsWith('pump')
 Object.assign(player,shotgun?{x:-7.65,y:2.15,z:6.15}:{x:18.55,y:5.7,z:-2.65});advance(.49)
 Object.assign(player,{x:0,y:0,z:6})
 if(name==='bridge')Object.assign(player,{x:16.68,y:5.7,z:-2.68,yaw:-1.38,pitch:-.08})
 if(name==='ward')Object.assign(player,{x:19.56,z:10.45,pitch:-.16})
 if(name==='deck')Object.assign(player,{x:16.63,y:5.7,z:-2.63,yaw:1.75,pitch:-.39})
 advance(1.75)
 if(name.endsWith('aim')){input.aim=true;advance(.38);input.aim=false}
 if(name.endsWith('shot')){input.fire=true;advance(.033);input.fire=false}
 if(name.endsWith('load')){input.fire=true;advance(.04);input.fire=false;advance(.84);input.reload=true;advance(shotgun?.66:.53)}
 run.draw()
}
const tick=(e,key,at=V())=>e.parts[key].localToWorld(at)
function resetScene(z=8.44,index=0){
 Math.random=rng(3071)
 input.fire=input.aim=input.reload=false;input.dx=input.dy=0
 run.reset();run.update(0)
 for(const other of live){other.x=-14;other.z=-4;other.age=0}
 const e=live[index]
 Object.assign(e,{x:0,z,y:0,age:1,waypoint:null,angle:0})
 player.pitch=-.065
 advance(.016)
 return e
}
// Production materials, lights, camera and post processing at inspection distance.
let cast,studio
window.costumes=()=>{
 Math.random=rng(1135)
 run.reset();run.update(0)
 for(const e of live)e.root.visible=false
 const first=live[0]
 cast=horde(first.root.parent,first.material.uniforms,nav)
 const sets=[]
 for(const type of [0,1,2,0]){
  cast.clear()
  for(let i=0;i<12;i++)cast.spawn(0,8,type,1)
  sets.push(cast.live.map(e=>[e.identity,e.outfit,e.headMesh.geometry.id,e.bodyMesh.geometry.id,
   e.material.uniforms.features.value.x,e.material.uniforms.cloth.value]))
 }
 cast.clear()
 return sets
}
// Sweep the same long-haired head at different timesteps. Check anchored
// roots, the separation of single hairs from wet locks, settling, and LOD.
window.fibreTest=fps=>{
 Math.random=rng(1227)
 cast.clear()
 for(let n=0;n<6;n++)cast.spawn(0,8,0,1)
 const e=cast.live.find(e=>e.identity===2)
 const u=e.material.uniforms,dt=1/fps,matrix=e.parts.head.matrixWorld
 const {groups,rest}=e.headMesh.geometry.userData.strands
 const eye=u.eye.value.clone(),time=u.time.value
 const counts=cast.live.sort((a,b)=>a.identity-b.identity).map(o=>o.headMesh.geometry.userData.strands.groups.length)
 const origin=V(0,1.58,8)
 let drift=0,stretch=0,independent=0,swing=0,still=0,ms=0,lag=0,low=1
 const vec=V(),last=V()
 for(let k=0;k<fps*2;k++){
  const t=k*dt,turn=Math.min(1,Math.max(0,(t-.3)*4))
  matrix.makeRotationY(Math.PI*.55*turn*turn*(3-2*turn))
  matrix.setPosition(origin)
  u.eye.value.set(0,1.67,10);u.time.value=t;u.salt.value=2
  u.mimic.value.w=t>.7?1:0
  const begin=performance.now()
  stepFibres(e,dt)
  ms+=performance.now()-begin
  const {data,velocity}=e.fibres
  if(k===Math.round(.49*fps))lag=u.closeHair.value
  if(t>.7&&k+1<fps*2)continue
  for(let j=0;j<groups.length;j++){
   const start=j*20
   drift=Math.max(drift,vec.fromArray(data,start).length())
   last.fromArray(rest,start)
   for(let p=start+4;p<start+20;p+=4){
    vec.fromArray(data,p)
    if(t>.3&&t<.67)swing=Math.max(swing,vec.length())
    vec.x+=rest[p];vec.y+=rest[p+1];vec.z+=rest[p+2]
    stretch=Math.max(stretch,Math.abs(last.distanceTo(vec)-rest[p+3]))
    last.copy(vec)
   }
   if(t>.3&&t<.67&&groups[j]>=0){
    independent=Math.max(independent,vec.fromArray(data,start+16).distanceTo(last.fromArray(data,20*groups[j]+16)))
   }
   if(k===2*fps-1)still+=vec.fromArray(velocity,start+16).length()/groups.length
  }
 }
 u.hairFloor.value=origin.y-.095
 stepFibres(e,dt)
 for(let j=0;j<groups.length;j++){
  const k=j*20+16
  low=Math.min(low,rest[k+1]+e.fibres.data[k+1]+origin.y-u.hairFloor.value)
 }
 u.eye.value.set(0,1.6,12);stepFibres(e,dt)
 const blend=u.closeHair.value
 u.eye.value.set(0,1.6,16);stepFibres(e,dt)
 const disabled=!e.fibres.ready&&u.closeHair.value===0
 u.eye.value.copy(eye);u.time.value=time
 cast.clear()
 return {counts,lag,drift,stretch,independent,swing,still,low,blend,disabled,ms:ms/(fps*2)}
}
function acting(e,phase){
 const profile=attackProfile[e.type]
 const [part,t]=[['',0],['',profile.wind*.91],['',profile.contact],['arm-1',.084],['head',.18],['chest',1.22]][phase]
 e.breath=2.2;e.age=1.35;e.leading=1
 e.face.phase=2.2;e.face.blink=3.63
 if(part){
  if(phase===5)e.hp=0
  impact(e,part,tick(e,part,V(.02,0,0)),V(.11,.04,-1),0,nav)
 }
 const steps=Math.round(t*120)
 for(let j=0;j<=steps;j++){
  if(e.hp<=0)e.death=j/120
  else if(!part)e.attack=j/120
  express(e,1/120,profile)
 }
}
window.portraits=(angle,helmet,actor=-1)=>{

 if(!studio){
  const scene=live[0].root.parent
  const camera=new PerspectiveCamera(20,1280/720,.045,245)
  const renderer=new WebGLRenderer()
  renderer.autoClear=false;renderer.setSize(1280,720)
  document.getElementById('world').replaceChildren(renderer.domElement)
  camera.position.set(0,1.67,10)
  camera.updateMatrixWorld()
  const post=optics(renderer,live[0].material.uniforms)
  post.resize(false)
  const gun={scene:new Scene(),camera}
  studio=()=>post.render(scene,camera,gun)
 }
 cast.clear()
 for(let n=0;n<6;n++)cast.spawn(0,8,helmet?2:0,1)
 const model=cast.live.find(e=>e.identity===actor)
 for(const e of cast.live){
  const k=e.identity
  e.step=.23;e.leading=1;e.stanceSide=1;e.breath=.55;e.angle=angle
  e.gait=.08
  cast.animate(e,0,0,player)
  if(model){
   e.headMesh.geometry=model.headMesh.geometry;e.gape=model.gape
   e.parts.head.scale.copy(model.parts.head.scale)
   for(const name of ['features','complexion','hairTint'])e.material.uniforms[name].value.copy(model.material.uniforms[name].value)
   e.material.uniforms.salt.value=model.material.uniforms.salt.value
   acting(e,k)
  }
  e.parts.chest.rotation.set(0,0,0)
  e.parts.head.rotation.set(0,0,0)
  e.bodyMesh.visible=helmet
  const head=tick(e,'head',V(0,.039,.043))
  e.root.position.add(V((k%3-1)*.378,1.67+(k<3?.175:-.155),8.06).sub(head))
  e.root.updateMatrixWorld(true)
 }
 studio()
}
// Replay the approved take independently from the production movement
// and contact code. Compare the same proportions and a level, clear deck.
window.referenceWalk=fps=>{
 Math.random=rng(77431)
 cast.clear()
 cast.spawn(0,0,0,1);cast.spawn(0,0,0,1)
 const [study,e]=cast.live
 for(const s of [-1,1])study.parts['arm'+s].position.x=e.parts['arm'+s].position.x
 e.step=0
 const solveContacts=crowd([e])
 const dt=1/fps
 let root=0,peak=0,after=0,sum=0,n=0,worst,adjusted,angle=0
 const strikes=[0,0]
 for(let frame=0;frame<=Math.round(walkTime*fps);frame++){
  const t=frame/fps,step=frame===0?0:travel(e,dt,e.speed,5)
  e.z+=step;e.age+=dt
  const p={x:0,z:e.z+5,y:0,yaw:0}
  perform(study,t,dt)
  cast.animate(e,frame===0?0:dt,step,p,true)
  root=Math.max(root,Math.abs(e.z-originalPath(t)))
  for(const foot of e.feet)if(foot.strike)strikes[+(foot.s>0)]++
  for(const key of joints){
   const d=tick(study,key).distanceTo(tick(e,key))
   if(d>peak){peak=d;worst=[frame,key]}
   sum+=d*d;n++
   const a=study.parts[key].quaternion.angleTo(e.parts[key].quaternion)
   angle=Math.max(angle,a)
  }
  solveContacts(dt,p)
  for(const key of joints){
   const d=tick(study,key).distanceTo(tick(e,key))
   if(d>after){adjusted=[frame,key];after=d}
  }
 }
 cast.clear()
 return {root,peak,rms:Math.sqrt(sum/n),worst,angle,after,adjusted,strikes}
}
// Measure rendered joints in world space, independently of IK targets.
window.limbTest=fps=>{
 const dt=1/fps
 let drift=0,gap=0,flat=0,steps=0,flex=0,segment=0,closed=0,low=1,change=0,peak
 const routes=[[0,3.8,1],[8,1.14,1],[8,4.96,-1]]
 for(const type of [0,1,2]){
  Math.random=rng(332+type)
  const {contact,recover}=attackProfile[type]
  for(const [x,z,sign] of routes){
   cast.clear();cast.spawn(x,z,type,1,nav.level(x,z))
   const e=cast.live[0],scale=e.dna.size
   e.angle=sign===1?0:Math.PI;e.step=.048
   const target={x,y:0,z:z+sign*7}
   const previous={}
   for(let j=0;j<Math.ceil(fps*(x?3.1:5.28)/e.speed);j++){
    const dz=e.speed*dt
    e.z+=sign*dz;e.age+=dt;e.y=nav.level(x,e.z)
    cast.animate(e,dt,dz,target)
    for(const {s,planted,phase,turn,roll} of e.feet){
     const key='foot'+s
     const foot=tick(e,key,V(0,-.083,roll>0?.171:-.063))
     const ankle=tick(e,key)
     const last=previous[s]
     const still=planted&&!turn&&Math.abs(roll)<.00001
     if(still&&last?.still&&phase>last.phase){
      drift=Math.max(drift,ankle.distanceTo(last.ankle))
      if(!x)flat++
     }
     if(planted&&!turn){
      const floor=nav.support(ankle.x,ankle.z+sign*.058)
      if(x)steps++
      gap=Math.max(gap,Math.abs(foot.y-floor))
     }
     if(last&&j>3&&ankle.distanceTo(last.ankle)>change){change=ankle.distanceTo(last.ankle);peak=[type,x,z,j,key,phase,turn,e.sway]}
     previous[s]={ankle,phase,still}
    }
   }
  }
  cast.clear();cast.spawn(0,7,type,1)
  const e=cast.live[0],u=e.material.uniforms
  e.leading=1
  const indices=new Set(),joints=e.bodyMesh.geometry.attributes.joint
  for(let i=0;i<joints.count;i++){
   const j=joints.getZ(i)
   if(j>=16&&joints.getY(i)===1&&joints.getW(i)>.9)indices.add(j)
  }
  if(indices.size!==30||u.pose.value.length!==46)throw new Error('Digit weights missing')
  const tips=[]
  for(let i=0;i<fps*recover;i++){
   e.attack=i*dt;e.age+=dt;cast.animate(e,dt,0,player)
   const tip=V(.005,-.181,.006).applyMatrix4(u.pose.value[36])
   const hand=e.parts.hand1.worldToLocal(tip)
   if(e.attack>contact-.12&&e.attack<contact+.28)tips.push(hand)
   closed=Math.max(closed,e.grasp[1].hold)
  }
  flex=Math.max(flex,...tips.map(t=>t.distanceTo(tips[0])))
  e.hp=0;impact(e,'calf1',tick(e,'calf1'),V(.11,0,-1),0,nav)
  for(let i=0;i<fps*2.35;i++){
   e.death+=dt;collapse(e,dt)
   for(const s of [-1,1]){
    for(const [a,b,size] of [['arm','elbow',.319],['elbow','hand',.261],['leg','calf',.433],['calf','foot',.429]]){
     const len=tick(e,a+s).distanceTo(tick(e,b+s))/e.dna.size
     segment=Math.max(segment,Math.abs(len-size))
    }
    const toe=tick(e,'foot'+s,V(0,-.023,.147))
    const palm=tick(e,'hand'+s,V(0,-.139,.021))
    low=Math.min(low,toe.y,palm.y)
   }
  }
  cast.clear()
 }
 return {drift,gap,flat,steps,flex,closed,segment,low,change,peak}
}
window.contactTest=fps=>{
 const dt=1/fps
 let peakLeg,stageIndex,frameIndex,maxArm=0,maxLeg=0,raw=0,feet=0,arm=0,leg=0,limb=0,mask=0,both=0,individual=0,release=0
 const p={x:0,y:0,z:7.4,yaw:0,pitch:0},set=crowd(cast.live)
 function collect(actors,pre){
  for(let i=0;i<actors.length;i++){
   const e=actors[i]
   if(!pre){
    for(const c of e.contacts.chains){
     const x=c.upper.a.distanceTo(c.upper.b)/e.dna.size,y=c.lower.a.distanceTo(c.lower.b)/e.dna.size
     limb=Math.max(limb,Math.abs(x-(c.leg?.433:.319)),Math.abs(y-(c.leg?.429:.261)))
     if(c.planted)feet=Math.max(feet,Math.abs(c.base.y-c.lower.b.y))
    }
   }
   for(let j=0;j<i;j++){
    const f=actors[j]
    if(e.contacts.body.a.distanceToSquared(f.contacts.body.a)>5)continue
    for(const a of e.contacts.segments)for(const b of f.contacts.segments){
     if(!a.chain||!b.chain||!nearby(a,b))continue
     const d=overlap(a,b)
     if(!d)continue
     const legs=a.chain.leg&&b.chain.leg
     if(pre){
      raw=Math.max(raw,d)
      if(d>.002){if(legs)leg++;else arm++}
     }else if(legs){
      if(d>maxLeg){
       peakLeg=[stageIndex,frameIndex,i,j,...[[a,e],[b,f]].map(([c,m])=>[c.index,c.chain.s,c.chain.planted,m.x,m.z,m.feet[+(c.chain.s>0)].phase,c.b.toArray()])]
       maxLeg=d
      }
     }
     else maxArm=Math.max(maxArm,d)
    }
   }
  }
 }
 for(const test of [0,1,2]){
  Math.random=rng(787+test)
  cast.clear()
  const n=test===0?12:test===1?6:2
  for(let i=0;i<n;i++){
   const angle=i*Math.PI/4,d=i<8?1.18:1.9
   const x=test===0?d*Math.sin(angle):test===1?7.62+.76*(i%2):0
   const z=test===0?p.z-d*Math.cos(angle):test===1?3.7-.64*(i>>1):3.1+i*.89
   cast.spawn(x,z,(i+2)%3,1,nav.level(x,z))
   const e=cast.live[i]
   e.angle=test===0?-angle:test===2?i*Math.PI:0
   e.leading=i%2?1:-1
   e.step=test===2?.77:e.step
  }
  for(let frame=0;frame<fps*1.35;frame++){
   for(const [i,e] of cast.live.entries()){
    if(test===1)nav.move(e,0,dt*1.31,.32)
    e.age+=dt;e.attack=test===0?Math.min(frame*dt,attackProfile[e.type].recover):0
   }
   separate(cast.live,p,nav)
   for(const e of cast.live){
    e.y=nav.level(e.x,e.z)
    cast.animate(e,dt,test===0?0:dt*1.64,p,true)
   }
   stageIndex=test;frameIndex=frame
   set(dt,p,actors=>collect(actors,true))
   collect(cast.live,false)
  }
 }
 // The rig must remain finite as two actors fall into the same space.
 cast.clear()
 for(const x of [-.47,.47])cast.spawn(x,5,0,1)
 let floor=0
 for(let k=0;k<fps*2.35;k++){
  for(const e of cast.live){
   if(k===Math.round(fps*.25)){
    e.hp=0;impact(e,'chest',tick(e,'chest',V(0,.37,0)),V(-Math.sign(e.x),0,.23).normalize(),0,nav)
   }
   if(e.hp>0)cast.animate(e,dt,0,p,true)
   else {e.death+=dt;collapse(e,dt)}
  }
  set(dt,p)
  for(const e of cast.live)for(const l of e.contacts.chains){
   if(!Number.isFinite(l.end.a.length()))throw new Error('Unstable fall contact')
  }
 }
 for(const e of cast.live)floor=Math.max(floor,tick(e,'hips').y)
 // Place one small obstacle against the index pad, keeping all other
 // targets fixed. Verify actual motion and an undisturbed neighbouring tip.
 cast.clear();cast.spawn(0,6,0,1)
 const actor=cast.live[0],finger=actor.grasp[1],obstacle=capsule(.004)
 const joint=finger.links[2],pad=joint.b.clone(),sibling=finger.links[5].b.clone()
 const normal=V().subVectors(pad,finger.links[0].a).cross(finger.links[0].axis).normalize()
 obstacle.a.copy(pad).addScaledVector(normal,-joint.r)
 obstacle.b.copy(obstacle.a);bounds(obstacle)
 const oldDepth=overlap(joint,obstacle)
 for(let k=0;k<fps*.31;k++){
  fingers(actor,dt)
  contactFingers(actor,finger,[[obstacle]],false)
 }
 const deflection=pad.distanceTo(joint.b),siblingDrift=finger.links[5].b.distanceTo(sibling),after=overlap(joint,obstacle)
 for(let k=0;k<fps*.25;k++)fingers(actor,dt)
 const restored=pad.distanceTo(joint.b)
 cast.clear()
 // Exercise both contact and release in real gameplay. Test contacts at
 // each joint against player volumes after the solver, not spring targets.
 let gap=0,anatomy=0,grips=[0,0,0]
 for(const id of [1,0,2]){
  const e=resetScene(8.12,id)
  for(let step=0;step<fps*2;step++){
   run.update(dt)
   for(const g of e.grasp){
    if(g.touch){
     mask|=g.touch;grips[id]++
     if(g.touch!==31)individual++
     both|=g.s<0?1:2
    }
    for(const l of g.links){
     anatomy=Math.max(anatomy,l.angle-l.max,l.min-l.angle)
     for(const c of g.near)if(c.player)gap=Math.max(gap,overlap(l,c))
    }
   }
  }
  player.z=14
  for(let step=0;step<fps*.6;step++)run.update(dt)
  for(const g of e.grasp){
   if(g.touch)throw new Error('Grip stuck after retreat')
   for(const l of g.links)release=Math.max(release,Math.abs(l.angle-l.goal))
  }
 }
 const reused=resetScene(7.5,1)
 if(reused.grasp.some(g=>g.touch)||reused.contacts.chains.some(l=>l.bend))throw new Error('Pooled reaction not reset')
 return {peakLeg,maxArm,maxLeg,raw,arm,leg,limb,feet,grips,mask,both,individual,release,gap,anatomy,
  floor,oldDepth,deflection,siblingDrift,after,restored}
}
window.faceTest=()=>{
 cast.clear()
 for(let i=0;i<6;i++)cast.spawn(0,8,0,1)
 const faces=cast.live.map(e=>{
  const {attributes,userData}=e.headMesh.geometry
  const mask=userData.teeth.flat().map(t=>t.gone?'_':'X').join('')
  const finite=Object.values(attributes).every(a=>a.array.every(Number.isFinite))
  const links=new Set(),j=attributes.joint
  for(let i=0;i<j.count;i++)links.add(j.getX(i)+'/'+j.getY(i))
  const u=e.material.uniforms,eye=u.eye.value.clone(),flash=u.flash.value,bang=u.bang.value
  u.bang.value=u.flash.value=0
  function follow(x,n){
   u.eye.value.copy(tick(e,'head',V(x,.05,.92)))
   for(let i=0;i<n;i++)fixate(e,1/60)
   return u.eyes.value.z
  }
  const left=follow(-.26,30),right=follow(.26,30)
  const dark=u.vision.value.x
  u.flash.value=1
  follow(.26,6)
  const lit=u.vision.value.x
  u.flash.value=0
  follow(.26,90)
  u.eye.value.copy(eye);u.flash.value=flash;u.bang.value=bang
  return {mask,finite,links:[...links],left,right,dark,lit,adapted:u.vision.value.x}
 })
 cast.clear()
 return faces
}
// Trace the actual actor state, including the whole ragdoll transition
// and reuse by the pool. Re-run at different render timesteps.
window.performanceTest=(fps)=>{
 const samples=[]
 for(const type of [0,1,2]){
  Math.random=rng(843)
  const dt=1/fps,profile=attackProfile[type]
  cast.spawn(0,7,type,1)
  const e=cast.live[0],u=e.material.uniforms
  function move(t){
   e.attack=t;e.age+=dt
   cast.animate(e,dt,0,player)
  }
  for(let t=0;t<profile.wind*.83;t+=dt)move(t)
  const prep=u.mimic.value.x
  for(let t=profile.wind*.83;t<=profile.contact+.01;t+=dt)move(t)
  const bite=[u.mimic.value.y,e.face.jaw/e.gape]
  const detail=[u.vision.value.w,u.mouthPose.value.x,u.mouthPose.value.w,u.vision.value.y,u.vision.value.x]
  if(type===2){
   const chin=tick(e,'jaw',V(0,-.063,.09))
   for(const side of [-1,1]){
    const wrist=tick(e,'hand'+side)
    if(side*(wrist.x-chin.x)<.09)throw new Error('Heavy grab crossed the face')
   }
  }
  const reflex=[]
  for(const s of [-1,1]){
   const limb='arm'+s
   impact(e,limb,tick(e,limb),V(.2,0,-1),0,nav)
   for(let i=0;i<Math.round(fps*.083);i++)move(0)
   reflex.push([u.lips.value.x,u.eyes.value.x,u.eyes.value.y,u.mimic.value.z])
   for(let i=0;i<Math.round(fps*.65);i++)move(0)
  }
  const recovered=u.mimic.value.z
  e.hp=0;impact(e,'chest',tick(e,'chest',V(.07,.46,.05)),V(.1,0,-1),0,nav)
  let peak=0
  for(let i=0;i<fps*3;i++){
   e.death+=dt;collapse(e,dt)
   peak=Math.max(peak,u.lag.value.length())
  }
  const relaxed=[u.mimic.value.w,u.eyes.value.x,u.eyes.value.y,u.eyes.value.w,peak,u.lag.value.length(),u.hairFloor.value]
  cast.clear();cast.spawn(0,7,type,1)
  const fresh=cast.live[0],a=fresh.material.uniforms
  const clean=[a.lag.value.length(),a.mimic.value.w,a.hairFloor.value,fresh.face.power,a.vision.value.z,a.mouthPose.value.w>.15]
  samples.push({type,prep,bite,detail,reflex,recovered,relaxed,clean})
  cast.clear()
 }
 return samples
}
window.zombies=()=>{
 const zones=[]
 for(const zone of ['head','chest','arm1','calf-1']){
  const e=resetScene(7.5,1),p=tick(e,zone)
  impact(e,zone,p,V(0,0,-1),0,nav)
  advance(.08)
  zones.push([zone,e.stagger,e.push.length(),e.wound,e.velocity.neck,e.velocity.right,e.limp])
 }
 const falls=[]
 for(let n=0;n<3;n++){
  const e=resetScene(7,n===0?1:0)
  if(n===2){
   Object.assign(e,{x:8,z:2.9,y:nav.level(8,2.9)})
   Object.assign(player,{x:8,z:5.7})
   advance(.034)
  }
  const key=['head','calf1','chest'][n]
  const before=tick(e,'head').y
  e.hp=0;impact(e,key,tick(e,key),V(0,0,-1),n===0?1:0,nav)
  advance(.28)
  const half=tick(e,'head').y
  advance(1.46)
  const end=tick(e,'head')
  const floor=nav.level(end.x,end.z,.06)
  const elbow=tick(e,'elbow1'),hand=tick(e,'hand1')
  const pelvis=tick(e,'hips')
  falls.push([key,before,half,end.y,floor,elbow.distanceTo(hand)/e.dna.size,pelvis.y-nav.level(pelvis.x,pelvis.z,.04)])
 }
 const e=resetScene(8.7)
 let contact
 for(let j=0;j<68;j++){
  const hp=player.life;advance(.016)
  if(hp!==player.life)contact=[e.attack,hp-player.life]
 }
 const stopped=resetScene(8.7)
 advance(.24)
 const wind=stopped.attack
 impact(stopped,'arm1',tick(stopped,'arm1'),V(0,0,-1),0,nav)
 advance(.26)
 const interrupted=[wind,stopped.attack,player.life]
 const aim=resetScene(6.94)
 const p=tick(aim,'chest',V(0,.39,.09))
 player.yaw=Math.atan2(player.x-p.x,player.z-p.z)
 player.pitch=Math.atan2(p.y-1.67,Math.hypot(p.x-player.x,p.z-player.z))
 input.fire=true;advance(.016);input.fire=false;advance(.08)
 const shot=[aim.hp,aim.wound,player.hits,aim.stagger]
 return {zones,falls,contact,shot,interrupted}
}
// Draw twice at identical simulation time. Only the depth filter changes.
window.focusTest=(ads=false)=>{
 resetScene(6.6)
 player.pitch=-.145
 input.aim=ads
 advance(.68)
 const canvas=document.querySelector('#world canvas'),gl=canvas.getContext('webgl2')
 const w=canvas.width,h=canvas.height
 function read(blur){
  settings.blur=blur;run.draw()
  const data=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 const a=read(0),b=read(70)
 const area=(x,y,r,s)=>{
  let sum=0,n=0,sharp=0,soft=0
  for(let j=Math.floor(h*y);j<h*(y+s);j++)for(let i=Math.floor(x*w);i<w*(x+r);i++){
   const k=4*(j*w+i)+1
   sum+=Math.abs(a[k]-b[k])
   sharp+=Math.abs(a[k]-a[k+4])
   soft+=Math.abs(b[k]-b[k+4])
   n++
  }
  return [sum/n,soft/Math.max(1,sharp)]
 }
 input.aim=false
 return {background:area(.15,.66,.68,.26),subject:area(.47,.48,.06,.09),near:area(.65,.02,.15,.13)}
}
let saved
window.frame=(key,t)=>{
 if(key==='attack'||key==='worker'||key==='helmet'||key==='walk'){
  const e=resetScene(key==='walk'?5.38:key==='attack'?8.69:8.34,key==='helmet'?1:0)
  player.x=-.19;player.pitch=key==='walk'?-.241:key==='helmet'?-.053:-.145
  advance(t)
  saved=e
 }else if(key==='fall'||key==='swing'||key==='stumble'){
  const e=resetScene(7.75)
  const target=key==='stumble'?'calf1':key==='swing'?'arm-1':'head'
  if(key==='fall')e.hp=0
  impact(e,target,tick(e,target),V(.2,-.01,-1),1,nav)
  player.pitch=-.231-.438*clamp(t)
  advance(t)
  saved=e
 }else if(key==='swarm'){
  Math.random=rng(599)
  run.reset();run.update(0)
  player.z=6.01
  advance(t)
  saved=live[0]
 }
 run.draw()
 const head=tick(saved,'head'),hand=tick(saved,'hand'+saved.leading,V(0,-.093,0))
 return [saved.attack,head.toArray(),hand.toArray()].flat().map(x=>+x.toFixed(2))
}

window.simulate=seed=>{
 Math.random=rng(seed)
 largest=0;results={};input.fire=false;input.dx=input.dy=0
 run.reset();run.update(0)
 // Stress the crowd and aim for three minutes from the bench. Give this
 // stationary test a stock of metal and pay the normal price per magazine.
 player.stock.metal=100
 let prev=null,wait=0
 const step=1/50
 for(let i=0;i<195/step&&!results.dead;i++){
  const p=player
  if(p.reserve[0]<12&&!run.make('ammo'))throw Error('Stationary resupply failed')
  const candidates=live.filter(e=>e.hp>0&&e.age>.78&&nav.clear(e.x,e.z,p.x,p.z,.09))
  const dist=e=>Math.hypot(e.x-p.x,e.z-p.z)
  const target=candidates.sort((a,b)=>dist(a)-dist(b))[0]
  input.fire=false
  if(target){
   if(target!==prev)wait=.18
   prev=target;wait-=step
   const head=target.parts.head.localToWorld(V(0,.01,.04))
   const angle=Math.atan2(p.x-head.x,p.z-head.z)-p.yaw
   const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
   input.dx=-Math.max(-.11,Math.min(.11,turn))/.0022
   input.dy=(p.pitch-Math.atan2(head.y-1.67,Math.hypot(head.z-p.z,head.x-p.x)))/.0022
   input.fire=wait<=0&&Math.abs(turn)<.057
  }
  run.update(step)
 }
 run.draw()
 return results.dead?results:{time,kills:player.points,life:player.life,shots:player.shots,largest}
}
`},write:false,bundle:true,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const folder=await mkdtemp(join(tmpdir(),'tide-check-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const failures=[]
 page.on('pageerror',err=>failures.push(err.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,1000))})
 await page.setContent('<style>body{margin:0}</style><div id="world"></div>')
 await page.addScriptTag({content:source.outputFiles[0].text})
 assert.deepEqual(failures,[])
 console.log(folder)
 async function verifyFibres(){
  const swing=[]
  for(const fps of [30,60,120]){
   const f=await page.evaluate(fps=>window.fibreTest(fps),fps)
   console.log('Hair at '+fps+' fps',f)
   assert.ok(f.counts[2]>800&&f.counts[1]===0&&f.counts.filter(n=>n>0).length===5)
   assert.ok(f.drift===0&&f.stretch<.001&&f.low>-.00001,'roots, strand length or floor')
   assert.ok(f.independent>.004&&f.swing>.02&&f.swing<.2&&f.still<.003,'independent tips and damping')
   assert.ok(f.lag===1&&f.blend>.1&&f.blend<.9&&f.disabled,'near and distant hair')
   swing.push(f.swing)
  }
  assert.ok(Math.max(...swing)-Math.min(...swing)<.01,'frame rate affected tip travel')
 }
 async function verifyLimbs(){
  const speeds=[]
  for(const fps of [30,60,120]){
   const walk=await page.evaluate(hz=>window.referenceWalk(hz),fps)
   console.log('Walk vs study',fps,JSON.stringify(walk))
   assert.ok(walk.root<.0001&&walk.peak<.0005&&walk.angle<.001,'walk diverged from study')
   assert.ok(walk.after<.035,'excessive correction after contacts')
   assert.deepEqual(walk.strikes,[4,4])
   const r=await page.evaluate(hz=>window.limbTest(hz),fps)
   console.log('Body',fps,r)
   assert.ok(r.steps>300&&r.flat>80&&r.drift<.001&&r.gap<.009,'foot contact')
   assert.ok(r.flex>.035&&r.closed>.62,'fingers not articulating')
   assert.ok(r.segment<.001&&r.low>.009,'limb length or floor contact')
   speeds.push(fps*r.change)
  }
  assert.ok(Math.max(...speeds)<11&&Math.max(...speeds)-Math.min(...speeds)<.85,'discontinuous step')
 }
 async function verifyContacts(){
  for(const fps of [30,60,120]){
   const data=await page.evaluate(hz=>window.contactTest(hz),fps)
   console.log('Contacts',fps,JSON.stringify(data))
   const {raw,arm,leg,maxArm,maxLeg,feet,limb,floor,mask,both,individual,release,gap,anatomy,
    oldDepth,deflection,siblingDrift,after,restored}=data
   assert.ok(raw>.08&&arm>25&&leg>3,'crowd must exercise arm and leg contacts')
   assert.ok(maxArm<.004&&maxLeg<.003&&limb<.0001&&feet<.006,'limb contact or joint length')
   assert.ok(floor>.05&&floor<.52,'ragdoll contact')
   assert.ok(mask===31&&both===3&&individual>3&&release<.05&&anatomy===0&&gap<.006,'grasp and release')
   assert.ok(oldDepth>.003&&after<.00025&&deflection>.003&&siblingDrift<.00001&&restored<.0001,
    'independent response and return of the index finger')
  }
 }
 async function verifyFocus(ads){
  const values=await page.evaluate(a=>window.focusTest(a),ads)
  console.log('Depth of field',ads,JSON.stringify(values))
  assert.ok(values.background[1]<.84&&values.background[0]>2,'distant scenery should lose high frequencies')
  assert.ok(values.near[1]>.95&&values.subject[1]>.76,'foreground and sight should stay sharp')
  await page.screenshot({path:join(folder,'focus-'+ads+'.jpg'),quality:95})
 }
 if(process.argv.includes('--focus')){
  for(const ads of [false,true])await verifyFocus(ads)
 }else if(process.argv.includes('--contacts')){
  await page.evaluate(()=>window.costumes())
  await verifyContacts()
 }else if(process.argv.includes('--limbs')){
  await page.evaluate(()=>window.costumes())
  await verifyLimbs()
 }else if(process.argv.includes('--fibres')){
  await page.evaluate(()=>window.costumes())
  await verifyFibres()
 }else if(process.argv.includes('--expressions')){
  await page.evaluate(()=>window.costumes())
  for(const id of [2,4,0,1,3,5]){
   await page.evaluate(id=>window.portraits(0,false,id),id)
   await page.screenshot({path:join(folder,'actor-'+id+'.jpg'),quality:96})
  }
 }else if(process.argv.includes('--portraits')){
  await page.evaluate(()=>window.costumes())
  await page.evaluate(()=>Promise.all(Array.from(document.images).map(i=>i.decode())))
  for(const [name,angle,helmet] of [['front',0,false],['side',.56,false],['helmet',-.21,true],['profile',-1.17,false]]){
   await page.evaluate(([angle,helmet])=>window.portraits(angle,helmet),[angle,helmet])
   await page.screenshot({path:join(folder,name+'.jpg'),quality:96})
  }
 }else if(process.argv.includes('--motion')){
  for(const [key,times] of Object.entries({walk:[.14,.36,.58],worker:[.16],helmet:[.18],attack:[.31,.45,.57],swing:[.12],stumble:[.22],fall:[.19,.47,.86,1.8],swarm:[2,2.58]})){
   for(const t of times){
    const pose=await page.evaluate(([key,t])=>window.frame(key,t),[key,t])
    console.log(key,t,pose.join(' '))
    await page.screenshot({path:join(folder,key+'-'+Math.round(t*100)+'.jpg'),quality:93})
   }
  }
  console.log('Motion',JSON.stringify(await page.evaluate(()=>window.zombies())))
 }else if(process.argv.includes('--views')){
  for(const n of ['pump','pumpaim','pumpload','rifle','rifleaim','rifleload','rifleshot','deck','bridge','ward']){
   await page.evaluate(n=>window.look(n),n)
   await page.screenshot({path:join(folder,n+'.jpg'),quality:90})
  }
 }else{
 const sets=await page.evaluate(()=>window.costumes())
 const seen=new Map(),wardrobe=new Map()
 for(const [type,rows] of sets.entries()){
  for(const offset of [0,6])assert.equal(new Set(rows.slice(offset,offset+6).map(row=>row[0])).size,6)
  const count=type===2?2:4
  for(let start=0;start<rows.length;start+=count)
   assert.equal(new Set(rows.slice(start,start+count).map(row=>row[1])).size,count)
  for(const [i,[id,outfit,head,body,eyes,cloth]] of rows.entries()){
   if(i>0)assert.notEqual(rows[i-1][0],id)
   if(seen.has(id))assert.deepEqual(seen.get(id),[head,eyes])
   if(wardrobe.has(outfit))assert.deepEqual(wardrobe.get(outfit),[body,cloth])
   seen.set(id,[head,eyes]);wardrobe.set(outfit,[body,cloth])
  }
 }
 assert.equal(new Set([...seen.values()].map(row=>row[0])).size,6)
 assert.equal(new Set([...wardrobe.values()].map(row=>row[0])).size,6)
 console.log('Six portraits, four outfits, two helmet variants and pooled actors verified')
 const faces=await page.evaluate(()=>window.faceTest())
 assert.equal(new Set(faces.map(f=>f.mask)).size,6)
 for(const {mask,finite,links,left,right,dark,lit,adapted} of faces){
  assert.ok(finite&&mask.length===24&&/^X{20,22}$/.test(mask.replaceAll('_','')))
  for(const key of ['2/10','2/11','2/8','3/8','2/9','3/9','3/6','3/7','3/12'])assert.ok(links.includes(key),key)
  assert.ok(left<-.5&&right>.5&&lit<dark-.025&&Math.abs(adapted-dark)<.008)
 }
 console.log('Six distinct dental arches, jaw attachments, gaze tracking and pupil reflex verified')
 for(const fps of [30,60,120]){
  const states=await page.evaluate(fps=>window.performanceTest(fps),fps)
  for(const {type,prep,bite,detail,reflex,recovered,relaxed,clean} of states){
   const label=fps+' fps, type '+type
   assert.ok(prep>.79&&bite[0]>.82&&bite[1]>.19,label+' attack '+bite)
   const [jaw,lift,stretch,convergence,pupil]=detail
   assert.ok(jaw>.12&&lift>.45&&stretch>=jaw&&convergence>0&&pupil>.2&&pupil<.46,label+' mouth and eyes '+detail)
   const [left,right]=reflex
   assert.ok(left[0]<-.35&&left[1]>left[2]&&right[0]>.35&&right[2]>right[1],label+' side response '+reflex)
   assert.ok(left[3]>.5&&right[3]>.5&&recovered===0,label+' recovery')
   const [still,a,b,look,peak,lag,floor]=relaxed
   assert.ok(still===1&&a>.39&&b>.39&&look>.8,label+' death '+relaxed)
   assert.ok(peak>.005&&peak<=.06101&&lag<.003&&floor>=0,label+' hair '+relaxed)
   assert.deepEqual(clean,[0,0,-100,0,0,false])
  }
  console.log('Face, jaw and inertia verified at '+fps+' fps')
 }
 await verifyLimbs()
 await verifyContacts()
 await verifyFibres()
 for(const ads of [false,true])await verifyFocus(ads)
 const motion=await page.evaluate(()=>window.zombies())
 console.log('Motion',JSON.stringify(motion))
 const [head,chest,arm,leg]=motion.zones
 assert.ok(motion.zones.every(([,stagger,push,wound])=>stagger>0&&push>0&&wound===1))
 assert.ok(head[4]<-.2&&chest[4]>0&&arm[5]>.32&&leg[6]>.9)
 assert.ok(motion.contact[0]>=.474&&motion.contact[0]<.495&&motion.contact[1]===16)
 assert.ok(motion.interrupted[0]>.2&&motion.interrupted[1]===0&&motion.interrupted[2]===100)
 assert.deepEqual(motion.shot.slice(0,3),[2,1,1])
 for(const [bone,start,mid,end,floor,length,hip] of motion.falls){
  assert.ok(Number.isFinite(mid)&&end<start-.65,bone+' fall')
  assert.ok(hip>0&&hip<.58,bone+' floor contact '+hip)
  assert.ok(Math.abs(length-.261)<.025,bone+' arm length')
 }
 const path=await page.evaluate(()=>window.map())
 console.log('Walk',JSON.stringify(path))
 const weapons=await page.evaluate(()=>window.weapons())
 console.log('Weapons',JSON.stringify(weapons))
 assert.ok(path.every(row=>row[3]))
 assert.deepEqual(path.map(row=>row[2]),[0,0,2.15,0,0,2.88,5.7,5.7,5.7,0,0,0])
 assert.deepEqual(weapons,[
  [0,12,false],[0,12,false],[1,6,false],[1,4,false],[1,5,true],[1,4,false],
  [2,30,false],[2,24,false],[2,24,true],[1,4,false],[2,24,false],[2,30,false],[0,12,false]
 ])
 const heights=await page.evaluate(()=>window.physics())
 console.log('Stairs, crate, apex, landing',heights)
 assert.deepEqual(heights.slice(0,5),[2.88,2.88,2.15,2.15,1.35])
 assert.ok(heights[5]>1.45&&heights[5]<1.6)
 assert.equal(heights[6],0)
 const routes=await page.evaluate(()=>window.routes())
 console.log('Navigation',JSON.stringify(routes))
 assert.equal(routes[1],0)
 console.log(folder)
 for(const seed of [771,863]){
  const result=await page.evaluate(s=>window.simulate(s),seed)
  console.log(result)
  await page.screenshot({path:join(folder,'run-'+seed+'.jpg'),quality:90})
  assert.ok(result.time>190&&result.life>0&&result.kills>50)
 }
 }
 assert.deepEqual(failures,[])
}finally{await browser.close()}
