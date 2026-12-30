import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// Verify the shipped single file without a local server or access to the model.
const url=new URL('Burun-A30.html',import.meta.url).href
const dir=mkdtempSync(join(tmpdir(),'burun-review-'))
console.log(dir)
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
const fps=120
const view=name=>'nav button[data-view="'+name+'"]'
async function open(touch=false){
 const viewport=touch?{width:390,height:844}:{width:1440,height:940}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,offline:true})
 page.setDefaultTimeout(15000)
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,512))})
 page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('External resource '+req.url())})
 await page.goto(url)
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForFunction(()=>document.querySelector('#count')?.textContent.includes('30'))
 const canvas=page.locator('canvas:visible').first()
 const bar=page.locator('#bar')
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 const frame=async()=>Number(await bar.inputValue())
 const count=async()=>Number.parseInt(await page.textContent('#count'),10)
 const waitFrame=n=>page.waitForFunction(n=>Number(document.querySelector('#bar').value)===n,n)
 async function seek(n){
  await bar.fill(String(n))
  await settle()
  assert.equal(await frame(),n,'Seek failed')
 }
 async function still(name){
  await settle()
  const problem=await page.evaluate(()=>{
   const spill=Math.max(document.body.scrollWidth,document.documentElement.scrollWidth)-innerWidth
   if(spill>1)return 'Horizontal overflow '+spill+' px'
   for(const e of document.querySelectorAll('button,select,input[type="range"]')){
    const r=e.getBoundingClientRect()
    if(r.width&&r.height&&(r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1))
     return 'Clipped control '+(e.id||e.textContent)
   }
  })
  await page.screenshot({path:join(dir,name+'.png')})
  assert.ok(!problem,name+' '+problem)
 }
 // Exclude the status, counter and controls. A different caption alone should
 // never pass as a changed pose or a successful gesture.
 async function render(){
  await settle()
  const {x,y,width,height}=await canvas.boundingBox()
  return page.screenshot({clip:{x:x+width*.12,y:y+height*.19,width:width*.76,height:height*.62}})
 }
 return {page,canvas,bar,still,render,settle,frame,waitFrame,seek,count}
}

