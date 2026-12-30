import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Exercise the compiled game, including the actual input handlers and HUD.
// Only the frame clock is controlled. No debug hooks or source imports.
const url=process.argv[2]||new URL('index.html',import.meta.url).href
const folder=await mkdtemp(join(tmpdir(),'dead-tide-revolver-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
const pistol='1 / Риф П-12',mayak='4 / Маяк Р-6'
console.log('Screenshots',folder)

async function open(touch=false){
 const viewport=touch?{width:844,height:390}:{width:1440,height:900}
 const page=await browser.newPage({viewport,isMobile:touch,hasTouch:touch})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,400))})
 await page.addInitScript(()=>{
  let queue=[],ms=0
  window.requestAnimationFrame=callback=>queue.push(callback)
  window.stepFrames=n=>{
   for(let i=0;i<n;i++){
    ms+=1000/30
    const pending=queue
    queue=[]
    for(const frame of pending)frame(ms)
   }
  }
  window.syncTime=()=>{ms=performance.now()}
  window.hudState=()=>({
   active:!document.querySelector('#hud').hidden,
   weapon:document.querySelector('#weapon').textContent,
   ammo:Number(document.querySelector('#mag strong').textContent),
   reloading:!document.querySelector('#reload').hidden,
   progress:document.querySelector('#reload div').style.transform,
   clock:document.querySelector('#clock span').textContent
  })
 })
 await page.goto(url,{waitUntil:'load',timeout:60000})
 await page.evaluate(async level=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const quality=document.querySelector('#quality')
  quality.value=level
  quality.dispatchEvent(new Event('input'))
 },touch?'low':'high')
 const shot=name=>page.screenshot({path:join(folder,name+'.jpg'),quality:92})
 const press=key=>page.keyboard.press(key)
 async function tap(id){
  const bounds=await page.locator('#'+id).boundingBox()
  assert.ok(bounds,'Missing touch control '+id)
  await page.touchscreen.tap(bounds.x+bounds.width/2,bounds.y+bounds.height/2)
 }
 async function advance(frames=1){
  const state=await page.evaluate(n=>{window.stepFrames(n);return window.hudState()},frames)
  assert.ok(state.active,'Game stopped: '+JSON.stringify([state,errors]))
  return state
 }
 async function start(){
  if(touch)await tap('start')
  else await page.evaluate(()=>document.querySelector('#start').click())
  // The initial game construction takes two frames. Re-anchor after startup
  // so shader compilation time cannot count towards a shot or reload.
  await page.evaluate(()=>{window.stepFrames(2);window.syncTime()})
  const state=await advance(2)
  assert.equal(state.weapon,pistol)
  assert.equal(state.ammo,12)
 }
 await start()
 return {page,advance,press,tap,shot,start}
}

try{
 const {page,advance,press,shot,start}=await open()
 await press('4')
 const initial=await advance(15)
 assert.equal(initial.weapon,mayak)
 assert.equal(initial.ammo,6)
 await shot('equipped')
 await page.mouse.down({button:'right'})
 await advance(8)
 assert.equal(await page.locator('#reticle').evaluate(el=>el.style.opacity),'0')
 await shot('sights')
 await page.mouse.up({button:'right'})
 await advance(7)
 // A tap ends before the hammer falls but still fires once.
 await page.mouse.down()
 await page.mouse.up()
 assert.equal((await advance(2)).ammo,6)
 assert.equal((await advance(2)).ammo,5)
 await shot('shot')
 await advance(2)
 await shot('recoil')
 assert.equal((await advance(18)).ammo,5)
 await press('1')
 assert.equal((await advance(15)).weapon,pistol)
 await press('q')
 const restored=await advance(15)
 assert.equal(restored.weapon,mayak)
 assert.equal(restored.ammo,5)
 await page.mouse.down()
 await page.mouse.up()
 assert.equal((await advance(23)).ammo,4)
 await press('r')
 const opened=await advance(19)
 assert.equal(opened.reloading,true)
 assert.equal(opened.ammo,4)
 await shot('opened')
 await press('p')
 assert.equal(await page.textContent('#result h2'),'Пауза')
 const paused=await page.evaluate(()=>{window.stepFrames(48);return window.hudState()})
 assert.deepEqual(paused,{...opened,active:false})
 await page.evaluate(()=>{document.querySelector('#start').click();window.syncTime()})
 assert.equal((await advance(14)).ammo,4)
 await shot('insert')
 const seated=await advance(8)
 assert.equal(seated.ammo,5)
 assert.equal(seated.reloading,true)
 await page.mouse.down()
 await page.mouse.up()
 const interrupted=await advance(35)
 assert.equal(interrupted.reloading,false)
 assert.equal(interrupted.ammo,4,'Interrupt should close the cylinder and fire once')
 console.log('Passed single shot, ADS, switch, pause, partial reload and interrupt')

 // Reset so the two tests are independent of damage from the first crowd.
 await press('p')
 await page.evaluate(()=>document.querySelector('#home').click())
 await start()
 await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:-1})))
 assert.equal((await advance(15)).weapon,'6 / Пожарный топор')
 await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:-1})))
 assert.equal((await advance(15)).weapon,'5 / Лом')
 await page.evaluate(()=>window.dispatchEvent(new WheelEvent('wheel',{deltaY:-1})))
 assert.equal((await advance(15)).weapon,mayak)
 await page.keyboard.down('e')
 const cycle=await page.evaluate(()=>{
  const states=[],seatFrames=[]
  let empty=false,started=false
  for(let f=0;f<330;f++){
   window.stepFrames(1)
   const state=window.hudState()
   if(!state.active)break
   if(state.ammo!==states.at(-1)){
    if(empty)seatFrames.push(f)
    states.push(state.ammo)
   }
   if(!state.ammo&&!empty){
    empty=true
    window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE'}))
   }
   if(empty&&state.reloading)started=true
   if(started&&!state.reloading)break
  }
  return {states,seatFrames,started}
 })
 await page.keyboard.up('e')
 assert.equal(cycle.started,true)
 assert.deepEqual(cycle.states,[6,5,4,3,2,1,0,1,2,3,4,5,6])
 for(let i=1;i<6;i++)assert.ok(Math.abs((cycle.seatFrames[i]-cycle.seatFrames[i-1])/30-.58)<.05)
 assert.equal((await advance()).reloading,false)
 console.log('Passed held fire and six-round automatic reload',cycle)
 await page.close()

 const mobile=await open(true)
 await mobile.tap('swap')
 assert.equal((await mobile.advance(15)).weapon,mayak)
 await mobile.tap('shoot')
 assert.equal((await mobile.advance(22)).ammo,5)
 await mobile.tap('replace')
 assert.equal((await mobile.advance(29)).reloading,true)
 await mobile.shot('mobile-insert')
 const full=await mobile.advance(40)
 assert.equal(full.ammo,6)
 assert.equal(full.reloading,false)
 await mobile.tap('swap')
 assert.equal((await mobile.advance(15)).weapon,'5 / Лом')
 await mobile.tap('swap')
 assert.equal((await mobile.advance(15)).weapon,'6 / Пожарный топор')
 await mobile.tap('swap')
 assert.equal((await mobile.advance(15)).weapon,pistol)
 assert.deepEqual(errors,[])
 console.log('Passed touch cycle, fire and reload')
}finally{await browser.close()}
