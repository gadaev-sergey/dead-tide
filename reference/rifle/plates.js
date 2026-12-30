import {Vector3,Box3} from 'three'
import {studio} from './studio.js'
import {sample,durations} from './motion.js'

const V=(...xyz)=>new Vector3(...xyz)
const canvas=document.createElement('canvas'),app=studio(canvas)
const out=document.createElement('canvas'),ctx=out.getContext('2d')
const S=2,W=1600,H=1100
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
 text('БУРУН А-30',348,87,68,ink,'Os')
 text(title,704,66,34,ink,'Os')
 text(subtitle,706,93,15,muted)
 text(number(page),1482,79,54,orange,'Os','right')
 text('/ 03',1552,76,21,ink,'Plex','right')
 line(44,119,1556,119,ink,1.8)
 line(44,H-50,1556,H-50,ink,1.4)
 text('DT    /    А–30',44,H-19,16,ink)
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

// Size once from the rest pose so all six views keep exactly the same scale.
// Ignore sprites and hidden objects outside the visible silhouette.
function bounds(){
 const bounds=new Box3(),v=V()
 app.model.root.updateMatrixWorld(true)
 app.model.root.traverseVisible(obj=>{
  if(!obj.isMesh)return
  const p=obj.geometry.attributes.position
  for(let i=0;i<p.count;i++)bounds.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(obj.matrixWorld))
 })
 return {center:bounds.getCenter(V()),extent:bounds.getSize(V())}
}
const axes=['left','right','top','bottom','front','rear']
const labels=['СЛЕВА','СПРАВА','СВЕРХУ','СНИЗУ','СПЕРЕДИ','СЗАДИ']
function elevations(){
 sheet(1,'ШЕСТЬ ПРОЕКЦИЙ','Ортографическая камера   /   Единый масштаб')
 app.model.pose(sample('shot',0))
 const {center,extent}=bounds()
 const x=44,y=120,w=1512,h=H-51-y
 // Place the top and bottom views vertically, both with the muzzle at
 // the top, so the profile views can occupy most of the sheet.
 const px=Math.min((h-94)/extent.x,(h/2-76)/extent.y,(w-188)/(extent.x+3*extent.z))
 const side=Math.round(extent.x*px+62),column=Math.floor((w-side)/3)
 const a=x+side,b=a+column,c=b+column
 line(x,y+h/2,a,y+h/2);line(c,y+h/2,x+w,y+h/2)
 for(const i of [a,b,c])line(i,y,i,y+h)
 for(let i=0;i<6;i++){
  const vertical=i===2||i===3
  const x0=i<2?x:i===2?a:i===3?b:c
  const y0=y+(vertical?0:(i%2)*h/2)
  const width=i<2?side:vertical?column:x+w-c
  const height=vertical?h:h/2
  tag(x0+14,y0+15,i+1,labels[i])
  ctx.save()
  ctx.translate(x0+width/2,y0+height/2+21)
  if(vertical)ctx.rotate(Math.PI/2)
  const u=vertical?height-50:width,v=vertical?width:height-50
  draw(-u/2,-v/2,u,v,axes[i],center,u/px)
  ctx.restore()
 }
}
const poses=[
 ['ОДИНОЧНЫЙ ВЫСТРЕЛ','shot',.157,[-.5,.15,1],[-10.58,.22,0],9.48],
 ['ОТКАТ ЗАТВОРА','bolt',.513,[.15,.12,-1],[-.44,.02,-.64],5.92],
 ['ВЫБРОС ГИЛЬЗ ПРИ СТРЕЛЬБЕ ОЧЕРЕДЬЮ','burst',.368,[-.74,.19,-1],[.17,.92,-2.36],8.78],
 ['СМЕНА МАГАЗИНА','reload',1.31,[.46,-.27,1],[-1.42,-2.87,0],10.75]
]
const details=[
 ['ЦЕВЬЁ','shot',0,[-.69,-.39,1],[-5.65,-.04,0],6.42],
 ['СТВОЛЬНАЯ КОРОБКА','shot',0,[-.53,.19,1],[-.26,-.127,0],6.85],
 ['РУКОЯТЬ И МАГАЗИН','shot',0,[.64,-.385,-1],[.06,-2.88,0],10.31],
 ['ПРИКЛАД','shot',0,[.56,.31,1],[6.003,-1.06,0],7.95]
]
function closeups(staticViews){
 if(staticViews)sheet(3,'ФОРМА И МАТЕРИАЛЫ','Цевьё   /   Корпус   /   Рукоять   /   Приклад')
 else sheet(2,'АВТОМАТ В ДВИЖЕНИИ','Выстрел   /   Затвор   /   Выброс гильзы   /   Перезарядка')
 line(800,120,800,H-51);line(44,584,1556,584)
 const tiles=staticViews?details:poses
 tiles.forEach(([label,clip,t,dir,center,width],i)=>{
  const x=44+i%2*756,y=i<2?120:585
  tag(x+15,y+17,i+1,label)
  app.model.pose(sample(clip,t))
  draw(x+13,y+58,730,393,dir,V(...center),width)
 })
}
function projection(view){
 app.model.pose(sample('shot',0))
 const {center,extent}=bounds()
 const w=3200,h=1800,width=1.07*Math.max(extent.x,extent.z,extent.y*w/h,extent.z*w/h)
 app.frame(w,h,view,1,{width,center})
 return canvas.toDataURL('image/png').split(',')[1]
}

