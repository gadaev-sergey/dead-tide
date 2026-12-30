import {sequence,duration,cameraFrame,caption,playbackRate,discharge,shotFrame,closeUps,shotDuration,impact} from './motion.js'
import * as T from 'three'
import {studio} from './studio.js'
const canvas=document.createElement('canvas'),app=studio(canvas)
const out=document.createElement('canvas'),ctx=out.getContext('2d')
const S=2,ink='#172430',muted='#4b606a',rule='#94a4aa',orange='#d3491c',gold='#e97832'
const V=(...a)=>new T.Vector3(...a)
const gate=x=>Math.min(1,Math.max(0,x))
function text(v,x,y,size,color=ink,f='Plex',align='left'){
 ctx.fillStyle=color;ctx.font=size+'px '+f+', sans-serif';ctx.textAlign=align;ctx.fillText(v,x,y)
}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function line(x1,y1,x2,y2,c=rule,w=.82){
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}
function badge(x,y){
 for(let i=0;i<3;i++)line(x+i*11,y,x+i*11+9,y-23,orange,6)
}
function begin(n,title,note,h=1112){
 out.width=1600*S;out.height=h*S
 ctx.scale(S,S)
 const sky=ctx.createLinearGradient(0,0,350,h)
 sky.addColorStop(0,'#edf1f0');sky.addColorStop(1,'#c7d1d6')
 rect(0,0,1600,h,sky)
 for(let x=0;x<1600;x+=16)line(x,118,x,h-56,'#2441540a',.6)
 for(let y=118;y<h-55;y+=16)line(0,y,1600,y,'#2441540a',.6)
 badge(46,45)
 text('DEAD TIDE',94,48,30,ink,'Anton')
 text('ПЛАТФОРМА 07    /    ОРУЖИЕ',45,89,16,muted)
 text('МАЯК Р-6',372,87,68,ink,'Os')
 text(title,704,66,34,ink,'Os')
 text(note,706,93,15,muted)
 text('0'+n,1482,79,54,orange,'Os','right')
 text('/ 04',1552,76,21,ink,'Plex','right')
 line(44,119,1556,119,ink,1.8)
 line(44,h-56,1556,h-56,ink,1.4)
 text('DT    /    Р–6',44,h-23,16,ink)
 text(n===1?'ЗАКРЫТЫЙ БАРАБАН':n===2?'ВНЕШНИЙ ВИД':n===3?'ЦИКЛ ПЕРЕЗАРЯДКИ':'САМОВЗВОД',800,h-23,15,muted,'Plex','center')
 text('СЕВЕРНОЕ МОРЕ    /    07',1556,h-23,15,muted,'Plex','right')
}
function tag(x,y,num,title){
 rect(x,y,39,26,ink)
 text(num,x+19.5,y+18,15,'#f8f8f5','Plex','center')
 text(title,x+51,y+19,19,ink,'Os')
}
function shot(view,x,y,w,h,opts={},open=0,num=6,u=0){
 app.model.pose(open,num,u)
 app.frame(Math.round(w*S),Math.round(h*S),view,.935,opts)
 ctx.drawImage(canvas,x,y,w,h)
}
function sheet1(){
 begin(1,'ШЕСТЬ ПРОЕКЦИЙ','Ортографическая камера   /   Единый масштаб')
 line(800,120,800,1056)
 line(44,618,1556,618)
 line(1178,618,1178,1056)
 line(44,837,800,837)
 const o={scale:116}
 for(const [x,y,n,title,view,w,h] of [
  [44,136,'01','ВИД СЛЕВА','left',756,447],[800,136,'02','ВИД СПРАВА','right',756,447],
  [44,631,'03','СВЕРХУ','top',756,172],[44,850,'04','СНИЗУ','bottom',756,172],
  [800,631,'05','СПЕРЕДИ','front',378,383],[1178,631,'06','СЗАДИ','rear',378,383]
 ]){
  tag(x+15,y,n,title)
  shot(view,x,y+29,w,h,o)
 }
}
function sheet2(){
 begin(2,'ФОРМА И МАТЕРИАЛЫ','Ракурсы в три четверти   /   Детали крупным планом')
 line(800,120,800,675)
 line(44,674,1556,674);line(548,674,548,1056);line(1052,674,1052,1056)
 tag(58,141,'01','ОТКИНУТЫЙ БАРАБАН')
 tag(815,141,'02','ВИД СО СТОРОНЫ ИГРОКА')
 shot([-5.1,2.1,7.6],52,178,740,485,{},1,0)
 shot([7.1,2.64,5.1],808,178,740,485,{},1,3)
 tag(58,692,'03','РУКОЯТЬ   /   ОРЕХ И ЛАТУНЬ')
 tag(563,692,'04','РАМКА   /   СТАЛЬ')
 tag(1067,692,'05','ЦЕЛИК И МУШКА')
 shot([-.3,.2,1],58,736,476,295,{width:3.12,center:V(2.43,-1.859,.49)})
 shot([-.38,.13,1],563,736,474,295,{width:4.96,center:V(-.01,.04,.55)})
 shot([1,.12,.02],1068,736,474,295,{width:4.32,center:V(-.86,1.087,0)})
}
function sheet3(){
 begin(3,'ПО ОДНОМУ ПАТРОНУ','Откидывание влево   /   Шесть отдельных патронов   /   Закрытие')
 line(44,655,1556,655);line(800,120,800,655)
 tag(58,140,'01','ОТКИНУТ ВЛЕВО')
 tag(815,140,'02','ЧЕТВЁРТЫЙ ПАТРОН В ДВИЖЕНИИ')
 shot([1,.221,.208],64,177,722,452,{width:6.14,center:V(.05,-.46,.86)},1,0)
 shot([.8,.26,.88],819,177,722,452,{width:6.32,center:V(.21,-.104,1.28)},1,3,.355)
 tag(58,677,'03','ПОРЯДОК ЗАПОЛНЕНИЯ')
 text('Вид сзади',1554,699,16,muted,'Plex','right')
 for(let j=0;j<=6;j++){
  const x=45+j*216
  if(j)line(x,731,x,1025)
  shot([1,0,0],x+4,741,208,207,{width:2.084,center:V(.56,-.652,1.822)},1,j)
  for(let k=0;k<6;k++)rect(x+52+k*19,970,15,4,k<j?orange:'#a2acb0')
  text('0'+j+' / 06',x+108,1010,21,ink,'Plex','center')
 }
}
function actionSheet(){
 begin(4,'САМОВЗВОД И ВЫСТРЕЛ','Дульный срез   /   Профиль спуска   /   Движение курка')
 line(44,635,1556,635);line(973,119,973,635)
 line(548,635,548,1056);line(1052,635,1052,1056)
 tag(58,140,'01','МОМЕНТ ВЫСТРЕЛА')
 tag(993,140,'02','ДУЛЬНЫЙ СРЕЗ')
 const s=discharge(impact)
 app.model.pose(0,6,0,s)
 app.frame(905*S,450*S,[-.17,.071,1],1,{center:V(-1.55,-1.37,0),width:13.58})
 ctx.drawImage(canvas,52,174,905,450)
 shot(closeUps.muzzle.dir,990,180,550,435,{center:closeUps.muzzle.center,width:2.79})
 for(const [j,label,time] of [[0,'В ПОКОЕ',0],[1,'КУРОК ОТВЕДЁН',.972],[2,'КУРОК ВЕРНУЛСЯ',impact]]){
  const x=58+j*504
  tag(x,652,'0'+(j+3),label)
  app.model.pose(0,6,0,discharge(time))
  app.frame(472*S,341*S,closeUps.action.dir,1,{center:closeUps.action.center,width:6.11})
  ctx.drawImage(canvas,x,691,472,341)
 }
}
window.snap=key=>{
 if(key.startsWith('ortho-')){
  app.model.pose(0,6)
  app.frame(2560,1536,key.slice(6),1,{width:11.8})
  return canvas.toDataURL('image/png').split(',')[1]
 }
 if(key.startsWith('pose-')){
  const [,preset,t]=key.split('-')
  const s=discharge(+t)
  app.model.pose(0,6,0,s)
  out.width=1240;out.height=760
  ctx.fillStyle='#ced6d8';ctx.fillRect(0,0,out.width,out.height)
  const close=closeUps[preset]
  app.frame(out.width,out.height,close?.dir||s.direction.toArray(),1,
    close?{center:close.center,width:Math.max(close.width,close.height*out.width/out.height)}:shotFrame(s,out.width/out.height))
  ctx.drawImage(canvas,0,0)
 }
 else if(key==='action')actionSheet()
 else if(key==='sides')sheet1()
 else if(key==='details')sheet2()
 else if(key==='rounds')sheet3()
 else{
  out.width=1240;out.height=760
  ctx.fillStyle='#bcc4c9';ctx.fillRect(0,0,out.width,out.height)
  const opened=['open','reverse','face'].includes(key)
  app.model.pose(opened?1:0,opened?3:6)
  app.frame(out.width,out.height,key,.9)
  ctx.drawImage(canvas,0,0)
 }
 return out.toDataURL('image/png').split(',')[1]
}

