import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const folder=await mkdtemp(join(tmpdir(),'walk-take-'))
console.log(folder)
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import {stage} from './reference/stage.js'
import {timeAt} from './reference/gait.js'
const canvas=document.querySelector('canvas'),app=stage(canvas,1920,1080,2,2)
window.ready=()=>['faceMap','hideMap','clothesMap'].every(name=>app.actor.material.uniforms[name].value.image?.complete)
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
window.contacts=Array.from({length:4},(_,i)=>[timeAt(i),timeAt(i+.204),timeAt(i+.57)])
window.frame=i=>{
 const take=Math.floor(i/288),t=(i%288)/60,k=ease(t/4.8)
 if(take===0)app.draw(t,-.69+.38*k,1,1.08,.85,.155)
 if(take===1)app.draw(t,1.56,1,.96,.855,.15)
 if(take===2){
  const push=ease((t-1.42)/2.11)
  app.draw(t,.053-.24*k,.917+.638*push,1.07+.33*push,.85+.277*push,.13+.15*push)
 }
 if(take===3)app.draw(.15+t/2,-1.42+.94*k,1.014,.89+.18*k,.85,.142)
 return canvas.toDataURL('image/jpeg',.946).split(',')[1]
}
`},minify:true,bundle:true,write:false,loader:{'.png':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',err=>console.error(err.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,1400))})
 await page.setContent('<canvas></canvas>');await page.addScriptTag({content:script.outputFiles[0].text})
 await page.waitForFunction(()=>window.ready())
 await writeFile(join(folder,'contacts.json'),JSON.stringify(await page.evaluate(()=>window.contacts)))
 const start=Date.now()
 for(let i=0;i<1152;i++){
  const frame=await page.evaluate(i=>window.frame(i),i)
  await writeFile(join(folder,String(i).padStart(4,'0')+'.jpg'),Buffer.from(frame,'base64'))
  if(i%96===0)console.log(i,((Date.now()-start)/1000).toFixed(2))
 }
}finally{await browser.close()}
