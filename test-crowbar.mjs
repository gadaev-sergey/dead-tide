// node test-crowbar.mjs [URL]
// Use the shipped controls. Only the frame clock and randomness are fixed.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const url=process.argv[2]||new URL('index.html',import.meta.url).href
const dir=await mkdtemp(join(tmpdir(),'dead-tide-crowbar-'))
const browser=await chromium.launch({channel:'chrome',headless:true})
const bar='5 / Лом',axe='6 / Пожарный топор',pistol='1 / Риф П-12'
console.log('Screenshots',dir)

async function play(touch,weapon){
 const viewport=touch?{width:844,height:390}:{width:1440,height:900}
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch})
 const errors=[],prefix=(touch?'touch':'desktop')+(weapon===axe?'-axe':'-crowbar')
 const [hits,contactMs,cycleMs]=weapon===axe?[3,320,920]:[5,290,860]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{
  if(m.type()==='error'||/WebGL.*(INVALID_|CONTEXT_LOST|error)/i.test(m.text()))errors.push(m.text().slice(0,600))
 })
 await page.addInitScript(()=>{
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
 const response=await page.goto(url,{waitUntil:'load',timeout:60000})
 if(response)assert.ok(response.ok(),response.status()+' '+url)
 await page.evaluate(async level=>{
  await document.fonts.ready
  document.querySelector('#thirdPerson:checked')?.click()
  const control=document.querySelector('#quality')
  control.value=level;control.dispatchEvent(new Event('input'))
 },touch?'low':'high')

 const photo=name=>page.screenshot({path:join(dir,prefix+'-'+name+'.jpg'),quality:94})
 const press=key=>page.keyboard.press(key)
 async function tap(id){
  const b=await page.locator('#'+id).boundingBox()
  assert.ok(b,'Missing touch control '+id)
  await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
 }
 async function step(ms,expected=weapon){
  const s=await page.evaluate(ms=>{
   advance(ms)
   const $=q=>document.querySelector(q)
   return {active:!$('#hud').hidden,gl:$('#world canvas')?.getContext('webgl2')?.getError(),
    weapon:$('#weapon').textContent,melee:!$('#melee').hidden,ammo:!$('#ammo').hidden,
    count:+$('#mag strong').textContent,reserve:+$('#reserve').textContent,
    replace:!$('#replace').hidden,loading:!$('#reload').hidden,
    icon:$('#melee use').getAttribute('href'),fire:$('#shoot use').getAttribute('href'),
    ready:parseFloat($('#mag').style.getPropertyValue('--pct')),
    hit:Number($('#hit').style.opacity)>0,kills:+$('#kills span').textContent,
    notice:$('#notice').textContent}
  },ms)
  assert.deepEqual(errors,[])
  assert.ok(s.active,'Game paused or failed to start')
  assert.equal(s.gl,0,'WebGL error')
  assert.equal(s.weapon,expected)
  assert.equal(s.loading,false)
  const icon=expected===axe?'#axe':expected===bar?'#crowbar':null
  assert.deepEqual([s.melee,s.ammo,s.replace,s.fire],[!!icon,!icon,!icon,icon||'#target'])
  if(icon)assert.equal(s.icon,icon)
  assert.doesNotMatch(s.notice,/Нет патронов/)
  return s
 }

 if(touch)await tap('start')
 else await page.evaluate(()=>document.querySelector('#start').click())
 await page.evaluate(()=>{advance(100);sync()})
 await step(50,pistol)
 if(touch){
  await tap('swap');await step(470,'4 / Маяк Р-6')
  await tap('swap')
  if(weapon===axe){await step(470,bar);await tap('swap')}
 }else await press(weapon===axe?'6':'5')
 assert.equal((await step(470)).ready,100)
 await photo('equipped')
 if(touch)await tap('shoot')
 else{
  await press('r');await step(50)
  await page.mouse.down();await page.mouse.up()
 }
 // A tap swings once. The worker straight ahead is still far out of reach.
 const miss=await step(340)
 assert.ok(miss.ready>30&&miss.ready<50)
 assert.equal(miss.hit,false)
 assert.equal(miss.kills,0)
 assert.equal((await step(cycleMs-310)).ready,100)

 if(!touch){
  // Close on the first worker and lower the crosshair to his torso.
  await page.keyboard.down('w')
  await step(1525)
  await page.keyboard.down('ArrowDown')
  await step(325)
  await page.keyboard.up('ArrowDown')
  await page.keyboard.up('w')
  await page.keyboard.down('e')
  for(let n=1;n<=hits;n++){
   const wind=await step(n===1?contactMs-45:cycleMs-95)
   assert.equal(wind.hit,false,'Hit before contact '+n)
   assert.equal(wind.kills,0)
   const contact=await step(95)
   assert.equal(contact.hit,true,'No hit at contact '+n)
   assert.equal(contact.kills,n===hits?1:0,'Body hits '+n)
   if(n===1||n===hits)await photo('hit-'+n)
  }
  await page.keyboard.up('e')
 }
 const cycle=()=>touch?tap('swap'):press('q')
 await cycle()
 if(weapon===bar){await step(470,axe);await cycle()}
 const restored=await step(600,pistol)
 assert.deepEqual([restored.count,restored.reserve],[12,36])
 if(touch)await tap('shoot')
 else await press('e')
 assert.equal((await step(50,pistol)).count,11)
 await page.close()
 console.log(prefix,'passed selection, swing, HUD and pistol return')
}

// Compare all slots at the same distance against each enemy type, using
// the real trigger, hit volumes and damage. Hold the target in place so
// that backing away or staggering cannot change the measured interval.
async function balance(){
 const script=await build({bundle:true,format:'iife',write:false,loader:{'.png':'dataurl'},
  stdin:{resolveDir:process.cwd(),contents:`
   import {game,GUNS} from './src/game.js'
   import {BAR} from './src/crowbar-cycle.js'
   import {AXE} from './src/melee.js'
   import {breeds} from './src/monsters.js'
   import {rng,V} from './src/render.js'
   Math.random=rng(307)
   const input={keys:{},dx:0,dy:0,stickX:0,stickY:0}
   const audio=new Proxy({},{get:()=>()=>{}})
   let p,live
   const stage=game({sense:100,quality:'low',shake:false,flashes:false,blur:0},audio,input,{
    reset(){},info(){},hit(){},hud(player,time,enemies){p=player;live=enemies}
   })
   function measure(slot,type,head){
    input.fire=false;stage.reset();stage.update(0)
    p.owned.fill(true);input.slot=slot
    // Runners do not spawn in the first wave. Use their size, posture and
    // health on a regular worker rig, then restore it for the horde pool.
    const target=live.find(e=>e.type===type)||live[0],original=target.type
    const dna=breeds[type],hp=dna.hp
    Object.assign(target,{type,dna,hp,x:0,z:8.62})
    target.obj.scale.setScalar(dna.size)
    for(const enemy of live)enemy.stagger=30
    for(let i=0;i<30;i++)stage.update(1/60)
    input.fire=true
    let frames=0
    while(target.hp>0&&frames<720){
     const point=head?target.parts.head.localToWorld(V(0,.032,.025)):target.parts.chest.localToWorld(V(0,.15,.01))
     p.yaw=Math.atan2(p.x-point.x,p.z-point.z)
     p.pitch=Math.atan2(point.y-p.eyeHeight,Math.hypot(p.x-point.x,p.z-point.z))
     target.push.setScalar(0);target.stagger=30
     stage.update(1/60);frames++
    }
    target.type=original;target.dna=breeds[original]
    target.obj.scale.setScalar(target.dna.size)
    if(!p.points||p.shots!==p.hits||p.weapon!==slot)throw Error('Invalid run: '+GUNS[slot].name+' hp='+hp)
    if(GUNS[slot].melee){
     const hits=Math.ceil(hp/(GUNS[slot].damage*(head?3:1)))
     if(p.hits!==hits||p.critical!==(head?hits:0))throw Error('Unexpected melee hit count: '+GUNS[slot].name+' hp='+hp+' head='+head)
    }
    return frames/60
   }
   window.measure=()=>breeds.flatMap(({hp},type)=>[false,true].map(head=>{
    const times=GUNS.map((_,slot)=>measure(slot,type,head))
    return {hp,head,bar:times[BAR],axe:times[AXE],firearms:times.filter((_,i)=>!GUNS[i].melee)}
   }))
  `}})
 const page=await browser.newPage({offline:true})
 await page.setContent('<div id="world"></div>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 for(const {hp,head,bar,axe,firearms} of await page.evaluate(()=>window.measure())){
  console.log(hp,'HP',head?'head':'body','crowbar',bar.toFixed(3),'s, axe',axe.toFixed(3),'s, slowest firearm',Math.max(...firearms).toFixed(3),'s')
  assert.ok(axe<bar,'Fire axe must kill faster than crowbar')
  assert.ok(bar>Math.max(...firearms),'Crowbar must take longest to kill')
 }
 await page.close()
}

try{
 await balance()
 for(const weapon of [bar,axe]){
  await play(false,weapon)
  await play(true,weapon)
 }
}finally{await browser.close()}
