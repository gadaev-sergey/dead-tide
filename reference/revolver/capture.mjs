import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtempSync,writeFileSync as save} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const folder=mkdtempSync(join(tmpdir(),'revolver-'))
console.log(folder)
const {fonts}=await import('./fonts.mjs')
const args=process.argv.slice(2)
const script=await build({absWorkingDir:process.cwd(),entryPoints:['plates.js'],target:'es2020',bundle:true,format:'iife',minify:false,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:940}})
 page.on('pageerror',e=>console.error(e.message))
 page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,900))})
 await page.setContent('<style>'+fonts+'</style><div style="font:60px Os">Маяк Р-6</div><div style="font:60px Plex">БАРАБАН 06</div><div style="font:60px Anton">DEAD TIDE</div>')
 await page.evaluate(()=>document.fonts.ready)
 await page.addScriptTag({content:script.outputFiles[0].text})
 for(const key of args.length?args:['left','open','beauty','top','face']){
  if(key==='check'){
   console.log(await page.evaluate(()=>window.check()))
   continue
  }
  if(key==='movie'||key==='fire'){
   const firing=key==='fire'
   const n=await page.evaluate(firing=>firing?window.shotCount:window.frameCount,firing)
   for(let f=0;f<n;f++){
    const data=await page.evaluate(([frame,firing])=>window.movie(frame,firing),[f,firing])
    save(join(folder,String(f).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'))
    if(f%180===179)console.log(f+1)
   }
   execFileSync('ffmpeg',['-v','error','-y','-framerate','60','-i',join(folder,'%04d.jpg'),'-frames:v',String(n),'-c:v','libx264','-preset','fast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',firing?'Mayak-R6-shot.mp4':'Mayak-R6.mp4'])
   continue
  }
  const data=await page.evaluate(k=>window.snap(k),key)
  save(join(folder,key+'.png'),Buffer.from(data,'base64'))
 }
}finally{await browser.close()}
