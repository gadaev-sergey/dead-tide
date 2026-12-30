import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'

// Fixed-step gameplay reel or a tracking camera for the cast. The same
// renderer, damage rules, character meshes and AI run in both modes.
const contacts=process.argv.includes('--contacts')
const attack=process.argv.includes('--attack'),body=process.argv.includes('--body')
const stills=process.argv.includes('--stills'),macro=attack||process.argv.includes('--macro')
const cast=process.argv.includes('--cast'),acting=process.argv.includes('--acting')
const portraits=[[0,0,2],[1,1,5],[2,0,1],[3,0,0],[5,1,4],[4,2,3]]
const source=await build({stdin:{resolveDir:process.cwd(),contents:`
import {game} from './src/game.js'
import {attackProfile} from './src/motion.js'
import {optics} from './src/optics.js'
import {overlap,hit} from './src/contact.js'
import {Scene,PerspectiveCamera,WebGLRenderer,Mesh,MeshBasicMaterial,LineSegments,EdgesGeometry,LineBasicMaterial,CapsuleGeometry,SphereGeometry} from 'three'
import {rng,V,smooth,mix} from './src/render.js'
Math.random=rng(4137)
const input={dx:0,dy:0,stickX:0,stickY:0,keys:{}}
let hero,live,enemy
const audio=new Proxy({}, {get:()=>()=>{}})
const stage=game({sense:100,quality:'high',shake:true,flashes:true},audio,input,
 {reset(){},info(){},hit(){},finish(){},hud(p,time,arr){hero=p;live=arr}})
let studio
window.actor=(id,slot,outfit)=>{
 for(let take=0;take<200;take++){
  stage.reset();stage.update(0)
  enemy=live[slot]
  if(enemy.identity===id&&enemy.outfit===outfit)break
 }
 if(!studio){
  const scene=enemy.root.parent,camera=new PerspectiveCamera(28,16/9,.045,245)
  const renderer=new WebGLRenderer({antialias:false})
  renderer.autoClear=false;renderer.setSize(1280,720)
  document.getElementById('world').replaceChildren(renderer.domElement)
  const post=optics(renderer,enemy.material.uniforms)
  post.resize(false)
  const gun={scene:new Scene(),camera}
  studio={scene,camera,post,gun}
 }
 for(const other of live)Object.assign(other,{x:-14.9,z:-9.89,age:0,waypoint:null})
 Object.assign(enemy,{x:0,z:8.45-enemy.speed*1.52,y:0,age:1,angle:0})
 return [enemy.identity,enemy.outfit]
}
// Half-speed movement study with the live controller and stair geometry.
window.bodyFrame=(take,i)=>{
 const {post,camera,scene,gun}=studio
 const u=enemy.material.uniforms
 if(i===0){
  enemy.z=take===0?4.3:take===4?6.1:8.25
  enemy.step=.14;enemy.leading=1
  if(take===1){
   Object.assign(hero,{x:8,z:6.5})
   Object.assign(enemy,{x:8,z:2.08,y:1.9})
  }
  if(take===4)enemy.hp=1
 }
 input.fire=take===4&&i===20
 if(input.fire){
  const aim=enemy.parts.calf1.localToWorld(V(0,-.17,0))
  hero.yaw=Math.atan2(hero.x-aim.x,hero.z-aim.z)
  hero.pitch=Math.atan2(aim.y-1.67,Math.hypot(aim.x-hero.x,aim.z-hero.z))
 }
 stage.update(1/60)
 const t=i/(take===4?119:89),s=enemy.dna.size
 const centre=V(enemy.x,enemy.y,enemy.z)
 const point=centre.clone().add(V(0,.88*s,.15))
 let yaw=mix(1.13,.14,t),r=3.1*s,h=.16,fov=36
 if(take===1){
  point.y-=.498*s
  yaw=mix(-.57,.46,t);r=2.28;h=.255;fov=34
 }else if(take===2){
  const palm=enemy.parts['hand-1'].localToWorld(V(0,-.077,.003))
  point.copy(palm)
  yaw=mix(-1.26,-.75,t);r=1.02+.18*smooth((t-.58)*3);h=.334;fov=25
 }else if(take===3){
  point.y+=.511;point.z+=.48
  yaw=mix(.42,-.57,t);r=1.9;h=.19;fov=32
 }else if(take===4){
  const a=smooth((i-24)/55)
  const pelvis=enemy.parts.hips.localToWorld(V())
  point.lerp(pelvis,.75);point.y-=.1*a
  r=3.14-.62*a;yaw=mix(-.48,-1.31,t);h=.22+a*1.17
 }
 camera.position.copy(point).add(V(Math.sin(yaw)*r,h,Math.cos(yaw)*r))
 camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(point);camera.updateMatrixWorld()
 u.eye.value.copy(camera.position);camera.getWorldDirection(u.aim.value)
 post.render(scene,camera,gun)
 if(i%30===0||i===89)return [i,enemy.z,enemy.y,enemy.death,enemy.attack,hero.life]
}
// Three diagnostic shots using production motion. Only the last shot
// visualises the player hull and the tips registering contact.
let display
window.contactFrame=(take,i)=>{
 const {post,camera,scene,gun}=studio
 const u=enemy.material.uniforms
 if(!i){
  if(take===0){
   Object.assign(hero,{x:8,z:7.6})
   for(const [j,e] of live.entries()){
    const z=[2.92,1.98,2.88][j]
    Object.assign(e,{x:[7.55,8,8.48][j],z,y:(5.5-z)*.546,age:1,angle:0})
   }
  }else if(take===1){
   for(const [j,e] of live.entries()){
    const a=(j-1)*.47
    Object.assign(e,{x:Math.sin(a)*1.99,z:10-Math.cos(a)*1.99,y:0,age:1,angle:-a,leading:j===0?-1:1})
   }
  }else{
   Object.assign(enemy,{z:8.12,age:1,angle:0,leading:1})
   for(let j=0;j<90&&!enemy.attack;j++)stage.update(1/60)
   for(let j=0;j<54;j++)stage.update(1/120)
   const hull=enemy.contacts.neighbours.find(set=>set[0].player)
   const dots=[]
   for(const c of hull){
    const geometry=new CapsuleGeometry(c.r,c.a.distanceTo(c.b),8,24)
    const shape=new Mesh(geometry,new MeshBasicMaterial({color:0x389bbb,transparent:true,opacity:.22,depthWrite:false}))
    shape.position.lerpVectors(c.a,c.b,.5)
    shape.quaternion.setFromUnitVectors(V(0,1,0),V().subVectors(c.b,c.a).normalize())
    shape.add(new LineSegments(new EdgesGeometry(geometry,1),new LineBasicMaterial({color:0x83dded,transparent:true,opacity:.39,depthWrite:false})))
    scene.add(shape)
   }
   for(let n=0;n<15;n++){
    const dot=new Mesh(new SphereGeometry(.0025,10,8),new MeshBasicMaterial({color:0xff8b21}))
    scene.add(dot);dots.push(dot)
   }
   display={dots,hull}
  }
 }
 stage.update(take===2?1/180:1/60)
 const k=i/119
 let point=V(),turn,rise,r,fov
 if(take===0){
  point.copy(live[1].parts.hips.localToWorld(V(0,-.41,.63)))
  turn=mix(-.27,.36,k);r=3.98;rise=.45;fov=43
 }else if(take===1){
  point.set(0,1.33,9.12)
  turn=mix(.72,-.63,k);r=2.32;rise=.39;fov=37
 }else{
  const g=enemy.grasp[0]
  for(const [j,dot] of display.dots.entries()){
   const l=g.links[j]
   dot.visible=false
   for(const c of display.hull){
    const pad=l.r
    l.r+=.002
    const d=overlap(l,c)
    l.r=pad
    if(d){
     dot.position.copy(hit.p).addScaledVector(hit.n,-pad)
     dot.visible=true;break
    }
   }
  }
  point.copy(g.links[3].a).lerp(g.links[4].b,.54)
  turn=mix(-1.28,-.48,k);r=.617;rise=.173;fov=28
 }
 camera.position.copy(point).add(V(Math.sin(turn)*r,rise,Math.cos(turn)*r))
 camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(point);camera.updateMatrixWorld()
 u.eye.value.copy(camera.position);camera.getWorldDirection(u.aim.value)
 post.render(scene,camera,gun)
 if(i%10===0||i===119)return [i,enemy.attack,live.map(e=>e.grasp.map(g=>g.touch))]
}
window.closeup=(id,i)=>{
 const {post,camera,scene,gun}=studio
 for(let sub=0;sub<2;sub++)stage.update(1/60)
 const t=i/59,turn=(id%2?1:-1)*mix(.52,-.14,t)
 const point=enemy.parts.head.localToWorld(V(0,-.045,.065))
 const size=enemy.dna.size,r=size*mix(1.48,.93,smooth(t))
 camera.position.set(enemy.x+Math.sin(turn)*r,1.58*size+.07*Math.sin(t*4),point.z+Math.cos(turn)*r)
 camera.lookAt(point.x*.69,mix(1.48*size,point.y,.63),point.z)
 camera.updateMatrixWorld()
 const u=enemy.material.uniforms
 u.eye.value.copy(camera.position);camera.getWorldDirection(u.aim.value)
 post.render(scene,camera,gun)
}
// Three continuous half-speed takes. Shots are aimed through the game's
// own raycast, while a second camera tracks the face during the fall.
window.performanceFrame=(take,i)=>{
 const bite=${attack}
 const {post,camera,scene,gun}=studio
 const u=enemy.material.uniforms
 if(!i){
  enemy.z=bite?8.1:take===0?8.53-enemy.speed*.86:6.25
  if(bite){
   for(let j=0;j<90&&!enemy.attack;j++)stage.update(1/60)
   if(!enemy.attack)throw new Error('Attack did not start')
  }
  if(take===2){enemy.hp=1;enemy.step=.46;enemy.leading=1;enemy.stanceSide=1}
 }
 input.fire=take===1&&(i===31||i===79)||take===2&&i===25
 if(input.fire){
  const bone=take===2?'chest':i===31?'arm-1':'arm1'
  const aim=enemy.parts[bone].localToWorld(bone==='chest'?V(.05,.35,.08):V(0,-.116,0))
  hero.yaw=Math.atan2(hero.x-aim.x,hero.z-aim.z)
  hero.pitch=Math.atan2(aim.y-1.67,Math.hypot(aim.x-hero.x,aim.z-hero.z))
 }
 stage.update(1/60)
 const t=i/(bite?71:119),face=enemy.parts.head
 const point=face.localToWorld(V(0,.019,.04))
 const helmet=bite&&enemy.type===2
 const turn=helmet?(enemy.identity===1?-1:1)*mix(.22,-.1,t):
  bite?(enemy.identity%2?1:-1)*mix(.31,-.27,t):
  take===0?mix(-.44,.14,t):take===1?mix(.38,-.34,t):-.21
 const r=bite?mix(1.06,.88,smooth(t*2.35))+.09*smooth((t-.68)*3):
  take===0?mix(1.34,.91,smooth(t*1.6)):take===1?.93:1.04
 const falling=smooth((enemy.death-.016)/.48)
 const dir=V(Math.sin(turn),helmet?-.055:.057,Math.cos(turn))
 const front=V(0,0,1).transformDirection(face.matrixWorld)
 const up=V(0,1,0).transformDirection(face.matrixWorld)
 const above=V(.25,.92,.4).normalize()
 if(falling>0){
  const access=V(front.x,.22+Math.max(0,front.y),front.z+.19).normalize()
  above.lerp(access,.48+.41*smooth((enemy.death-.7)/.64)).normalize()
 }
 dir.lerp(above,falling).normalize()
 camera.position.copy(point).addScaledVector(dir,r+.48*Math.sin(falling*Math.PI))
 camera.fov=bite?20.5:${macro?'mix(24.6,19.5,smooth(t*.99))':'28'}
 camera.updateProjectionMatrix()
 camera.up.set(0,1,0)
 if(falling>0)camera.up.lerp(up,falling*.42).normalize()
 camera.lookAt(point.x,point.y-${macro?'.001':'.038'},point.z)
 camera.updateMatrixWorld()
 u.eye.value.copy(camera.position);camera.getWorldDirection(u.aim.value)
 post.render(scene,camera,gun)
 if(bite){
  const landed=i>=Math.ceil((attackProfile[enemy.type].contact-.001)*60)-2
  if(hero.life!==100-(landed?enemy.dna.power:0))throw new Error('Unexpected attack timing or damage')
 }
 if(input.fire||i%30===0||i===119)
  return [i,enemy.hp,hero.life,enemy.attack,enemy.death,u.mimic.value.toArray().map(x=>x.toFixed(2))]
}
window.begin=(index,z)=>{
 stage.reset();stage.update(0)
 for(const other of live)Object.assign(other,{x:-14.9,z:-9.89,age:0,waypoint:null})
 enemy=live[index]
 Object.assign(enemy,{x:0,z,y:0,age:1,angle:0})
 Object.assign(hero,{pitch:-.19,yaw:-.088})
}
window.frame=(shot,i)=>{
 const time=i/30
 for(let sub=0;sub<2;sub++){
  const t=time+sub/60
  let pitch=-.186,yaw=-.084,trigger=false
  if(shot===1){
   pitch=-.175+.116*smooth((t-.6)/1.44)
   yaw=-.084-.125*smooth((t-1.6)/1.21)
  }else{
   const first=t<1.38
   const aim=shot===2?(first?'calf1':'head'):(first?'chest':'head')
   const target=enemy.parts[aim].localToWorld(aim==='chest'?V(0,.37,.11):aim==='head'?V(0,.036,.03):V(0,-.165,0))
   const a=Math.atan2(-target.x,10-target.z)
   const d=Math.hypot(target.x,10-target.z)
   const ratio=smooth((t-.28)/.51)
   yaw=mix(-.074,a,ratio)
   pitch=mix(-.19,Math.atan2(target.y-1.67,d),ratio)
   if(shot===0){
    pitch=mix(pitch,-.195,smooth((t-1.44)/.56))
    yaw=mix(yaw,-.084,smooth((t-1.44)/.56))
   }
   trigger=sub===0&&(i===31||shot===2&&i===64)
   if(enemy.hp<=0){
    pitch=-.546;yaw=-.132
   }
  }
  hero.yaw=mix(hero.yaw,yaw,trigger?1:.155)
  hero.pitch=mix(hero.pitch,pitch,trigger?1:.128)
  input.fire=trigger
  stage.update(1/60)
 }
 stage.draw()
 if(i%30===0||i===31||i===64)return [i,enemy.hp,hero.life,enemy.attack,enemy.wound]
}
`},write:false,bundle:true,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const folder=await mkdtemp(join(tmpdir(),'dead-motion-'))
console.log(folder)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',err=>console.error(err.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,480))})
 await page.setContent('<style>body{margin:0}</style><div id="world"></div>')
 await page.addScriptTag({content:source.outputFiles[0].text})
 let id=0
 if(contacts){
  let take=0
  for(const spec of [[2,0,2],[5,1,4],[1,1,5]]){
   const actor=await page.evaluate(s=>window.actor(...s),spec)
   if(actor[0]!==spec[0]||actor[1]!==spec[2])throw new Error('Missing actor')
   for(let i=0;i<120;i++){
    const log=await page.evaluate(([n,i])=>window.contactFrame(n,i),[take,i])
    if(log)console.log(take,JSON.stringify(log))
    if(stills&&i%10&&i!==119){id++;continue}
    await page.screenshot({path:join(folder,String(id++).padStart(4,'0')+'.jpg'),quality:95})
   }
   take++
  }
 }else if(body){
  let take=0
  for(const spec of [[0,0,2],[4,2,3],[2,0,2],[5,1,4],[3,0,0]]){
   const actor=await page.evaluate(s=>window.actor(...s),spec)
   if(actor[0]!==spec[0]||actor[1]!==spec[2])throw new Error('Missing actor')
   for(let i=0;i<(take===4?120:90);i++){
    const log=await page.evaluate(([n,i])=>window.bodyFrame(n,i),[take,i])
    if(log)console.log(take,JSON.stringify(log))
    if(stills&&![0,12,24,30,36,42,48,54,60,74,89,105,119].includes(i)){id++;continue}
    await page.screenshot({path:join(folder,String(id++).padStart(4,'0')+'.jpg'),quality:95})
   }
   take++
  }
 }else if(acting||attack){
  let take=0
  for(const spec of attack?portraits:[[2,0,1],[4,2,0],[3,0,3]]){
   const actor=await page.evaluate(s=>window.actor(...s),spec)
   if(actor[0]!==spec[0]||actor[1]!==spec[2])throw new Error('Missing actor')
   for(let i=0;i<(attack?72:120);i++){
    const log=await page.evaluate(([n,i])=>window.performanceFrame(n,i),[attack?0:take,i])
    if(log)console.log(take,JSON.stringify(log))
    if(stills&&![0,15,23,30,37,44,55,71,72,82,92,104,119].includes(i)){id++;continue}
    await page.screenshot({path:join(folder,String(id++).padStart(4,'0')+'.jpg'),quality:95})
   }
   take++
  }
 }else if(cast){
  for(const [actor,slot,outfit] of portraits){
   const result=await page.evaluate(spec=>window.actor(...spec),[actor,slot,outfit])
   console.log('Cast',id,result)
   if(result[0]!==actor||result[1]!==outfit)throw new Error('Missing costume')
   for(let i=0;i<60;i++){
    await page.evaluate(([actor,i])=>window.closeup(actor,i),[actor,i])
    await page.screenshot({path:join(folder,String(id++).padStart(4,'0')+'.jpg'),quality:95})
   }
  }
 }else for(const [shot,index,start,frames] of [[0,0,4.27,96],[1,1,6.45,99],[2,0,5.08,132]]){
  await page.evaluate(([i,z])=>window.begin(i,z),[index,start])
  for(let i=0;i<frames;i++){
   const log=await page.evaluate(([s,i])=>window.frame(s,i),[shot,i])
   if(log)console.log(shot,log)
   await page.screenshot({path:join(folder,String(id++).padStart(4,'0')+'.jpg'),quality:95})
  }
 }
}finally{await browser.close()}
if(stills)process.exit(0)
const sound=contacts?['-i','assets/storm.mp3','-stream_loop','2','-i','assets/infected.mp3',
 '-filter_complex','[1:a]volume=.72[storm];[2:a]adelay=3870:all=1,volume=.39[growl];[storm][growl]amix=inputs=2:normalize=0,alimiter=limit=0.93,afade=t=in:st=0:d=0.2,afade=t=out:st=11.2:d=0.8[out]',
 '-map','0:v','-map','[out]','-c:a','aac','-t','12']:body?['-i','assets/storm.mp3','-i','assets/infected.mp3','-i','assets/shot.mp3',
 '-filter_complex','[1:a]volume=.76[storm];[2:a]adelay=6000:all=1,volume=.42[growl];[3:a]adelay=12667:all=1[shot];[storm][growl][shot]amix=inputs=3:normalize=0,alimiter=limit=0.93,afade=t=in:st=0:d=0.2,afade=t=out:st=15.1:d=0.9[out]',
 '-map','0:v','-map','[out]','-c:a','aac','-t','16']:attack?['-i','assets/storm.mp3','-stream_loop','2','-i','assets/infected.mp3',
 '-filter_complex','[1:a]volume=.8[storm];[2:a]volume=.43[growl];[storm][growl]amix=inputs=2:normalize=0,alimiter=limit=0.93,afade=t=in:st=0:d=0.2,afade=t=out:st=13.6:d=0.8[out]',
 '-map','0:v','-map','[out]','-c:a','aac','-t','14.4']:acting?['-i','assets/storm.mp3','-i','assets/infected.mp3','-i','assets/shot.mp3',
 '-filter_complex','[1:a]volume=.76[storm];[2:a]adelay=1200:all=1,volume=.39[growl];[3:a]asplit=3[a][b][c];[a]adelay=5033:all=1[one];[b]adelay=6633:all=1[two];[c]adelay=8833:all=1[three];[storm][growl][one][two][three]amix=inputs=5:normalize=0,alimiter=limit=0.93,afade=t=in:st=0:d=0.2,afade=t=out:st=11.2:d=0.8[out]',
 '-map','0:v','-map','[out]','-c:a','aac','-t','12']:cast?['-i','assets/storm.mp3','-af','afade=t=in:st=0:d=0.28,afade=t=out:st=11.2:d=0.8','-c:a','aac','-t','12']:[]
const output=process.argv.slice(2).find(arg=>arg.endsWith('.mp4'))||(contacts?'dead-tide-contacts.mp4':body?'dead-tide-body.mp4':attack?'dead-tide-attack.mp4':acting&&macro?'dead-tide-skin.mp4':acting?'dead-tide-expressions.mp4':cast?'dead-tide-faces.mp4':'dead-tide-motion.mp4')
execFileSync('ffmpeg',['-v','error','-y','-framerate','30','-i',join(folder,'%04d.jpg'),...sound,
 '-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',output])
