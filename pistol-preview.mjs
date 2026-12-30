// node pistol-preview.mjs still               quick contact sheet, no sound assets
// node pistol-preview.mjs hip shot ads out seat bolt ready [--frames=165,187,218]
// node pistol-preview.mjs movie proof [--out=directory]
// An in-memory rehearsal on the empty deck. Only the
// enemies, HUD and frame clock differ from normal play. Game data is untouched.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {stroke} from './reference/pistol/motion.js'

const args=process.argv.slice(2)
function option(key){
 const at=args.indexOf('--'+key)
 if(at>=0)return args.splice(at,2)[1]
 const i=args.findIndex(a=>a.startsWith('--'+key+'='))
 if(i>=0)return args.splice(i,1)[0].split('=').slice(1).join('=')
}
const dest=option('out'),custom=option('frames')
const movie=args.includes('movie')
const proof=args.includes('proof')||(!movie&&!custom&&args.every(k=>k==='still'))
const root=await mkdtemp(join(tmpdir(),'rif-p12-')),out=dest?resolve(dest):root
await mkdir(out,{recursive:true})
console.log('Output',out)
const fps=30,pre=30,frames=435
const marks={
 hip:16,gameplay:16,shot:27,recoil:28,eject:29,settle:38,pair:50,
 ads:73,aimshot:77,aimslide:78,aimeject:79,aimend:106,
 final:163,hold:165,dry:167,turn:173,release:176,out:181,
 drop:186,gap:189,empty:194,draw:198,lift:202,align:206,
 seat:211,lock:213,reach:216,slide:217,bolt:218,close:221,
 withdraw:223,return:226,ready:236,after:250,again:258,
 inspect:297,fist:321,lower:346,ads2:383,last:388,rest:429
}
// Trigger taps, never scripted poses. The twelfth round leaves the slide
// open and the game starts its own reload from an empty magazine.
const fireAt=[marks.shot,43,marks.pair,marks.aimshot,90,98,marks.aimend,
 124,135,143,156,marks.final,marks.after,marks.again,marks.last]
const sheet=['hip','shot','recoil','eject','ads','aimshot','aimeject','dry',
 'turn','release','out','drop','empty','draw','lift','align','seat','lock',
 'bolt','close','withdraw','ready','after','inspect']
const wanted=new Map()
function add(frame,name){
 assert.ok(Number.isInteger(frame)&&frame>=0&&frame<frames,'Unknown frame '+name)
 if(!wanted.has(frame))wanted.set(frame,new Set())
 wanted.get(frame).add(name)
}
if(proof)for(const name of sheet)add(marks[name],name)
for(const name of args)if(!['proof','movie','still'].includes(name))add(marks[name],name)
if(custom)for(const s of custom.split(','))add(Number(s),s.padStart(4,'0'))
if(movie||proof)add(marks.gameplay,'gameplay')
if(movie)add(marks.hip,'dead-tide-rif')

