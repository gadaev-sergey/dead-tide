// node test-hands.mjs [URL]
// Compare the visible game with and without V on an identical frame clock.
// Both runs use the shipped page and its normal keyboard/touch controls.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const url=process.argv[2]||new URL('index.html',import.meta.url).href
const dir=await mkdtemp(join(tmpdir(),'dead-tide-hands-'))
console.log('Screenshots',dir)
const browser=await chromium.launch({channel:'chrome',headless:true})

async function play(touch,inspect){
 const viewport=touch?{width:844,height:390}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
 const errors=[],photos={}
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
  if(m.type()==='error'||/WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text()))errors.push(m.text().slice(0,600))
 })
 await page.addInitScript(()=>{
  // Repeat the same crowd and rain in the control run, without accessing
  // game internals. The clock only advances when the test requests it.
  let seed=81245,queue=[],ms=0
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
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
 await page.goto(url,{waitUntil:'load',timeout:60000})
 await page.evaluate(async level=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const control=document.querySelector('#quality')
  control.value=level;control.dispatchEvent(new Event('input'))
 },touch?'low':'high')

 async function tap(id){
  const b=await page.locator('#'+id).boundingBox()
  assert.ok(b,'Missing touch control '+id)
  await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
 }
 async function step(ms){
  const state=await page.evaluate(ms=>{
   advance(ms)
   const gl=document.querySelector('#world canvas')?.getContext('webgl2')
   return {active:!document.querySelector('#hud').hidden,gl:gl?.getError(),
    weapon:document.querySelector('#weapon').textContent,
    ammo:Number(document.querySelector('#mag strong').textContent),
    reserve:document.querySelector('#reserve')?.textContent,
    reloading:!document.querySelector('#reload').hidden}
  },ms)
  assert.deepEqual(errors,[])
  assert.ok(state.active,'Game paused or failed to start')
  assert.equal(state.gl,0,'WebGL error')
  return state
 }
 async function photo(name){
  const prefix=(touch?'touch':'desktop')+(inspect?'-':'-control-')
  const jpg=await page.screenshot({path:join(dir,prefix+name+'.jpg'),quality:96})
  // Scale by viewport height since the viewmodel has a fixed vertical FOV.
  // The chosen rectangle omits the gun, crosshair and mobile controls.
  photos[name]=await page.evaluate(async encoded=>{
   const image=new Image()
   image.src='data:image/jpeg;base64,'+encoded
   await image.decode()
   const h=image.height
   const ctx=new OffscreenCanvas(96,128).getContext('2d')
   ctx.drawImage(image,image.width/2-.56*h,.14*h,.49*h,.64*h,0,0,96,128)
   const data=ctx.getImageData(0,0,96,128).data
   const luma=[]
   for(let i=0;i<data.length;i+=4)luma.push((data[i]+2*data[i+1]+data[i+2])>>2)
   return luma
  },jpg.toString('base64'))
 }
 if(touch)await tap('start')
 else await page.evaluate(()=>document.querySelector('#start').click())
 await page.evaluate(()=>{advance(100);sync()})
 await step(50)
 if(touch)await tap('swap')
 const initial=await step(500)
 assert.equal(initial.weapon,touch?'4 / Маяк Р-6':'1 / Риф П-12')
 assert.equal(initial.ammo,touch?6:12)
 assert.equal(initial.reloading,false)
 const look=()=>touch?tap('clock'):page.keyboard.press('v')
 if(inspect)await look()
 for(const [name,dt] of [['open',600],['fist',850],['reopen',600],['return',570]]){
  assert.deepEqual(await step(dt),initial,'Inspection altered weapon or ammo')
  await photo(name)
 }
 // Start again as soon as the 2.62 s animation ends. Fire during the open
 // pose, before the fingers would normally close. Keep the R-6 wind-up.
 if(inspect)await look()
 assert.deepEqual(await step(600),initial)
 await photo('repeat')
 if(touch)await tap('shoot')
 else await page.keyboard.press('e')
 if(touch)assert.deepEqual(await step(75),initial)
 const fired={...initial,ammo:initial.ammo-1}
 assert.deepEqual(await step(touch?75:50),fired)
 assert.deepEqual(await step(350),fired)
 await photo('interrupt')
 assert.deepEqual(errors,[])
 await page.close()
 return photos
}

try{
 for(const touch of [false,true]){
  const base=await play(touch,false),test=await play(touch,true)
  const scores={}
  for(const name in test){
   const changed=test[name].map((v,i)=>Math.abs(v-base[name][i])>20)
   const ratio=a=>a.filter(Boolean).length/a.length
   // The fingertips cross the band from 29 to 49 percent of screen height.
   // The knuckles stay below it when the hand closes.
   scores[name]={area:ratio(changed),tips:ratio(changed.slice(96*30,96*70))}
  }
  console.log(touch?'Touch':'Desktop',scores)
  for(const key of ['open','fist','reopen','repeat'])assert.ok(scores[key].area>.075,'Missing glove: '+key)
  for(const key of ['open','reopen'])assert.ok(scores[key].tips>scores.fist.tips+.08,'Fingers did not flex: '+key)
  for(const key of ['return','interrupt'])assert.ok(scores[key].area<.025,'Glove did not return to grip: '+key)
 }
 console.log('Passed inspection, finger flexion, return, ammo and interruption')
}finally{await browser.close()}
