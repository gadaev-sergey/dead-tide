// node test-shkval.mjs [URL]
// Reach deck B with the shipped controls. Only frame timing is controlled.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const url=process.argv[2]||new URL('index.html',import.meta.url).href
const dir=await mkdtemp(join(tmpdir(),'dead-tide-p6-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const pistol='1 / Риф П-12',shotgun='2 / Шквал П-6',revolver='4 / Маяк Р-6'
console.log('Screenshots',dir)

async function play(touch){
 const viewport=touch?{width:844,height:390}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
 const errors=[],prefix=touch?'touch':'desktop'
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{
  if(m.type()==='error'||/WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text()))errors.push(m.text().slice(0,600))
 })
 await page.addInitScript(()=>{
  let queue=[],ms=0
  window.requestAnimationFrame=callback=>queue.push(callback)
  window.advance=duration=>{
   while(duration>0){
    const dt=Math.min(50,duration)
    ms+=dt;duration-=dt
    const pending=queue;queue=[]
    for(const frame of pending)frame(ms)
   }
  }
  window.sync=()=>{ms=performance.now()}
 })
 const response=await page.goto(url,{waitUntil:'load',timeout:60000})
 if(response)assert.ok(response.ok(),response.status()+' '+url)
 await page.evaluate(async level=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const control=document.querySelector('#quality')
  control.value=level;control.dispatchEvent(new Event('input'))
 },touch?'low':'high')

 const photo=name=>page.screenshot({path:join(dir,prefix+'-'+name+'.jpg'),quality:94})
 async function step(ms){
  const state=await page.evaluate(ms=>{
   advance(ms)
   const $=q=>document.querySelector(q)
   return {active:!$('#hud').hidden,gl:$('#world canvas')?.getContext('webgl2')?.getError(),
    weapon:$('#weapon').textContent,ammo:Number($('#mag strong').textContent),
    reserve:Number($('#reserve').textContent),loading:!$('#reload').hidden,
    reticle:Number($('#reticle').style.opacity)}
  },ms)
  assert.deepEqual(errors,[])
  assert.ok(state.active,'Game paused or failed to start')
  assert.equal(state.gl,0,'WebGL error')
  return state
 }
 async function check(ms,ammo,reserve,loading=false){
  const s=await step(ms)
  assert.deepEqual([s.weapon,s.ammo,s.reserve,s.loading],[shotgun,ammo,reserve,loading])
  return s
 }
 async function button(id){
  const b=await page.locator('#'+id).boundingBox()
  assert.ok(b,'Missing control '+id)
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width}
 }
 async function tap(id){
  const {x,y}=await button(id)
  await page.touchscreen.tap(x,y)
 }
 const press=key=>page.keyboard.press(key)
 const fire=()=>touch?tap('shoot'):press('e')
 const cycle=()=>touch?tap('swap'):press('q')
 const cdp=touch?await page.context().newCDPSession(page):null
 async function walk(key,ms){
  if(!touch){
   await page.keyboard.down(key);await step(ms);await page.keyboard.up(key)
   return
  }
  // Use native touch events for the stick. Keep the forward deflection
  // below the game's auto-sprint threshold and compensate the duration.
  const {x,y,w}=await button('stick'),forward=key==='w'
  const point=forward?{x,y:y-.3*w}:{x:x-.4*w,y}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await step(forward?ms*1.2:ms)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 if(touch)await tap('start')
 else await page.evaluate(()=>document.querySelector('#start').click())
 await page.evaluate(()=>{advance(100);sync()})
 assert.equal((await step(50)).weapon,pistol)
 await walk('w',800);await walk('a',1640)
 await check(470,6,6)
 await photo('equipped')

 if(touch)await tap('scope')
 else await page.mouse.down({button:'right'})
 assert.equal((await check(340,6,6)).reticle,0)
 await photo('aim')
 if(touch)await tap('scope')
 else await page.mouse.up({button:'right'})
 assert.ok((await check(300,6,6)).reticle>.95)
 await fire();await check(40,5,6);await photo('flash')
 await check(340,5,6);await photo('pump')
 await check(560,5,6)
 await fire();await check(70,4,6)
 // Request a reload while the fore-end is moving. Both rounds must be
 // debited on seating, including the hand's final return to the pump.
 if(touch)await tap('replace')
 else await press('r')
 await check(350,4,6)
 await check(1110,4,6,true);await photo('feed')
 await check(380,5,5,true);await photo('first')
 await check(490,5,5,true)
 await check(250,6,4,true)
 await check(460,6,4);await photo('loaded')
 if(touch){
  await cycle()
  assert.equal((await step(470)).weapon,revolver)
  await cycle()
  assert.equal((await step(470)).weapon,'5 / Лом')
  await cycle()
  assert.equal((await step(470)).weapon,'6 / Пожарный топор')
  await cycle()
 }else await press('1')
 assert.equal((await step(470)).weapon,pistol)
 await cycle();await check(470,6,4)
 assert.deepEqual(errors,[])
 console.log(prefix,'passed pickup, sights, two shots, pump, two insertions, reserves and switch')
 await page.close()
}

try{
 await play(false)
 await play(true)
}finally{await browser.close()}
