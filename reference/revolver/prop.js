import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
// Common studio primitives and finishes for the Dead Tide prop studies.
export {group,object,box,cyl,ring,plate,texture,materials,wrapUV,insignia,rivet,loft,muzzleLight}
const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos
const V=(...a)=>new T.Vector3(...a)
const unit=x=>Math.min(1,Math.max(0,x)),ease=x=>unit(x)**2*(3-2*unit(x))
function group(parent,name,x=0,y=0,z=0){
 const obj=new T.Group()
 obj.name=name;obj.position.set(x,y,z);parent.add(obj);return obj
}
function object(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m)
 parent.add(o);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true
 return o
}
function box(p,m,x,y,z,w,h,d,r=.015){
 return object(p,r?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d),m,x,y,z)
}
function cyl(p,m,x,y,z,r,d,axis='z',r2=r,n=64){
 const o=object(p,new T.CylinderGeometry(r2,r,d,n),m,x,y,z)
 if(axis==='x')o.rotation.z=-pi/2
 if(axis==='z')o.rotation.x=pi/2
 return o
}
function ring(p,m,x,y,z,r,w,axis='z'){
 const o=object(p,new T.TorusGeometry(r,w,9,72),m,x,y,z)
 if(axis==='x')o.rotation.y=pi/2
 if(axis==='y')o.rotation.x=pi/2
 return o
}
function shape(points){
 const s=new T.Shape()
 s.moveTo(...points[0])
 for(const b of points.slice(1)){
  if(b.length===2)s.lineTo(...b)
  else if(b.length===4)s.quadraticCurveTo(...b)
  else s.bezierCurveTo(...b)
 }
 s.closePath();return s
}
function plate(p,m,points,depth,z=0,edge=.025,cut=[]){
 const s=shape(points)
 for(const hole of cut)s.holes.push(shape(hole))
 const g=new T.ExtrudeGeometry(s,{depth:depth-2*edge,bevelEnabled:edge>0,bevelSegments:3,bevelSize:edge,bevelThickness:edge,curveSegments:18})
 g.translate(0,0,-depth*.5+edge)
 return object(p,g,m,0,0,z)
}
function texture(w,h,paint,repeat=false){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 return t
}
function materials(){
 let state=20717
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const grain=texture(1024,1024,(ctx,w,h)=>{
  ctx.fillStyle='#dedede';ctx.fillRect(0,0,w,h)
  for(let n=0;n<17000;n++){
   const k=rand()>.5?0:255
   ctx.strokeStyle='rgba('+k+','+k+','+k+','+(.008+.062*rand())+')'
   const x=rand()*w,y=rand()*h
   ctx.lineWidth=.28+rand()
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*380,y+rand()*.45);ctx.stroke()
  }
  for(let n=0;n<510;n++){
   const x=rand()*w,y=rand()*h,t=rand()*6.28,d=rand()**3*105
   ctx.lineWidth=.28+rand()*.88
   ctx.strokeStyle=rand()<.52?'#fff9':'#191a1661'
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+cos(t)*d,y+sin(t)*d);ctx.stroke()
  }
  for(let i=0;i<53000;i++){
   const x=w*rand(),y=h*rand()
   ctx.fillStyle=rand()<.46?'#0002':'#fff9'
   ctx.fillRect(x,y,1+rand(),1.15)
  }
 },true)
 const walnut=texture(1024,1024,(ctx,w,h)=>{
  const data=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x-.31*y+26*sin(y*.006+x*.004)+8*sin(x*.02+y*.014)
   const v=u+.32*sin(u*1.6)+.8*sin(u*.32)+1.4*sin(u*.11)
   const streak=sin(.071*v)+.75*sin(.22*v+4*sin(y*.003))+.6*sin(.61*v)+.3*sin(1.46*v)+.14*sin(v*2.7)
   const k=streak*9+rand()*13-14*Math.pow(Math.abs(sin(v*.38)),22)+7*sin(u*.031)
   const j=4*(y*w+x)
   data.data.set([139+1.18*k,69+.94*k,32+.53*k,255],j)
  }
  ctx.putImageData(data,0,0)
 },true)
 const check=texture(1024,1024,(ctx,w,h)=>{
  ctx.drawImage(walnut.image,0,0)
  for(const sign of [-1,1])for(let i=-1024;i<2048;i+=24){
   for(const [delta,c,d] of [[0,'#1c100dbb',7],[3,'#ec99544f',2],[-2,'#0d030255',2]]){
    ctx.lineWidth=d;ctx.strokeStyle=c
    ctx.beginPath();ctx.moveTo(i+delta,0);ctx.lineTo(i+delta+sign*h*.66,h);ctx.stroke()
   }
  }
 },true)
 function mat(color,metalness=.88,roughness=.34,map=grain){
  const m=new T.MeshStandardMaterial({color,metalness,roughness,map,roughnessMap:map===grain?grain:null})
  if(map){m.bumpMap=map;m.bumpScale=map===check?.009:map===walnut?.004:.0016}
  return m
 }
 return {
  steel:mat(0x697581,.91,.44),frame:mat(0x4c5662,.91,.46),blue:mat(0x384554,.88,.42),
  black:mat(0x202935,.76,.53),edge:mat(0x98a0a9,.94,.37),bright:mat(0xc0c3c4,.87,.31),
  pit:mat(0x0b1017,.33,.79,null),rubber:mat(0x1d1e22,.23,.84),copper:mat(0xdb723c,.77,.34),
  brass:mat(0xedb960,.84,.35),bronze:mat(0xbb8740,.82,.39),bone:mat(0xfdeac0,.2,.4,null),
  wood:mat(0xab997f,.07,.45,walnut),grip:mat(0x9a8775,.09,.69,check),
  signal:new T.MeshStandardMaterial({color:0xff591e,roughness:.36,metalness:.1,emissive:0xff3300,emissiveIntensity:.23})
 }
}
function wrapUV(g,scale=3,ratio=1){
 const points=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal
 for(let i=0;i<uv.count;i++){
  const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i))
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  uv.setXY(i,(ax>Math.max(ay,az)?z:x)/scale+.47,(ay>Math.max(ax,az)?z:y)/scale*ratio+.51)
 }
}
function insignia(p,m,x,y,z,s,r){
 const o=group(p,'Роза ветров',x,y,z)
 if(s<0)o.rotation.y=pi
 cyl(o,m.pit,0,0,0,r+.032,.016)
 cyl(o,m.bronze,0,0,.013,r,.028)
 ring(o,m.brass,0,0,.031,r-.013,.012)
 cyl(o,m.blue,0,0,.028,r*.79,.01)
 const points=[]
 for(let i=0;i<16;i++){
  const a=i*pi/8,d=r*(i%4===0?.81:i%2?.17:.51)
  points.push([d*cos(a),d*sin(a)])
 }
 plate(o,m.brass,points,.012,.038,.002)
 cyl(o,m.bone,0,0,.047,.021,.01)
}
function rivet(p,m,x,y,z,s,r=.078,turn=.45){
 const obj=group(p,'Винт',x,y,z)
 if(s<0)obj.rotation.y=pi
 cyl(obj,m.pit,0,0,0,r*1.22,.013)
 cyl(obj,m.steel,0,0,.012,r,.026,'z',r*.92)
 ring(obj,m.edge,0,0,.02,r*.95,.0038)
 box(obj,m.pit,0,0,.025,r*1.76,r*.31,.009,.002).rotation.z=turn
}
function buildFrame(p,m){
 // The edge of the frame wraps around the barrel opening.
 const body=[[-1.95,1.08],[1.24,1.08],[1.52,1.13],[1.84,.93],[2.12,.52],[2.43,.22],
  [2.44,-.04],[2.04,-.11,2.13,-.41],[2.17,-.6],[2.52,-1.16],[1.12,-1.65],
  [.88,-1.31],[.73,-1.23],[-1.11,-1.23],[-1.46,-1.11],[-1.76,-.8],[-1.87,-.33],
  [-1.905,.255],[-1.443,.255],[-1.443,-1.019],[.697,-1.019],[.697,1.016],
  [-1.443,1.016],[-1.443,.939],[-1.94,.939]]
 plate(p,m.frame,body,.836,0,.044)
 for(const sign of [-1,1]){
  box(p,m.frame,-1.621,.59,sign*.344,.426,1.042,.144,.029)
 }
 // Barrel bridge, side seam and shield.
 plate(p,m.blue,[[-2.08,1.08],[1.64,1.08],[1.42,1.27],[-2.04,1.27]],.75,0,.029)
 box(p,m.black,-.42,1.318,0,3.21,.055,.48,.015)
 for(let j=0;j<13;j++)box(p,m.steel,-.19+j*.095,1.348,0,.045,.02,.43,.005)
 for(const s of [-1,1]){
  const panel=[[.793,.85],[1.59,.85],[1.96,.471],[2.17,.18],[2.01,-.12],[1.98,-.44],[2.13,-.71],[1.17,-1.03],[.78,-.89]]
  plate(p,m.black,panel,.034,s*.415,.014)
  plate(p,m.steel,panel,.045,s*.436,.02)
  plate(p,m.blue,[[.714,.907],[.838,.857],[.91,.54],[.944,-.16],[.881,-.664],[.709,-.88]],.18,s*.432,.028)
  for(const [x,y,a] of [[1.75,.487,-.41],[1.848,-.456,.73],[1.039,-.671,1.49]])rivet(p,m,x,y,s*.463,s,.071,a)
  box(p,m.black,-.51,1.16,.405*s,2.73,.039,.017,.007)
  box(p,m.edge,-.54,1.14,.413*s,2.67,.009,.008,.003)
  box(p,m.black,-.25,-1.12,.408*s,1.59,.059,.03,.013)
  for(let j=0;j<3;j++)box(p,m.steel,-.885+j*.119,-1.12,.427*s,.073,.023,.009,.004)
  if(s<0)insignia(p,m,1.342,.091,-.475,-1,.215)
 }
 const release=group(p,'Фиксатор',1.33,.16,.51)
 plate(release,m.black,[[-.33,.106],[-.112,.215],[.145,.2],[.255,.077],[.16,-.167],[-.272,-.183]],.141,0,.041)
 box(release,m.steel,-.026,.018,.069,.51,.28,.089,.03)
 for(let i=0;i<9;i++)box(release,m.edge,-.228+i*.05,.013,.124,.022,.225,.025,.006).rotation.z=-.29
 // Two independent silhouette pieces for the animation.
 const hammer=group(p,'Курок',1.883,.354)
 const spur=group(hammer,'Гребень',-hammer.position.x,-hammer.position.y)
 plate(spur,m.blue,[[1.71,.89],[1.853,1.186],[1.95,1.259,2.087,1.294],
  [2.495,1.47],[2.598,1.396],[2.559,1.273],[2.351,1.153],
  [2.19,1.055,2.209,.806,2.154,.58],[2.066,.173],[1.752,.224]],.365,0,.036)
 plate(spur,m.steel,[[1.845,.929],[1.963,1.169],[2.441,1.361],[2.401,1.301],
  [2.141,1.103],[2.088,.725],[1.977,.43],[1.899,.488]],.379,0,.012)
 for(let i=0;i<8;i++)box(spur,m.steel,1.986+i*.073,1.302+i*.031,0,.037,.048,.383,.01).rotation.z=.39
 box(p,m.black,1.198,1.338,0,1.089,.144,.649,.03)
 for(const s of [-1,1]){
  box(p,m.blue,1.578,1.454,.234*s,.15,.235,.259,.023)
  box(p,m.pit,1.655,1.458,.234*s,.023,.195,.211,.009)
  cyl(p,m.bone,1.669,1.499,.234*s,.036,.012,'x')
  rivet(p,m,1.362,1.349,.33*s,s,.045,.17)
 }
 // Curved guard and trigger.
 const guard=plate(p,m.frame,[[-1.02,-1.183],[-.965,-1.7,-.859,-2.14,-.393,-2.23],
  [.293,-2.333,1.21,-2.183,1.48,-1.723],[1.56,-1.57],[1.19,-1.24],[.987,-1.55],
  [.815,-2.107,.212,-2.169,-.321,-2.105],[-.697,-2.049,-.748,-1.64,-.711,-1.254]],.402,0,.024)
 const trigger=group(p,'Спусковой крючок',.235,-1.138)
 // A concave front, rolled edge and toe curling forward (negative X).
 const bow=[[.126,-1.16],[.347,-1.174],[.448,-1.386,.484,-1.683,.165,-1.868],
  [.042,-1.946,-.134,-1.982,-.202,-1.934],[-.215,-1.905],
  [-.211,-1.868,-.139,-1.878,-.034,-1.818],[.197,-1.685,.242,-1.487,.126,-1.16]]
 plate(trigger,m.steel,bow,.218,0,.033).position.set(-trigger.position.x,-trigger.position.y,0)
 const ridge=new T.CubicBezierCurve3(V(-.175,-1.914,0),V(.216,-1.827,0),V(.468,-1.581,0),V(.278,-1.22,0))
 for(const sign of [-1,1]){
  const trim=object(trigger,new T.TubeGeometry(ridge,40,.009,8,false),m.blue)
  trim.position.set(-trigger.position.x,-trigger.position.y,.108*sign)
 }
 trigger.scale.set(.93,.90,1)
 return {hammer,trigger,guard}
}
// Smooth elliptical sections along the length of the prop. Continuous
// normals at the underside seam keep the long studio reflections intact.
function loft(p,m,sections,fluted=false){
 const g=new T.BufferGeometry(),pos=[],uv=[],idx=[],segments=fluted?192:96
 for(let i=0;i<sections.length;i++){
  const [x,y,ry,rz=ry]=sections[i]
  for(let j=0;j<=segments;j++){
   const a=tau*j/segments
   const fade=fluted?ease((x+5.51)/.32)*ease((-2.25-x)/.43):0
   const channel=fade*.061*ease((.312-Math.abs(cos(a)-.08))/.164)
   const height=y-ry*cos(a)
   pos.push(x,fluted?Math.min(.307,height):height,-(rz-channel)*sin(a))
   uv.push((x+6.2)/2.9,j/segments)
   const k=i*(segments+1)+j
   if(i&&j)idx.push(k-segments-2,k-segments-1,k-1,k-segments-1,k,k-1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 const n=g.attributes.normal
 for(let i=0;i<sections.length;i++){
  const j=i*(segments+1),v=V().fromBufferAttribute(n,j).add(V().fromBufferAttribute(n,j+segments)).normalize()
  n.setXYZ(j,...v);n.setXYZ(j+segments,...v)
 }
 const mesh=object(p,g,m)
 mesh.userData.noWrap=true
 return mesh
}
function barrel(p,m){
 const body=group(p,'Ствол')
 const band=(metal,profile)=>loft(body,metal,profile.map(([x,r])=>[x,.597,r]))
 // Slight swell towards the frame with a rolled shoulder at each end.
 band(m.steel,[
  [-6.077,.38],[-6.077,.445],[-6.066,.472],[-6.035,.494],[-5.991,.501],
  [-5.91,.503],[-5.68,.499],[-5.22,.485],[-4.67,.475],[-4.15,.473],
  [-3.61,.477],[-3.13,.486],[-2.81,.5],[-2.6,.519],[-2.4,.546],
  [-2.27,.565],[-2.19,.569],[-2.131,.562],[-2.092,.543],[-2.068,.49]
 ])
 band(m.blue,[[-2.155,.467],[-2.134,.55],[-2.1,.574],[-2.057,.581],
  [-1.888,.581],[-1.85,.573],[-1.819,.54],[-1.804,.502],[-1.804,.435]])
 loft(body,m.frame,[[-1.85,.597,.435,.468],[-1.764,.597,.445,.471],
  [-1.522,.597,.435,.461],[-1.449,.597,.421,.447],
  [-1.418,.597,.391,.418],[-1.418,.597,.281],[-1.444,.597,.262]])
 ring(body,m.edge,-2.116,.597,0,.562,.009,'x')
 // The rim and inner wall have no end cap. The wall fades into shadow
 // away from the mouth, keeping a visible highlight even at grazing angles.
 band(m.blue,[[-6.063,.262],[-6.137,.262],[-6.173,.289],[-6.182,.313],
  [-6.182,.354],[-6.167,.38],[-6.126,.398],[-6.076,.402],[-6.057,.394]])
 ring(body,m.edge,-6.176,.597,0,.366,.009,'x')
 ring(body,m.black,-6.077,.597,0,.418,.01,'x')
 const shadow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
 const tube=band(shadow,[[-1.444,.262],[-1.54,.262],[-2.15,.262],[-5.265,.262],
  [-5.62,.262],[-5.82,.262],[-5.94,.262],[-6.018,.262],[-6.063,.262]])
 const colors=[],v=tube.geometry.attributes.position
 for(let i=0;i<v.count;i++){
  const a=Math.atan2(v.getZ(i),v.getY(i)),x=v.getX(i)
  const light=ease((-x-5.50)/.63)**2+.21*ease((x+1.97)/.54)
  const level=.0012+light*(.014+.027*(1+sin(a*2.0+.85))+.002*sin(24*a+4*x))
  colors.push(level*.55,level*.74,level)
 }
 tube.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 tube.name='Внутренняя поверхность'
 // Swept lower silhouette, with a round toe and a wide heel.
 loft(body,m.frame,[
  [-5.947,.19,0,0],[-5.926,.19,.076,.106],[-5.872,.166,.134,.198],
  [-5.81,.134,.187,.246],[-5.7,.09,.257,.293],[-5.579,.052,.319,.328],
  [-5.456,.029,.358,.352],[-5.39,.023,.366,.358],[-5.296,.02,.37,.361],
  [-5.196,.019,.371,.362],[-5.08,.019,.37,.362],
  [-4.7,.018,.354,.356],[-4.3,.019,.333,.346],[-3.87,.022,.315,.342],
  [-3.49,.025,.31,.344],[-3.12,.024,.319,.354],[-2.845,.021,.345,.37],
  [-2.616,.01,.385,.392],[-2.5,0,.409,.402],[-2.408,-.01,.433,.413],
  [-2.335,-.024,.458,.422],[-2.234,-.048,.499,.439],
  [-2.092,-.088,.556,.469],[-1.988,-.115,.581,.486],[-1.909,-.115,.579,.493],
  [-1.833,-.089,.546,.47],[-1.789,-.051,.484,.413],[-1.749,0,0,0]
 ],true)
 // Slim raised rib with daylight visible through the three windows.
 const cut=[[-5.51,-4.592],[-4.439,-3.493],[-3.34,-2.537]].map(([x,end],i)=>{
  const y=i===2?1.14:1.101
  return [[x,y],[end,y],[end+.05,1.203],[x+.05,1.203]]
 })
 plate(body,m.blue,[[-5.957,1.045],[-5.834,1.257],[-1.932,1.257],
  [-1.965,.955],[-5.796,.976]],.435,0,.015,cut)
 box(body,m.black,-3.925,1.287,0,3.913,.058,.448,.014)
 for(let i=0;i<6;i++)box(body,m.frame,-3.794,1.322,-.177+i*.069,3.66,.018,.035,.006)
 plate(body,m.black,[[-5.808,1.313],[-5.724,1.548],[-5.407,1.548],[-5.047,1.317]],.185,0,.02)
 plate(body,m.signal,[[-5.431,1.564],[-5.374,1.565],[-5.16,1.435],[-5.275,1.435]],.199,0,.006)
 cyl(body,m.signal,-5.27,1.435,0,.061,.032,'x')
}
function handle(p,m){
 const base=[[1.124,-1.219],[1.84,-.687],[2.233,-.598],[2.455,-.963,2.94,-1.224,3.262,-1.61],
  [3.65,-2.12,3.658,-2.845,4.157,-3.604],[4.208,-3.869,4.144,-4.37,3.788,-4.4],
  [2.28,-4.352],[2.018,-4.274,2.229,-3.778],[2.399,-3.292,1.73,-2.24,1.197,-1.963],[1.01,-1.653]]
 plate(p,m.black,base,.967,0,.097)
 const outer=[[1.271,-1.424],[1.846,-.95],[2.181,-.872],[2.956,-1.453,3.225,-1.897],
  [3.543,-2.375,3.533,-2.98,3.99,-3.679],[4.062,-3.89,4.015,-4.081,3.856,-4.102],
  [2.517,-4.093],[2.338,-4.04,2.431,-3.767],[2.595,-3.19,1.913,-2.078,1.364,-1.859],[1.209,-1.653]]
 const panel=[[1.553,-1.538],[1.983,-1.178],[2.165,-1.165],[2.811,-1.653,3.011,-2.038],
  [3.314,-2.574,3.318,-3.02,3.731,-3.745],[3.714,-3.833],[2.668,-3.821],
  [2.7,-3.286,2.225,-2.06,1.551,-1.698]]
 for(const s of [1,-1]){
  plate(p,m.wood,outer,.27,.54*s,.099)
  plate(p,m.grip,panel,.029,.676*s,.013)
  insignia(p,m,2.279,-1.767,.693*s,s,.242)
  rivet(p,m,2.954,-3.042,.69*s,s,.122,-.71)
  plate(p,m.bronze,[[2.41,-4.259],[3.956,-4.265],[3.889,-4.297],[2.407,-4.293]],.024,.491*s,.007)
 }
 // Grooved backstrap, visible in the first-person view.
 const curve=new T.CubicBezierCurve3(V(3.262,-1.61,0),V(3.65,-2.12,0),V(3.658,-2.845,0),V(4.157,-3.604,0))
 for(let i=0;i<24;i++){
  const u=(i+1)/26,b=curve.getPointAt(u),t=curve.getTangentAt(u)
  box(p,m.rubber,b.x-.091*t.y,b.y+.091*t.x,0,.043,.039,.717,.014).rotation.z=Math.atan2(t.x,-t.y)
 }
 plate(p,m.rubber,[[2.161,-4.226],[4.111,-4.258],[4.073,-4.41],[3.873,-4.507],[2.325,-4.46],[2.138,-4.39]],1.159,0,.049)
 for(let j=0;j<13;j++)box(p,m.black,2.326+.128*j,-4.467-.0036*j,0,.061,.051,1.02,.022)
 cyl(p,m.steel,3.148,-4.509,0,.164,.035,'y')
 cyl(p,m.pit,3.148,-4.529,0,.081,.013,'y')
}
// The recesses and the six animation tracks use the same local centres.
const sockets=Array.from({length:6},(_,i)=>{
 const a=i*tau/6
 return {a,y:.592*cos(a),z:.592*sin(a)}
})
const faceX=.96,lip=.008,seat=faceX+lip+.029
const alignedAt=.315
export const seatedAt=.72
function drumBack(p,m){
 const face=new T.Shape()
 face.absarc(0,0,.919,0,tau,false)
 const shade=m.pit.clone()
 shade.side=T.BackSide
 for(const {a,y,z} of sockets){
  const hole=new T.Path()
  hole.absarc(-z,y,.224,0,tau,true)
  face.holes.push(hole)
  // Blind, shaded pockets give the moving tips actual space behind the face.
  const inside=new T.CylinderGeometry(.224,.224,1.095,72,1,true)
  object(p,inside,shade,faceX-.045-1.095/2,y,z).rotation.z=-pi/2
  cyl(p,m.pit,-.18,y,z,.225,.02,'x')
  ring(p,m.blue,faceX,y,z,.253,.007,'x')
  ring(p,m.edge,faceX,y,z,.23,lip,'x')
  const petal=group(p,'Лепесток',.972,0,0)
  petal.rotation.x=a+pi/6
  box(petal,m.blue,.001,.265,0,.027,.29,.104,.013)
  box(petal,m.frame,.018,.235,0,.021,.206,.055,.006)
 }
 const back=object(p,new T.ExtrudeGeometry(face,{depth:.045,curveSegments:36,bevelEnabled:false}),m.steel,faceX-.045,0,0)
 back.rotation.y=pi/2
 back.name='Торец барабана'
}
function drumShell(p,m){
 const segments=192,rows=68
 const g=new T.BufferGeometry(),pos=[],uv=[],indices=[]
 for(let i=0;i<=rows;i++){
  const t=i/rows,x=1.88*t-.94
  for(let j=0;j<=segments;j++){
   const a=j*tau/segments
   const c=Math.max(0,cos(a*6+pi))
   const fade=ease((t-.05)/.11)*ease((.855-t)/.119)
   const r=.954-.117*fade*c**1.13-.037*(1-ease(Math.min(t,1-t)/.037))
   pos.push(x,r*cos(a),r*sin(a));uv.push(t,j/segments*3.1)
   const v=i*(segments+1)+j
   if(i<rows&&j<segments)indices.push(v,v+1,v+segments+1,v+1,v+segments+2,v+segments+1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const mesh=object(p,g,m.blue);mesh.userData.noWrap=true
 for(const x of [-.897,.887])ring(p,m.edge,x,0,0,.946,.009,'x')
 ring(p,m.steel,.681,0,0,.953,.008,'x')
 for(let j=0;j<6;j++){
  const a=j*tau/6
  const stop=group(p,'Выемка',.697,.944*cos(a),.944*sin(a))
  stop.rotation.x=a
  box(stop,m.black,0,0,0,.202,.03,.127,.013)
  box(stop,m.pit,0,.015,0,.146,.008,.088,.004)
 }
 drumBack(p,m)
 cyl(p,m.steel,-.928,0,0,.919,.063,'x')
 for(const {y,z} of sockets){
  cyl(p,m.black,-.956,y,z,.265,.022,'x')
  ring(p,m.edge,-.97,y,z,.254,.012,'x')
  cyl(p,m.pit,-.97,y,z,.221,.012,'x')
  ring(p,m.blue,-.973,y,z,.219,.009,'x')
 }
 for(const s of [1,-1]){
  ring(p,m.bright,.961*s,0,0,.878,.009,'x')
  cyl(p,m.blue,.976*s,0,0,.201,.058,'x')
  cyl(p,m.edge,1.01*s,0,0,.127,.048,'x')
  cyl(p,m.black,1.041*s,0,0,.079,.023,'x')
 }
}
function token(p,m,index){
 const o=group(p,'Патрон '+(index+1))
 cyl(o,m.brass,-.416,0,0,.196,.767,'x')
 cyl(o,m.bronze,-.049,0,0,.184,.078,'x')
 cyl(o,m.brass,-.004,0,0,.236,.05,'x')
 ring(o,m.bronze,.022,0,0,.19,.008,'x')
 cyl(o,m.bronze,.023,0,0,.103,.011,'x')
 cyl(o,m.bright,.032,0,0,.077,.013,'x')
 const tip=object(o,new T.SphereGeometry(.184,32,20),m.copper,-.794)
 tip.scale.x=1.65
 return o
}
// Brief layered glow in local space, with warm spill on the polished steel.
function muzzleLight(root){
 const fx=group(root,'Вспышка',-6.186,.597,0)
 const glow=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [x,a] of [[0,1],[.12,.96],[.32,.56],[.6,.139],[1,0]])g.addColorStop(x,'rgba(255,255,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 const lights=[]
 function plume(x,y,z,size,color,alpha){
  const mat=new T.SpriteMaterial({map:glow,transparent:true,color,depthWrite:false,toneMapped:false})
  const o=new T.Sprite(mat)
  o.position.set(x,y,z);o.scale.set(size,size,1)
  o.renderOrder=lights.length
  fx.add(o);lights.push({mat,alpha})
 }
 plume(-.44,0,0,2.04,0xff7822,.47)
 for(let i=0;i<13;i++){
  const a=i*2.39
  for(let j=1;j<=6;j++){
   const k=j/6,dist=k*(.23+.28*(.5+.5*cos(17*a)))
   plume(-.12-k*(.62+.23*cos(3*a)),cos(a)*dist,sin(a)*dist,.38-.27*k,0xff9f3c,.79-.65*k)
  }
 }
 for(let i=0;i<18;i++){
  const t=i/17
  plume(-.065-1.6*t,.035*sin(t*9)*t,.019*sin(t*7),.105+.50*(1-t**1.5),
        i<9?0xfff9d1:0xffbd49,1-.74*t)
 }
 const spill=new T.PointLight(0xff9a42,0,5.3,1.55)
 spill.position.set(-.58,.08,.28);fx.add(spill)
 return intensity=>{
  fx.visible=intensity>0
  if(!fx.visible)return
  fx.scale.set(.72+.28*intensity,1.36-.36*intensity,1.36-.36*intensity)
  fx.rotation.x=intensity*.53
  spill.intensity=11*intensity
  for(const {mat,alpha} of lights)mat.opacity=alpha*intensity**1.65
 }
}
export function revolver({studioFlash=true}={}){
 const m=materials(),root=new T.Group()
 root.name='Маяк Р-6'
 const rigid=group(root,'Рама')
 barrel(rigid,m);handle(rigid,m)
 const {hammer,trigger,guard}=buildFrame(rigid,m)
 const link=group(root,'Подвес')
 const pin=V(-1.594,-.919,.346)
 cyl(rigid,m.black,pin.x,pin.y,pin.z,.202,.413,'x')
 cyl(rigid,m.edge,pin.x+.227,pin.y,pin.z,.113,.054,'x')
 rivet(rigid,m,-1.537,-.858,.519,1,.116,-.27)
 const carrier=group(root,'Откидная часть')
 cyl(carrier,m.blue,-1.487,0,0,.201,.344,'x')
 const drum=group(carrier,'Барабан',-.409)
 drumShell(drum,m)
 const rounds=Array.from({length:6},(_,i)=>token(drum,m,i))
 const rod=box(link,m.frame,0,0,0,.29,1,.303,.046)
 const rib=box(link,m.steel,0,0,0,.34,1,.124,.038)
 root.traverse(o=>{
  if(o.isMesh&&o.material.map&&!o.material.transparent&&!o.userData.noWrap)
   wrapUV(o.geometry,o.material===m.wood||o.material===m.grip?3.11:2.9)
 })
 const end=V(),delta=V()
 const pivot=V(2.42,-1.66,0)
 const burst=studioFlash?muzzleLight(root):null
 function pose(open=0,count=6,partial=0,action={}){
  const kick=action.kick||0,spin=action.spin||0
  root.rotation.z=-.143*kick
  root.position.copy(pivot).applyQuaternion(root.quaternion).multiplyScalar(-1).add(pivot)
  root.position.x+=.194*kick
  burst?.(action.flash||0)
  hammer.rotation.z=-.66*(action.cock||0)
  trigger.rotation.z=.548*(action.pull||0)
  // Screen-space motion study for the FPS. Each visible round has
  // an independent transform. The drum carries seated rounds with it.
  // Clear the lower frame before dipping away from the body.
  const swing=1.9*sin(open*1.283)
  carrier.position.set(0,-.652*ease((swing-.62)/1.20185),swing)
  end.copy(carrier.position);end.x-=1.555
  delta.subVectors(end,pin)
  link.position.lerpVectors(end,pin,.5)
  rod.scale.y=delta.length();rib.scale.y=delta.length()*.768
  link.quaternion.setFromUnitVectors(V(0,1,0),delta.normalize())
  // Pause briefly after seating before indexing the drum.
  const turn=ease((partial-.77)/.23)
  drum.rotation.x=-(count+turn)*pi/3+spin
  for(let i=0;i<6;i++){
   const o=rounds[i],{a,y,z}=sockets[i],active=i===count&&partial>0
   o.visible=i<count||active
   // First align in free space. During insertion only local X changes.
   const approach=active?unit(1-partial/alignedAt):0
   const gap=active?1-ease((partial-.245)/(seatedAt-.245)):0
   // Approach from the lower right in the close-up, clear of the other rims.
   const lift=approach**2.38,reach=approach**1.24
   const rise=-3.55*lift,side=-.51*reach
   o.position.set(seat+1.285*gap+2.74*reach,y+rise*cos(a)-side*sin(a),z+rise*sin(a)+side*cos(a))
   o.rotation.set(a,.17*reach,-.44*lift,'XYZ')
  }
 }
 pose()
 return {root,carrier,drum,rounds,hammer,trigger,guard,pose}
}
