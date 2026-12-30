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
 text('ШКВАЛ П-6',348,87,68,ink,'Os')
 text(title,704,66,34,ink,'Os')
 text(subtitle,706,93,15,muted)
 text(number(page),1482,79,54,orange,'Os','right')
 text('/ 02',1552,76,21,ink,'Plex','right')
 line(44,119,1556,119,ink,1.8)
 line(44,H-50,1556,H-50,ink,1.4)
 text('DT    /    П–6',44,H-19,16,ink)
 text(page===1?'ВНЕШНИЙ ВИД':'ДЕТАЛИ АНИМАЦИИ',W/2,H-19,15,muted,'Plex','center')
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
function elevations(){
 sheet(1,'ШЕСТЬ ПРОЕКЦИЙ','Ортографическая камера   /   Единый масштаб')
 app.model.pose(sample('shot',0))
 const {center,extent}=bounds()
 const x0=44,split=1300,y0=120,height=H-51-y0
 const w=split-x0,r=1556-split
 // Reserve a strip for the caption of each view before fitting the model.
 const vertical=2*(extent.y+extent.z)
 const px=Math.min((w-52)/extent.x,(r-42)/extent.z,(height-4*58)/vertical,(height*.5-70)/extent.y)
 const padding=(height-px*vertical)*.25
 line(split,y0,split,y0+height)
 let y=y0
 const names=['СЛЕВА','СПРАВА','СВЕРХУ','СНИЗУ','СПЕРЕДИ','СЗАДИ']
 const views=['left','right','top','bottom','front','rear']
 for(let i=0;i<4;i++){
  const h=padding+px*(i<2?extent.y:extent.z)
  if(i)line(x0,y,split,y)
  tag(x0+13,y+11,i+1,names[i])
  draw(x0,y+39,w,h-44,views[i],center,w/px)
  y+=h
 }
 for(let i=4;i<6;i++){
  y=y0+(i-4)*height*.5
  if(i===5)line(split,y,1556,y)
  tag(split+17,y+14,i+1,names[i])
  draw(split,y+40,r,height*.5-46,views[i],center,r/px)
 }
}
function action(){
 sheet(2,'ДРОБОВИК В ДВИЖЕНИИ','Выстрел   /   Ход цевья   /   Выброс гильзы   /   Зарядка')
 line(800,120,800,H-51);line(44,584,1556,584)
 const poses=[
  ['ВСПЫШКА','shot',.217,[-.48,.15,1],[-10.33,.12,0],9.16],
  ['ЦЕВЬЁ В ЗАДНЕМ ПОЛОЖЕНИИ','pump',.588,[-.32,-.24,1],[-5.08,-.24,0],6.42],
  ['ВЫБРОС ГИЛЬЗЫ','pump',.641,[.73,-.11,-1],[-1.11,.36,-.91],6.44],
  ['ПАТРОН В ОКНЕ ЗАРЯДКИ','reload',.718,[.32,-.82,-.68],[-1.23,-.76,0],4.74]
 ]
 poses.forEach(([label,clip,t,dir,center,width],i)=>{
  const x=44+i%2*756,y=i<2?120:585
  tag(x+15,y+17,i+1,label)
  app.model.pose(sample(clip,t))
  draw(x+13,y+58,730,393,dir,V(...center),width)
 })
}
function projection(view){
 app.model.pose(sample('shot',0))
 const {center,extent}=bounds()
 app.frame(3200,1800,view,1,{width:extent.x*1.065,center})
 return canvas.toDataURL('image/png').split(',')[1]
}

