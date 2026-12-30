// node rifle-preview.mjs still               quick contact sheet, no sound assets
// node rifle-preview.mjs hip shot ads out seat bolt ready [--frames=119,155,168]
// node rifle-preview.mjs movie proof [--out=directory]
// An in-memory rehearsal on the empty deck. Only the starting loadout,
// enemies, HUD and frame clock differ from normal play. Game data is untouched.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'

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
const root=await mkdtemp(join(tmpdir(),'burun-')),out=dest?resolve(dest):root
await mkdir(out,{recursive:true})
console.log('Output',out)
const fps=30,pre=30,frames=390
const marks={
 hip:16,gameplay:16,shot:27,recoil:28,eject:29,burst:33,settle:45,
 ads:73,aimshot:77,aimburst:83,aimend:96,turn:122,release:126,
 out:132,drop:137,empty:145,draw:151,lift:155,align:159,seat:165,
 lock:168,withdraw:171,reach:174,bolt:178,close:181,return:186,ready:195,
 after:217,inspect:261,fist:282,lower:307,ads2:341,last:345,rest:383
}
const sheet=['hip','shot','recoil','eject','burst','ads','aimshot','aimburst',
 'turn','release','out','drop','empty','draw','lift','align','seat','lock',
 'withdraw','bolt','close','ready','after','inspect']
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
if(movie)add(marks.hip,'dead-tide-burun')

// Keep real input, fire, inventory, hand posing and postprocessing. Only the
// movie requires the sound module, so geometry can be checked during mixing.
const bundle=await build({
 entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
 loader:{'.png':'dataurl','.mp3':'dataurl'},
 plugins:[{name:'rifle-preview',setup(builder){
  builder.onLoad({filter:/\/game\.js$/},async({path})=>{
   const game=await readFile(path,'utf8')
   assert.match(game,/ui\.reset\(\)/)
   assert.match(game,/function draw\(\)\{/)
   const ready="player.owned[2]=true;window.player=player;window.currentGun=()=>gun;ui.reset()"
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
 await page.addInitScript(({fps,pre,frames,movie})=>{
  let seed=76214,clock=0,time=0,queue=[],context
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=fn=>queue.push(fn)
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
  const press=code=>{key(code,true);key(code,false)}
  const bursts=[[27,40],[77,96],[217,234],[345,355]]
  window.tick=(i,draw=false)=>{
   const n=i+pre
   time=Math.max(n/fps,0)
   if(n===0)clock=performance.now()+1000/fps
   window.drawFrame=draw
   if(n===0)press('Digit3')
   for(const [a,b] of bursts){
    if(i===a)key('KeyE',true)
    if(i===b)key('KeyE',false)
   }
   if(i===50||i===320)document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown',{button:2}))
   if(i===101||i===363)window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
   if(i===119)press('KeyR')
   if(i===244)press('KeyV')
   const pan=(a,b,d)=>{
    const f=j=>Math.round(d*(.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(j-a)/(b-a))))))
    return f(i)-f(i-1)
   }
   const movementX=pan(-19,22,-60)+pan(39,70,163)+pan(77,98,36)+pan(101,123,-176)
     +pan(127,192,132)+pan(201,232,-113)+pan(286,339,106)+pan(350,384,-70)
   const movementY=pan(-19,23,14)+pan(42,72,-12)+pan(101,123,7)+pan(122,161,19)
     +pan(165,211,-21)+pan(308,339,-10)+pan(356,388,9)
   window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}))
   const callbacks=queue;queue=[]
   for(const fn of callbacks)fn(clock+1000*n/fps)
  }
  if(!movie)return
  // Schedule the game's Web Audio sources on the clock used for rendering.
  // This includes sounds cancelled by game code. Trim the equip pre-roll.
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
 },{fps,pre,frames,movie})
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
   const gun=currentGun(),sight=gun.scene.getObjectByName('a30-dot')
   const ndc=sight?.getWorldPosition(sight.position.clone()).project(gun.camera)
   const dot=ndc?[ndc.x*innerWidth/2,-ndc.y*innerHeight/2]:null
   const root=gun.scene.getObjectByName('Бурун А-30'),part=name=>root.getObjectByName(name)
   const left=part('Левая перчатка'),right=part('Правая перчатка')
   const weights=hand=>hand.getObjectByName('Пальцы').morphTargetInfluences
   const grip=weights(left),trigger=weights(right)
   const v=(x=0,y=0,z=0)=>root.position.clone().set(x,y,z)
   const gap=(obj,at,target,pad)=>obj.localToWorld(at).distanceTo(target.localToWorld(pad))
   const mags=root.children.filter(c=>c.visible&&c.name.endsWith(' магазин'))
   const contacts={
    count:mags.length,grip:grip[1],catch:grip[2],pull:trigger[0]+trigger[3],
    magazine:mags.length?gap(left,v(),mags[0],v(-.159,-3.22,0)):null,
    lever:gap(left,v(-.021,.018,-.088),part('Рычаг'),v(-.026,.321,.396)),
    bolt:part('Затвор').position.x,trigger:part('Спуск').rotation.z,
    cases:gun.scene.children.filter(c=>c.name==='Стреляная гильза'&&c.visible).length
   }
   return {slot:p.weapon,shots:p.shots,ammo:p.ammo,reserve:p.reserve[2],reload:p.reload,
    aim:p.ads,inspect:p.inspect,dot,gl:gl.getError(),contacts}
  },[next,i])
  next=i+1
  assert.deepEqual(errors,[])
  assert.equal(state.gl,0,'WebGL error at '+i)
  assert.equal(state.slot,2,'Rifle not equipped at '+i)
  assert.equal(state.ammo+state.reserve+state.shots,60,'Ammo mismatch at '+i)
  const c=state.contacts
  assert.ok(c.count<=1,'Two visible magazines at '+i)
  assert.ok(Math.abs(c.pull*.349-c.trigger)<1e-6,'Trigger not following finger at '+i)
  if(c.grip>.999&&c.count)assert.ok(c.magazine<.001,'Palm slipped off magazine at '+i)
  if(c.catch>.999)assert.ok(c.lever<.001,'Thumb lost lever contact at '+i)
  if(i===marks.out||i===marks.lift)assert.ok(c.count===1&&c.grip>.999,'Missing magazine grip')
  if(i===marks.bolt)assert.ok(c.catch>.999&&c.bolt>0,'Missing bolt release')
  if(i===marks.eject)assert.ok(c.cases===1&&c.bolt>0,'Missing ejection')
  if(i===marks.burst)assert.ok(c.pull>.99&&c.cases>=2,'Interrupted burst')
  if(i===marks.ads||i===marks.ads2){
   assert.ok(state.aim>.995,'Aim did not engage')
   assert.ok(state.dot&&Math.hypot(...state.dot)<1,'Sight offset in pixels '+state.dot)
   console.log('Sight offset px',state.dot.map(n=>n.toFixed(2)))
  }
  if(i===marks.inspect)assert.ok(state.inspect>0,'Inspection did not start')
  if(i>=marks.release&&i<=marks.close)assert.ok(state.reload>0,'Reload absent at '+i)
  if(i>=marks.ready&&i<marks.after){
   assert.equal(state.ammo,30,'Incomplete reload')
   assert.ok(state.shots>=10&&state.shots<=14,'Expected two bursts')
  }
  if(i===frames-1)assert.ok(state.shots>=19&&state.shots<=25,'Expected four bursts')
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
   '-af',filter,'-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart',join(out,'dead-tide-burun.mp4')])
  console.log('Offline mix peak',peak.toFixed(3),'Frames',root)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
