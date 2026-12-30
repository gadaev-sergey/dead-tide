// node reference/pistol/capture.mjs --out reference/pistol all
// Subsets: movie, stills, proof, ortho, beauty, port, sides, action, frame-227…
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const args=process.argv.slice(2)
const opt=args.indexOf('--out')
if(opt>=0&&!args[opt+1])throw new Error('Missing output directory')
const folder=opt<0?await mkdtemp(join(tmpdir(),'rif-p12-')):resolve(args.splice(opt,2)[1])
await mkdir(folder,{recursive:true})
console.log(folder)
const axes=['left','right','top','bottom','front','rear']
const ortho=axes.map(v=>'ortho-'+v)
const stills=['beauty','port','muzzle','grip','sides','action','details',...ortho]
const groups={ortho,stills,all:[...stills,'movie'],preview:['movie']}
const keys=new Set(args.length?args.flatMap(k=>groups[k]??k):['proof','beauty','action'])
if(ortho.some(k=>keys.has(k)))await mkdir(join(folder,'projections'),{recursive:true})
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {fonts}=await import('../revolver/fonts.mjs')
const script=await build({stdin:{contents:`
 import {Box3, Vector3} from 'three'
 import {studio} from './studio.js'
 import {durations, sample, emissions, slowRate} from './motion.js'
 const axes=${JSON.stringify(axes)}
 ;(${render.toString()})()
`,resolveDir:process.cwd()},target:'es2020',bundle:true,format:'iife',write:false})

async function movie(page){
 const {frames,fps}=await page.evaluate(()=>window.timeline)
 const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe',
  '-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast',
  '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',join(folder,'Rif-P12.mp4')],
  {stdio:['pipe','ignore','inherit']})
 const done=once(encoder,'close')
 let fault
 encoder.stdin.on('error',e=>{fault=e})
 try{
  for(let f=0;f<frames;f++){
   const data=await page.evaluate(n=>window.movie(n),f)
   if(fault)throw fault
   if(!encoder.stdin.write(Buffer.from(data,'base64')))await once(encoder.stdin,'drain')
   if((f+1)%120===0||f===frames-1)console.log(f+1,'/',frames)
  }
 }finally{
  encoder.stdin.end()
  const [status]=await done
  if(status!==0)throw new Error('ffmpeg failed with exit status '+status)
 }
}
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.setContent('<style>'+fonts+'</style>')
 await page.evaluate(async()=>{
  await Promise.all(['60px Os','18px Plex','30px Anton'].map(f=>document.fonts.load(f,'РИФ П-12 · DEAD TIDE / 07')))
  await document.fonts.ready
 })
 await page.addScriptTag({content:script.outputFiles[0].text})
 const timeline=await page.evaluate(()=>window.timeline)
 if(!timeline)throw new Error(errors.join('\n')||'Studio not initialized')
 console.log(timeline)
 for(const key of keys){
  if(key==='movie')await movie(page)
  else{
   const data=await page.evaluate(k=>window.snap(k),key)
   const output=ortho.includes(key)?join(folder,'projections',key.slice(6)+'.png'):join(folder,key+'.png')
   await writeFile(output,Buffer.from(data,'base64'))
   console.log(key)
  }
  if(errors.length)throw new Error(errors.join('\n'))
 }
}finally{await browser.close()}

