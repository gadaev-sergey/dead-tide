import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const args=process.argv.slice(2)
const opt=args.indexOf('--out')
if(opt>=0&&!args[opt+1])throw new Error('Missing output directory')
const folder=opt<0?await mkdtemp(join(tmpdir(),'shotgun-')):resolve(args.splice(opt,2)[1])
await mkdir(folder,{recursive:true})
console.log(folder)
const views=['left','right','top','bottom','front','rear']
const keys=args.length?args.flatMap(k=>k==='ortho'?views.map(v=>'ortho-'+v):[k]):['sides','action','proof']
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {fonts}=await import('../revolver/fonts.mjs')
const script=await build({absWorkingDir:process.cwd(),entryPoints:['plates.js'],target:'es2020',bundle:true,format:'iife',write:false})

async function movie(page){
 const {frames,fps}=await page.evaluate(()=>window.timeline)
 const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe',
  '-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',join(folder,'Shkval-P6.mp4')],
  {stdio:['pipe','ignore','inherit']})
 const done=once(encoder,'close')
 let fault
 encoder.stdin.on('error',e=>{fault=e})
 try{
  for(let f=0;f<frames;f++){
   const data=await page.evaluate(n=>window.movie(n),f)
   if(fault)throw fault
   if(!encoder.stdin.write(Buffer.from(data,'base64')))await once(encoder.stdin,'drain')
   if((f+1)%180===0||f===frames-1)console.log(f+1,'/',frames)
  }
 }finally{
  encoder.stdin.end()
  const [status]=await done
  if(status!==0)throw new Error('ffmpeg failed with exit status '+status)
 }
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.setContent('<style>'+fonts+'</style>')
 await page.evaluate(async()=>{
  await Promise.all(['60px Os','18px Plex','30px Anton'].map(f=>document.fonts.load(f,'ШКВАЛ П-6 · DEAD TIDE / 07')))
  await document.fonts.ready
 })
 await page.addScriptTag({content:script.outputFiles[0].text})
 for(const key of keys){
  if(key==='movie')await movie(page)
  else{
   const data=await page.evaluate(k=>window.snap(k),key)
   await writeFile(join(folder,key+'.png'),Buffer.from(data,'base64'))
   console.log(key)
  }
  if(errors.length)throw new Error(errors.join('\n'))
 }
}finally{await browser.close()}
