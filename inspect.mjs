import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'/private/tmp/tide-view'
const url=process.argv[3]?.startsWith('http')?process.argv[3]:pathToFileURL(join(process.cwd(),'index.html')).href
await mkdir(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,800))}})
 await page.addInitScript(()=>{
  let callbacks=[],ms=performance.now()
  window.requestAnimationFrame=cb=>callbacks.push(cb)
  window.advance=async(seconds)=>{
    ms=Math.max(ms,performance.now())
    const tick=()=>{const f=callbacks;callbacks=[];f.forEach(cb=>cb(ms))}
    for(let i=0;i<Math.ceil(seconds*30);i++){ms+=1000/30;tick()}
  }
 })
 await page.goto(url,{waitUntil:'load'})
 await page.evaluate(()=>document.fonts.ready)
 await page.evaluate(()=>document.querySelector('#thirdPerson:checked')?.click())
 const advance=t=>page.evaluate(t=>advance(t),t)
 const screenshot=async name=>page.screenshot({path:join(dir,name+'.jpg'),quality:94})
 const move=(dx,dy=0)=>page.evaluate(([movementX,movementY])=>window.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY})),[dx,dy])
 await page.evaluate(()=>{document.querySelector('#quality').value='high';document.querySelector('#quality').dispatchEvent(new Event('input'));document.querySelector('#start').click()})
 await advance(.1);await advance(.2)
 await screenshot('spawn')
 async function walk(key,t){
  await page.keyboard.down(key);await advance(t);await page.keyboard.up(key)
 }
 if(process.argv.includes('--mayak')){
  await page.keyboard.press('4');await advance(.56)
  assert.equal(await page.textContent('#weapon'),'4 / Маяк Р-6')
  await screenshot('ready')
  await page.mouse.down({button:'right'});await advance(.4);await screenshot('aim')
  await page.mouse.up({button:'right'});await advance(.41);await screenshot('profile')
  await page.keyboard.press('e');await advance(.095);await screenshot('cock')
  await advance(.032);await screenshot('report')
  await advance(.032);await screenshot('kick')
  await advance(.46)
  await page.keyboard.press('e');await advance(.44)
  await page.keyboard.press('r')
  for(const [name,frames] of [['unlatch',10],['out',6],['brass',4],['empty',6],['reach',4],['pinch',4],['press',2],['seat',2],['retreat',3],['second',8],['lock',16],['back',18]]){
   await advance((frames-.03)/30);await screenshot(name)
  }
 }else if(process.argv.includes('--impact')||process.argv.includes('--dodge')){
  const dodge=process.argv.includes('--dodge')
  await move(1428,50)
  await walk('w',.98)
  await advance(3.35)
  await screenshot('warning')
  assert.ok(await page.locator('#surge').isVisible())
  if(dodge)await page.keyboard.press('Space')
  for(const [name,t] of [['hit',.56],['fall',.24],['deck',.23],['roll',.26],['rise',.39],['stand',.55]]){
   await advance(t);await screenshot(name)
   if(name==='fall'){
    assert.equal(await page.locator('#surge.down').isVisible(),!dodge)
    if(!dodge)await page.keyboard.down('e')
   }
   if(name==='roll'&&!dodge){
    await page.keyboard.up('e')
    assert.equal(await page.textContent('#mag strong'),'12')
   }
  }
  assert.equal(await page.locator('#surge').isVisible(),false)
  const hp=Number(await page.textContent('#life strong'))
  assert.ok(dodge?hp===100:hp<90&&hp>64)
  console.log({dodge,hp,standing:true})
 }else if(process.argv.includes('--ocean')){
  await walk('w',.31)
  await move(9,53)
  await advance(.91);await screenshot('approach')
  await advance(.43);await screenshot('spray')
  await advance(.39);await screenshot('burst')
  await advance(.34);await screenshot('wave')
  await move(1424,-87)
  await walk('w',.49)
  await advance(.36);await screenshot('wake')
  await advance(.52);await screenshot('rise')
  await advance(.43);await screenshot('break')
  await advance(.63);await screenshot('crest')
  await move(32,132);await advance(.36);await screenshot('foam')
  await advance(.67);await screenshot('wash')
 }else if(process.argv.includes('--rain')){
  await walk('w',.385)
  await move(3,148);await advance(.61);await screenshot('pool')
  await advance(.81);await screenshot('walk')
  await move(0,21);await advance(.45);await screenshot('reflections')
  await advance(.4);await screenshot('wake')
  await advance(.48);await screenshot('crossing')
  await advance(.49);await screenshot('near')
 }else if(process.argv.includes('--lights')){
  await walk('w',.57)
  await move(0,51)
  await advance(.65);await screenshot('cross')
  await advance(.72);await screenshot('approach')
  await move(-18,37)
  await advance(.47);await screenshot('light')
  await advance(.54);await screenshot('close')
  await advance(.42);await screenshot('lunge')
  await advance(.34);await screenshot('clash')
 }else if(process.argv.includes('--crew')){
  await walk('w',.8);await walk('a',1.64);await advance(.47)
  assert.equal(await page.textContent('#weapon'),'2 / Шквал П-6')
  await walk('d',1.69);await move(-274,87)
  await advance(.29);await screenshot('turn')
  await advance(.31);await screenshot('lunge')
  await advance(.2);await screenshot('swipe')
  await advance(.21);await screenshot('recover')
  await advance(.18);await screenshot('follow')
  if(process.argv.includes('--attack')){
   await walk('w',.075)
   for(let i=0;i<8;i++){
    await advance(.1);await screenshot('attack-'+i)
   }
  }
  await page.keyboard.down('e');await advance(.067);await page.keyboard.up('e')
  await screenshot('shot')
  await move(0,157)
  await advance(.17);await screenshot('hit')
  await advance(.35);await screenshot('collapse')
  await advance(.58);await screenshot('rest')
  console.log('After shot',await page.textContent('#kills span'),await page.textContent('#mag strong'))
  assert.equal(await page.textContent('#mag strong'),'05')
 }else if(process.argv.includes('--weapons')){
  await walk('w',.8);await walk('a',1.64);await advance(.47)
  assert.equal(await page.textContent('#weapon'),'2 / Шквал П-6')
  await move(486,173);await advance(.11);await screenshot('shotgun')
  await move(-486,-173)
  await walk('d',1.64);await advance(.18)
  await screenshot('crew')
  await advance(.49);await screenshot('closing')
  await page.keyboard.down('e');await advance(.034);await page.keyboard.up('e')
  await screenshot('flash')
  await page.keyboard.press('r')
  await advance(.36);await screenshot('eject')
  await advance(.97);await screenshot('feed')
  await advance(.48)
  assert.equal(await page.textContent('#mag strong'),'06')
  await page.keyboard.press('1');await advance(.47)
  assert.equal(await page.textContent('#weapon'),'1 / Риф П-12')
  await page.keyboard.press('q');await advance(.47)
  assert.equal(await page.textContent('#weapon'),'2 / Шквал П-6')
 }else if(process.argv.includes('--rifle')){
  await walk('d',1.69);await walk('w',2.68)
  await move(714,-143);await advance(.06);await screenshot('stairs')
  await walk('w',2.25);await advance(.47)
  assert.equal(await page.textContent('#weapon'),'3 / Бурун А-30')
  await move(1428,300);await advance(.18);await screenshot('rifle')
  await page.keyboard.down('e');await advance(.67);await page.keyboard.up('e')
  assert.ok(+await page.textContent('#mag strong')<=24)
  await page.keyboard.press('r');await advance(.55);await screenshot('magazine')
  await advance(2)
  assert.equal(await page.textContent('#mag strong'),'30')
  await page.mouse.wheel(0,100);await advance(.51)
  assert.equal(await page.textContent('#weapon'),'4 / Маяк Р-6')
  await page.mouse.wheel(0,100);await advance(.51)
  assert.equal(await page.textContent('#weapon'),'5 / Лом')
  await page.mouse.wheel(0,100);await advance(.51)
  assert.equal(await page.textContent('#weapon'),'6 / Пожарный топор')
  await page.mouse.wheel(0,100);await advance(.51)
  assert.equal(await page.textContent('#weapon'),'1 / Риф П-12')
 }else if(process.argv.includes('--sea')){
  await move(713,73)
  await page.keyboard.down('w');await advance(2.04);await page.keyboard.up('w')
  await advance(.17);await screenshot('sea')
  await advance(1.17);await screenshot('swell')
  await advance(.98);await screenshot('break')
 }else if(process.argv.includes('--upper')){
  await page.keyboard.down('w');await advance(.85);await page.keyboard.up('w')
  await page.keyboard.down('a');await advance(1.48);await page.keyboard.up('a')
  await move(372,109);await advance(.09);await screenshot('landing')
 }else{
 await page.keyboard.down('w');await advance(.71)
 await screenshot('forward')
 await page.keyboard.up('w')
 await page.keyboard.down('Space');await advance(.25);await screenshot('jump')
 await page.keyboard.up('Space');await advance(.55);await screenshot('monster')
 await advance(.67);await screenshot('near')
 await advance(.22);await screenshot('attack')
 await move(620,72);await advance(.11);await screenshot('side')
 await move(760);await advance(.11);await screenshot('back')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