const fps=60,lead=36
const shotEnd=lead+Math.ceil(durations.shot*fps*2)
const burstEnd=shotEnd+Math.ceil(durations.burst*fps)+12
const boltEnd=burstEnd+Math.ceil(durations.bolt*fps)
const reloadEnd=boltEnd+Math.ceil(durations.reload*fps)
const frames=reloadEnd+83
window.timeline={frames,fps}
function ease(t){
 const x=Math.min(1,Math.max(0,t))
 return x*x*(3-2*x)
}
const blend=(a,b,k)=>a+(b-a)*k
function take(f){
 if(f<shotEnd){
  const t=Math.max(0,(f-lead)/(fps*2)),u=ease(f/shotEnd)
  // Establish the overall silhouette and leave headroom for the flash.
  const widen=ease((f-8)/46)
  return {state:sample('shot',t),chapter:'01    ОДИНОЧНЫЙ    /    ½×',dir:[blend(-.77,-.16,u),blend(.31,.09,u),1],
   center:V(blend(-.9,-2.24,widen),-1.08,0),width:blend(18.64,25.15,widen)}
 }
 if(f<burstEnd){
  const t=Math.max(0,(f-shotEnd-8)/fps),u=ease((f-shotEnd)/(burstEnd-shotEnd))
  return {state:sample('burst',Math.min(t,durations.burst)),chapter:'02    ОЧЕРЕДЬ',
   dir:[blend(-.54,-.22,u),.12+.09*u,-1],center:V(-2.28,-.85,-.06),width:blend(23.67,25.33,u)}
 }
 if(f<boltEnd){
  const t=(f-burstEnd)/fps,u=ease(t/durations.bolt)
  // Pull the camera slightly forward of the port. The case separates
  // from the moving bolt in projection as soon as it leaves the port.
  const follow=ease((t-.52)/1.16)
  return {state:sample('bolt',t),chapter:'03    ЗАТВОР И ВЫБРОС    /    ЗАМЕДЛЕННО',
   dir:[blend(-.26,-.86,u),.19-.11*u,-1],center:V(-.61+.84*follow,.3+.81*follow,-1.04-1.6*follow),
   width:blend(6.6,10.43,follow)}
 }
 const t=(f-boltEnd)/fps,u=ease(t/durations.reload)
 const mag=ease((t-.05)/.68)*(1-ease((t-1.03)/.86))
 const end=ease((t-durations.reload+.14)/1.44)
 const dir=[blend(blend(.49,-.22,u),-.75,end),blend(.09-.31*mag,.31,end),-1]
 const center=V(-.66-.94*mag,-.75-3.27*mag,-.32*(1-mag)).lerp(V(-.9,-1.19,0),end)
 const width=blend(9.27+9.14*mag,19.36,end)
 return {state:sample('reload',Math.min(t,durations.reload)),chapter:'04    ПЕРЕЗАРЯДКА',dir,center,width}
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
 text('БУРУН А-30',284,h+63,34,pale,'Os')
 text(chapter,807,h+39,17,'#ff9b61','Plex','center')
 text(state.label.toUpperCase(),807,h+72,24,pale,'Plex','center')
 for(let j=0;j<30;j++){
  const color=state.loaded>j?'#ff9b61':'#526b79',x=1153+8*j+6*Math.floor(j/5)
  rect(x,h+38,5,20,color);rect(x,h+60,5,4,color)
 }
 text(number(state.loaded)+' / 30',1557,h+59,24,pale,'Plex','right')
 rect(0,h-4,f*W/(frames-1),4,orange)
 for(const cut of [shotEnd,burstEnd,boltEnd])rect(cut*W/(frames-1)-2,h-4,4,4,ink)
}
window.movie=frame=>{
 drawFrame(frame)
 return out.toDataURL('image/jpeg',.962).split(',')[1]
}
function proof(){
 const grid=document.createElement('canvas'),w=480,h=300
 grid.width=3*w;grid.height=5*h
 const c=grid.getContext('2d')
 const inBurst=t=>shotEnd+8+Math.round(t*fps)
 const inBolt=t=>burstEnd+Math.round(t*fps),inReload=t=>boltEnd+Math.round(t*fps)
 ;[0,lead+19,shotEnd-1,inBurst(.15),inBurst(.44),inBurst(.61),inBolt(.51),inBolt(.89),inBolt(1.58),
   inReload(.25),inReload(.59),inReload(1.23),inReload(1.59),inReload(1.96),frames-1].forEach((f,i)=>{
  drawFrame(f)
  c.drawImage(out,i%3*w,Math.floor(i/3)*h,w,h)
 })
 return grid.toDataURL('image/png').split(',')[1]
}
window.snap=key=>{
 if(key==='sides')elevations()
 else if(key==='action'||key==='details')closeups(key==='details')
 else if(key==='receiver-check'){
  const w=590,h=340
  out.width=w*2;out.height=h*4;stage(out.width,out.height,18)
  ;[[-.35,.245,1],[.48,-.4,1],[-.79,-.67,1],[1.38,.54,1],
    [1.06,-.46,-1],[-.54,-.58,-1],[-.48,.61,-1],[.2,.83,1]].forEach((dir,i)=>{
   app.model.pose(sample('bolt',i===4||i===5?.58:0))
   app.frame(w,h,dir,1,{center:V(-.23,-.25,0),width:8.66})
   ctx.drawImage(canvas,i%2*w,Math.floor(i/2)*h,w,h)
  })
 }
 else if(key==='proof')return proof()
 else if(key.startsWith('ortho-'))return projection(key.slice(6))
 else if(/^frame-\d+$/.test(key))drawFrame(Number(key.slice(6)))
 else{
  out.width=1240;out.height=760;stage(out.width,out.height,18)
  const detail={
   receiver:['shot',0,[-.36,.21,1],[-.23,-.32,0],8.31],
   optic:['shot',0,[1.34,.26,.56],[.65,1.73,0],4.24],
   muzzle:['shot',0,[-1.09,.34,1],[-9.64,.08,0],3.89],
   port:['bolt',.917,[-.62,.15,-1],[-.59,.32,-1.14],6.31],
   mag:['reload',1.34,[.41,-.25,1],[-1.52,-2.92,0],10.5]
  }[key]
  if(detail){
   const [clip,t,dir,center,width]=detail
   app.model.pose(sample(clip,t))
   app.frame(out.width,out.height,dir,1,{center:V(...center),width})
  }else{
   app.model.pose(sample('shot',0))
   app.frame(out.width,out.height,key,.9)
  }
  ctx.drawImage(canvas,0,0)
 }
 return out.toDataURL('image/png').split(',')[1]
}
