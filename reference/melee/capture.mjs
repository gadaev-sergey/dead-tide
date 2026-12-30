import {chromium} from 'playwright-core'
import {mkdir,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export async function capture(url,model,detail){
 const args=process.argv.slice(2),i=args.indexOf('--out')
 if(i>=0&&!args[i+1])throw new Error('Укажите каталог после --out')
 const folder=i<0?fileURLToPath(new URL('.',url)):resolve(args.splice(i,2)[1])
 await mkdir(folder,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:2048,height:1152}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512))})
  await page.goto(new URL(model+'.html',url).href)
  await page.waitForSelector('nav button.on')
  await page.addStyleTag({content:'header,footer,#tips,#labels,#zoom,nav{display:none}'})
  const names=args.length?args:['beauty',detail,'plates']
  for(const name of names.filter(k=>k!=='plates')){
   const b=page.locator('nav [data-view="'+name+'"]')
   await b.evaluate(el=>el.click())
   await page.waitForFunction(k=>document.querySelector('nav button.on')?.dataset.view===k,name)
   if(errors.length)throw new Error(errors.join('\n'))
   await page.screenshot({path:join(folder,name+'.png')})
   console.log(join(folder,name+'.png'))
  }
  if(names.includes('plates')){
   const entry=fileURLToPath(new URL('plates.js',url))
   const script=await build({entryPoints:[entry],bundle:true,format:'iife',write:false})
   await page.addScriptTag({content:script.outputFiles[0].text})
   await page.evaluate(async()=>{
    await Promise.all(['30px Anton','16px Plex','600 52px Os'].map(f=>document.fonts.load(f,'ПЛАТФОРМА 07 DEAD TIDE')))
   })
   await mkdir(join(folder,'projections'),{recursive:true})
   for(const name of ['sides','details','left','right','top','bottom','front','rear']){
    const data=await page.evaluate(key=>window.plate(key),name)
    const dst=join(folder,['sides','details'].includes(name)?'':'projections',name+'.png')
    await writeFile(dst,Buffer.from(data,'base64'))
    console.log(dst)
   }
  }
  if(errors.length)throw new Error(errors.join('\n'))
 }finally{await browser.close()}
}
