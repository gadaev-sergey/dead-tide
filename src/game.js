import {MAIN,WEST,EAST} from './layout.js'
import {ballistics} from './ballistics.js'
import {exploration} from './exploration.js'
import {inspection} from './glove-flex.js'
import {craft,interaction,projects,resources,supply,useSupply} from './expedition.js'
import {salvage} from './salvage.js'
import {workbench,salvageProps} from './salvage-props.js'
import {vehicles} from './vehicles.js'
import {shadows} from './shadows.js'
import * as T from 'three'
import {V,PI,TAU,uniform,mesh,clamp,smooth,mix,noiseMap} from './render.js'
import {storm} from './storm.js'
import {rig} from './rig.js'
import {deck} from './deck.js'
import {pistol} from './pistol.js'
import {P12,P12_CAP,P12_DURATION,updateP12} from './p12-cycle.js'
import {magazineTime} from './magazine-cycle.js'
import {shkval} from './shkval.js'
import {mayak} from './mayak.js'
import {R6,CAPACITY,reloadDuration,updateCylinder,pullTrigger} from './r6-cycle.js'
import {P6,P6_CAP,P6_INTERVAL,p6Duration,p6Pose,updateP6} from './p6-cycle.js'
import {crowbar} from './crowbar.js'
import {BAR} from './crowbar-cycle.js'
import {axe} from './axe.js'
import {AXE,MELEE,updateMelee,meleeSweep} from './melee.js'
import {stashes} from './longguns.js'
import {burun} from './burun.js'
import {A30,A30_CAP,A30_INTERVAL,A30_DURATION,updateA30} from './a30-cycle.js'
import {autofocus} from './focus.js'
import {optics} from './optics.js'
import {effects} from './particles.js'
import {impact as react,collapse,attackProfile,travel,swept} from './motion.js'
import {waveAt,strike,slide,fallView} from './surge.js'
import {crowd,separate} from './crowd.js'
import {horde} from './monsters.js'
import {navigation,vertical} from './navigation.js'

