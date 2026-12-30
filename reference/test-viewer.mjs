import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdtemp} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const folder=await mkdtemp(join(tmpdir(),'walk-ui-'))
console.log(folder)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},offline:true})
 const problems=[]
 page.on('pageerror',err=>{console.error(err.message);problems.push(err.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,480));problems.push(m.text())}})
 page.on('request',req=>{if(/^https?:/.test(req.url()))problems.push(req.url().slice(0,160))})
 await page.goto(new URL('./Walk.html',import.meta.url).href)
 await page.locator('#wait').waitFor({state:'hidden',timeout:12000})
 const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const frame=()=>page.locator('#seek').inputValue().then(Number)
 await page.waitForFunction(()=>+document.getElementById('seek').value>5)
 await page.click('#toggle')
 await wait()
 const number=await frame()
 await page.keyboard.press('ArrowRight');await wait()
 assert.equal(await frame(),number+1)
 await page.click('#prev');await wait()
 assert.equal(await frame(),number)
 await page.locator('#seek').fill('193');await wait()
 assert.equal(await frame(),193)
 await page.screenshot({path:join(folder,'review.jpg'),quality:91})
 // Compare the actual frame buffer. Permit subpixel differences from GPU
 // rasterization, but require identical frame number and camera rotation.
 const diff=()=>page.locator('canvas').evaluate(c=>{
  const gl=c.getContext('webgl2')
  const pixels=new Uint8Array(c.width*c.height*4)
  gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(!window.first){window.first=pixels;return 0}
  let total=0
  for(let i=0;i<pixels.length;i++)total+=Math.abs(pixels[i]-window.first[i])
  return total/pixels.length
 })
 const info=()=>page.locator('canvas').getAttribute('data-angle')
 const angle=await info()
 await diff()
 await page.mouse.move(411,332);await page.mouse.down()
 await page.mouse.move(647,332,{steps:8});await page.mouse.up();await wait()
 assert.ok(await diff()>1)
 assert.equal(await frame(),193)
 await page.click('[data-angle="-0.62"]');await page.waitForTimeout(770)
 const difference=await diff()
 console.log('Mean absolute pixel change after orbit (0–255):',difference)
 assert.equal(await frame(),193)
 assert.equal(await info(),angle)
 assert.ok(difference<.001)
 await page.click('[data-rate="0.25"]')
 await page.keyboard.press('Space');await page.waitForTimeout(600)
 await page.keyboard.press('Space');await wait()
 const advanced=(await frame())-193
 assert.ok(advanced>4&&advanced<17)
 await page.click('[data-angle="1.570796"]')
 await page.locator('#seek').fill('61')
 await page.waitForTimeout(770)
 for(const [width,height] of [[393,852],[844,390],[320,618],[768,1024],[640,360]]){
  await page.setViewportSize({width,height});await wait()
  const bounds=await page.evaluate(()=>[...document.querySelectorAll('button')].map(e=>e.getBoundingClientRect().right))
  assert.ok(Math.max(...bounds)<=width,JSON.stringify({width,bounds}))
  if(width===393||width===844)await page.screenshot({path:join(folder,width+'.jpg'),quality:92})
 }
 await page.locator('#seek').fill('0');await wait()
 await page.keyboard.press('ArrowLeft');await wait()
 assert.equal(await frame(),287)
 await page.click('#next');await wait();assert.equal(await frame(),288)
 await page.click('#next');await wait();assert.equal(await frame(),1)
 assert.deepEqual(problems,[])
 console.log('Offline viewer OK, drag and return match, quarter speed frames:',advanced)
}finally{await browser.close()}