window.frameCount=Math.round(duration*60/playbackRate)
// Three views at two playback speeds. Hold the camera still during each shot.
const shotCuts=[{speed:2},{speed:1,detail:true},{speed:2,angle:true}]
const shotFrames=cut=>Math.round(shotDuration*60/cut.speed)
window.shotCount=shotCuts.reduce((sum,c)=>sum+shotFrames(c),0)
window.movie=(frame,firing=false)=>{
 let t=frame*playbackRate/60,state=sequence(t),cut
 if(firing){
  let j=0,k=frame
  while(k>=shotFrames(shotCuts[j]))k-=shotFrames(shotCuts[j++])
  cut=shotCuts[j]
  t=k*cut.speed/60;state=discharge(t,j)
 }
 const width=1600,height=1000
 out.width=width;out.height=height
 const sky=ctx.createRadialGradient(782,364,130,782,384,1003)
 sky.addColorStop(0,'#eef2ee');sky.addColorStop(1,'#bccad0')
 rect(0,0,width,height,sky)
 for(let x=0;x<width;x+=24)line(x,0,x,height,'#24415409',.8)
 for(let y=0;y<height;y+=24)line(0,y,width,y,'#24415409',.8)
 app.model.pose(state.open,state.n,state.u,state)
 const aspect=width/(height-74)
 let dir=state.direction.toArray(),lens=firing?shotFrame(state,aspect):cameraFrame(state,aspect)
 if(cut?.detail){
  dir=closeUps.action.dir
  lens={width:8.51,center:closeUps.action.center}
 }else if(cut?.angle){
  dir=[-1.08,.22,1]
  lens={width:13.9,center:V(-1.35,-1.03,0)}
 }
 app.frame(width,height-74,dir,1,lens)
 ctx.drawImage(canvas,0,0)
 const y=height-74
 rect(0,y,width,74,ink)
 badge(38,y+48)
 text('DEAD TIDE',88,y+50,31,'#eef1f1','Anton')
 text('МАЯК Р-6',285,y+50,34,'#f1f3ed','Os')
 line(253,y+18,253,y+56,'#5e7783',1)
 const label=(firing?state.label:caption(t,state.n)).toUpperCase()
 text(label,801,y+46,23,'#f1f3ed','Plex','center')
 for(let j=0;j<6;j++){
  ctx.beginPath();ctx.arc(1269+28*j,y+37,8.5,0,Math.PI*2)
  ctx.fillStyle=state.loaded>j?'#ffa44c':'#506371';ctx.fill()
 }
 text('0'+state.loaded+' / 06',1557,y+46,24,'#f1f3ed','Plex','right')
 const total=firing?window.shotCount:window.frameCount
 rect(0,y-3,frame*width/(total-1),3,'#ea5724')
 return out.toDataURL('image/jpeg',.962).split(',')[1]
}