// Keep real input, fire, inventory, hand posing and postprocessing. Only the
// movie requires the sound module, so geometry can be checked during mixing.
const bundle=await build({
 entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
 loader:{'.png':'dataurl','.mp3':'dataurl'},
 plugins:[{name:'pistol-preview',setup(builder){
  builder.onLoad({filter:/\/game\.js$/},async({path})=>{
   const game=await readFile(path,'utf8')
   assert.match(game,/ui\.reset\(\)/)
   assert.match(game,/function draw\(\)\{/)
   const ready="window.player=player;window.currentGun=()=>gun;ui.reset()"
   return {contents:game.replace('ui.reset()',ready)
    .replace('function draw(){','function draw(){if(!window.drawFrame)return;')}
  })
  builder.onLoad({filter:/\/monsters\.js$/},()=>({
   contents:'export function horde(){return {live:[],clear(){},spawn(){}}}'
  }))
  if(!movie)builder.onLoad({filter:/\/sound\.js$/},()=>({
   contents:'export function sound(){return new Proxy({async start(){}},{get:(target,key)=>target[key]||(()=>{})})}'
  }))
 }}]
})
const shell=await readFile('index.html','utf8')
const html=shell.replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
assert.ok(html!==shell,'Game script not found')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.route('http://preview.localhost/',route=>route.fulfill({contentType:'text/html',body:html}))
 await page.addInitScript(({fps,pre,frames,movie,fireAt})=>{
  let seed=76214,clock=0,time=0,queue=[],context
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=fn=>queue.push(fn)
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
  const press=code=>{key(code,true);key(code,false)}
  window.tick=(i,draw=false)=>{
   const n=i+pre
   time=Math.max(n/fps,0)
   if(n===0)clock=performance.now()+1000/fps
   window.drawFrame=draw
   if(fireAt.includes(i))press('KeyE')
   if(i===54||i===362)document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown',{button:2}))
   if(i===111||i===406)window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
   if(i===280)press('KeyV')
   const pan=(a,b,d)=>{
    const f=j=>Math.round(d*(.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(j-a)/(b-a))))))
    return f(i)-f(i-1)
   }
   const movementX=pan(-19,22,-60)+pan(39,70,163)+pan(77,107,36)+pan(111,138,-176)
     +pan(147,171,-54)+pan(178,229,151)+pan(241,269,-111)+pan(327,377,119)+pan(395,430,-82)
   const movementY=pan(-19,23,14)+pan(42,72,-12)+pan(111,138,7)+pan(172,208,19)
     +pan(210,249,-21)+pan(345,379,-10)+pan(399,431,9)
   window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}))
   const callbacks=queue;queue=[]
   for(const fn of callbacks)fn(clock+1000*n/fps)
  }
  if(!movie)return
  // Schedule the game's Web Audio sources on the clock used for rendering.
  // This includes sounds cancelled by game code. Trim the warm-up second.
  window.AudioContext=class {
   constructor(){
    context=new OfflineAudioContext(2,(frames+pre)*48000/fps,48000)
    Object.defineProperty(context,'currentTime',{get:()=>time})
    const make=context.createBufferSource.bind(context)
    context.createBufferSource=()=>{
     const node=make(),start=node.start.bind(node),stop=node.stop.bind(node)
     node.start=(at=time,...args)=>{
      if(node.loop)window.decoded=true
      start(at,...args)
     }
     node.stop=(at=time)=>stop(at)
     return node
    }
    return context
   }
  }
  window.mix=async()=>{
   const r=await context.startRendering()
   const left=r.getChannelData(0),right=r.getChannelData(1)
   const offset=pre*48000/fps
   const pcm=new Float32Array((r.length-offset)*2)
   let peak=0
   for(let i=offset;i<r.length;i++){
    pcm[(i-offset)*2]=left[i];pcm[(i-offset)*2+1]=right[i]
    peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
   }
   if(!Number.isFinite(peak)||peak<.01)throw Error('Missing audio')
   let raw=''
   const bytes=new Uint8Array(pcm.buffer)
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return {data:btoa(raw),peak}
  }
 },{fps,pre,frames,movie,fireAt})
 await page.goto('http://preview.localhost/')
 await page.addStyleTag({content:'#hud>*:not(#vignette){display:none!important}'})
 await page.evaluate(async()=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const quality=document.querySelector('#quality')
  quality.value='high';quality.dispatchEvent(new Event('input'))
  document.querySelector('#start').click()
 })
 if(movie)await page.waitForFunction(()=>window.decoded,null,{polling:100,timeout:20000})
 await page.evaluate(pre=>{tick(-pre-2);tick(-pre-1)},pre)
 const last=movie?frames-1:Math.max(...wanted.keys())
 let next=-pre
 const numbered=i=>String(i).padStart(4,'0')+'.jpg'
 for(let i=0;i<=last;i++){
  const names=wanted.get(i)
  if(!movie&&!names)continue
  const state=await page.evaluate(([start,end])=>{
   for(let f=start;f<=end;f++)tick(f,f===end)
   const p=window.player
   if(!p||document.querySelector('#hud').hidden)throw Error('Game did not start or paused')
   const gl=document.querySelector('#world canvas').getContext('webgl2')
   const gun=currentGun(),root=gun.scene.getObjectByName('Риф П-12')
   const part=name=>root.getObjectByName(name)
   const v=(x=0,y=0,z=0)=>root.position.clone().set(x,y,z)
   const offset=name=>{
    const ndc=part(name).getWorldPosition(v()).project(gun.camera)
    return [ndc.x*innerWidth/2,-ndc.y*innerHeight/2]
   }
   const left=part('Левая перчатка')
   const weights=hand=>hand.getObjectByName('Пальцы').morphTargetInfluences
   const right=weights(part('Правая перчатка'))
   const mags=part('Ось магазина').children.filter(c=>c.visible)
   const gap=weights(left)[1]>.9999&&mags.length?
    left.localToWorld(v(-.013,-.106,.102)).distanceTo(mags[0].localToWorld(v(0,-4.47,0))):null
   return {slot:p.weapon,shots:p.shots,ammo:p.ammo,reserve:p.reserve[0],reload:p.reload,
    aim:p.ads,inspect:p.inspect,dot:offset('p12-front'),rear:offset('p12-rear'),gl:gl.getError(),
    gap,mags:mags.length,slide:part('Затвор').position.x,
    press:part('Спуск').rotation.z-(right[0]+right[4])*.364,
    brass:gun.scene.children.some(c=>c.name==='Гильза'&&c.visible)}
  },[next,i])
  next=i+1
  assert.deepEqual(errors,[])
  assert.equal(state.gl,0,'WebGL error at '+i)
  assert.equal(state.slot,0,'Pistol not equipped at '+i)
  assert.ok(Math.abs(state.press)<1e-6,'Finger left trigger at '+i)
  assert.ok(state.mags<=1,'Two magazines at '+i)
  if(state.gap!=null)assert.ok(state.gap<.001,'Grip slipped at '+i+' by '+state.gap)
  if(i===marks.out||i===marks.lift)assert.notEqual(state.gap,null,'Magazine not held at '+i)
  if([marks.dry,marks.out,marks.lock].includes(i))assert.equal(state.slide,stroke,'Slide unlocked at '+i)
  if(i===marks.eject)assert.ok(state.slide>0&&state.brass,'No ejection')
  if(i===marks.ready)assert.equal(state.slide,0)
  assert.equal(state.shots,fireAt.filter(n=>n<=i).length,'Unexpected trigger count at '+i)
  assert.equal(state.ammo+state.reserve+state.shots,48,'Ammo mismatch at '+i)
  if(i<marks.lock)assert.equal(state.reserve,36,'Ammunition moved before seating at '+i)
  if(i>=marks.lock)assert.equal(state.reserve,24,'Fresh magazine not seated at '+i)
  if(i===marks.ads||i===marks.ads2){
   assert.ok(state.aim>.995,'Aim did not engage')
   assert.ok(state.dot&&Math.hypot(...state.dot)<1,'Sight offset in pixels '+state.dot)
   assert.ok(Math.hypot(...state.rear)<1,'Rear sight offset in pixels '+state.rear)
   console.log('Sight offset px',state.dot.map(n=>n.toFixed(2)))
  }
  if(i===marks.inspect)assert.ok(state.inspect>0,'Inspection did not start')
  if(i===marks.dry){
   assert.equal(state.ammo,0,'Slide should be locked open')
   assert.equal(state.reload,0,'Reload began before recoil settled')
  }
  if(i>=marks.release&&i<=marks.close)assert.ok(state.reload>0,'Auto reload absent at '+i)
  if(i>=marks.ready&&i<marks.after){
   assert.equal(state.ammo,12,'Incomplete reload')
   assert.equal(state.reload,0,'Magazine exchange did not finish')
  }
  if(i===frames-1)assert.equal(state.ammo,9,'Missing final shots')
  const jpg=await page.screenshot({type:'jpeg',quality:names?97:95})
  if(names)for(const key of names)await writeFile(join(out,key+'.jpg'),jpg)
  if(movie)await writeFile(join(root,numbered(i)),jpg)
  if(names||i%60===0)console.log(i,names?[...names].join(','):'frame',state.ammo,state.reserve,state.reload.toFixed(3))
 }
 if(proof){
  const grid=sheet.map(name=>join(out,name+'.jpg'))
  const stream=Buffer.concat(await Promise.all(grid.map(path=>readFile(path))))
  execFileSync('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-i','pipe:0',
   '-vf','scale=400:250,tile=4x6','-frames:v','1','-q:v','2',join(out,'proof.jpg')],{input:stream})
 }
 if(movie){
  const {data,peak}=await page.evaluate(()=>mix())
  const path=join(root,'mix.raw')
  await writeFile(path,Buffer.from(data,'base64'))
  const filter='volume='+Math.min(1,.93/peak)+',afade=t=in:st=0:d=0.1,afade=t=out:st='+(frames/fps-.35)+':d=0.35'
  execFileSync('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',join(root,'%04d.jpg'),'-f','f32le','-ar','48000','-ac','2','-i',path,
   '-af',filter,'-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart',join(out,'dead-tide-rif.mp4')])
  console.log('Offline mix peak',peak.toFixed(3),'Frames',root)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
