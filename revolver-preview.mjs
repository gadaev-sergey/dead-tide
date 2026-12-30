import {chromium} from 'playwright-core'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Frame-locked gameplay capture. Schedule real Web Audio nodes on the same
// clock so rendering time never changes the spacing of the sound cues.
const dir=await mkdtemp(join(tmpdir(),'mayak-fps-'))
console.log(dir)
const browser=await chromium.launch({channel:'chrome',headless:true})
const fps=30,seconds=8.5
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
 await page.addInitScript(({fps,seconds})=>{
  let frames=[],time=0,clock=0,context
  window.requestAnimationFrame=fn=>frames.push(fn)
  window.tick=(i,x=0,y=0)=>{
   time=Math.max(i/fps,0)
   if(!clock)clock=performance.now()+150
   if(x||y)window.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y}))
   const callbacks=frames;frames=[]
   for(const f of callbacks)f(clock+1000*i/fps)
  }
  window.AudioContext=class {
   constructor(){
    context=new OfflineAudioContext(2,seconds*48000,48000)
    Object.defineProperty(context,'currentTime',{get:()=>time})
    const make=context.createBufferSource.bind(context)
    context.createBufferSource=()=>{
     const node=make(),start=node.start.bind(node)
     node.start=(at=time,...args)=>{
      if(node.loop)window.decoded=true
      start(at,...args)
     }
     return node
    }
    return context
   }
  }
  window.mix=async()=>{
   const r=await context.startRendering()
   const pcm=new Int16Array(r.length*2)
   for(let c=0;c<2;c++){
    const data=r.getChannelData(c)
    for(let i=0;i<r.length;i++)pcm[i*2+c]=Math.max(-32767,Math.min(32767,Math.round(data[i]*32767)))
   }
   let raw=''
   const bytes=new Uint8Array(pcm.buffer)
   for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
   return btoa(raw)
  }
 },{fps,seconds})
 await page.goto(new URL('index.html',import.meta.url).href)
 await page.evaluate(async()=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const quality=document.querySelector('#quality')
  quality.value='high';quality.dispatchEvent(new Event('input'))
  document.querySelector('#start').click()
 })
 await page.waitForFunction(()=>window.decoded,null,{polling:100,timeout:14000})
 await page.evaluate(()=>{tick(-3);tick(-2);tick(-1)})
 await page.keyboard.press('4')
 for(let i=0;i<seconds*fps;i++){
  if([32,63,82,191,209,227].includes(i))await page.keyboard.press('e')
  if(i===98)await page.keyboard.press('r')
  if(i===52)await page.mouse.down({button:'right'})
  if(i===72)await page.mouse.up({button:'right'})
  await page.evaluate(i=>{
   // Pan between the two staircases, keeping the approaching crew in frame.
   const step=(start,end,amount)=>{
    const f=t=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,(t-start)/(end-start))))
    return Math.round(amount*f(i))-Math.round(amount*f(i-1))
   }
   tick(i,step(40,54,191)+step(89,118,-193)+step(155,189,-221),step(39,53,8)+step(82,104,19)+step(136,170,-2))
  },i)
  if(i===28)assert.equal(await page.textContent('#weapon'),'4 / Маяк Р-6')
  if(i%30===0)console.log(i,await page.textContent('#mag strong'),await page.textContent('#kills span'))
  await page.screenshot({path:join(dir,String(i).padStart(4,'0')+'.jpg'),quality:94})
 }
 assert.deepEqual(errors,[])
 const pcm=Buffer.from(await page.evaluate(()=>mix()),'base64')
 await writeFile(join(dir,'mix.raw'),pcm)
 execFileSync('ffmpeg',['-v','error','-y','-framerate',String(fps),'-i',join(dir,'%04d.jpg'),'-f','s16le','-ar','48000','-ac','2','-i',join(dir,'mix.raw'),'-af','afade=t=out:st=8.23:d=0.26','-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-c:a','aac','-b:a','224k','-movflags','+faststart','dead-tide-mayak.mp4'])
}finally{await browser.close()}
