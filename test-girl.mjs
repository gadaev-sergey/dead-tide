import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'

const glb=readFileSync('assets/characters/Girl.glb')
assert.equal(glb.readUInt32LE(8),glb.length)
const json=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)))
assert.deepEqual(json.animations.map(a=>a.name).sort(),['Aim','Fall','Idle','Jog','Jump','Land','Reload','Run','Walk'])
assert.ok(json.images.every(i=>i.bufferView!==undefined&&!i.uri))
assert.ok(json.buffers.every(b=>!b.uri))
assert.equal(new Set(json.meshes.flatMap(m=>m.extras?.targetNames||[])).size,53)
const folder=mkdtempSync(join(tmpdir(),'dead-tide-girl-'))
console.log('Screenshots',folder)
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const failures=[]
 page.on('pageerror',e=>{failures.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,400));failures.push(m.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
 // Freeze the clock between inputs so screenshots and WebGL compilation
 // cannot skip a short recoil or part of the reload on a slower machine.
 await page.addInitScript(()=>{
  let queue=[],clock=0,seed=81245
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  window.requestAnimationFrame=callback=>queue.push(callback)
  window.tick=ms=>{
   clock=ms?clock+ms:performance.now()
   const pending=queue;queue=[]
   for(const fn of pending)fn(clock)
  }
 })
 async function step(ms,view='third'){
  const state=await page.evaluate(ms=>{
   const $=q=>document.querySelector(q),canvas=$('#world canvas'),views=[]
   while(ms>0){
    const dt=Math.min(80,ms)
    window.tick(dt);ms-=dt
    views.push(canvas.dataset.view)
   }
   return {views,active:!$('#hud').hidden,gl:canvas.getContext('webgl2').getError(),
    weapon:$('#weapon').textContent,ammo:+$('#mag strong').textContent,reserve:+$('#reserve').textContent,
    loading:!$('#reload').hidden,hit:+getComputedStyle($('#hit')).opacity,
    reticle:+getComputedStyle($('#reticle')).opacity}
  },ms)
  assert.deepEqual(failures,[])
  assert.ok(state.active,'Game paused or failed to start')
  assert.equal(state.gl,0,'WebGL error')
  assert.deepEqual([...new Set(state.views)],[view],'Unexpected camera switch during play')
  return state
 }
 const shot=name=>page.screenshot({path:join(folder,name+'.jpg'),quality:94})
 await page.goto(pathToFileURL(resolve('index.html')).href)
 const html=readFileSync('index.html','utf8')
 assert.ok(!html.includes(glb.toString('base64',0,192))&&!html.includes('id="girl-data"'),'Source model in release')
 assert.ok(!html.includes('targetNames')&&!html.includes('Hair_flow'),'Unused character data in release')
 assert.ok(await page.isChecked('#thirdPerson'),'Third person should be the default')
 async function startGame(){
  await page.evaluate(async()=>{
   await document.fonts.ready
   document.querySelector('#start').click()
   window.tick(0);window.tick(0)
  })
  await page.waitForSelector('#hud',{timeout:60000})
  await page.evaluate(()=>window.tick(0))
 }
 async function walk(key,ms){
  await page.keyboard.down(key)
  await step(ms)
  await page.keyboard.up(key)
 }
 await startGame()
 const start=await step(80)
 assert.deepEqual([start.weapon,start.ammo,start.reserve],['1 / Риф П-12',12,36])
 await shot('girl')

 await page.mouse.down({button:'right'})
 assert.ok((await step(360)).reticle>.5,'Crosshair missing while aiming')
 // Aim at the torso. The worker's head sways clear of the resting reticle.
 await page.evaluate(()=>window.dispatchEvent(new MouseEvent('mousemove',{movementY:22})))
 await step(18)
 await shot('aim')
 await page.mouse.down()
 const fired=await step(18)
 await page.mouse.up()
 assert.equal(fired.ammo,11)
 await shot('fire')
 assert.ok(fired.hit>0,'Aimed shot missed the worker under the crosshair')
 await step(220)
 await page.keyboard.press('r')
 const out=await step(580)
 assert.deepEqual([out.ammo,out.reserve,out.loading],[11,36,true])
 await shot('reload')
 const seated=await step(900)
 assert.deepEqual([seated.ammo,seated.reserve,seated.loading],[12,35,true])
 await shot('seat')
 const ready=await step(810)
 assert.ok(!ready.loading&&ready.reticle>.5,'Aim did not resume after reload')
 await page.mouse.up({button:'right'})

 await page.keyboard.press('4')
 const revolver=await step(520)
 assert.deepEqual([revolver.weapon,revolver.ammo],['4 / Маяк Р-6',6])
 await shot('revolver')
 await page.keyboard.down('w')
 await step(200)
 await page.keyboard.press('Space')
 await step(310)
 await shot('jump')
 await page.keyboard.up('w')
 await step(600)
 await page.keyboard.press('c')
 await step(120,'first')
 assert.ok(!await page.isChecked('#thirdPerson'))
 await page.keyboard.press('c')
 await step(120)
 assert.ok(await page.isChecked('#thirdPerson'))
 await shot('return')

 await page.keyboard.press('e')
 assert.equal((await step(180)).ammo,5)
 await page.keyboard.press('r')
 assert.ok((await step(1020)).loading)
 await shot('cylinder')
 assert.equal((await step(1580)).ammo,6)
 for(const [key,name] of [['5','Лом'],['6','Пожарный топор']]){
  await page.keyboard.press(key)
  assert.equal((await step(480)).weapon,key+' / '+name)
  await page.keyboard.press('e')
  await step(295)
  await shot('swing-'+key)
  await step(680)
 }

 // Get both long guns on their own decks, using the actual controls.
 for(const [label,route,cap,interval] of [
  ['2 / Шквал П-6',[['w',800],['a',1640]],6,900],
  ['3 / Бурун А-30',[['d',1725],['w',2725],['d',2275]],30,180]
 ]){
  await page.reload()
  await startGame()
  for(const [key,ms] of route)await walk(key,ms)
  const equipped=await step(480)
  assert.deepEqual([equipped.weapon,equipped.ammo],[label,cap])
  await page.mouse.down({button:'right'})
  assert.ok((await step(340)).reticle>.5)
  await page.keyboard.press('e')
  assert.equal((await step(36)).ammo,cap-1)
  await shot('shot-'+cap)
  await page.mouse.up({button:'right'})
  await step(interval)
  await page.keyboard.press('r')
  assert.ok((await step(600)).loading)
  await shot('reload-'+cap)
  const loaded=await step(1950)
  assert.deepEqual([loaded.ammo,loaded.reserve,loaded.loading],[cap,cap-1,false])
 }
 // Only an explicit choice in this version should override the new default.
 await page.keyboard.press('c')
 await page.reload()
 assert.ok(!await page.isChecked('#thirdPerson'),'Manual choice was lost')
 await page.evaluate(()=>{localStorage.deadTide=JSON.stringify({thirdPerson:false,blur:45})})
 await page.reload()
 assert.ok(await page.isChecked('#thirdPerson'),'Legacy exploration preference blocked the new camera')
 assert.equal(await page.inputValue('#blur'),'45')
 assert.deepEqual(failures,[])
 console.log('Girl OK — all six weapons, aim, hit, reload, swap, jump and manual camera changes')
}finally{await browser.close()}
