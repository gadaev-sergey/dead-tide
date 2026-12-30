import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Exercise the shipping HTML using only the player's controls, including
// the transitions between pointer lock, recipes, and the touch layout.
const browser=await chromium.launch({channel:'chrome',headless:true})
const folder=await mkdtemp(join(tmpdir(),'tide-bench-'))
console.log(folder)
const url=process.argv[2]||new URL('index.html',import.meta.url).href
try{
 for(const touch of [false,true]){
  const page=await browser.newPage({viewport:touch?{width:844,height:390}:{width:1440,height:900},isMobile:touch,hasTouch:touch})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512))})
  await page.addInitScript(()=>{
   let frames=[],now=0
   window.requestAnimationFrame=f=>frames.push(f)
   window.step=(n,dt=100)=>{
    for(let i=0;i<n;i++){
     now+=dt
     const todo=frames;frames=[]
     for(const frame of todo)frame(now)
    }
   }
   window.sync=()=>now=performance.now()
  })
  const advance=n=>page.evaluate(n=>window.step(n),n)
  const shot=name=>page.screenshot({path:join(folder,(touch?'mobile-':'')+name+'.jpg'),quality:95})
  const click=async selector=>{
   const box=await page.locator(selector).boundingBox()
   assert.ok(box,selector)
   const x=box.x+box.width/2,y=box.y+box.height/2
   if(touch)await page.touchscreen.tap(x,y)
   else await page.mouse.click(x,y)
  }
  await page.goto(url)
  await page.evaluate(()=>document.fonts.ready)
  await click('#start')
  await advance(2)
  await page.waitForSelector('#hud',{timeout:60000})
  await page.evaluate(()=>window.sync())
  await advance(2)
  assert.deepEqual(errors,[])
  await shot('start')
  if(touch)await click('#interact')
  else await page.keyboard.press('b')
  await advance(3)
  assert.ok(await page.locator('#workshop').isVisible())
  assert.ok(await page.locator('#recipe-platform').isDisabled())
  assert.ok(await page.locator('#recipe-boat').isDisabled())
  await shot('workshop')
  const clock=await page.textContent('#clock span')
  await advance(40)
  assert.equal(await page.textContent('#clock span'),clock)
  await click('#work-close')
  assert.ok(!await page.locator('#workshop').isVisible())
  await page.evaluate(()=>window.sync())
  await advance(1)
  if(!touch){
   const look=(dx,dy)=>page.evaluate(([movementX,movementY])=>window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY})),[dx,dy])
   await look(-452,52);await advance(5)
   await shot('bench')
   await look(-976,110);await advance(43)
   await shot('wave')
   await advance(11)
   await shot('supplies')
   await look(1428,-162)
   await page.keyboard.down('s');await advance(5);await page.keyboard.up('s')
   await page.keyboard.down('a');await advance(5);await page.keyboard.up('a')
   await shot('picked')
   for(const kind of ['wood','metal'])assert.equal(await page.textContent('#belt [data-kind='+kind+'] strong'),'3')
   await page.keyboard.press('b')
   assert.ok(await page.locator('#recipe-platform').isEnabled())
   await shot('stock')
   await page.keyboard.press('1')
   assert.equal(await page.textContent('#stores [data-kind=metal] strong'),'1')
   assert.equal(await page.textContent('#stores [data-kind=wood] strong'),'0')
   await page.keyboard.press('b')
   await page.evaluate(()=>window.sync())
   await advance(1)
   assert.match(await page.textContent('#objective'),/50%/)
  }
  assert.deepEqual(errors,[])
  await page.close()
  console.log(touch?'Touch OK':'Workbench and wave salvage OK')
 }
}finally{await browser.close()}
