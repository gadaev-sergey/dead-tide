import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {surfRate,surfSamples,surfVoice,deckImpact} from './src/surf-audio.js'
import assert from 'node:assert/strict'
import {probes} from './src/swell.js'
import {strike,waveAt,slide,fallView} from './src/surge.js'
import {navigation} from './src/navigation.js'

const trial=probes([{x:0,z:-14,w:1,d:1,base:0}])
trial.advance(2.2)
assert.equal(waveAt(trial.samples,{x:0,z:-13.5},2.2),null,'Solid cover')
assert.equal(waveAt(trial.samples,{x:0,z:0},2.2),null,'Dry centre')
const tide={nx:0,nz:1,force:.91,eta:0}
const nav=navigation([{x:0,z:-11,w:2,d:.55,base:0,h:1.35,vault:true}])
for(const fps of [30,60,120]){
 const test={x:0,z:-14,y:0,vy:0,grounded:true,yaw:0}
 const f=strike(test,tide,2)
 assert.ok(f.down&&f.damage>15)
 assert.equal(strike(test,tide,2.1),null)
 for(let i=0;i<2*fps;i++){
  const pose=fallView(test,false)
  if(pose)assert.ok(!pose.pitch&&!pose.roll&&pose.height>.22)
  slide(test,nav,1/fps)
 }
 assert.ok(test.z< -11.92&&test.z> -12.02&&!test.down,'Blocked by crate')
 assert.equal(strike(test,tide,4.1),null,'No second hit on retreat')
}
assert.equal(strike({y:2.88},tide,2),null)
assert.ok(!strike({y:0},{...tide,force:.42},2).down)

