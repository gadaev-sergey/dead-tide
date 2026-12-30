// node shotgun-preview.mjs proof [movie] [hip shot pump eject ads lift align seat inspect] [--frames=27,38,151] [--out=directory]
// In-memory rehearsal on an empty deck, starting with three rounds in the
// shotgun and six in reserve. The shipped build never exposes these settings.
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
const proof=args.includes('proof')||(!args.length&&!custom)
const root=await mkdtemp(join(tmpdir(),'shkval-'))
const out=dest?resolve(dest):root
await mkdir(out,{recursive:true})
console.log('Output',out)
const fps=30,pre=30,frames=390
const marks={
 hip:16,shot:27,recoil:29,pull:34,pump:37,eject:39,forward:43,ads:65,aimshot:68,
 turn:140,lift:148,align:152,touch:155,press:160,seat:163,withdraw:165,
 second:174,third:197,fourth:218,fifth:240,sixth:261,lower:280,ready:291,
 inspect:316,fist:342,return:370,rest:383
}
const sheet=['hip','shot','recoil','pull','pump','eject','forward','ads',
 'turn','lift','align','touch','press','seat','withdraw','second',
 'sixth','lower','ready','inspect']
const wanted=new Map()
function add(frame,name){
 assert.ok(Number.isInteger(frame)&&frame>=0&&frame<frames,'Unknown frame '+name)
 if(!wanted.has(frame))wanted.set(frame,new Set())
 wanted.get(frame).add(name)
}
if(proof)for(const name of sheet)add(marks[name],name)
for(const name of args)if(!['proof','movie'].includes(name))add(marks[name],name)
if(custom)for(const s of custom.split(','))add(Number(s),s.padStart(4,'0'))
if(movie)add(marks.hip,'shkval')

// Use unchanged weapon, inventory, sound, postprocess and hand code. Skip
// rendering unrequested frames for quick reviews, but simulate every step.
const bundle=await build({
 entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
 loader:{'.png':'dataurl','.mp3':'dataurl'},
 plugins:[{name:'shotgun-preview',setup(builder){
  builder.onLoad({filter:/\/game\.js$/},async({path})=>{
   const game=await readFile(path,'utf8')
   assert.match(game,/ui\.reset\(\)/)
   assert.match(game,/function draw\(\)\{/)
   const ready="player.owned[1]=true;player.loaded[1]=3;window.player=player;ui.reset()"
   return {contents:game.replace('ui.reset()',ready)
    .replace('function draw(){','function draw(){if(!window.drawFrame)return;')}
  })
  builder.onLoad({filter:/\/monsters\.js$/},()=>({
   contents:'export function horde(){return {live:[],clear(){},spawn(){}}}'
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
 await page.addInitScript(({fps,pre,frames})=>{
  let seed=76214,clock=0,time=0,queue=[],context
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.tick=(i,draw=false)=>{
   const n=i+pre
   time=Math.max(n/fps,0)
   if(n===0)clock=performance.now()+1000/fps
   window.drawFrame=draw
   const press=code=>{
    window.dispatchEvent(new KeyboardEvent('keydown',{code}))
    window.dispatchEvent(new KeyboardEvent('keyup',{code}))
   }
   if(n===0)press('Digit2')
   if([27,68,108].includes(i))press('KeyE')
   if(i===49)document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown',{button:2}))
   if(i===85)window.dispatchEvent(new MouseEvent('mouseup',{button:2}))
   if(i===135)press('KeyR')
   if(i===299)press('KeyV')
   const pan=(a,b,d)=>{
    const f=j=>Math.round(d*(.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(j-a)/(b-a))))))
    return f(i)-f(i-1)
   }
   const movementX=pan(-19,22,-60)+pan(39,62,151)+pan(86,106,-178)+pan(127,221,160)+pan(235,291,-107)+pan(359,385,36)
   const movementY=pan(-19,23,14)+pan(38,63,-12)+pan(85,106,7)+pan(117,188,23)+pan(233,292,-27)
   window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}))
   const callbacks=queue;queue=[]
   for(const fn of callbacks)fn(clock+1000*n/fps)
  }
  // Real game sounds follow the simulated clock, including sounds stopped
  // on a weapon change. Trim the equip pre-roll after offline rendering.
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
 },{fps,pre,frames})
 await page.goto('http://preview.localhost/')
 await page.addStyleTag({content:'#reload,#reticle,#kills,#suspend,#clock,#life,#guide,#belt,#boost,#pins,#interact,#notice,#mag,#bearing,.marker{display:none!important}'})
 await page.evaluate(async()=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const quality=document.querySelector('#quality')
  quality.value='high';quality.dispatchEvent(new Event('input'))
  document.querySelector('#start').click()
 })
 await page.waitForFunction(()=>window.decoded,null,{polling:100,timeout:20000})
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
   return {slot:p.weapon,shots:p.shots,ammo:p.ammo,reserve:p.reserve[1],reload:p.reload,
    aim:p.ads,inspect:p.inspect,gl:gl.getError()}
  },[next,i])
  next=i+1
  assert.deepEqual(errors,[])
  assert.equal(state.gl,0,'WebGL error at '+i)
  assert.equal(state.slot,1,'Shotgun not equipped at '+i)
  assert.equal(state.shots,[27,68,108].filter(n=>n<=i).length,'Unexpected shot count at '+i)
  assert.equal(state.ammo+state.reserve+state.shots,9,'Shell count mismatch at '+i)
  if(i===marks.ads)assert.ok(state.aim>.96,'Aim did not engage')
  if(i===marks.inspect)assert.ok(state.inspect>0,'Inspection did not start')
  if(i>=marks.ready)assert.equal(state.ammo,6,'Incomplete reload')
  const jpg=await page.screenshot({type:'jpeg',quality:names?97:95})
  if(names)for(const key of names)await writeFile(join(out,key==='shkval'?'dead-tide-shkval.jpg':key+'.jpg'),jpg)
  if(movie)await writeFile(join(root,numbered(i)),jpg)
  if(names||i%60===0)console.log(i,names?[...names].join(','):'frame',state.ammo,state.reserve,state.reload.toFixed(3))
 }
 if(proof){
  const grid=sheet.map(name=>join(out,name+'.jpg'))
  const stream=Buffer.concat(await Promise.all(grid.map(path=>readFile(path))))
  execFileSync('ffmpeg',['-v','error','-y','-f','image2pipe','-c:v','mjpeg','-i','pipe:0',
   '-vf','scale=400:250,tile=4x5','-frames:v','1','-q:v','2',join(out,'proof.jpg')],{input:stream})
 }
 if(movie){
  const {data,peak}=await page.evaluate(()=>mix())
  const path=join(root,'mix.raw')
  await writeFile(path,Buffer.from(data,'base64'))
  const filter='volume='+Math.min(1,.93/peak)+',afade=t=in:st=0:d=0.1,afade=t=out:st='+(frames/fps-.35)+':d=0.35'
  execFileSync('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',join(root,'%04d.jpg'),'-f','f32le','-ar','48000','-ac','2','-i',path,
   '-af',filter,'-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart',join(out,'dead-tide-shkval.mp4')])
  console.log('Offline mix peak',peak.toFixed(3),'Frames',root)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
