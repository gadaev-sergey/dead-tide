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
 const page=await browser.newPage({viewport:{width:1120,height:670}})
 const failures=[]
 page.on('pageerror',e=>{failures.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,400));failures.push(m.text())}})
 page.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
 const view=mode=>page.waitForSelector('#world canvas[data-view="'+mode+'"]',{timeout:25000})
 const shot=name=>page.screenshot({path:join(folder,name+'.jpg'),quality:94})
 await page.goto(pathToFileURL(resolve('index.html')).href)
 assert.equal(await page.locator('#girl-data').evaluate(e=>e.textContent.length),4*Math.ceil(glb.length/3))
 await page.click('#settings')
 await page.check('#thirdPerson')
 await page.click('#close')
 await page.click('#start')
 await page.waitForSelector('#hud')
 await view('third')
 await shot('girl')
 await page.keyboard.down('w')
 await page.waitForTimeout(320)
 await page.keyboard.press('Space')
 await page.waitForTimeout(160)
 await shot('jump')
 await page.keyboard.up('w')
 await page.mouse.down({button:'right'})
 await view('first')
 await page.mouse.up({button:'right'})
 await view('third')
 await page.keyboard.press('c')
 await view('first')
 await page.keyboard.press('c')
 await view('third')
 assert.deepEqual(failures,[])
 console.log('Girl OK')
}finally{await browser.close()}