// Exercise the actual prop and animation, independent of the viewing angle.
window.check=()=>{
 const {root,drum,rounds,pose}=app.model
 const assert=(test,why)=>{if(!test)throw Error(why)}
 pose(1,6)
 root.updateMatrixWorld(true)
 const rest=rounds.map(o=>o.position.clone())
 const face=drum.getObjectByName('Торец барабана')
 const shell=drum.children.filter(o=>!rounds.includes(o))
 const ray=new T.Raycaster()
 const v=V(),axis=V(-1,0,0),x=face.position.x+face.geometry.parameters.options.depth
 // Sample a circle around each seated centre and its axis. In each case
 // the first visible surface should be the dark bottom, not the metal face.
 let rays=0
 for(const {y,z} of rest){
  for(let i=0;i<=24;i++){
   // Avoid hitting the exact shared edges of the cap triangles.
   const angle=(i+.13)*Math.PI/12,r=i===24?1e-6:.196
   v.set(2,y+r*Math.cos(angle),z+r*Math.sin(angle))
   ray.set(drum.localToWorld(v),axis)
   const hit=ray.intersectObjects(shell,true)[0]
   assert(hit&&hit.distance>2.11&&hit.distance<2.2,'Recess at '+[y,z,i]+' hit '+[hit?.distance,hit?.object.geometry.type,hit?.object.name])
   rays++
  }
 }
 const tip=rounds[0].children.at(-1)
 const length=tip.geometry.parameters.radius*tip.scale.x-tip.position.x
 let insertions=0,previous=0
 const samples=6000
 for(let frame=0;frame<=samples;frame++){
  const {open,n,u,loaded}=sequence(frame*duration/samples)
  pose(open,n,u)
  let seated=0
  for(const [i,o] of rounds.entries()){
   if(!o.visible)continue
   const ref=rest[i],p=o.position
   assert(p.x>=ref.x-1e-8,'Overtravel '+i)
   if(p.x-length<=x+.01){
    assert(Math.hypot(p.y-ref.y,p.z-ref.z)<1e-8,'Off centre '+i)
    assert(o.rotation.y===0&&o.rotation.z===0,'Tilt during insertion '+i)
   }
   if(p.distanceTo(ref)<1e-8)seated++
   else{
    assert(open===1&&Math.abs(drum.rotation.x+i*Math.PI/3)<1e-8,'Drum turned too early '+i)
   }
  }
  assert(seated===loaded,'Counter does not match seating at sample '+frame)
  if(loaded>previous)insertions++
  previous=loaded
 }
 assert(insertions===6,'Missing insertion')
 // Check the opening against the actual frame meshes with the drum swung out.
 pose(1,0);root.updateMatrixWorld(true)
 const frameBody=root.getObjectByName('Рама')
 for(let j=0;j<=32;j++){
  const angle=j*Math.PI/16,r=j===32?0:.25
  ray.set(V(-7,.597+r*Math.cos(angle),r*Math.sin(angle)),V(1,0,0))
  const hit=ray.intersectObject(frameBody,true)[0]
  assert(!hit||hit.point.x>-1.4,'Obstruction at '+hit?.point.toArray())
 }
 const {trigger,guard,hammer}=app.model
 const guardCopy=new T.Mesh(guard.geometry,guard.material)
 const bow=trigger.children[0]
 const pts=bow.geometry.attributes.position
 const direction=V(0,-1,0)
 let clearance=Infinity
 for(let f=0;f<=shotDuration*60;f++){
  const t=f/60,s=discharge(t)
  pose(0,6,0,s)
  assert(s.loaded===(t<impact?6:5),'Firing counter')
  assert(!s.flash||t>=impact,'Flash before impact')
  if(t===impact)assert(hammer.rotation.z===0&&s.flash===1&&s.pull>.98,'Impact')
  if(t>=impact)assert(Math.abs(s.spin+Math.PI/3)<1e-8,'Late drum rotation')
  if(t===shotDuration)assert(!s.cock&&!s.kick&&!s.pull,'Incomplete return')
  trigger.updateMatrix();bow.updateMatrix()
  for(let i=0;i<pts.count;i++){
   v.fromBufferAttribute(pts,i).applyMatrix4(bow.matrix).applyMatrix4(trigger.matrix)
   if(v.y> -1.7||Math.abs(v.z)>.079)continue
   ray.set(V(v.x,-1.37,0),direction)
   const hit=ray.intersectObject(guardCopy,false)[0]
   assert(hit,'Guard out of range')
   clearance=Math.min(clearance,v.y-hit.point.y)
  }
 }
 assert(Number.isFinite(clearance)&&clearance>.04,'Guard clearance '+clearance)
 pose()
 return {rays,poses:samples+1,insertions,clearance,fireFrames:window.shotCount,frames:window.frameCount}
}