// Executed inside the capture page. All geometry, lighting, animation and
// effects come from the viewer, with a separate print and movie layout here.
function render(){
 const V=(...xyz)=>new Vector3(...xyz)
 const canvas=document.createElement('canvas'),app=studio(canvas)
 const out=document.createElement('canvas'),ctx=out.getContext('2d')
 const S=2,W=1600,H=1200
 const ink='#152633',muted='#465e6a',orange='#d64416',pale='#f1f5ef'
 const number=n=>String(n).padStart(2,'0')
 function text(value,x,y,size,color=ink,font='Plex',align='left'){
  ctx.fillStyle=color
  ctx.font=size+'px '+font+', sans-serif'
  ctx.textAlign=align
  ctx.fillText(value,x,y)
 }
 function rect(x,y,w,h,fill){
  ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)
 }
 function line(x1,y1,x2,y2,stroke='#91a5af',width=1){
  ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2)
  ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()
 }
 function badge(x,y){
  for(let i=0;i<3;i++)line(x+11*i,y,x+11*i+10,y-23,orange,6)
 }
 function stage(w,h,pitch){
  const sky=ctx.createRadialGradient(w*.49,h*.45,0,w*.5,h*.45,w*.72)
  sky.addColorStop(0,'#f1f4f0');sky.addColorStop(.59,'#dbe4e6');sky.addColorStop(1,'#bccad1')
  rect(0,0,w,h,sky)
  for(let x=0;x<w;x+=pitch)line(x,0,x,h,'#24415409',.75)
  for(let y=0;y<h;y+=pitch)line(0,y,w,y,'#24415409',.75)
 }
 function sheet(page,title,subtitle){
  out.width=W*S;out.height=H*S
  ctx.scale(S,S)
  stage(W,H,17)
  badge(46,45)
  text('DEAD TIDE',94,48,30,ink,'Anton')
  text('ПЛАТФОРМА 07    /    ОРУЖИЕ',45,89,16,muted)
  text('РИФ П-12',365,87,68,ink,'Os')
  text(title,704,66,34,ink,'Os')
  text(subtitle,706,93,15,muted)
  text(number(page),1482,79,54,orange,'Os','right')
  text('/ 03',1552,76,21,ink,'Plex','right')
  line(44,119,1556,119,ink,1.8)
  line(44,H-50,1556,H-50,ink,1.4)
  text('DT    /    П–12',44,H-19,16,ink)
  text(['ВНЕШНИЙ ВИД','ДЕТАЛИ АНИМАЦИИ','КРУПНЫЕ ПЛАНЫ'][page-1],W/2,H-19,15,muted,'Plex','center')
  text('СЕВЕРНОЕ МОРЕ    /    07',1556,H-19,15,muted,'Plex','right')
 }
 function tag(x,y,n,label){
  rect(x,y,39,26,ink)
  text(number(n),x+19.5,y+18,15,pale,'Plex','center')
  text(label,x+52,y+20,20,ink,'Os')
 }
 function draw(x,y,w,h,dir,center,width){
  app.frame(Math.round(w*S),Math.round(h*S),dir,1,{center,width})
  ctx.drawImage(canvas,x,y,w,h)
 }

 // Scale once in the neutral pose. All six orthographic shots share its
 // centre and pixel scale, including the separate transparent files.
 app.model.pose(sample('shot',0))
 const bounds=new Box3(),v=V()
 app.model.root.updateWorldMatrix(true,true)
 app.model.root.traverseVisible(obj=>{
  if(!obj.isMesh)return
  const p=obj.geometry.attributes.position
  for(let i=0;i<p.count;i++)bounds.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld))
 })
 const center=bounds.getCenter(V()),extent=bounds.getSize(V())
 const labels=['СЛЕВА','СПРАВА','СВЕРХУ','СНИЗУ','СПЕРЕДИ','СЗАДИ']
 function elevations(){
  sheet(1,'ШЕСТЬ ПРОЕКЦИЙ','Ортографическая камера   /   Единый масштаб')
  app.model.pose(sample('shot',0))
  const h=515,w=756
  const px=Math.min((h-80)/extent.y,(w-54)/extent.x,(h/2-79)/extent.z)
  line(44,635,1556,635);line(800,120,800,H-51)
  line(44,635+h/2,800,635+h/2);line(1178,635,1178,H-51)
  const slots=[[44,120,w,h],[800,120,w,h],[44,635,w,h/2],[44,635+h/2,w,h/2],
    [800,635,w/2,h],[1178,635,w/2,h]]
  slots.forEach(([x,y,w,h],i)=>{
   tag(x+15,y+16,i+1,labels[i])
   draw(x+5,y+49,w-10,h-57,axes[i],center,(w-10)/px)
  })
 }
 function projection(view){
  app.model.pose(sample('shot',0))
  const w=2560,h=1920,width=1.095*Math.max(extent.x,extent.z,extent.y*w/h,extent.z*w/h)
  app.frame(w,h,view,1,{width,center})
  return canvas.toDataURL('image/png').split(',')[1]
 }

 const slideTime=age=>emissions.slide[0]+age/slowRate
 const stills={
  flash:['ОДИНОЧНЫЙ ВЫСТРЕЛ','shot',emissions.shot[0]+.006,[-.56,.23,1],[-5.37,.11,0],7.18],
  slide:['ОТКАТ ЗАТВОРА','slide',slideTime(.027),[.36,.42,-1],[.84,.22,-.39],5.65],
  port:['ВЫБРОС ГИЛЬЗЫ','slide',slideTime(.071),[-.49,.38,-1],[1.84,.49,-.59],5.83],
  mag:['СМЕНА МАГАЗИНА','reload',1.125,[.45,-.29,1],[3.1,-5.27,0],9.5],
  muzzle:['ДУЛЬНЫЙ СРЕЗ','shot',0,[-1.42,.34,1],[-4.82,-.36,0],4.32],
  sight:['ПРИЦЕЛ','shot',0,[1.34,.27,-.55],[3.65,.21,0],4.07],
  trigger:['СПУСК','shot',0,[-.48,-.17,1],[.07,-1.96,0],4.71],
  grip:['РУКОЯТЬ','shot',0,[.44,-.38,1],[2.98,-3.39,0],8.96]
 }
 function closeups(staticViews){
  if(staticViews)sheet(3,'ФОРМА И МАТЕРИАЛЫ','Ствол   /   Прицел   /   Спуск   /   Рукоять')
  else sheet(2,'ПИСТОЛЕТ В ДВИЖЕНИИ','Выстрел   /   Затвор   /   Выброс гильзы   /   Перезарядка')
  line(800,120,800,H-51);line(44,635,1556,635)
  const tiles=staticViews?['muzzle','sight','trigger','grip']:['flash','slide','port','mag']
  tiles.forEach((name,i)=>{
   const [label,clip,t,dir,center,width]=stills[name]
   const x=44+i%2*756,y=i<2?120:635
   tag(x+15,y+17,i+1,label)
   app.model.pose(sample(clip,t))
   draw(x+13,y+58,730,444,dir,V(...center),width)
  })
 }

 const fps=60,lead=36
 const shotEnd=lead+Math.ceil(durations.shot*fps*2)
 const pairEnd=shotEnd+Math.ceil(durations.pair*fps)+16
 const slideEnd=pairEnd+Math.ceil(durations.slide*fps)
 const frames=slideEnd+Math.ceil(durations.reload*fps/.75)+72
 window.timeline={frames,fps,shotEnd,pairEnd,slideEnd}
 function ease(t){
  const x=Math.min(1,Math.max(0,t))
  return x*x*(3-2*x)
 }
 const blend=(a,b,k)=>a+(b-a)*k
 function take(f){
  if(f<shotEnd){
   const t=Math.max(0,(f-lead)/(fps*2)),u=ease(f/shotEnd)
   // Open in three quarters and leave space on the left for the flash.
   const widen=ease((f-8)/46)
   return {state:sample('shot',t),chapter:'01    ОДИНОЧНЫЙ ВЫСТРЕЛ    /    0,5×',
    dir:[blend(-.94,-.21,u),blend(.37,.14,u),1],
    center:V(blend(-.12,-1.34,widen),blend(-1.72,-2.03,widen),0),
    width:blend(14.86,16.29,widen)}
  }
  if(f<pairEnd){
   const t=(f-shotEnd-9)/fps,u=ease((f-shotEnd)/(pairEnd-shotEnd))
   return {state:sample('pair',t),chapter:'02    ДВА ВЫСТРЕЛА    /    1×',
    dir:[blend(-.52,.07,u),.12+.12*u,-1],
    center:V(blend(-1.28,-.34,u),-2.18,-.21),width:blend(16.81,15.18,u)}
  }
  if(f<slideEnd){
   // Move across the action from the side to a higher right-hand view.
   // This places the departing case clear of the port during extraction,
   // then leaves the chamber visible while the next round feeds.
   const t=(f-pairEnd)/fps,u=ease(t/durations.slide)
   const travel=ease((t-.18)/.77)*(1-ease((t-1.42)/.51))
   const follow=ease((t-.63)/.74)
   return {state:sample('slide',t),chapter:'03    ЗАТВОР И ГИЛЬЗА    /    ЗАМЕДЛЕННО',
    dir:[blend(-.21,-.78,u),blend(.31,.59,u),-1],
    center:V(.23+1.49*travel,.06+.31*travel+.18*follow,-.31-.53*follow),
    width:blend(5.71,7.23,follow)}
  }
  const t=(f-slideEnd)*.75/fps,u=ease(t/durations.reload)
  const mag=ease((t-.06)/.62)*(1-ease((t-.97)/.52))
  const end=ease((t-1.51)/1.34)
  const dir=[blend(blend(.18,-.27,u),-.85,end),blend(.19-.46*mag,.31,end),1]
  const center=V(.71+1.26*mag,-2.21-3.13*mag,0).lerp(V(-.06,-1.82,0),end)
  const width=blend(15.27+10.98*mag,14.55,end)
  return {state:sample('reload',t),chapter:'04    СМЕНА МАГАЗИНА    /    0,75×',dir,center,width}
 }
 function drawFrame(f){
  const {state,chapter,dir,center,width}=take(f)
  const h=900
  if(out.width!==W||out.height!==1000){
   out.width=W;out.height=1000
  }
  ctx.resetTransform();stage(W,h,22)
  app.model.pose(state)
  app.frame(W,h,dir,1,{center,width})
  ctx.drawImage(canvas,0,0)
  rect(0,h,W,100,ink)
  badge(38,h+61);text('DEAD TIDE',88,h+63,31,pale,'Anton')
  line(251,h+22,251,h+78,'#5e7783')
  text('РИФ П-12',284,h+63,34,pale,'Os')
  text(chapter,807,h+39,17,'#ff9b61','Plex','center')
  text(state.label.toUpperCase(),807,h+72,24,pale,'Plex','center')
  for(let j=0;j<12;j++){
   const color=state.loaded>j?'#ff9b61':'#526b79',x=1194+17*j+10*Math.floor(j/4)
   rect(x,h+36,11,23,color);rect(x,h+61,11,4,color)
  }
  text(number(state.loaded)+' / 12',1557,h+59,24,pale,'Plex','right')
  rect(0,h-4,f*W/(frames-1),4,orange)
  for(const cut of [shotEnd,pairEnd,slideEnd])rect(cut*W/(frames-1)-2,h-4,4,4,ink)
 }
 window.movie=frame=>{
  drawFrame(frame)
  return out.toDataURL('image/jpeg',.962).split(',')[1]
 }
 function proof(){
  const grid=document.createElement('canvas'),w=480,h=300
  grid.width=3*w;grid.height=6*h
  const c=grid.getContext('2d')
  const inPair=t=>shotEnd+9+Math.round(t*fps)
  const inSlide=t=>pairEnd+Math.round(t*fps),inReload=t=>slideEnd+Math.round(t*fps/.75)
  const checks=[0,lead+19,lead+25,inPair(.15),inPair(.37),inPair(.59),
   inSlide(.23),inSlide(.51),inSlide(.78),inSlide(1.09),inSlide(1.39),inSlide(1.75),
   inReload(.19),inReload(.52),inReload(.66),inReload(.96),inReload(1.57),frames-1]
  checks.forEach((f,i)=>{
   drawFrame(f)
   c.drawImage(out,i%3*w,Math.floor(i/3)*h,w,h)
  })
  return grid.toDataURL('image/png').split(',')[1]
 }
 window.snap=key=>{
  if(key==='sides')elevations()
  else if(key==='action'||key==='details')closeups(key==='details')
  else if(key==='proof')return proof()
  else if(key.startsWith('ortho-')&&axes.includes(key.slice(6)))return projection(key.slice(6))
  else if(/^frame-\d+$/.test(key)&&Number(key.slice(6))<frames)drawFrame(Number(key.slice(6)))
  else{
   out.width=1600;out.height=1100;stage(out.width,out.height,18)
   if(Object.hasOwn(stills,key)){
    const [,clip,t,dir,center,width]=stills[key]
    app.model.pose(sample(clip,t))
    app.frame(out.width,out.height,dir,1,{center:V(...center),width})
   }else if(key==='beauty'||axes.includes(key)){
    app.model.pose(sample('shot',0))
    app.frame(out.width,out.height,key,.885)
   }else throw new Error('Unknown view '+key)
   ctx.drawImage(canvas,0,0)
  }
  return out.toDataURL('image/png').split(',')[1]
 }
}