export const GUNS=[
 {name:'Риф П-12',cap:P12_CAP,interval:.191,kick:.019,duration:P12_DURATION,damage:1},
 {name:'Шквал П-6',cap:P6_CAP,interval:P6_INTERVAL,kick:.066,duration:p6Duration(P6_CAP),damage:1.12},
 {name:'Бурун А-30',cap:A30_CAP,interval:A30_INTERVAL,kick:.013,duration:A30_DURATION,damage:1.16},
 {name:'Маяк Р-6',cap:CAPACITY,interval:.385,kick:.049,duration:reloadDuration(CAPACITY),damage:3.15},
 MELEE[BAR],MELEE[AXE]
]
export const formatTime=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function game(settings,sound,input,ui,character=null){
 const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'})
 renderer.autoClear=false;renderer.localClippingEnabled=true
 document.getElementById('world').appendChild(renderer.domElement)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(71,1,.045,245)
 const U={viewportH:uniform(720),time:uniform(0),dawn:uniform(0),flash:uniform(0),bang:uniform(0),aim:uniform(V(0,0,-1)),eye:uniform(V()),noiseMap:uniform(noiseMap())}
 const platform=rig(scene,U)
 const {root,...bench}=workbench(scene,U),transport=vehicles(scene,U)
 platform.obstacles.push(bench)
 const weather=storm(scene,U,sound,platform),surface=deck(scene,U,renderer)
 const revolver=mayak(U,renderer),pump=shkval(U,revolver.scene.environment)
 const rifle=burun(U,revolver.scene.environment)
 const guns=[pistol(U,revolver.scene.environment),pump,rifle,revolver,crowbar(U,revolver.scene.environment),axe(U,revolver.scene.environment)]
 const loot=stashes(scene,U,pump.pickup,rifle.pickup)
 const nav=navigation(platform.obstacles)
 const drift=salvage(weather.samples,nav,salvageProps(scene,U))
 const lights=shadows(renderer,U,platform,[...loot,{root},...transport.casters,...drift.cargo])
 let gun=guns[0]
 const enemies=horde(scene,U,nav),fx=effects(scene,U),post=optics(renderer,U)
 const collide=crowd(enemies.live)
 const hidden=[weather.sea,weather.rain]
 const player={}
 const boxes=[...platform.obstacles.filter(o=>!o.slope&&!o.rail),...platform.steps].map(o=>new T.Box3(V(o.x-o.w,o.base||0,o.z-o.d),V(o.x+o.w,o.h,o.z+o.d)))
 const lens=autofocus(boxes)
 const explorer=character?exploration(scene,boxes,character,ui,U,guns):null
 const shots=ballistics(boxes,enemies.live)
 const eye=V(),shoulder=V(),fireDirection=V(),fireRotation=new T.Quaternion()
 let aimPoint
 let focus=8,time=0,next=0,surge=0,autoLow=false,slow=0,previousQuality='',lastRoar=0
 function resize(){
  const w=innerWidth,h=innerHeight
  const low=settings.quality==='low'||(settings.quality==='auto'&&autoLow)
  const scale=Math.min(devicePixelRatio,1.5,Math.sqrt((low?810000:2110000)/(w*h)))
  renderer.setPixelRatio(scale);renderer.setSize(w,h)
  U.viewportH.value=renderer.domElement.height
  surface.resize(w*scale,h*scale,low);weather.resize(low);post.resize(low);lights.resize(low)
  for(const cam of [camera,...guns.map(g=>g.camera)]){cam.aspect=w/h;cam.updateProjectionMatrix()}
  previousQuality=settings.quality
 }
 resize();addEventListener('resize',resize)
 function reset(){
  Object.assign(player,supply(),{x:0,z:10,y:0,vy:0,grounded:true,landing:0,grace:0,buffer:0,yaw:0,pitch:-.017,life:100,ammo:GUNS[0].cap,weapon:0,loaded:GUNS.map(g=>g.cap),owned:GUNS.map((g,i)=>i===0||i===R6||!!g.melee),heat:0,startLoad:false,queued:0,feedTime:0,switching:0,pending:0,cool:0,reload:0,duration:GUNS[0].duration,
   meleeAge:10,meleeHit:false,magLowering:null,magStart:0,
   inspect:0,releaseHand:0,wind:0,loadStart:0,interrupt:false,p6Age:10,p6Lowering:null,
   ads:0,walk:0,run:0,step:0,bob:0,lookX:0,lookY:0,recoil:0,damage:0,inv:0,points:0,shots:0,hits:0,critical:0,
   flow:null,down:false,dryAt:0,warning:0,eyeHeight:1.67})
  lens.reset()
  explorer?.reset()
  drift.reset()
  time=0;next=5.8;surge=45;lastRoar=-3
  sound.cancel();gun=guns[0];gun.reset();fx.clear();enemies.clear();weather.reset()
  enemies.spawn(0,-2.2,0,1);enemies.spawn(-5.4,.15,2,1);enemies.spawn(4.14,.69,0,1)
  for(const p of platform.packs)p.timer=0
  U.time.value=U.dawn.value=U.bang.value=0
  ui.reset()
 }
 function spawn(){
  const count=enemies.live.reduce((total,e)=>total+(e.hp>0),0)
  if(count>=30||enemies.live.length>=42)return
  const t=clamp(time/235)
  const type=Math.random()<(time>48?.1+.075*t:0)?2:Math.random()<(time>13?.17+.18*t:0)?1:0
  for(let i=0;i<36;i++){
   let x,z
   if(Math.abs(player.x)>MAIN.w){
    // Breach the rim of the wing being explored. The old deck seams
    // are open passages, so don't spawn in the middle of those lanes.
    const wing=player.x>0?EAST:WEST
    const side=Math.random()
    if(side<.4){
     x=wing.x+Math.sign(wing.x)*(wing.w-.65)
     z=wing.z+(Math.random()*2-1)*(wing.d-1)
    }else{
     x=wing.x+(Math.random()*2-1)*(wing.w-1)
     z=wing.z+(side<.7?-1:1)*(wing.d-.65)
    }
   }else{
    x=Math.random()*32-16;z=Math.sign(Math.random()-.5)*16.35
    if(Math.random()<.5)[x,z]=[z,x]
    if(Math.random()<.22){
     if(Math.random()<.5){x=24.6;z=-7+Math.random()*7}
     else{x=18+Math.random()*6;z=13.45}
    }
   }
   if(!nav.free(x,z,.65)||distance({x,z},player)<9||enemies.live.some(e=>Math.hypot(x-e.x,z-e.z)<1.12))continue
   enemies.spawn(x,z,type,0,nav.level(x,z));return
  }
 }
 function waterContact(actor,dt,now){
  const isPlayer=actor===player
  const front=now>=actor.dryAt&&(actor.y<.58||isPlayer&&!actor.grounded)&&waveAt(weather.samples,actor,now)
  if(isPlayer)actor.warning=actor.grounded&&front&&front.eta>0&&front.force>.585?1-front.eta/.76:0
  const impact=strike(actor,front,now)
  if(impact){
   if(isPlayer){
    actor.life=Math.max(0,actor.life-impact.damage)
    actor.damage=Math.max(actor.damage,impact.force*.81)
    actor.inv=Math.max(actor.inv,impact.down?impact.duration+.22:.32)
    if(impact.down){
     sound.cancel()
     actor.reload=actor.feedTime=actor.queued=actor.buffer=actor.wind=0
     actor.p6Age=10;actor.p6Lowering=null
     actor.magLowering=null
     actor.meleeAge=10;actor.meleeHit=false
     actor.startLoad=actor.interrupt=false
    }else ui.info('Удар волны  −'+impact.damage,.94)
    sound.hurt()
   }else swept(actor,impact,nav)
   weather.waves.disturb(actor.x,actor.z,1.76)
   fx.surge(actor,impact)
  }
  const f=actor.flow
  if(!f)return
  const before=f.age
  slide(actor,nav,dt)
  if(!f.down)return
  if(!isPlayer){
   const diff=f.angle-actor.angle
   actor.angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*7))
  }
  if(before<f.duration*.26&&f.age>=f.duration*.26){
   const d=distance(player,actor)
   if(d<14){
    const pan=((actor.x-player.x)*Math.cos(player.yaw)-(actor.z-player.z)*Math.sin(player.yaw))/Math.max(1,d)
    sound.slam(pan,clamp(3/Math.max(1,d),.16,.94),isPlayer?.89:1/actor.dna.size)
   }
   fx.surge(actor,f)
   weather.waves.disturb(actor.x,actor.z,2.4)
  }
  if(before<f.duration*.685&&f.age>=f.duration*.685){
   if(isPlayer)sound.foot()
   weather.waves.disturb(actor.x,actor.z,1.21)
  }
  if(!actor.down&&!isPlayer){
   actor.waypoint=null;actor.contacts=null
   for(const foot of actor.feet)foot.phase=-1
  }
 }
 function updateHorde(dt,now){
  const p=player,t=clamp(time/235)
  nav.update(p)
  next-=dt
  if(next<=0){spawn();next=(2.65-t*1.72+1.25*clamp(1-time/80))*(.72+Math.random()*.46);if(Math.random()<.30+t*.29)spawn()}
  if(time>surge){
   for(let j=0;j<4;j++)spawn()
   surge+=34;ui.info('Заражённые наступают',1.8)
  }
  for(let i=enemies.live.length-1;i>=0;i--){
   const e=enemies.live[i]
   if(e.hp<=0){
    e.death+=dt
    if(e.death>5.28)enemies.release(i)
    else if(collapse(e,dt)&&distance(e,p)<11)sound.fall(clamp(3/distance(e,p),.19,.84))
    continue
   }
   e.startX=e.x;e.startZ=e.z
   waterContact(e,dt,now)
   if(e.hp<=0)continue
   const {contact,recover}=attackProfile[e.type]
   if(e.push.lengthSq()>.0001){
    nav.move(e,e.push.x*dt,e.push.z*dt,.32)
    e.push.multiplyScalar(Math.exp(-dt*7.1))
   }
   e.age+=dt;e.cool-=dt;e.stagger=Math.max(0,e.stagger-dt);e.roar-=dt
   if(e.down)continue
   const d=distance(e,p),s=e.dna.size,dx=p.x-e.x,dz=p.z-e.z
   const a=Math.atan2(dx,dz)
   const range=.76+.66*s
   const pan=clamp(-Math.sin(a-p.yaw),-1,1)
   const withinReach=Math.abs(e.y-p.y)<1.02*s&&nav.clear(e.x,e.z,p.x,p.z,.06)
   let dir=a
   if(e.age>.7){
    const ready=e.stagger<.05
    if(ready&&!p.down&&d<range&&e.cool<=0&&!e.attack&&withinReach){e.attack=.001;e.leading*=-1}
    if(e.attack>0){
     if(e.attack<contact&&e.attack+dt>=contact&&d<range+.24&&p.inv<=0&&withinReach&&Math.cos(a-e.angle)>.48){
      p.life=Math.max(0,p.life-e.dna.power);p.damage=1;p.inv=.56
      sound.hurt()
     }
     e.attack+=dt
     if(e.attack>recover){e.attack=0;e.cool=.72}
    }else if((d>range-.12||!withinReach)&&ready){
     dir=nav.direction(e,p);const speed=e.speed*(1+t*.3)*(1-.59*clamp(e.limp))
     const step=travel(e,dt,speed,d)
     nav.move(e,Math.sin(dir)*step,Math.cos(dir)*step,.32)
    }
    if(d<9&&e.roar<0&&time-lastRoar>2.65){
     sound.monster(pan,clamp(2.6/d,.24,.68),(.84+Math.random()*.16)/s)
     e.roar=6;lastRoar=time
    }
   }
   e.angle+=Math.atan2(Math.sin(dir-e.angle),Math.cos(dir-e.angle))*(1-Math.exp(-dt*12))
  }
  separate(enemies.live,p,nav)
  for(const e of enemies.live){
   if(e.hp<=0)continue
   const floor=nav.level(e.x,e.z)
   e.y+=clamp(floor-e.y,-dt*5.2,dt*6.8)
   enemies.animate(e,dt,e.down?0:Math.hypot(e.x-e.startX,e.z-e.startZ),p,true)
   if(!e.down&&e.age>.78&&e.gait>.5)for(const foot of e.feet){
    if(!foot.strike&&!foot.scrape)continue
    const dx=foot.world.x-p.x,dz=foot.world.z-p.z
    const d=Math.hypot(dx,dz,foot.world.y-p.y)
    if(d>10)continue
    const pan=(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))/Math.max(.5,d)
    const gain=.62*(1-smooth((d-2)/8))*e.gait/Math.max(1,d*.43)
    sound.boot(foot.s,foot.scrape,pan,gain,(1+.035*Math.sin(e.phase*2.15))/e.dna.size)
    if(d<8){
     fx.splash(foot,e.angle)
     if(foot.world.y<.14)weather.waves.disturb(foot.world.x,foot.world.z,foot.scrape?.55:1)
    }
   }
  }
  collide(dt,p)
 }
 function select(slot){
  const p=player
  if(p.switching||p.weapon===slot||!p.owned[slot])return
  sound.cancel();sound.equip()
  p.p6Lowering=p.weapon===P6?p6Pose(p):null
  p.magLowering=p.weapon===A30||p.weapon===P12?magazineTime(p):null
  p.p6Age=10
  p.startLoad=p.interrupt=false;p.reload=p.feedTime=p.queued=p.wind=0;p.pending=slot;p.switching=.42
 }
 function weapons(dt,firing){
  const p=player
  if(p.down&&!p.switching)return
  if(input.cycle){
   for(let j=1;j<GUNS.length;j++){
    const slot=(p.weapon+j*input.cycle+GUNS.length)%GUNS.length
    if(p.owned[slot]){select(slot);break}
   }
  }else if(input.slot!=null){
   if(!p.owned[input.slot])ui.info(input.slot===P6?'Шквал П-6 · площадка B':'Бурун А-30 · верхний пост C',1.8)
   else select(input.slot)
  }
  input.slot=null;input.cycle=0
  if(p.switching>0){
   p.switching=Math.max(0,p.switching-dt)
   if(p.switching<=.21&&p.weapon!==p.pending){
    p.loaded[p.weapon]=p.ammo;p.weapon=p.pending;p.ammo=p.loaded[p.weapon]
    p.duration=GUNS[p.weapon].duration;p.heat=p.ads=0
    p.p6Lowering=p.magLowering=null;p.meleeAge=10;p.meleeHit=false
    gun=guns[p.weapon];gun.reset()
   }
   input.reload=false
   return
  }
  const w=p.weapon
  if(GUNS[w].melee){input.reload=p.startLoad=false;return}
  if(!p.reserve[w]&&!p.reload){
   if(input.reload||(!p.ammo&&input.tap))ui.info('Нет патронов  ·  Изготовьте на верстаке',1.45)
   input.reload=p.startLoad=false
  }
  if(w===P12)updateP12(p,dt,input,sound)
  else if(w===P6)updateP6(p,dt,input,firing,sound)
  else if(w===A30)updateA30(p,dt,input,sound)
  else if(w===R6)updateCylinder(p,dt,input,sound)
  input.reload=false
 }
 function trace(dir,damage,reach=96){
  const p=player,cfg=GUNS[p.weapon]
  const hit=p.thirdPerson&&!cfg.melee?shots.shot(shoulder,explorer.muzzle,dir):shots.cast(eye,dir,reach)
  if(!hit)return null
  const {distance:min,target,crit,partHit,impact}=hit
  if(target){
   target.hp-=damage*(crit?3:1)*(p.weapon===1?clamp(1.43-min*.041,.24,1):1)
   const dead=target.hp<=0
   if(dead)p.points++
   const impulse=cfg.melee?cfg.impulse.clone().applyQuaternion(camera.quaternion):dir
   react(target,partHit,impact,impulse,p.weapon,nav)
   fx.add(impact,true,dead,dir,cfg.melee)
   return {flesh:true,crit,dead}
  }
  if(min<70){
   fx.add(impact,false,false,dir)
   if(Math.abs(impact.y)<.012)weather.waves.disturb(impact.x,impact.z,.87)
   return {flesh:false}
  }
  return null
 }
 function scoreHit(head,kill){
  player.hits++;if(head)player.critical++
  ui.hit(head,kill)
 }
 function aimRotation(origin,fallback){
  if(!player.thirdPerson)return camera.quaternion
  fireDirection.subVectors(aimPoint,origin)
  // Do not turn the shot backwards if cover is closer than the barrel.
  if(fallback&&fireDirection.dot(U.aim.value)<=0)fireDirection.subVectors(aimPoint,fallback)
  // Rotate the sight frame as a whole so the sweep and spread stay
  // aligned with the screen, even on turning 180 degrees.
  return fireRotation.setFromUnitVectors(U.aim.value,fireDirection.normalize()).multiply(camera.quaternion)
 }
 function swing(){
  player.shots++
  const result=meleeSweep(player.weapon,aimRotation(eye),trace)
  player.meleeHit=!!result
  if(!result)return
  sound.melee(player.weapon,result.flesh?'flesh':'metal')
  if(result.flesh)scoreHit(result.crit,result.dead)
 }
 function shoot(pose){
  const p=player
  if(p.cool>0||p.reload>0||p.feedTime>.027||!p.ammo||p.switching)return
  const w=p.weapon,cfg=GUNS[w],burst=w===1?10:1
  let rotation=camera.quaternion
  if(p.thirdPerson){
   const muzzle=explorer.aim(time,p,pose,aimPoint)
   shoulder.set(p.x+.13*Math.cos(p.yaw),p.y+1.45,p.z-.13*Math.sin(p.yaw))
   rotation=aimRotation(muzzle,shoulder)
  }
  p.queued=0;p.ammo--;p.shots++;p.cool=cfg.interval+Math.max(-.018,p.cool)
  if(w===P6)p.p6Age=0
  p.recoil+=cfg.kick*(1-.35*p.ads)
  U.bang.value=1;gun.fire();sound.shot(w,!p.ammo)
  const spread=w===1?.108-.041*p.ads:w===2?(.003+.043*p.heat+.012*p.walk)*(1-.66*p.ads):0
  let hit=false,kill=false,head=false
  for(let i=0;i<burst;i++){
   const r=spread*(w===1?Math.sqrt(i/burst):Math.sqrt(Math.random())),a=i*2.4+Math.random()*.59+(w===2?Math.random()*TAU:0)
   const dir=V(Math.cos(a)*r,Math.sin(a)*r,-1).normalize().applyQuaternion(rotation)
   const result=trace(dir,cfg.damage)
   if(result?.flesh){hit=true;kill||=result.dead;head||=result.crit}
  }
  if(hit){
   sound.impact();scoreHit(head,kill)
  }else sound.metal()
  if(w===2){
   p.heat=Math.min(1,p.heat+.172)
   p.yaw+=(Math.random()-.46)*.013*p.heat*(1-.5*p.ads)
  }
 }
 function use(kind){
  const before=player.stock[kind]
  const message=useSupply(player,kind)
  if(message)ui.info(message,1.6)
  if(player.stock[kind]<before)sound.heal()
 }
 function near(){return interaction(player,bench,transport.sites)}
 function interact(){
  const target=near()
  if(target==='bench')ui.workshop(player)
  else if(target&&player.repairs.platform===1&&player.repairs[target]===1)ui.finish(time,player,target)
  else ui.info(target?projects[target].name+'  ·  Нужен ремонт на верстаке':'Подойдите к верстаку или транспорту',1.6)
 }
 function make(id){
  if(near()!=='bench'||!craft(player,id,GUNS))return false
  sound.build()
  return true
 }
 function pickup(kind,amount){
  sound.pickup()
  ui.info(resources[kind].name+'  +'+amount,1.35)
 }
 function update(dt){
  time+=dt
  U.time.value=time
  U.bang.value=Math.max(0,U.bang.value-dt*13)
  const p=player,held=k=>!!input.keys[k]
  p.boost=Math.max(0,p.boost-dt)
  p.inv-=dt;p.damage=Math.max(0,p.damage-dt*1.86)
  p.cool-=dt;p.heat=Math.max(0,p.heat-.96*dt)
  weather.advanceSurf()
  waterContact(p,dt,time)
  if(p.down){
   input.slot=null;input.cycle=0;input.reload=input.jump=false
  }
  const firing=!p.down&&(input.fire||held('KeyE')||input.tap)
  weapons(dt,firing)
  p.lookX=input.dx*.0022*settings.sense/100*(1-.38*p.ads)
  p.lookY=input.dy*.0022*settings.sense/100*(1-.38*p.ads)
  input.dx=input.dy=0
  p.yaw-=p.lookX+dt*2.18*(held('ArrowRight')-held('ArrowLeft'))
  p.pitch=clamp(p.pitch-p.lookY-dt*1.38*(held('ArrowDown')-held('ArrowUp')),-1.34,1.34)
  const x=held('KeyD')-held('KeyA')+input.stickX,z=held('KeyW')-held('KeyS')-input.stickY
  const walk=p.down?0:Math.min(1,Math.hypot(x,z))
  const sprint=(held('ShiftLeft')||held('ShiftRight')||input.stickY<-.88)&&!input.aim&&!firing&&!p.wind&&!p.reload&&p.meleeAge>=GUNS[p.weapon].interval&&walk
  p.walk=mix(p.walk,walk,1-Math.exp(-dt*14))
  p.run=mix(p.run,sprint?1:0,1-Math.exp(-dt*12))
  p.ads=mix(p.ads,input.aim&&!p.down&&!p.reload&&!p.switching?1:0,1-Math.exp(-dt*18))
  const control=p.down?0:p.flow?.35+.65*smooth(p.flow.age/p.flow.duration):1
  const speed=control*(4.64+(p.boost?4.1:2.35)*p.run-2.14*p.ads)/Math.max(1,Math.hypot(x,z))
  const cos=Math.cos(p.yaw),sin=Math.sin(p.yaw)
  nav.move(p,(x*cos-z*sin)*speed*dt,(-x*sin-z*cos)*speed*dt,.38)
  const airborne=!p.grounded
  vertical(p,nav.level(p.x,p.z,.38),dt,input.jump,sound)
  if(airborne&&p.grounded&&p.y<.06)weather.waves.disturb(p.x,p.z,1.58)
  input.jump=false
  const step=p.step;p.step+=dt*walk*speed*2.24
  if(p.grounded&&(step/PI|0)!==(p.step/PI|0)){
   sound.foot()
   const side=(p.step/PI|0)%2?.14:-.14
   if(p.y<.06)weather.waves.disturb(p.x+side*cos,p.z-side*sin,1+p.run*.37)
  }
  drift.update(time,p,weather.waves,pickup)
  for(const k of platform.packs){
   k.timer-=dt
   if(k.timer<=0&&!p.down&&p.life>0&&p.life<100&&Math.abs(p.y-k.y)<1.1&&distance(p,k)<1.35){
    const heal=Math.min(40,100-p.life)
    p.life+=heal;k.timer=31;sound.heal();ui.info('Здоровье  +'+heal,1.6)
   }
  }
  p.recoil*=Math.exp(-dt*13)
  const shake=settings.shake?1:0
  const pose=fallView(p,shake)
  p.eyeHeight=pose?.height??1.67
  camera.position.set(p.x,p.y+p.eyeHeight+shake*(-p.landing+Math.sin(p.step*2)*p.walk*.029*(p.grounded?1:0)+Math.sin(time*2.2)*.007),p.z)
  camera.rotation.set(clamp(p.pitch+(pose?.pitch??0),-1.42,1.42)+p.recoil*shake+Math.sin(time*40)*p.damage*.026*shake,p.yaw,
   (pose?.roll??0)+shake*(.008*Math.cos(p.step)*p.walk+.023*p.damage),'YXZ')
  camera.fov=71-p.ads*19+p.run*4+(camera.aspect<1?13:0)
  eye.copy(camera.position)
  explorer?.follow(dt,p,camera,settings.thirdPerson)
  p.thirdPerson=!!explorer?.active
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  camera.getWorldDirection(U.aim.value);U.eye.value.copy(camera.position)
  if(p.thirdPerson)aimPoint=shots.aim(camera,U.aim.value,eye)
  for(const item of loot){
   const {slot,x,y,z,spin,root}=item
   const d=distance(item,p)
   if(!p.down&&!p.owned[slot]&&d<1.46&&Math.abs(p.y-y)<.95){
    p.owned[slot]=true
    if(!p.switching)select(slot)
    ui.info(GUNS[slot].name+'  ·  Оружие подобрано',2)
   }
   root.visible=!p.owned[slot]
   spin.rotation.y=time*1.32
   spin.position.y=1+.09*Math.sin(time*2.9)
   const point=V(x,y+1.57,z).project(camera)
   ui.marker?.(slot,d<10&&root.visible&&point.z<1&&point.z>0&&Math.abs(point.x)<.94&&Math.abs(point.y)<.9,point,d)
  }
  p.queued=Math.max(0,p.queued-dt)
  if(!p.down&&p.life>0){
   const pressed=firing||p.queued>0
   if(GUNS[p.weapon].melee){
    if(updateMelee(p,dt,pressed,sound))swing()
   }else if(p.weapon===R6?pullTrigger(p,dt,pressed,sound):pressed)shoot(pose)
  }
  input.tap=false
  // A swipe can move further than a finger length in a slow frame.
  // Substep the complete melee pose and contact solve together. Do not
  // repeat player input, weapon fire or the survival clock.
  const steps=dt>1/60&&enemies.live.some(e=>e.hp>0&&e.attack>0)?Math.ceil(dt*60):1
  for(let i=0;i<steps;i++)updateHorde(dt/steps,time-dt+(i+1)*dt/steps)
  focus=lens.update(dt,camera,U.aim.value,enemies.live,p.ads)
  platform.update(time,p.repairs.platform)
  transport.update(time,p.repairs)
  ui.expedition?.(p,time,camera,drift.cargo,bench,transport.sites,near())
  inspection(p,input,dt,firing)
  weather.update(dt,settings)
  if(p.thirdPerson)explorer.update(dt,time,p,pose,aimPoint,x,z)
  else gun.update(dt,time,p,pose)
  gun.camera.position.y=.56*smooth(1-Math.abs(1-p.switching/.21))
  ui.hud(p,time,enemies.live,dt)
  if(p.life<=0)ui.finish(time,p)
 }
 function draw(){
  if(previousQuality!==settings.quality)resize()
  lights.render(camera,enemies.live,explorer?.avatar,explorer?.muzzle)
  weather.waves.render(renderer)
  surface.reflect(renderer,camera,hidden)
  if(explorer){
   const view=explorer.active?'third':'first'
   if(renderer.domElement.dataset.view!==view)renderer.domElement.dataset.view=view
  }
  post.focus(focus,(settings.blur??70)/100,player.ads)
  post.render(scene,camera,explorer?.active?null:gun)
 }
 return {reset,draw,update,interact,make,use,prepare:explorer?.prepare,performance(dt){
  if(settings.quality==='auto'&&!autoLow&&time>1){
   slow=Math.max(0,slow+(dt>.032?dt:-dt*.7))
   if(slow>1.6){autoLow=true;resize()}
  }
 }}
}
