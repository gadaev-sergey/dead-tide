// node test-rif.mjs [URL]
// Run the shipped game with a deterministic frame clock and its own HUD.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const url=process.argv[2]||new URL('index.html',import.meta.url).href
const dir=await mkdtemp(join(tmpdir(),'dead-tide-p12-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const pistol='1 / Риф П-12',revolver='4 / Маяк Р-6'
console.log('Screenshots',dir)

async function play(touch){
 const viewport=touch?{width:844,height:390}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
 const errors=[],prefix=touch?'touch':'desktop'
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',msg=>{
  if(msg.type()==='error'||/WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(msg.text()))errors.push(msg.text().slice(0,600))
 })
 await page.addInitScript(()=>{
  let queue=[],clock=0
  window.requestAnimationFrame=callback=>queue.push(callback)
  window.advance=ms=>{
   while(ms>0){
    const dt=Math.min(50,ms)
    ms-=dt;clock+=dt
    const callbacks=queue;queue=[]
    for(const frame of callbacks)frame(clock)
   }
  }
  window.syncTime=()=>{clock=performance.now()}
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
    progress:$('#reload div').style.transform,reticle:Number($('#reticle').style.opacity)}
  },ms)
  assert.deepEqual(errors,[])
  assert.ok(state.active,'Game paused or failed to start')
  assert.equal(state.gl,0,'WebGL error')
  return state
 }
 async function check(ms,ammo,reserve,loading=false){
  const s=await step(ms)
  assert.deepEqual([s.weapon,s.ammo,s.reserve,s.loading],[pistol,ammo,reserve,loading])
  return s
 }
 async function point(id){
  const b=await page.locator('#'+id).boundingBox()
  assert.ok(b,'Missing control '+id)
  return {x:b.x+b.width/2,y:b.y+b.height/2}
 }
 async function tap(id){
  const {x,y}=await point(id)
  await page.touchscreen.tap(x,y)
 }
 const press=key=>page.keyboard.press(key)
 const fire=()=>touch?tap('shoot'):press('e')
 const reload=()=>touch?tap('replace'):press('r')
 const cdp=touch?await page.context().newCDPSession(page):null
 async function trigger(down){
  if(!touch)return down?page.keyboard.down('e'):page.keyboard.up('e')
  await cdp.send('Input.dispatchTouchEvent',{
   type:down?'touchStart':'touchEnd',touchPoints:down?[await point('shoot')]:[]
  })
 }
 async function start(){
  if(touch)await tap('start')
  else await page.evaluate(()=>document.querySelector('#start').click())
  // Startup and shader initialization occupy the first two frames.
  await page.evaluate(()=>{advance(100);syncTime()})
  await check(100,12,36)
 }
 async function swapAndReturn(ammo,reserve){
  if(touch)await tap('swap')
  else await press('4')
  const other=await step(470)
  assert.deepEqual([other.weapon,other.ammo,other.loading],[revolver,6,false])
  if(touch){
   // The touch button cycles through every unlocked weapon.
   for(let i=0;i<6;i++){
    await tap('swap')
    if((await step(470)).weapon===pistol)break
   }
  }else await press('1')
  await check(touch?0:470,ammo,reserve)
 }

 await start()
 await photo('hip')
 await reload()
 await check(100,12,36)
 await fire()
 await check(18,11,36)
 await photo('flash')
 await check(44,11,36)
 await photo('recoil')
 await check(210,11,36)
 if(touch)await tap('scope')
 else await page.mouse.down({button:'right'})
 assert.equal((await check(380,11,36)).reticle,0)
 await photo('aim')
 if(touch)await tap('shoot')
 else{await page.mouse.down();await page.mouse.up()}
 await check(18,10,36)
 await check(62,10,36)
 await photo('eject')
 if(touch)await tap('scope')
 else await page.mouse.up({button:'right'})
 assert.ok((await check(300,10,36)).reticle>.95)

 // Interrupt immediately before seating, then immediately after. The
 // first attempt must preserve the outgoing magazine, the second the new one.
 await reload()
 await check(580,10,36,true)
 await photo('out')
 await check(505,10,36,true)
 await photo('in')
 await check(305,10,36,true)
 await swapAndReturn(10,36)
 await reload()
 await check(1390,10,36,true)
 const seated=await check(60,12,34,true)
 assert.ok(Math.abs(parseFloat(seated.progress.slice(7))-1.45/1.95)<.02,'Incorrect reload duration')
 await photo('seat')
 await swapAndReturn(12,34)

 // Reset before the nearby crowd can interrupt the timed reload checks.
 if(touch){await tap('suspend');await tap('home')}
 else{await press('p');await page.evaluate(()=>document.querySelector('#home').click())}
 await start()
 await fire()
 await check(300,11,36)
 await reload()
 await check(1390,11,36,true)
 await check(60,12,35,true)
 await fire()
 await check(172,12,35,true)
 await photo('slide')
 await check(300,12,35,true)
 await check(90,12,35,false)
 await photo('ready')

 // Keep the remaining reserve and use the fresh magazine in a single hold.
 await trigger(true)
 await check(50,11,35)
 for(let i=1;i<12;i++)await check(191,11-i,35)
 await trigger(false)
 await check(100,0,35)
 await photo('empty')
 await check(310,0,35,true)
 await photo('auto')
 await check(1010,0,35,true)
 await check(305,12,23,true)
 await check(650,12,23)
 await fire()
 await check(290,11,23)
 await photo('resumed')
 assert.deepEqual(errors,[])
 console.log(prefix,'passed single shots, sights, early/late reload interruption, seat, slide lock, 12 shots, automatic reload and resumed fire')
 await page.close()
}
try{
 await play(false)
 await play(true)
}finally{await browser.close()}
