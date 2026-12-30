import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const folder=await mkdtemp(join(tmpdir(),'walk-study-'))
console.log(folder)
const [look=2,style=2]=process.argv.slice(2).map(Number)
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './reference/stage.js'
import {path,period} from './reference/gait.js'
import {V} from './src/render.js'
const app=stage(document.querySelector('canvas'),1280,720,${look},${style})
window.frame=(...args)=>{app.draw(...args);return document.querySelector('canvas').toDataURL('image/jpeg',.95).split(',')[1]}
window.check=()=>{
 let max=0,drift=0,hip=0,low=1,high=0,slip=0,jump=0,spread=2,speed=0,drop=0
 const f=app.actor.parts
 let prev,acc=0
 const position=o=>V().setFromMatrixPosition(o.matrixWorld)
 const up=V(0,1,0)
 const summary=[]
 for(let i=0;i<=576;i++){
  const t=i/120
  const feet=app.motion(t)
  const body=position(f.hips)
  const now={body,feet,ankles:[],head:position(f.head)}
  low=Math.min(low,body.y);high=Math.max(high,body.y)
  for(const [j,a] of feet.entries()){
   const foot=f['foot'+a.s]
   const ankle=position(foot)
   now.ankles.push(ankle)
   max=Math.max(max,ankle.distanceTo(a.ankle))
   for(let lug=0;lug<10;lug++){
    const z=-.054+lug*.0252
    const base=V(0,-.0825+.008*Math.max(0,Math.min(1,(z-.136)/.06)),z).applyMatrix4(foot.matrixWorld)
    drop=Math.min(drop,base.y)
   }
   if(prev){
    const dp=prev.ankles[j].distanceTo(ankle)
    if(a.w===0&&prev.feet[j].w===0&&a.roll===0&&prev.feet[j].roll===0)slip=Math.max(slip,dp)
    speed=Math.max(speed,dp*120)
   }
  }
  if(prev){
   hip=Math.max(hip,Math.abs(body.y-prev.body.y)*120)
   jump=Math.max(jump,prev.head.distanceTo(now.head)*120)
   const change=(body.y-prev.body.y)*120
   if(i>1)acc=Math.max(acc,Math.abs(change-prev.dy)*120)
   now.dy=change
  }
  if(i<144&&i%8===0)summary.push([i,body.y,now.head.y,body.z,feet[0].ankle.z,feet[1].ankle.z].map(x=>+x.toFixed(3)))
  prev=now
 }
 return {max,slip,hip,low,high,jump,speed,drop,acc,summary}
}
`},minify:true,bundle:true,write:false,loader:{'.png':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',err=>console.error(err.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1400))})
 await page.setContent('<canvas></canvas>');await page.addScriptTag({content:script.outputFiles[0].text})
 await page.evaluate(()=>Promise.all(Array.from(document.images).map(i=>i.decode())))
 console.log(await page.evaluate(()=>window.check()))
 let i=0
 for(const args of [[0,1.55],[.23,1.55],[.61,1.55],[.79,1.55],[.985,1.55],[1.178,1.55],[1.4,.51],[2.12,0],[3.25,.04],[4.56,-.52],[3.18,-.34,1.56,1.39,1.11]]){
  const frame=await page.evaluate(a=>window.frame(...a),args)
  await writeFile(join(folder,String(i++)+'.jpg'),Buffer.from(frame,'base64'))
 }
}finally{await browser.close()}
