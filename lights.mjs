import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {surfRate,surfSamples,surfVoice} from './src/surf-audio.js'
import assert from 'node:assert/strict'
const folder=await mkdtemp(join(tmpdir(),'tide-light-'))
console.log(folder)
const args=process.argv.slice(2)
const character=args.includes('--third')?await (await import('./build-character.mjs')).cookCharacter(await readFile('assets/characters/Girl.glb')):null
// Instrument the test bundle only. Clear one depth layer while preserving
// all of the visible meshes, the other lights, animation time and weather.
const probe={name:'shadow-probe',setup(b){
 b.onLoad({filter:/[/]src[/]shadows\.js$/},async ({path})=>{
  const src=await readFile(path,'utf8')
  const hook=`
   const draw=renderer.render.bind(renderer)
   renderer.render=(s,c)=>{
    if(c===torch&&window.off==='torch')return
    if(c!==torch&&(window.off==='static'&&s===still||window.off==='actors'&&s===moving))return
    draw(s,c)
   }
   window.rebake=()=>{bake=true}
  `
  return {contents:src.replace('return {resize,render}',hook+'return {resize,render}')}
 })
}}
const script=await build({define:{DEAD_TIDE_CHARACTER:JSON.stringify(character)},plugins:args.includes('--verify')?[probe]:[],stdin:{resolveDir:process.cwd(),contents:`
import {game} from './src/game.js'
import {roofX,roofZ} from './src/rain.js'
import {rng} from './src/render.js'
import {ShaderMaterial} from 'three'
Math.random=rng(4137)
const input={dx:0,dy:0,stickX:0,stickY:0,keys:{}}
let hero,live
let clock=0
window.strikes=[]
const audio=new Proxy({}, {get:(_,key)=>key==='surf'?(pan,power)=>window.strikes.push([clock,pan,power]):()=>{}})
const settings={thirdPerson:!!DEAD_TIDE_CHARACTER,sense:100,quality:'high',shake:true,flashes:true,blur:70}
const stage=game(settings,audio,input,
 {reset(){},info(){},hit(){},finish(){},hud(p,time,arr){hero=p;live=arr}},DEAD_TIDE_CHARACTER)
const standard=document.querySelector('#world canvas')
const shots={
 berth:[48.23,0,10.6,-.92,-.17,1.42],gate:[43.5,0,8,-1.55,-.07,1.28],
 helipad:[-21.7,2.15,-3.22,.55,-.07,1.4],bridge:[-12.4,2.15,6.15,1.57,-.06,2.1],
 tanks:[-36.2,0,4.2,1.02,.04,.69],freight:[37,0,.4,-.48,.06,1.4],
 arrows:[13.6,0,15.46,-1.47,-.225,1.37],
 spawn:[0,0,10,0,-.077,.14],walk:[0,0,8.33,0,-.19,2.4],
 stairs:[7.89,0,8.65,0,.053,.5],crate:[1.97,0,8.38,-.625,-.3,1.47],
 reverse:[.56,0,3.6,3.14,-.066,.36],top:[8,2.88,-1.7,1.98,-.4,.51],
 radio:[16.69,5.7,-2.62,-1.418,-.071,.4],ward:[19.56,0,10.45,0,-.12,.28],
 group:[0,0,7.44,0,-.214,3.72],sea:[13.55,0,3.85,-1.7,-.02,.46],
 look:[1.9,0,3.1,-.82,-.036,.18],cold:[-3.1,0,1.91,.54,.057,.12],
 storm:[0,0,10,0,-.18,5.02],floor:[-1,0,5.85,-.094,-.49,2.01],
 pool:[0,0,8.12,.025,-.43,2.48],dock:[-.16,0,9.79,-.08,-.355,.92],
 wake:[-.63,0,6.66,-.05,-.611,3.01],side:[-2.38,0,3.58,-1.207,-.45,1.98],
 drain:[1.18,0,7.77,-.126,-.952,.9],flare:[.53,0,3.7,3.58,-.38,.79],
 flash:[0,0,8.1,-.04,-.383,5.02],wet:[1.22,0,8.92,-.38,-.4,1.37]
}
window.keys=Object.keys(shots)
Object.assign(shots,{
 north:[1,0,-10,0,.048,.22],rail:[2.6,0,-13.6,.18,-.21,2.53],
 south:[0,0,11.3,3.15,-.095,1.43],pier:[-.6,0,13.2,3.41,-.27,3.1],
 west:[-11.18,0,2.62,1.61,.01,1.74],east:[24.5,0,13.21,4.07,-.12,1.72],
 loft:[8,2.88,-7.11,.41,-.08,1.27],aft:[-1.11,0,11.48,2.89,-.21,4.4],
 crest:[1.07,0,-11.2,-.11,.145,1.38],surge:[1.07,0,-11.2,-.11,.045,2.84],
 foam:[1.07,0,-11.2,-.11,-.36,3.95],seaWalk:[-.86,0,10.43,3.34,-.16,2.21],
 boom:[1.12,0,-11.19,.13,.05,2.13],surf:[1.12,0,-11.19,.13,-.31,2.65],
 watch:[0,0,10.13,3.24,.006,5.75],back:[0,0,10.13,3.21,-.37,6.91],
 edge:[.15,0,-9.6,-.21,.11,1.96],wash:[1.11,0,-9.85,.02,-.39,3.31],
 crash:[0,0,-9.8,-.012,.013,2.33],closeup:[0,0,-12.1,.04,-.32,2.3],
 below:[8,2.88,-7.11,.41,-.14,2.51],wind:[-11.21,0,2.6,1.734,-.092,3.7]
})
stage.reset();stage.update(0)
window.prepare=stage.prepare
window.ready=()=>['faceMap','hideMap','clothesMap'].every(name=>live[0].material.uniforms[name].value.image?.complete)
window.frame=(key,quality='high')=>{
 const [x,y,z,yaw,pitch,t]=shots[key]
 settings.quality=quality
 Math.random=rng(22285)
 stage.reset();stage.update(0)
 Object.assign(hero,{x,y,z,yaw,pitch})
 if(['berth','gate','helipad','bridge'].includes(key)){
  hero.repairs.platform=1
  hero.repairs[key==='berth'||key==='gate'?'boat':'heli']=1
 }
 for(let i=0;i<Math.round(60*t);i++)stage.update(1/60)
 stage.draw()
 return standard.toDataURL('image/jpeg',.962).split(',')[1]
}
window.bench=async(n,quality)=>{
 window.frame('walk',quality)
 const stamp=()=>new Promise(requestAnimationFrame)
 await stamp()
 const start=performance.now()
 for(let i=0;i<n;i++){stage.update(1/60);stage.draw();await stamp()}
 return n*1000/(performance.now()-start)
}
window.measure=(key,q,layer)=>{
 window.frame(key,q)
 const gl=standard.getContext('webgl2'),w=standard.width,h=standard.height
 const snap=off=>{
  window.off=off
  if(layer==='static')window.rebake()
  stage.draw()
  const buf=new Uint8Array(w*h*4)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf)
  if(gl.getError()!==gl.NO_ERROR)throw Error('Shadow readback failed')
  return buf
 }
 const noDepth=snap(layer),normal=snap('')
 let changed=0,peak=0
 for(let i=0;i<normal.length;i+=4){
  const d=(noDepth[i]+2*noDepth[i+1]+noDepth[i+2]-normal[i]-2*normal[i+1]-normal[i+2])/4
  if(d>=8)changed++
  peak=Math.max(peak,d)
 }
 return {w,h,changed,peak}
}
// Compare the finished image with and without individual reflected objects.
// Only change visibility for the below-deck camera. The original objects
// and all light/shadow contributions to the direct view remain untouched.
window.oceanTest=q=>{
 window.frame('surf',q)
 const gl=standard.getContext('webgl2'),w=standard.width,h=standard.height
 const scene=live[0].root.parent,texture=live[0].material.uniforms.breakers.value
 const jets=scene.children.find(o=>o.isGroup&&o.children.some(p=>p.geometry?.attributes.hullPoint))
 const data=texture.image.data,saved=data.slice()
 const snap=()=>{
  const buffer=new Uint8Array(4*w*h)
  stage.draw()
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
  if(gl.getError()!==gl.NO_ERROR)throw Error('Ocean readback failed')
  return buffer
 }
 const full=snap()
 jets.visible=false
 const deck=snap()
 // Clear only impact times. Keep the underlying sea, rain and light fixed.
 for(let i=0;i<data.length;i+=4)data[i]=-30
 texture.needsUpdate=true
 const bare=snap()
 data.set(saved);texture.needsUpdate=true
 jets.visible=true
 const repeat=snap()
 let spray=0,foam=0,drift=0
 for(let i=0;i<full.length;i+=4){
  if(i>full.length*.55&&Math.abs(full[i+1]-deck[i+1])>10)spray++
  if(i<full.length*.45&&Math.abs(deck[i+1]-bare[i+1])>10)foam++
  if(Math.abs(full[i+1]-repeat[i+1])>10)drift++
 }
 return {spray,foam,drift}
}
window.waterTest=q=>{
 window.frame('pool',q)
 const gl=standard.getContext('webgl2'),w=standard.width,h=standard.height
 const scene=live[0].root.parent,u=live[0].material.uniforms
 const rig=scene.getObjectByName('platform-structure')
 const rain=scene.children.find(o=>o.isGroup&&o.children.some(p=>p.isPoints&&p.geometry.attributes.cell))
 const map=u.roofs.value.image
 const at=(x,z)=>map.data[Math.floor((z+roofZ)*16)*map.width+Math.floor((x+roofX)*16)]
 const m=rig.material
 const unlit=new ShaderMaterial({uniforms:m.uniforms,vertexShader:m.vertexShader,defines:m.defines,
   fragmentShader:m.fragmentShader.replace('pigment.rgb*1.22,pigment.w','vec3(0.),pigment.w')})
 const snap=mode=>{
  const buffer=new Uint8Array(4*w*h)
  scene.onBeforeRender=(renderer,s,c)=>{
   if(c.position.y<0){
    if(mode==='bodies')for(const e of live)e.root.visible=false
    if(mode==='emitters')rig.material=unlit
   }else if(mode==='ripples')u.waveArea.value.x+=100
  }
  scene.onAfterRender=(renderer,s,c)=>{
   if(c.position.y<0){
    if(mode==='bodies')for(const e of live)e.root.visible=true
    rig.material=m
   }else if(mode==='ripples')u.waveArea.value.x-=100
  }
  rain.visible=mode!=='rain'
  stage.draw()
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
  rain.visible=true
  if(gl.getError()!==gl.NO_ERROR)throw Error('Water readback failed')
  return buffer
 }
 const baseline=snap('normal')
 const result={height:[at(0,3),at(19.6,6),at(20,0),at(8,-3),at(8,3),at(-21,6),at(-2.85,9.15)],
  wings:[at(-57,-25),at(57,26),at(0,-20),at(0,20)]}
 for(const layer of ['bodies','emitters','ripples','rain','repeat']){
  const test=snap(layer)
  let lower=0,upper=0
  for(let i=0;i<baseline.length;i+=4){
   const delta=Math.max(...[0,1,2].map(k=>Math.abs(test[i+k]-baseline[i+k])))
   if(delta<9)continue
   if(i<.65*baseline.length)lower++
   if(i>.8*baseline.length)upper++
  }
  result[layer]=[lower,upper]
 }
 scene.onBeforeRender=scene.onAfterRender=()=>{}
 unlit.dispose()
 return result
}
// Smooth camera sweeps through five playable positions, at one simulation
// step per captured frame. No lighting overrides or separate render scene.
const paths=${args.includes('--ocean')}?[
 ['edge',.23,-.074,.042,.093,.43,.09],
 ['edge',-.074,-.13,.093,-.57,.14,2.59],
 ['loft',.29,.57,-.013,-.225,0,.49],
 ['seaWalk',3.24,2.96,.07,-.32,0,4.19],
 ['dock',.025,.01,.067,-.207,.69,1.08]
]:${args.includes('--rain')}?[
 ['dock',-.19,.063,.029,-.445,.59,.63],
 ['side',-1.54,-1.18,-.21,-.512,0,.33],
 ['flare',3.24,3.98,.016,-.586,.33,.32],
 ['drain',-.28,.095,-.983,-.33,0,.81],
 ['pool',-.073,.058,-.44,-.256,0,3.33]
]:[
 ['spawn',-.15,.058,.094,-.22,.66,.5],
 ['reverse',3.13,3.98,.065,-.21,.42,.29],
 ['stairs',.38,-.16,.19,-.17,.92,.4],
 ['ward',-.24,.08,-.04,-.23,1.18,.32],
 ['floor',.53,.24,-.38,-.215,0,1.22]
]
window.take=(index,i,n,save)=>{
 const [key,a,b,r,s,speed,start]=paths[index]
 const continuous=${args.includes('--ocean')}&&index===1
 if(!i&&!continuous){
  input.stickY=0
  window.strikes=[]
  const [x,y,z]=shots[key]
  settings.quality='high'
  Math.random=rng(22285)
  stage.reset();stage.update(0)
  Object.assign(hero,{x,y,z,yaw:a,pitch:r})
  for(let j=0;j<Math.round(60*start);j++){
   clock=(j+1)/60-start;stage.update(1/60)
  }
 }
 clock=(i+1)/60+(continuous?2.5:0)
 const t=i/(n-1),k=.5-.5*Math.cos(t*Math.PI)
 hero.yaw=a+(b-a)*k
 hero.pitch=r+(s-r)*k
 input.stickY=-Math.min(.8,speed*.3)*Math.sin(t*Math.PI)
 stage.update(1/60)
 if(save){
  stage.draw()
  return standard.toDataURL('image/jpeg',.965).split(',')[1]
 }
}
`},minify:true,bundle:true,write:false,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const failures=[]
 page.on('pageerror',err=>{console.error(err.message);failures.push(err.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,1700));failures.push(m.text())}})
 await page.setContent('<style>body{margin:0}</style><div id="world"></div>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 await page.waitForFunction(()=>window.ready(),null,{timeout:15000})
 if(character)await page.evaluate(()=>window.prepare())
 const selected=args.filter(n=>!n.startsWith('-'))
 const reel=args.includes('--reel'),testShots=args.includes('--samples')
 const list=selected.length||reel||testShots?selected:await page.evaluate(()=>window.keys)
 for(const name of list){
  const [key,quality]=name.split('-')
  const data=await page.evaluate(p=>window.frame(...p),[key,quality])
  await writeFile(join(folder,name+'.jpg'),Buffer.from(data,'base64'))
  if(failures.length)throw Error('WebGL failure')
 }
 if(args.includes('--bench'))for(const q of ['high','low'])console.log(q,await page.evaluate(p=>window.bench(85,p),q))
 if(args.includes('--verify')){
  for(const q of ['high','low','high'])for(const [layer,key] of [['static','reverse'],['actors','floor'],['torch','crate']]){
   const result=await page.evaluate(p=>window.measure(...p),[key,q,layer])
   console.log(q,layer,result)
   assert.ok(result.changed>100&&result.peak>12,'No visible shadow for '+layer)
  }
 }
 if(args.includes('--oceancheck'))for(const q of ['high','low','high']){
  const test=await page.evaluate(q=>window.oceanTest(q),q)
  console.log(q,test)
  assert.ok(test.spray>100&&test.foam>100,'Missing spray or deck wash')
  assert.equal(test.drift,0)
 }
 if(args.includes('--raincheck'))for(const q of ['high','low','high']){
  const test=await page.evaluate(q=>window.waterTest(q),q)
  console.log(q,JSON.stringify(test))
  const [outside,ward,radio,landing,stairs,rescue,bench]=test.height
  const [west,east,north,south]=test.wings
  assert.ok(west>=0&&east>=0&&north<0&&south<0,'Incorrect rain catchment along the hull')
  assert.ok(outside===0&&ward>3.7&&radio>9&&landing>2.8&&stairs>1&&stairs<2)
  assert.ok(Math.abs(rescue-2.15)<.01&&bench>2.2)
  for(const name of ['bodies','emitters','ripples']){
   assert.ok(test[name][0]>45&&test[name][1]<5,'Puddle pass '+name)
  }
  assert.ok(test.rain[0]>100&&test.rain[1]>50)
  assert.deepEqual(test.repeat,[0,0])
 }
 if(reel||testShots){
  const n=150
  const water=args.includes('--ocean'),mix=new Float32Array(2*surfRate*12.5)
  const sample=water?surfSamples():null
  for(let j=0;j<5;j++){
   for(let i=0;i<n;i++){
    const data=await page.evaluate(p=>window.take(...p),[j,i,n,reel||i===0||i===n-1||i===75])
    if(data)await writeFile(join(folder,String(j*n+i).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
   }
   assert.deepEqual(failures,[])
   if(water&&j!==0){
    const length=j===1?5:2.5,base=j===1?0:j*2.5
    const hits=await page.evaluate(()=>window.strikes)
    for(const [at,pan,power] of hits){
     const v=surfVoice(pan,power),angle=Math.PI*.25*(1+v.pan)
     for(let k=0;k<length*surfRate;k++){
      const read=Math.round((k-at*surfRate)*v.rate)
      if(read<0||read>=sample.length)continue
      const fade=Math.min(1,k/(.074*surfRate),(length*surfRate-k)/(.18*surfRate))
      const i=(base*surfRate+k)*2,a=sample[read]*v.gain*fade
      mix[i]+=a*Math.cos(angle);mix[i+1]+=a*Math.sin(angle)
     }
    }
   }
   console.log('Shot',j+1)
  }
  const track=join(folder,'breakers.f32')
  if(reel&&water)await writeFile(track,Buffer.from(mix.buffer))
  if(reel)execFileSync('ffmpeg',['-v','error','-y','-framerate','60','-i',join(folder,'%04d.jpg'),'-i','assets/storm.mp3',
   ...(water?['-f','f32le','-ar',String(surfRate),'-ac','2','-i',track,'-filter_complex',
     '[1:a][2:a]amix=inputs=2:weights=1.38 1:normalize=0,afade=t=in:d=0.2,afade=t=out:st=12:d=0.5[a]','-map','0:v','-map','[a]']:
     ['-af','afade=t=in:d=0.28,afade=t=out:st=12:d=0.5']),
   '-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p',
   '-c:a','aac','-b:a','160k','-movflags','+faststart','-t','12.5',water?'dead-tide-ocean.mp4':args.includes('--rain')?'dead-tide-rain.mp4':'dead-tide-lighting.mp4'])
 }
 assert.deepEqual(failures,[])
}finally{await browser.close()}
