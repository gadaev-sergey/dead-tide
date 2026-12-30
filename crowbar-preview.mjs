// Replay the shipped HTML at 30 Hz. No changes to weapon stats, enemy
// positions, AI or input processing. Render Web Audio on the same timeline.
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile,copyFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const axe=process.argv[2]==='axe',hitsNeeded=axe?3:5
const name=axe?'axe':'crowbar'
const folder=await mkdtemp(join(tmpdir(),name+'-07-'))
const fps=30,frames=axe?203:246
console.log('Frames',folder)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512))})
 await page.addInitScript(({fps,frames,axe})=>{
  let seed=81245,queue=[],base=0,time=0,context
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=fn=>queue.push(fn)
  window.AudioContext=class {
   constructor(){
    context=new OfflineAudioContext(2,frames*48000/fps,48000)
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
   const r=await context.startRendering(),stereo=new Float32Array(r.length*2)
   for(let ch=0;ch<2;ch++){
    const data=r.getChannelData(ch)
    for(let i=0;i<r.length;i++)stereo[2*i+ch]=data[i]
   }
   let raw=''
   const bytes=new Uint8Array(stereo.buffer)
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return btoa(raw)
  }
  function key(code,on){window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))}
  window.frameAt=i=>{
   const $=s=>document.querySelector(s)
   time=Math.max(0,i/fps)
   if(!i){const slot=axe?'Digit6':'Digit5';base=performance.now();key(slot,true);key(slot,false)}
   if(i===28){key('KeyE',true);key('KeyE',false)}
   if(i===45)key('KeyW',true)
   if(i===100){key('KeyW',false);key('KeyE',true)}
   if(i===(axe?166:213))key('KeyE',false)
   const ease=(a,b)=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(i-a)/(b-a))))
   const angle=Math.round(204*ease(66,104)-103*ease(frames-29,frames-1))
   if(i>=0)window.dispatchEvent(new MouseEvent('mousemove',{movementY:angle-(window.angle||0)}))
   window.angle=angle
   const pending=queue;queue=[]
   for(const fn of pending)fn(base+(i+1)*1000/fps)
   return {active:!$('#hud').hidden,hit:+$('#hit').style.opacity>0,kills:+$('#kills span').textContent}
  }
 },{fps,frames,axe})
 await page.goto(new URL('index.html',import.meta.url).href)
 await page.addStyleTag({content:'#guide,#pins,#belt,#boost,#interact,#notice,#suspend,#bearing,.marker{display:none!important}'})
 await page.evaluate(async()=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const control=document.querySelector('#quality')
  control.value='high';control.dispatchEvent(new Event('input'))
  document.querySelector('#start').click()
 })
 await page.waitForFunction(()=>window.decoded,null,{polling:100})
 await page.evaluate(()=>{frameAt(-2);frameAt(-1)})
 const frame=i=>join(folder,String(i).padStart(4,'0')+'.jpg')
 let hit=false,hits=0
 for(let i=0;i<frames;i++){
  const state=await page.evaluate(n=>window.frameAt(n),i)
  assert.deepEqual(errors,[])
  assert.ok(state.active,'Game stopped on frame '+i)
  if(state.hit&&!hit){
   console.log('Impact',++hits,'frame',i,'kills',state.kills)
   assert.equal(state.kills,hits===hitsNeeded?1:0)
  }
  hit=state.hit
  await page.screenshot({path:frame(i),quality:96})
 }
 assert.equal(hits,hitsNeeded)
 const audio=join(folder,'mix.raw')
 await writeFile(audio,Buffer.from(await page.evaluate(()=>window.mix()),'base64'))
 await copyFile(frame(23),'dead-tide-'+name+'.jpg')
 execFileSync('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',join(folder,'%04d.jpg'),
  '-f','f32le','-ar','48000','-ac','2','-i',audio,'-af','afade=t=in:d=0.1,afade=t=out:st='+(frames/fps-.35)+':d=0.35',
  '-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k',
  '-movflags','+faststart','dead-tide-'+name+'.mp4'])
}finally{await browser.close()}