const folder=await mkdtemp(join(tmpdir(),'surge-'))
console.log(folder)
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import {game} from './src/game.js'
import {rng,V} from './src/render.js'
Math.random=rng(4137)
const keys={},input={keys,dx:0,dy:0,stickX:0,stickY:0}
const settings={sense:100,quality:'high',shake:true,flashes:true,blur:70}
let player,live,time,actor,finished,trace
const audio=new Proxy({}, {get:(_,key)=>key==='surf'||key==='slam'?(...params)=>window.hits.push([key,time,...params]):()=>{}})
const stage=game(settings,audio,input,{
 reset(){},info(){},hit(){},finish(){finished=true},hud(p,t,arr){player=p;live=arr;time=t}
})
const canvas=document.querySelector('#world canvas')
function start(){
 window.hits=[]
 finished=false
 Math.random=rng(22285)
 Object.assign(input,{fire:false,aim:false,jump:false})
 stage.reset();stage.update(0)
}
start()
window.ready=()=>['faceMap','hideMap','clothesMap'].every(name=>live[0].material.uniforms[name].value.image?.complete)
window.hero=(fps,mode)=>{
 start()
 const p=player
 Object.assign(p,{z:-14.8,pitch:-.19,life:mode==='lethal'?4:100})
 let min=2,entered=false,warned=false,damage=0,prior=p.life,ammo
 for(let i=0;i<4*fps&&!finished;i++){
  if(mode==='jump'&&i===Math.round(1.63*fps))input.jump=true
  if(p.down){
   entered=true
   input.fire=true;input.jump=true
   if(p.ammo!==12||!p.grounded)throw Error('Fired or jumped while down')
  }
  if(p.warning>0)warned=true
  stage.update(1/fps)
  if(p.life<prior)damage++
  prior=p.life
  min=Math.min(min,p.eyeHeight)
  if(i===Math.round(2.83*fps))ammo=p.ammo
 }
 const result={min,z:p.z,entered,warned,ammo,fired:p.shots,life:p.life,damage,done:finished,standing:!p.down&&p.eyeHeight===1.67}
 start()
 if(player.flow||player.life!==100||player.warning||player.dryAt)throw Error('Dirty restart')
 return result
}
const joint=k=>V().setFromMatrixPosition(actor.parts[k].matrixWorld)
window.setup=mode=>{
 start()
 actor=live[0]
 if(mode==='pov')return
 Object.assign(player,{x:3.72,z:-10.44,yaw:.635,pitch:-.286})
 for(const [i,e] of live.entries())if(i>0)Object.assign(e,{x:i*3,z:9})
 Object.assign(actor,{x:.61,z:-15.36,stagger:2.5,angle:mode==='back'?Math.PI:0,hp:mode==='kill'?1:3})
 trace={min:4,hand:4,head:4,knee:4,toe:4,delta:0,reach:0,leg:0,travel:0,maxStep:0}
 stage.update(0)
}
window.step=(mode,fps,save)=>{
 if(mode==='pov'){
  if(time<.01)Object.assign(player,{x:0,z:-14.67,pitch:-.126})
  stage.update(1/fps)
 }else{
  const e=actor
  const u=Math.min(1,Math.max(0,(time-1.72)/1.21)),s=u*u*(3-2*u)
  const v=Math.min(1,Math.max(0,(time-3.1)/1.39)),r=v*v*(3-2*v)
  player.yaw=.59+.53*s
  player.pitch=-.173-.251*s+.198*r
  if(mode==='finish'&&e.down&&e.flow.age>.85&&player.shots===0){
   const head=joint('head')
   const dx=player.x-head.x,dz=player.z-head.z
   player.yaw=Math.atan2(dx,dz)
   player.pitch=Math.atan2(head.y-1.67,Math.hypot(dx,dz))
   input.tap=true
  }
  if(!e.flow&&!e.death&&time<2){
   e.angle=mode==='back'?Math.PI:0
   if(time>1.72&&e.hp===3&&mode==='attack')e.attack=.21
  }
  const last=joint('head'),lastFeet=[joint('foot-1'),joint('foot1')]
  stage.update(1/fps)
  const h=joint('head')
  if(e.down){
   const f=e.flow,t=f.age/f.duration
   trace.entered=true;trace.front=f.forward
   trace.maxStep=Math.max(trace.maxStep,h.distanceTo(last))
   if(e.attack!==0)throw Error('Attacking while down')
   trace.travel=Math.max(trace.travel,e.z+15.36)
   trace.min=Math.min(trace.min,joint('hips').y)
   trace.head=Math.min(trace.head,h.y)
   for(const s of [-1,1]){
    const elbow=joint('elbow'+s),palm=joint('hand'+s),knee=joint('calf'+s),boot=joint('foot'+s)
    trace.reach=Math.max(trace.reach,Math.abs(elbow.distanceTo(palm)-.261))
    trace.leg=Math.max(trace.leg,Math.abs(knee.distanceTo(boot)-.429))
    trace.hand=Math.min(trace.hand,palm.y,elbow.y)
    trace.knee=Math.min(trace.knee,knee.y)
    const toe=e.parts['foot'+s].localToWorld(V(0,-.076,.164)).y
    const step=lastFeet[+(s>0)].distanceTo(boot)
    if(step>trace.delta){trace.delta=step;trace.stepT=t}
    if(toe<trace.toe){trace.toe=toe;trace.toeT=t;trace.ankle=boot.y}
    const heel=e.parts['foot'+s].localToWorld(V(0,-.08,-.05)).y
    trace.heel=Math.min(trace.heel??1,heel)
    if(knee.y<=trace.knee)trace.kneeT=t
   }
  }
  Object.assign(trace,{hp:e.hp,restored:!e.down&&h.y>1.2,dead:e.death>0,points:player.points,standingZ:e.z})
 }
 if(save){
  stage.draw()
  return canvas.toDataURL('image/jpeg',.962).split(',')[1]
 }
}
window.test=(mode,fps)=>{
 window.setup(mode)
 for(let i=0;i<4.96*fps;i++)window.step(mode,fps,false)
 return trace
}
window.trace=()=>trace
`},write:false,bundle:true,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const failures=[]
 page.on('pageerror',err=>{console.error(err.message);failures.push(err.message)})
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,600))})
 await page.setContent('<style>body{margin:0}</style><div id="world"></div>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 await page.waitForFunction(()=>window.ready())
 const reel=process.argv.includes('--reel')
 if(process.argv.includes('--shots')||reel){
  const modes=['front','pov','back']
  const track=new Float32Array(2*surfRate*modes.length*4)
  const samples={surf:surfSamples(),slam:deckImpact()}
  let frame=0
  for(const mode of modes){
   await page.evaluate(m=>window.setup(m),mode)
   const times=mode==='pov'?[100,121,133,145,164,188,216]:[98,122,134,147,162,183,199,210,225,249,277]
   const offset=mode==='pov'?0:40
   for(let i=1;i<=(reel?offset+240:280);i++){
    const data=await page.evaluate(p=>window.step(...p),[mode,60,reel?i>offset:times.includes(i)])
    if(data)await writeFile(join(folder,(reel?String(frame++).padStart(4,'0'):mode+i)+'.jpg'),Buffer.from(data,'base64'))
   }
   if(reel)for(const [key,at,pan,gain,rate] of await page.evaluate(()=>window.hits)){
    const voice=key==='surf'?surfVoice(pan,gain):{pan,gain,rate}
    const a=Math.PI*.25*(1+voice.pan),sample=samples[key]
    for(let i=0;i<4*surfRate;i++){
     const read=Math.round((i+(offset/60-at)*surfRate)*voice.rate)
     if(read<0||read>=sample.length)continue
     const fade=Math.min(1,i/(.057*surfRate),(4*surfRate-i)/(.126*surfRate))
     const pos=2*(modes.indexOf(mode)*4*surfRate+i),v=sample[read]*fade*voice.gain
     track[pos]+=v*Math.cos(a);track[pos+1]+=v*Math.sin(a)
    }
   }
   console.log(mode,'OK')
  }
  if(reel){
   await writeFile(join(folder,'surf.f32'),Buffer.from(track.buffer))
   execFileSync('ffmpeg',['-v','error','-y','-framerate','60','-i',join(folder,'%04d.jpg'),'-i','assets/storm.mp3',
    '-f','f32le','-ar',String(surfRate),'-ac','2','-i',join(folder,'surf.f32'),'-filter_complex',
    '[1:a][2:a]amix=inputs=2:weights=1.38 1:normalize=0,afade=t=in:d=0.2,afade=t=out:st=11.6:d=0.4[a]',
    '-map','0:v','-map','[a]','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p',
    '-c:a','aac','-b:a','160k','-movflags','+faststart','-t','12','dead-tide-impact.mp4'])
  }
 }else{
  for(const fps of [30,60,120]){
   for(const mode of ['normal','jump','lethal']){
    const r=await page.evaluate(p=>window.hero(...p),[fps,mode])
    console.log(fps,mode,JSON.stringify(r))
    if(mode==='lethal')assert.ok(r.done&&r.life===0)
    if(mode==='jump')assert.ok(r.life===100&&!r.entered)
    if(mode==='normal')assert.ok(r.entered&&r.min<.4&&r.warned&&r.damage===1&&r.life<90&&r.ammo===12&&r.fired>0&&r.standing&&r.z> -12)
   }
   for(const mode of ['front','back','attack','kill','finish']){
    const a=await page.evaluate(p=>window.test(...p),[mode,fps])
    console.log(fps,mode,JSON.stringify(a))
    if(mode==='finish')assert.ok(a.entered&&a.dead&&a.points===1)
    else if(mode==='kill')assert.ok(a.dead&&a.points===0)
    else{
     assert.ok(a.entered&&a.restored&&a.front===(mode!=='back'))
     assert.ok(a.min<.31&&a.head<.44&&a.travel>2&&a.hp<3&&a.hp>0)
     assert.ok(a.reach<.001&&a.leg<.001)
     assert.ok(a.toe>=-.003&&a.heel>=-.003&&a.hand>.033&&a.knee>.07,'Deck clearance '+mode+' '+fps+' '+JSON.stringify(a))
    }
   }
  }
 }
 assert.deepEqual(failures,[])
}finally{await browser.close()}
