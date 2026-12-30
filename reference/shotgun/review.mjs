import {chromium} from 'playwright-core'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Only the standalone file is under test. Exercise its visible controls, and
// compare actual canvas screenshots to catch controls that change only labels.
const url=new URL('Shkval-P6.html',import.meta.url).href
const dir=mkdtempSync(join(tmpdir(),'shotgun-review-'))
console.log(dir)
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function open(touch=false){
 const viewport=touch?{width:390,height:844}:{width:1440,height:940}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,offline:true})
 page.setDefaultTimeout(15000)
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,512))})
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('External resource '+req.url())})
 await page.goto(url,{waitUntil:'load'})
 await page.evaluate(()=>document.fonts.ready)
 const canvas=page.locator('canvas:visible').first()
 await canvas.waitFor()
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 async function still(name){
  await settle()
  const problem=await page.evaluate(()=>{
   const spill=Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth
   if(spill>1)return 'Horizontal overflow '+spill+' px'
   for(const e of document.querySelectorAll('button,select,input[type="range"]')){
    const r=e.getBoundingClientRect()
    if(r.width&&r.height&&(r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1))
     return 'Clipped control '+(e.id||e.textContent)
   }
  })
  await page.screenshot({path:join(dir,name+'.png')})
  assert.ok(!problem,name+' '+problem)
 }
 const render=async()=>{
  await settle()
  return canvas.screenshot()
 }
 return {page,canvas,render,settle,still}
}

try{
 const {page,canvas,render,settle,still}=await open()
 const bar=page.locator('#bar')
 const frame=async()=>Number(await bar.inputValue())
 const count=async()=>Number.parseInt(await page.textContent('#count'),10)
 const waitFrame=n=>page.waitForFunction(n=>Number(document.querySelector('#bar').value)===n,n)
 async function seek(n){
  await bar.fill(String(n))
  await waitFrame(n)
  await settle()
 }
 async function speed(rate,seconds){
  const value=await page.locator('#speed option').evaluateAll((opts,rate)=>opts.find(o=>Number(o.value)===rate)?.value,rate)
  assert.ok(value,'Missing speed '+rate)
  await page.selectOption('#speed',value)
  await settle()
  const secondsShown=parseFloat((await page.textContent('#duration')).replace(',','.'))
  assert.ok(Math.abs(secondsShown-seconds/rate)<.011,'Duration at speed '+rate+' = '+secondsShown)
 }
 await page.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('06'))
 assert.equal(Number(await page.inputValue('#speed')),1)
 assert.equal(await count(),6)
 await still('main')
 const views=['beauty','left','right','top','bottom','front','rear','receiver','port','fore','gate']
 assert.equal(await page.locator('nav button').count(),views.length)
 let previous
 for(const name of views){
  await page.click('nav button[data-view="'+name+'"]')
  const view=await render()
  if(previous)assert.ok(!view.equals(previous),'Unchanged view '+name)
  previous=view
  await still(name)
 }
 await page.click('#reset')
 const rect=await canvas.boundingBox()
 const before=await render()
 await page.mouse.move(rect.x+rect.width*.52,rect.y+rect.height*.5)
 await page.mouse.down()
 await page.mouse.move(rect.x+rect.width*.42,rect.y+rect.height*.39,{steps:10})
 await page.mouse.up()
 const rotated=await render()
 assert.ok(!rotated.equals(before),'Orbit did not change the view')
 await page.click('#plus')
 const zoom=await render()
 assert.ok(!zoom.equals(rotated),'Zoom in did not change the view')
 await still('orbit')
 await page.click('#minus')
 assert.ok(!zoom.equals(await render()),'Zoom out did not change the view')

 for(const [clip,seconds] of [['shot',1.65],['pump',1.35],['reload',5.6]]){
  await page.click('#reset')
  await page.selectOption('#speed','1')
  await page.click('#'+clip)
  const max=Math.round(seconds*60)
  await page.waitForFunction(max=>{
   const range=document.querySelector('#bar')
   return Number(range.max)===max&&Number(range.value)>2
  },max)
  await page.click('#play')
  await settle()
  const paused=await frame()
  assert.ok(paused>0&&paused<max,'Pause failed during '+clip)
  await page.waitForTimeout(100)
  assert.equal(await frame(),paused,'Playback continued after pause')
  await page.click('#next')
  await waitFrame(paused+1)
  await page.click('#prev')
  await waitFrame(paused)
  await speed(.25,seconds)
  await speed(2,seconds)
  assert.equal(await frame(),paused,'Speed change lost the current pose')
  if(clip==='shot'){
   await seek(12)
   await still('flash')
   await seek(55)
   await still('ejected')
   assert.equal(await count(),5)
  }else if(clip==='pump'){
   await seek(0)
   const start=await render()
   await seek(37)
   assert.ok(!start.equals(await render()),'No visible pump travel')
   await still('stroke')
  }else{
   await seek(0)
   assert.equal(await count(),0)
   for(let i=0;i<6;i++){
    const seat=60*(.44+.78*(i+.84))
    await seek(Math.floor(seat)-2)
    assert.equal(await count(),i,'Early insertion '+(i+1))
    await seek(Math.ceil(seat)+2)
    assert.equal(await count(),i+1,'Missing insertion '+(i+1))
   }
   await seek(Math.round(60*(.44+.78*2.52)))
   await still('insertion')
  }
  await page.click('#play')
  await waitFrame(max)
  await still(clip+'-end')
  if(clip==='reload')assert.equal(await count(),6)
 }
 // Replaying the same pose is distinct from requesting a new shot.
 await page.click('#reset')
 await page.click('nav button[data-view="port"]')
 await page.waitForFunction(()=>Number(document.querySelector('#bar').max)===81)
 for(let i=0;i<6;i++){
  await page.click('#shot')
  await page.waitForFunction(()=>Number(document.querySelector('#bar').max)===99&&Number(document.querySelector('#bar').value)<99)
  await seek(99)
  assert.equal(await count(),5-i)
  assert.equal(await page.getAttribute('[data-view="port"]','aria-pressed'),'true')
 }
 await page.click('#shot')
 await page.waitForFunction(()=>Number(document.querySelector('#bar').value)<99)
 await seek(12)
 assert.equal(await count(),5)
 await page.click('#reset')
 await page.click('nav button[data-view="gate"]')
 await page.waitForFunction(()=>Number(document.querySelector('#bar').max)===336)
 await seek(43)
 await still('feed-detail')
 await page.close()

 const mobile=await open(true)
 const phone=mobile.page
 await phone.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('06'))
 await mobile.still('mobile')
 await phone.tap('nav button[data-view="receiver"]')
 await mobile.still('mobile-receiver')
 assert.equal(await phone.getAttribute('[data-view="receiver"]','aria-pressed'),'true')
 await phone.tap('nav button[data-view="port"]')
 await mobile.still('mobile-port')
 await phone.tap('#reload')
 await phone.waitForFunction(()=>Number(document.querySelector('#bar').value)>5)
 await phone.tap('#play')
 await phone.locator('#bar').fill('96')
 await mobile.still('mobile-reload')
 for(const [width,height] of [[320,680],[375,741],[680,320],[790,390],[844,390],[910,750],[1024,768]]){
  await phone.setViewportSize({width,height})
  await mobile.still('viewport-'+width)
 }
 await phone.close()
 assert.deepEqual(errors,[])
 console.log('Offline startup, 11 views, orbit/zoom, shot, pump, all six insertions, transport and mobile controls passed')
}finally{await browser.close()}