const fps=60,lead=36
const shotEnd=lead+Math.round(durations.shot*fps)
const pumpEnd=shotEnd+Math.round(durations.pump*fps*2)
const reloadEnd=pumpEnd+Math.round(durations.reload*fps)
const frames=reloadEnd+69
window.timeline={frames,fps}
function ease(t){
 const x=Math.min(1,Math.max(0,t))
 return x*x*(3-2*x)
}
const blend=(a,b,k)=>a+(b-a)*k
function take(f){
 if(f<shotEnd){
  const t=Math.max(0,(f-lead)/fps),u=ease(f/shotEnd)
  return {state:sample('shot',t),chapter:'01    ВЫСТРЕЛ',dir:[blend(-.94,-.18,u),blend(.27,.088,u),1],
   center:V(-2.01,-.20,0),width:blend(21.3,25.9,u)}
 }
 if(f<pumpEnd){
  const t=(f-shotEnd)/(2*fps),u=ease(t/durations.pump)
  return {state:sample('pump',t),chapter:'02    ЦЕВЬЁ    /    ½×',dir:[blend(-.44,-.62,u),.12-.22*u,-1],
   center:V(-3.43+u*.44,-.045,-.54),width:11.2}
 }
 const t=(f-pumpEnd)/fps,u=ease(t/durations.reload),out=ease((t-durations.reload+.36)/1.31)
 // Vary the underside view without crossing the camera's vertical pole.
 const toward=V(blend(.49,-.50,u),-.97,.69+.11*Math.cos(2*Math.PI*u)).normalize()
  .lerp(V(-.61,.21,1).normalize(),out).normalize()
 return {state:sample('reload',Math.min(t,durations.reload)),chapter:'03    ПЕРЕЗАРЯДКА',
  dir:toward.toArray(),center:V(-1.28,-.85,0).lerp(V(-1.07,-.85,0),out),width:blend(6.83,22.94,out)}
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
 text('ШКВАЛ П-6',284,h+63,34,pale,'Os')
 text(chapter,807,h+39,17,'#ff9b61','Plex','center')
 text(state.label.toUpperCase(),807,h+72,24,pale,'Plex','center')
 for(let j=0;j<6;j++){
  const color=state.loaded>j?'#ff9b61':'#526b79'
  rect(1261+27*j,h+38,14,20,color);rect(1259+27*j,h+60,18,4,color)
 }
 text(number(state.loaded)+' / 06',1557,h+59,24,pale,'Plex','right')
 rect(0,h-4,f*W/(frames-1),4,orange)
}
window.movie=frame=>{
 drawFrame(frame)
 return out.toDataURL('image/jpeg',.962).split(',')[1]
}
function proof(){
 const grid=document.createElement('canvas'),w=480,h=300
 grid.width=3*w;grid.height=4*h
 const c=grid.getContext('2d')
 const inPump=t=>shotEnd+Math.round(t*fps*2),inReload=t=>pumpEnd+Math.round(t*fps)
 ;[0,lead+13,lead+20,inPump(.14),inPump(.63),inPump(.82),inReload(.691),inReload(2.23),inReload(3.043),inReload(4.641),reloadEnd+17,frames-1].forEach((f,i)=>{
  drawFrame(f)
  c.drawImage(out,i%3*w,Math.floor(i/3)*h,w,h)
 })
 return grid.toDataURL('image/png').split(',')[1]
}
window.snap=key=>{
 if(key==='sides')elevations()
 else if(key==='action')action()
 else if(key==='receiver-check'){
  const w=590,h=340
  out.width=w*2;out.height=h*4;stage(out.width,out.height,18)
  ;[[-.35,.245,1],[.48,-.4,1],[-.79,-.67,1],[1.38,.54,1],
    [1.06,-.46,-1],[-.54,-.58,-1],[-.48,.61,-1],[.2,.83,1]].forEach((dir,i)=>{
   app.model.pose(sample('pump',i===4||i===5?.705:0))
   app.frame(w,h,dir,1,{center:V(-.23,-.25,0),width:7.5})
   ctx.drawImage(canvas,i%2*w,Math.floor(i/2)*h,w,h)
  })
 }
 else if(key==='proof')return proof()
 else if(key.startsWith('ortho-'))return projection(key.slice(6))
 else if(/^frame-\d+$/.test(key))drawFrame(Number(key.slice(6)))
 else{
  out.width=1240;out.height=760;stage(out.width,out.height,18)
  app.model.pose(sample('shot',0))
  if(key==='receiver')app.frame(out.width,out.height,[-.35,.245,1],1,{center:V(-.23,-.25,0),width:7.5})
  else app.frame(out.width,out.height,key,.9)
  ctx.drawImage(canvas,0,0)
 }
 return out.toDataURL('image/png').split(',')[1]
}
