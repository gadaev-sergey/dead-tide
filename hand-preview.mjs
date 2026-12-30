// node hand-preview.mjs [--stills] [--out=directory] [--frames=185,186,187]
// Rehearse on an empty deck. Only this in-memory bundle has the full loadout.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const stills=process.argv.includes('--stills')
const out=process.argv.find(s=>s.startsWith('--out='))?.slice(6)||'.'
const fps=30,frames=606,seconds=frames/fps
const pictures=new Map([[19,'inspect'],[156,'pistol'],[272,'shotgun'],[419,'rifle'],[534,'mayak']])
const samples=process.argv.find(s=>s.startsWith('--frames='))?.slice(9)
if(samples){
 pictures.clear()
 for(const f of samples.split(',').map(Number)){
  assert.ok(Number.isInteger(f)&&f>=0&&f<frames,'Frame outside capture range')
  pictures.set(f,String(f).padStart(4,'0'))
 }
}
await mkdir(out,{recursive:true})
const dir=stills?null:await mkdtemp(join(tmpdir(),'hands-'))
if(dir)console.log('Frames',dir)

const bundle=await build({
 entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
 loader:{'.png':'dataurl','.mp3':'dataurl'},
 plugins:[{name:'empty-deck',setup(builder){
  builder.onLoad({filter:/\/game\.js$/},async({path})=>{
   const game=await readFile(path,'utf8')
   assert.match(game,/ui\.reset\(\)/)
   assert.match(game,/function draw\(\)\{/)
   return {contents:game.replace('ui.reset()','player.owned.fill(true);ui.reset()')
    .replace('function draw(){','function draw(){if(!window.drawFrame)return;')}
  })
  builder.onLoad({filter:/\/monsters\.js$/},()=>({
   contents:'export function horde(){return {live:[],clear(){},spawn(){}}}'
  }))
 }}]
})
// Inherit the offline game's font and UI assets. Never write the preview
// bundle to index.html or add switches to the player-facing build.
const shell=await readFile('index.html','utf8')
const html=shell.replace(/<script>[\s\S]*?<\/script>/,()=>'<script>'+bundle.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
assert.ok(html!==shell,'Could not locate game script')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.route('http://preview.localhost/',route=>route.fulfill({contentType:'text/html',body:html}))
 await page.addInitScript(({fps,seconds})=>{
  let seed=76214,clock=0,time=0,queue=[],context
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.tick=(i,draw)=>{
   time=Math.max(i/fps,0)
   if(i===0)clock=performance.now()+1000/fps
   window.drawFrame=draw
   function key(code,down=true){
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
   }
   function press(code){key(code);key(code,false)}
   if(i===3)press('KeyV')
   const action=i-84
   if([20,30,121,150,385,402].includes(action))press('KeyE')
   if(action===253||action===267)key('KeyE',action===253)
   if([42,178,274,419].includes(action))press('KeyR')
   if(action===98)press('Digit2')
   if(action===226)press('Digit3')
   if(action===355)press('Digit4')
   const pan=(a,b,d)=>{
    const f=j=>Math.round(d*(.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(j-a)/(b-a))))))
    return f(action)-f(action-1)
   }
   const movementX=pan(0,42,61)+pan(79,142,-177)+pan(207,271,239)+pan(327,411,-137)+pan(478,515,50)
   const movementY=pan(0,55,17)+pan(72,134,-24)+pan(200,254,21)+pan(312,412,-12)
   window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY}))
   const callbacks=queue;queue=[]
   for(const fn of callbacks)fn(clock+1000*i/fps)
  }
  // Schedule both starts and stops on the simulated clock. In particular,
  // switching weapons must not cancel an earlier sound at offline time zero.
  window.AudioContext=class {
   constructor(){
    context=new OfflineAudioContext(2,seconds*48000,48000)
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
   const audio=await context.startRendering()
   const pcm=new Int16Array(audio.length*2)
   for(let c=0;c<2;c++){
    const channel=audio.getChannelData(c)
    for(let i=0;i<channel.length;i++)pcm[i*2+c]=Math.max(-32767,Math.min(32767,Math.round(channel[i]*32767)))
   }
   let raw=''
   const bytes=new Uint8Array(pcm.buffer)
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return btoa(raw)
  }
 },{fps,seconds})
 await page.goto('http://preview.localhost/')
 await page.addStyleTag({content:'#reload,#reticle,#kills,#suspend,#clock,#life,#guide,#belt,#boost,#pins,#interact,#notice{display:none}'})
 await page.evaluate(async()=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const quality=document.querySelector('#quality')
  quality.value='high';quality.dispatchEvent(new Event('input'))
  document.querySelector('#start').click()
 })
 await page.waitForFunction(()=>window.decoded,null,{polling:100,timeout:14000})
 await page.evaluate(()=>{tick(-2,false);tick(-1,false)})
 const checkpoints=new Map([[83,[1,12]],[124,[1,10]],[177,[1,12]],[259,[2,4]],[307,[2,6]],[354,[3,25]],[436,[3,30]],[499,[4,4]],[596,[4,6]]])
 let next=0
 for(let i=0;i<frames;i++){
  const name=pictures.get(i)
  if(stills&&!name&&!checkpoints.has(i))continue
  const state=await page.evaluate(([start,end,draw])=>{
   for(let f=start;f<=end;f++)tick(f,draw&&f===end)
   return [+document.querySelector('#weapon').textContent[0],+document.querySelector('#mag strong').textContent]
  },[next,i,!stills||!!name])
  next=i+1
  assert.deepEqual(errors,[])
  if(checkpoints.has(i))assert.deepEqual(state,checkpoints.get(i),'Unexpected ammo or weapon at frame '+i+': '+state)
  if(!stills||name){
   const jpg=await page.screenshot({type:'jpeg',quality:name?97:95})
   if(name)await writeFile(join(out,'hands-'+name+'.jpg'),jpg)
   if(dir)await writeFile(join(dir,String(i).padStart(4,'0')+'.jpg'),jpg)
   if(name||i%60===0)console.log(i,name||'frame',state)
  }
 }
 assert.deepEqual(errors,[])
 if(dir){
  await writeFile(join(dir,'mix.raw'),Buffer.from(await page.evaluate(()=>mix()),'base64'))
  execFileSync('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',join(dir,'%04d.jpg'),'-f','s16le','-ar','48000','-ac','2','-i',join(dir,'mix.raw'),
   '-af','afade=t=out:st='+(seconds-.35)+':d=0.35','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart',join(out,'dead-tide-hands.mp4')])
 }
}finally{await browser.close()}