try{
 const {page,canvas,bar,still,render,settle,frame,waitFrame,seek,count}=await open()
 assert.equal(Number(await page.inputValue('#speed')),1)
 assert.equal(await count(),30)
 await still('main')
 const views=['beauty','left','right','top','bottom','front','rear','receiver','port','mag','optic']
 assert.equal(await page.locator('nav button').count(),views.length)
 let previous
 for(const name of views){
  await page.click(view(name))
  const current=await render()
  assert.equal(await page.getAttribute(view(name),'aria-pressed'),'true')
  if(previous)assert.ok(!current.equals(previous),'Unchanged view '+name)
  previous=current
  await still(name)
 }
 await page.click('#reset')
 const rect=await canvas.boundingBox()
 const before=await render()
 await page.mouse.move(rect.x+rect.width*.52,rect.y+rect.height*.5)
 await page.mouse.down()
 await page.mouse.move(rect.x+rect.width*.42,rect.y+rect.height*.39,{steps:8})
 await page.mouse.up()
 const rotated=await render()
 assert.ok(!rotated.equals(before),'Orbit failed')
 await page.click('#plus')
 const zoom=await render()
 assert.ok(!zoom.equals(rotated),'Zoom failed')
 await still('orbit')
 await page.click('#minus')
 const manual=await render()
 assert.ok(!manual.equals(zoom),'Zoom out failed')
 await page.click('#shot')
 await seek(0)
 assert.ok(manual.equals(await render()),'Shot reset the manually rotated view')

 const rates=await page.locator('#speed option').evaluateAll(opts=>Object.fromEntries(opts.map(o=>[Number(o.value),o.value])))
 const speed=rate=>page.selectOption('#speed',rates[rate])
 for(const rate of [.1,.25,.5,1,2])assert.ok(rates[rate],'Missing speed '+rate)
 const clips=['shot','burst','bolt','reload']
 for(const clip of clips){
  await page.click('#reset')
  await speed(.25)
  await page.click('#'+clip)
  await page.waitForFunction(()=>Number(document.querySelector('#bar').value)>2)
  await page.click('#play')
  await settle()
  const paused=await frame(),max=Number(await bar.getAttribute('max'))
  assert.ok(paused>0&&paused<max,'Pause failed during '+clip)
  await page.waitForTimeout(100)
  assert.equal(await frame(),paused,'Playback continued after pause')
  await page.click('#next')
  await waitFrame(paused+1)
  await page.click('#prev')
  await waitFrame(paused)
  for(const rate of [.1,.5,1,2]){
   await speed(rate)
   await settle()
   const duration=parseFloat((await page.textContent('#duration')).replace(',','.'))
   assert.ok(Math.abs(duration*rate-max/fps)<.02,'Incorrect duration at speed '+rate)
   assert.equal(await frame(),paused,'Speed change lost the current pose')
  }
  await seek(0)
  const start=await render()
  assert.equal(await count(),clip==='reload'?0:30,clip+' initial count')
  if(clip==='shot'||clip==='burst'){
   await seek(18)
   await still(clip+'-flash')
   const shots=clip==='burst'?5:1
   for(let i=0;i<shots;i++){
    await seek(Math.round((.19+.096*i)*fps))
    assert.equal(await count(),29-i,clip+' count after round '+(i+1))
   }
   await still(clip+'-fire')
  }else if(clip==='bolt'){
   await seek(66)
   await still('bolt-open')
   await seek(78)
   await still('ejected')
  }else{
   await seek(72)
   assert.equal(await count(),0)
   await still('mag-out')
   await seek(156)
   await still('mag-in')
   await seek(195)
   assert.equal(await count(),0,'Count changed before the replacement was seated')
   await seek(196)
   assert.equal(await count(),30,'Missing magazine at lockup')
   await seek(239)
   await still('bolt-return')
  }
  assert.ok(!start.equals(await render()),'No visible motion during '+clip)
  await page.click('#play')
  await waitFrame(max)
  await still(clip+'-end')
  assert.equal(await count(),clip==='reload'?30:clip==='burst'?25:29,clip+' final count')
 }
 for(const [name,clip,n] of [['port','bolt',75],['mag','reload',174]]){
  await page.click('#reset')
  await page.click(view(name))
  await settle()
  assert.equal(await page.getAttribute('#'+clip,'aria-pressed'),'true')
  await seek(n)
  const pose=await render()
  await still(name+'-detail')
  await page.click(view('right'))
  await settle()
  assert.equal(await frame(),n,'View change lost the paused pose')
  await page.click(view(name))
  await page.keyboard.press('ArrowLeft')
  await waitFrame(n-1)
  await page.keyboard.press('ArrowRight')
  await waitFrame(n)
  assert.ok(pose.equals(await render()),'Frame stepping was not reversible')
 }
 await page.click('#reset')
 await page.click(view('port'))
 for(const [i,clip] of clips.entries()){
  await page.keyboard.press(String(i+1))
  await settle()
  assert.equal(await page.getAttribute('#'+clip,'aria-pressed'),'true','Shortcut '+(i+1))
  assert.equal(await page.getAttribute(view('port'),'aria-pressed'),'true','Lost manual camera')
 }
 await page.close()

 const mobile=await open(true)
 const phone=mobile.page
 await mobile.still('mobile')
 const cdp=await phone.context().newCDPSession(phone)
 const gesture=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,id)=>({...p,id}))})
 const base=await mobile.render()
 await gesture('touchStart',[{x:190,y:280}])
 await gesture('touchMove',[{x:235,y:320}])
 await gesture('touchEnd',[])
 const turned=await mobile.render()
 assert.ok(!base.equals(turned),'Touch orbit failed')
 await gesture('touchStart',[{x:150,y:270},{x:240,y:310}])
 await gesture('touchMove',[{x:100,y:260},{x:290,y:330}])
 await gesture('touchEnd',[])
 assert.ok(!turned.equals(await mobile.render()),'Pinch zoom failed')
 await phone.tap('#reset')
 await phone.tap(view('port'))
 await mobile.seek(75)
 await mobile.still('mobile-port')
 await phone.tap(view('mag'))
 await phone.tap('#reload')
 await phone.waitForFunction(()=>Number(document.querySelector('#bar').value)>5)
 await phone.tap('#play')
 await mobile.seek(160)
 await mobile.still('mobile-reload')
 for(const [width,height] of [[320,680],[375,741],[680,320],[790,390],[844,390],[910,750],[1024,768]]){
  await phone.setViewportSize({width,height})
  await mobile.still('viewport-'+width)
 }
 await phone.close()
 assert.deepEqual(errors,[])
 console.log('Offline startup, 11 views, mouse/touch controls, shot, 5-round burst, bolt, reload, timeline and mobile layouts passed')
}finally{await browser.close()}
