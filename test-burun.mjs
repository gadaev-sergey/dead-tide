// node test-burun.mjs [URL]
// Reach the rifle on the upper post C with the shipped controls. Only frame timing is controlled.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const url=process.argv[2]||new URL('index.html',import.meta.url).href
const dir=await mkdtemp(join(tmpdir(),'dead-tide-a30-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const pistol='1 / Риф П-12',rifle='3 / Бурун А-30',revolver='4 / Маяк Р-6'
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
    notice:$('#notice').textContent,reticle:Number($('#reticle').style.opacity)}
  },ms)
  assert.deepEqual(errors,[])
  assert.ok(state.active,'Game paused or failed to start')
  assert.equal(state.gl,0,'WebGL error')
  return state
 }
 async function check(ms,ammo,reserve,loading=false){
  const s=await step(ms)
  assert.deepEqual([s.weapon,s.ammo,s.reserve,s.loading],[rifle,ammo,reserve,loading])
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
 const cycle=()=>tap('swap')
 const cdp=touch?await page.context().newCDPSession(page):null
 async function trigger(down){
  if(!touch)return down?page.keyboard.down('e'):page.keyboard.up('e')
  const {x,y}=await button('shoot')
  await cdp.send('Input.dispatchTouchEvent',{
   type:down?'touchStart':'touchEnd',touchPoints:down?[{x,y}]:[]
  })
 }
 async function walk(key,ms){
  if(!touch){
   await page.keyboard.down(key);await step(ms);await page.keyboard.up(key)
   return
  }
  // Use native touch events for the stick. Keep the forward deflection
  // below the game's auto-sprint threshold and compensate the duration.
  const {x,y,w}=await button('stick'),forward=key==='w'
  const point=forward?{x,y:y-.3*w}:{x:x+.4*w,y}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await step(forward?ms*1.2:ms)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }
 if(touch)await tap('start')
 else await page.evaluate(()=>document.querySelector('#start').click())
 await page.evaluate(()=>{advance(100);sync()})
 assert.equal((await step(50)).weapon,pistol)
 // Cross to the red stairs, climb to A, then sidestep up the second
 // staircase to C without injecting game objects or editing coordinates.
 await walk('d',1725)
 await walk('w',2725)
 await photo('catwalk')
 await walk('d',2275)
 const equipped=await check(470,30,30)
 assert.match(equipped.notice,/Оружие подобрано/)
 await photo('equipped')

 if(touch)await tap('scope')
 else await page.mouse.down({button:'right'})
 assert.equal((await check(340,30,30)).reticle,0)
 await photo('aim')
 // Hold the trigger through five cycles. A release must end the burst.
 await trigger(true)
 await check(44,29,30)
 await photo('flash')
 await check(391,25,30)
 await photo('burst')
 await trigger(false)
 await check(180,25,30)
 if(touch)await tap('scope')
 else await page.mouse.up({button:'right'})
 assert.ok((await check(280,25,30)).reticle>.95)

 await fire()
 await check(48,24,30)
 await photo('single')
 await check(270,24,30)
 if(touch)await tap('replace')
 else await press('r')
 await check(540,24,30,true)
 await photo('out')
 await check(780,24,30,true)
 await photo('in')
 // The magazine locks at 1.63 s. Its rounds become visible before
 // the handle returns. A tap during that interval must not fire a round.
 await check(270,24,30,true)
 await check(135,30,24,true)
 await photo('seat')
 await fire()
 await check(275,30,24,true)
 await photo('bolt')
 await check(460,30,24)
 await photo('loaded')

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
 if(touch)await cycle()
 else await press('3')
 await check(470,30,24)
 // Empty the full magazine in one hold. Stop before automatic reload
 // finishes, so the first round of the next magazine cannot be spent.
 await trigger(true)
 await step(2990)
 await trigger(false)
 await check(290,0,24,true)
 await photo('empty')
 await check(1520,24,0,true)
 await check(830,24,0)
 await photo('partial')
 if(touch)await tap('replace')
 else await press('r')
 const dry=await check(220,24,0)
 assert.match(dry.notice,/Нет патронов/)
 assert.deepEqual(errors,[])
 console.log(prefix,'passed C pickup, ADS, five-shot burst, trigger release, single shot, magazine swap, weapon switch, 30 shots, auto reload and reserve exhaustion')
 await page.close()
}

try{
 await play(false)
 await play(true)
}finally{await browser.close()}
