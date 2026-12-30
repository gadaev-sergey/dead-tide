import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'

const stills=process.argv.includes('--stills')
const folder=await mkdtemp(join(tmpdir(),'walk-match-'))
console.log(folder)
const script=await build({stdin:{resolveDir:process.cwd(),contents:`
import {game} from './src/game.js'
import {optics} from './src/optics.js'
import {V,rng,smooth} from './src/render.js'
import {Scene,PerspectiveCamera,WebGLRenderer} from 'three'
Math.random=rng(4137)
const input={dx:0,dy:0,stickX:0,stickY:0,keys:{}}
let hero,live,e
const audio=new Proxy({}, {get:()=>()=>{}})
const stage=game({sense:100,quality:'high',shake:true,flashes:true,blur:70},audio,input,
 {reset(){},info(){},hit(){},finish(){},hud(p,time,arr){hero=p;live=arr}})
const standard=document.querySelector('#world canvas')
const camera=new PerspectiveCamera(27,16/9,.045,245)
const renderer=new WebGLRenderer()
renderer.autoClear=false;renderer.setSize(1920,1080)
const empty={scene:new Scene(),camera}
let post
window.begin=take=>{
 input.aim=false
 for(let n=0;n<200;n++){
  stage.reset();stage.update(0);e=live[0]
  if(e.identity===2&&e.outfit===2)break
 }
 for(const other of live)if(other!==e)Object.assign(other,{x:-14,z:-8,age:0,waypoint:null})
 Object.assign(e,{step:0,x:take===1?-1.24:0,z:take===2?4.92:take===1?6.96:5.82,age:1,angle:0,gait:1,leading:-1,waypoint:null})
 for(const f of e.feet)f.phase=-1
 Object.assign(hero,{x:e.x,z:take===2?10:e.z+4,pitch:-.116,yaw:0})
 const u=e.material.uniforms
 post??=optics(renderer,u)
 post.resize(false)
 stage.update(0)
 return [e.identity,e.outfit]
}
window.ready=()=>['faceMap','hideMap','clothesMap'].every(name=>e.material.uniforms[name].value.image?.complete)
window.frame=(take,i,write)=>{
 const t=i/60,k=smooth(t/4.8)
 if(take<2)hero.z=e.z+4
 else{
  hero.pitch=-.11-.08*smooth((t-.8)/2.05)+.132*smooth((t-2.58)/1.07)
  input.aim=t>1.17&&t<2.6
 }
 if(i)stage.update(1/60)
 if(!write)return
 let canvas=standard
 if(take===2)stage.draw()
 else{
  const side=take===1,angle=side?1.56:-.69+.38*k
  const centre=side?.855:.85,lead=side?.15:.155,height=side?.96:1.08
  const u=e.material.uniforms
  const point=V(e.x,centre,.33*((side?6.96:5.82)+1.1*t)+.67*e.z+lead)
  camera.position.copy(point).add(V(4.43*Math.sin(angle),height-centre,4.43*Math.cos(angle)))
  camera.lookAt(point);camera.updateMatrixWorld()
  u.eye.value.copy(camera.position);camera.getWorldDirection(u.aim.value)
  u.reflections.value=0
  post.focus(4.43,.7,0)
  post.render(e.root.parent,camera,empty)
  canvas=renderer.domElement
 }
 return {image:canvas.toDataURL('image/jpeg',.946).split(',')[1],phase:e.phase,z:e.z,life:hero.life}
}
window.overlay=()=>{
 const el=document.createElement('canvas'),ctx=el.getContext('2d')
 el.width=1920;el.height=1080
 ctx.fillStyle='#061219';ctx.fillRect(958,0,4,1080)
 const shade=ctx.createLinearGradient(0,0,0,153)
 shade.addColorStop(0,'#051017bc');shade.addColorStop(1,'#05101700')
 ctx.fillStyle=shade;ctx.fillRect(0,0,1920,153)
 ctx.fillStyle='#ff6938';ctx.fillRect(38,39,5,27);ctx.fillRect(998,39,5,27)
 ctx.fillStyle='#faf9f2';ctx.font='bold 24px Arial';ctx.letterSpacing='2px'
 ctx.fillText('ОБРАЗЕЦ',58,61);ctx.fillText('DEAD TIDE   /   2.8.0',1018,61)
 return el.toDataURL('image/png').split(',')[1]
}
`},minify:true,bundle:true,write:false,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,440))})
 await page.setContent('<style>body{margin:0}</style><div id="world"></div>')
 await page.addScriptTag({content:script.outputFiles[0].text})
 const overlay=await page.evaluate(()=>window.overlay())
 await writeFile(join(folder,'label.png'),Buffer.from(overlay,'base64'))
 for(let take=0;take<3;take++){
  assert.deepEqual(await page.evaluate(n=>window.begin(n),take),[2,2])
  await page.waitForFunction(()=>window.ready())
  for(let i=0;i<288;i++){
   const capture=!stills||[0,50,100,150,193,240,287].includes(i)
   const frame=await page.evaluate(args=>window.frame(...args),[take,i,capture])
   if(!capture)continue
   if(i%96===0||i===287)console.log(take,i,frame.phase,frame.z,frame.life)
   if(errors.length)throw Error(errors.join('\n'))
   await writeFile(join(folder,String(take*288+i).padStart(4,'0')+'.jpg'),Buffer.from(frame.image,'base64'))
  }
 }
}finally{await browser.close()}
if(!stills){
 const filter='[0:v]trim=end_frame=576,crop=960:1080:480:0[ref];[1:v]split[match][fps];[match]trim=end_frame=576,crop=960:1080:480:0[right];[ref][right]hstack[joined];[joined][2:v]overlay=0:0[study];[fps]trim=start_frame=576,setpts=PTS-STARTPTS[play];[study][play]concat=n=2:v=1:a=0[v];[0:a]atrim=duration=14.4,afade=t=out:st=13.87:d=0.53[a]'
 execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-i','reference/Dead-Tide-Walk.mp4','-framerate','60','-i',join(folder,'%04d.jpg'),'-i',join(folder,'label.png'),'-filter_complex',filter,'-map','[v]','-map','[a]','-c:a','aac','-b:a','160k','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-r','60','-movflags','+faststart','dead-tide-walk.mp4'],{stdio:'inherit'})
}
