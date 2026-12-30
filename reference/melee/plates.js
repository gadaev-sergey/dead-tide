export function plates(studio,{name,code,subtitle,parts,width,vertical=false}){

 // Export the six orthographic views with a common optical centre and scale.
 // Draw captions on a separate canvas, leaving the cutouts fully transparent.
 const canvas=document.createElement('canvas'),out=document.createElement('canvas')
 canvas.style.cssText='position:fixed;left:-5000px;top:0;width:1600px;height:900px'
 document.body.appendChild(canvas)
 const app=studio(canvas),ctx=out.getContext('2d')
 const ink='#152633',muted='#465e6a',orange='#d64416'
 const axes=['left','right','top','bottom','front','rear']
 const labels=['СЛЕВА','СПРАВА','СВЕРХУ','СНИЗУ','СПЕРЕДИ','СЗАДИ']
 function view(key,w,h,width){
  app.view(key)
  app.renderer.setSize(w,h,false)
  Object.assign(app.camera,{left:-width/2,right:width/2,top:width*h/(2*w),bottom:-width*h/(2*w)})
  app.camera.updateProjectionMatrix()
  app.render(0,0,0,0)
  return canvas
 }
 function line(x,y,u,v,col='#8fa3ad',size=1){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
  ctx.lineWidth=size;ctx.strokeStyle=col;ctx.stroke()
 }
 function text(str,x,y,size,font='Plex',color=ink,align='left'){
  ctx.font=size+'px '+font;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(str,x,y)
 }
 function tag(i,title,x,y){
  ctx.fillStyle=ink;ctx.fillRect(x,y,39,26)
  text('0'+(i+1),x+19.5,y+18,15,'Plex','#f1f5ef','center')
  text(title,x+51,y+21,20,'Os')
 }
 function sheet(detail){
  out.width=3200;out.height=2200;ctx.scale(2,2)
  const g=ctx.createRadialGradient(785,485,0,800,550,1160)
  g.addColorStop(0,'#f1f4f0');g.addColorStop(.59,'#dbe4e6');g.addColorStop(1,'#bccad1')
  ctx.fillStyle=g;ctx.fillRect(0,0,1600,1100)
  for(let x=0;x<1600;x+=17)line(x,0,x,1100,'#24415409',.75)
  for(let y=0;y<1100;y+=17)line(0,y,1600,y,'#24415409',.75)
  for(let i=0;i<3;i++)line(46+11*i,45,56+11*i,22,orange,6)
  text('DEAD TIDE',94,48,30,'Anton')
  text('ПЛАТФОРМА 07    /    ОРУЖИЕ',45,89,16,undefined,muted)
  text(name,350,87,name.length>12?52:68,'Os')
  const column=Math.max(690,410+ctx.measureText(name).width)
  text(detail?'ФОРМА И МАТЕРИАЛЫ':'ШЕСТЬ ПРОЕКЦИЙ',column,65,34,'Os')
  text(detail?subtitle:'Ортографическая камера   /   Единый масштаб',column+2,93,15,undefined,muted)
  text(detail?'02':'01',1482,79,54,'Os',orange,'right')
  text('/ 02',1552,76,21,'Plex',ink,'right')
  line(44,119,1556,119,ink,1.8);line(44,1050,1556,1050,ink,1.4)
  text('DT    /    '+code,44,1081,16);text('БЛИЖНИЙ БОЙ',800,1081,15,'Plex',muted,'center')
  text('СЕВЕРНОЕ МОРЕ    /    07',1556,1081,15,'Plex',ink,'right')
 }
 function projections(){
  sheet(false)
  // Broad tools get two tall columns for the narrow top and bottom views.
  const split=1294,px=vertical?54:70
  line(split,120,split,1050);line(split,585,1556,585)
  if(vertical){
   line(44,585,950,585)
   for(const x of [950,1122])line(x,120,x,1050)
  }else for(const y of [399,678,864])line(44,y,split,y)
  for(const [i,key] of axes.entries()){
   const end=i>=4,turn=vertical&&(i===2||i===3)
   const x=end?split:turn?(i===2?950:1122):44
   const y=vertical?(turn?120:120+i%2*465):[120,399,678,864,120,585][i]
   const w=end?262:vertical?(turn?172:906):1250,h=end?465:vertical?(turn?930:465):i<2?279:186
   tag(i,labels[i],x+16,y+14)
   const a=turn?h-49:w-28,b=turn?w-28:h-49
   ctx.save()
   ctx.translate(x+w/2,y+43+(h-49)/2)
   if(turn)ctx.rotate(Math.PI/2)
   ctx.drawImage(view(key,a*2,b*2,a/px),-a/2,-b/2,a,b)
   ctx.restore()
  }
 }
 function details(){
  sheet(true)
  line(800,120,800,1050);line(44,585,1556,585)
  parts.forEach(([key,label,width],i)=>{
   const x=44+i%2*756,y=i<2?120:585
   tag(i,label,x+16,y+15)
   ctx.drawImage(view(key,1460,786,width),x+13,y+58,730,393)
  })
 }
 window.plate=key=>{
  if(axes.includes(key))return view(key,3200,1800,width).toDataURL().split(',')[1]
  if(key==='sides')projections()
  else details()
  return out.toDataURL().split(',')[1]
 }
}
