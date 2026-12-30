import * as T from 'three'
import {Batch,PI,canvas,glow,group,mesh,rng,shadow,surface} from './render.js'

const frame=0x202c33,grip=0x101a20,steel=0x83979f,chrome=0xc4d2cc
const red=0xc3391e,orange=0xff8916,gold=0xf5b03c,petrol=0x265762

// The same backlit stencil is readable from the stairs and from the apron.
function sign(root){
 const map=canvas(1024,176,(c,w,h)=>{
  const ink='#0b1216'
  c.fillStyle='#ff9d22';c.fillRect(0,0,w,h)
  c.fillStyle=ink;c.fillRect(9,9,w-18,h-18)
  c.fillStyle='#ffad2e';c.fillRect(18,18,142,140)
  c.fillStyle=ink
  c.save();c.translate(88,88);c.rotate(PI*.25)
  c.fillRect(-10,-30,20,78)
  for(const [y,r] of [[-36,29],[46,19]]){
   c.beginPath();c.arc(0,y,r,0,PI*2);c.fill()
  }
  c.fillStyle='#ffad2e';c.fillRect(-13,-72,26,43)
  c.beginPath();c.arc(0,46,8,0,PI*2);c.fill();c.restore()
  c.fillStyle='#ffcf79';c.font='900 134px Arial';c.textAlign='center'
  c.fillText('В Е Р С Т А К',524,136,655)
  c.fillStyle='#ffa42b'
  for(let i=0;i<3;i++){
   const x=880+i*33
   c.beginPath();c.moveTo(x,138);c.lineTo(x+31,38)
   c.lineTo(x+51,38);c.lineTo(x+20,138);c.fill()
  }
  const random=rng(113)
  c.fillStyle='rgba(20,18,16,.22)'
  for(let i=0;i<540;i++)c.fillRect(w*random(),h*random(),random()*10,random()*2)
 })
 const face=new T.PlaneGeometry(2.03,.348),material=new T.MeshBasicMaterial({map})
 for(const s of [-1,1])mesh(root,face,material,0,2.048,-.405+s*.076).rotation.y=s<0?PI:0
}

function tools(b){
 // Graduated ring spanners, hammer and a bar of insulated drivers.
 for(let i=0;i<5;i++){
  const x=-.94+i*.116,size=1-i*.11,y=1.692,z=-.293
  b.cyl(grip,x,y+.019,z-.01,.011,.106,PI/2)
  b.add(new T.TorusGeometry(.036*size,.012*size,5,12),chrome,x,y,z)
  b.box(steel,x,y-.218*size,z,.043*size,.38*size,.021)
  b.box(chrome,x,y-.218*size,z+.009,.016*size,.32*size,.006)
  b.box(chrome,x,y-.414*size,z,.087*size,.04*size,.028)
  for(const s of [-1,1])b.box(chrome,x+s*.036*size,y-.444*size,z,.026*size,.058*size,.028)
 }
 b.box(grip,-.212,1.58,-.306,.21,.036,.085)
 b.cyl(steel,-.212,1.629,-.271,.047,.235,0,PI/2,8)
 b.cyl(gold,-.212,1.438,-.271,.026,.338)
 b.cyl(grip,-.212,1.278,-.271,.032,.17)
 b.box(steel,.263,1.493,-.282,.468,.032,.113)
 for(let i=0;i<5;i++){
  const x=.096+i*.084
  b.cyl(i%2?red:orange,x,1.584,-.264,.031,.15,0,0,8)
  b.cyl(grip,x,1.532,-.264,.033,.036)
  b.cyl(chrome,x,1.368,-.264,.008,.29-.025*i)
 }
 // Coiled air line and brass quick release.
 b.box(frame,.785,1.682,-.278,.068,.063,.17)
 for(let i=0;i<4;i++)b.add(new T.TorusGeometry(.168-i*.011,.016,5,24),i%2?orange:red,.785,1.53,-.278+i*.029)
 b.curve(orange,[[.922,1.53,-.19],[.971,1.39,-.176],[.875,1.215,-.183],[.906,1.087,-.138]],.016)
 b.cyl(gold,.906,1.06,-.138,.024,.078,0,0,6)
}

function tabletop(b){
 // Cast vice, hardened jaws, spindle and sliding handle.
 const x=-.804
 b.cyl(frame,x,1.011,.209,.154,.052)
 b.cyl(red,x,1.063,.209,.132,.093)
 b.box(red,x,1.142,.194,.19,.102,.456,0,0,0,.022)
 for(const z of [.09,.314]){
  b.box(red,x,1.205,z,.243,.126,.082)
  b.box(chrome,x,1.266,z,.257,.038,.091)
 }
 b.cyl(steel,x,1.15,.442,.048,.118,PI/2)
 b.beam(chrome,[x-.057,1.04,.472],[x+.098,1.345,.472],.014)
 for(const [u,y] of [[x-.057,1.04],[x+.098,1.345]])b.ball(steel,u,y,.472,.027,.027,.027)
 // Single-stage loading press and a tray of copper-tipped rounds.
 b.box(frame,.739,1.017,.196,.328,.069,.256)
 for(const s of [-1,1])b.cyl(red,.739+s*.116,1.251,.196,.031,.432)
 b.box(red,.739,1.46,.196,.298,.092,.121,0,0,0,.024)
 b.cyl(steel,.739,1.141,.196,.047,.202)
 b.cyl(chrome,.739,1.437,.196,.041,.226,0,0,8)
 b.cyl(gold,.739,1.293,.196,.022,.103)
 b.cyl(steel,.9,1.08,.196,.054,.126,0,PI/2)
 b.beam(chrome,[.943,1.08,.196],[1.046,1.553,.293],.021)
 b.ball(red,1.046,1.553,.293,.059,.059,.059)
 b.box(grip,.269,1.02,.246,.33,.072,.195)
 for(let i=0;i<6;i++)for(let j=0;j<3;j++){
  const a=.144+.05*i,z=.19+.056*j
  if(i+j>5)continue
  b.cyl(gold,a,1.093,z,.019,.082,0,0,7)
  b.cyl(0xcd6329,a,1.15,z,.018,.036,0,0,7,.005)
 }
 b.box(0x244550,-.259,.992,.075,.548,.012,.39,0,-.17)
 for(let i=0;i<4;i++)b.box(steel,-.259,1,.05*i,.38,.003,.006,0,-.17)
}

// Conduit, vent slots and the mains isolator face the approach from B.
function power(b){
 for(const s of [-1,1]){
  for(let i=0;i<6;i++)b.box(grip,s*1.003,.615+i*.029,0,.015,.013,.441)
  b.box(steel,s*.252,1.389,-.47,.038,.835,.03)
 }
 b.box(frame,-.559,1.391,-.499,.457,.548,.123)
 b.box(steel,-.559,1.391,-.566,.412,.503,.023)
 for(let i=0;i<4;i++)b.box(grip,-.559,1.597-i*.029,-.582,.327,.014,.018)
 b.box(gold,-.504,1.322,-.584,.211,.218,.019)
 b.cyl(grip,-.504,1.322,-.613,.083,.051,PI/2)
 b.box(red,-.504,1.322,-.658,.05,.18,.072,0,0,.41)
 for(let i=0;i<3;i++)b.cyl(i?-0x75ed99:grip,-.681,1.374-i*.059,-.589,.018,.031,PI/2)
 for(let i=0;i<2;i++){
  const y=1.347+i*.067
  b.curve(i?orange:grip,[[-.359,y,-.519],[-.086,y-.051,-.519],[.437,y-.079,-.52],[.872,y+.061,-.516],[.996,y+.216,-.426]],.021)
 }
 for(const x of [-.023,.417,.908])b.box(steel,x,x>.6?1.522:1.324,-.508,.046,.242,.112)
}

export function workbench(scene,U){
 const x=-2.85,z=9.15,angle=.24
 const root=group(scene,x,0,z),b=new Batch()
 root.rotation.y=angle
 shadow(scene,x,z,4.1,2.6).rotation.z=angle
 for(const s of [-1,1]){
  for(const q of [-1,1]){
   b.box(frame,s*1.058,.465,q*.38,.116,.93,.113)
   b.box(steel,s*1.058,.039,q*.38,.196,.078,.172)
   b.box(gold,s*1.058,.244,q*.38,.123,.216,.122)
  }
  b.box(frame,s*1.068,1.523,-.405,.099,1.377,.119)
  b.box(-0xff8816,s*1.118,1.51,-.405,.011,.452,.059)
  b.box(petrol,s*.69,.51,0,.623,.724,.803)
  for(let i=0;i<4;i++){
   const y=.256+i*.167
   b.box(frame,s*.69,y,.406,.586,.164,.027)
   b.box(i===3?red:petrol,s*.69,y,.42,.565,.144,.028)
   b.box(steel,s*.69,y+.029,.446,.338,.036,.029)
   b.box(0xedca85,s*.69-.209,y,.437,.066,.059,.01)
  }
 }
 b.box(frame,0,.125,0,2.12,.076,.823)
 b.box(grip,0,.485,-.36,2.12,.704,.058)
 b.box(0x6a462b,0,.911,0,2.322,.112,.944)
 b.box(steel,0,.968,0,2.346,.036,.962)
 b.box(grip,0,.903,.474,2.322,.079,.016)
 for(let i=-11;i<=11;i++)b.box(gold,i*.098,.904,.484,.054,.081,.006,0,0,-.46)
 b.box(petrol,0,1.417,-.404,2.104,.882,.109)
 for(let i=0;i<9;i++)b.box(frame,0,1.063+i*.089,-.344,2.052,.018,.016)
 b.box(grip,0,2.035,-.405,2.188,.407,.148)
 b.box(frame,0,1.825,-.212,2.29,.068,.544)
 b.box(-0xc6f3ff,0,1.786,.017,2.077,.033,.067)
 for(let i=-4;i<=4;i++)b.box(steel,i*.208,1.787,.016,.018,.052,.082)
 tools(b);tabletop(b);power(b)
 const bench=b.finish(root,surface(U))
 // Bake a soft fill from the overhead strip into the pigment's emission
 // channel. This keeps the tools legible without an extra shadow projector.
 const {position,paint}=bench.geometry.attributes
 for(let i=0;i<position.count;i++){
  const y=position.getY(i)
  if(!paint.getW(i)&&y>.95&&y<1.78)paint.setW(i,.22+.26*(y-.95))
 }
 sign(root)
 glow(root,0,1.765,.072,0xa5ebff,.69,.43,4)
 root.updateWorldMatrix(true,false)
 const bounds=new T.Box3().setFromObject(bench,true)
 return {x,z,w:Math.max(x-bounds.min.x,bounds.max.x-x),d:Math.max(z-bounds.min.z,bounds.max.z-z),h:bounds.max.y,root}
}

// Narrow luminous ties remain visible edge-on, even behind a line of foam.
const colours={metal:0x75dcff,wood:0xffb247,cloth:0xc39bff,food:0xc8ec68,bandage:0x69ffbd}
function ties(b,kind,x,h,d){
 for(const s of [-1,1]){
  b.box(grip,s*x,h/2,0,.071,h,d)
  b.box(-colours[kind],s*x,h/2,0,.026,h+.006,d+.006)
  b.box(steel,s*x,h+.006,.081,.084,.023,.088)
  b.box(frame,s*x,h+.019,.081,.058,.006,.029)
 }
}
function metal(b){
 // Nested lengths of flanged steel with bare cut ends.
 for(const y of [.102,.301])for(const z of [-.106,.106]){
  b.box(steel,0,y,z,1.034,.177,.034)
  for(const s of [-1,1]){
   b.box(0x7797a5,0,y+s*.085,z,1.048,.029,.192)
   b.box(chrome,s*.526,y,z,.009,.181,.036)
   b.box(0x90412d,s*.391,y+.085,z,.043,.033,.194)
  }
 }
 ties(b,'metal',.284,.409,.426)
}
function wood(b){
 const random=rng(47)
 for(let i=0;i<4;i++)for(const s of [-1,1]){
  const y=.052+i*.102,len=.946+.179*random(),z=s*.105
  b.box([0xb77844,0xd3985a,0x96603b,0xce8947][i],0,y,z,len,.097,.202)
  for(let j=0;j<4;j++)b.box(0x784226,(random()-.5)*.49,y+.072*(random()-.5),s*.207,.13+random()*.34,.006,.003)
  for(const q of [-1,1]){
   b.box(0xe5b67e,q*len*.5,y,z,.005,.089,.195)
   b.cyl(steel,.417*q,y+.05,z,.012,.005,0,0,6)
  }
 }
 ties(b,'wood',.297,.417,.436)
}
function cloth(b){
 for(const [y,z,c] of [[.143,-.143,0x5d518f],[.143,.143,0xb89cda],[.386,0,0x856dc2]]){
  b.cyl(c,0,y,z,.141,.763,0,PI/2,18)
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)b.cyl(j%2?c:0xdbbddf,s*(.384+j*.005),y,z,.122-j*.032,.011,0,PI/2)
   b.cyl(grip,s*.402,y,z,.037,.014,0,PI/2)
  }
 }
 // Follow the convex hull of all three rolls, including the rounded corners.
 const path=[]
 for(const [y,z,start] of [[.386,0,-1],[.143,.143,1],[.143,-.143,3]]){
  for(let i=0;i<=4;i++){
   const a=(start+.5*i)*PI/3
   path.push([y+.145*Math.cos(a),z+.145*Math.sin(a)])
  }
 }
 for(let i=0;i<path.length;i++){
  const [y,z]=path[i],[y2,z2]=path[(i+1)%path.length]
  const a=Math.atan2(z2-z,y2-y),len=Math.hypot(y2-y,z2-z)+.007
  for(const x of [-.219,.219]){
   b.box(frame,x,(y+y2)/2,(z+z2)/2,.065,len,.014,a)
   b.box(-colours.cloth,x,(y+y2)/2,(z+z2)/2,.026,len,.019,a)
  }
 }
}
function food(b){
 // Open ration carrier. Scored lids and pull tabs identify the cans above.
 b.box(0x50572b,0,.113,0,.759,.216,.494)
 for(const s of [-1,1]){
  b.box(-colours.food,0,.191,s*.246,.763,.033,.018)
  b.box(-colours.food,s*.379,.191,0,.018,.033,.494)
  b.box(grip,s*.379,.108,0,.026,.052,.217)
  b.box(0xeed999,0,.087,s*.249,.306,.097,.015)
  for(let i=-1;i<2;i++)b.box(0x46512f,0,.091+.021*i,s*.258,.192+.047*i,.01,.004)
  for(let i=-1;i<2;i++){
   const x=i*.235,z=s*.117
   b.cyl(i===s?orange:0xb43422,x,.298,z,.107,.194)
   b.cyl(0xf6da85,x,.301,z,.109,.079)
   b.cyl(chrome,x,.397,z,.112,.016)
   b.cyl(steel,x,.408,z,.094,.009)
   b.add(new T.TorusGeometry(.025,.008,4,10),chrome,x,.42,z,PI*.5)
  }
 }
}
function bandage(b){
 b.box(0xa63121,0,.133,0,.687,.266,.421,0,0,0,.048)
 b.box(frame,0,.228,0,.69,.023,.427)
 for(const s of [-1,1]){
  b.box(-colours.bandage,0,.119,s*.211,.174,.059,.014)
  b.box(-colours.bandage,0,.119,s*.211,.059,.174,.014)
  b.box(0xeee7d0,s*.227,.133,0,.049,.278,.433)
 }
 for(let i=-1;i<=1;i++){
  const x=i*.201
  b.cyl(0xeee3cb,x,.366,0,.101,.346,PI/2,16)
  b.cyl(-colours.bandage,x,.366,0,.104,.051,PI/2,16)
  for(const s of [-1,1]){
   b.cyl(0xb7a58d,x,.366,s*.173,.074,.009,PI/2)
   b.cyl(0xeee3cb,x,.366,s*.18,.065,.009,PI/2)
   b.cyl(frame,x,.366,s*.187,.032,.009,PI/2)
  }
 }
}

export function salvageProps(scene,U){
 const templates={},material=surface(U,'cargo')
 for(const [kind,build] of Object.entries({metal,wood,cloth,food,bandage})){
  const root=templates[kind]=new T.Group(),b=new Batch()
  build(b)
  const {geometry}=b.finish(root,material)
  geometry.computeBoundingBox()
  geometry.translate(0,-geometry.boundingBox.min.y,0)
  const {paint}=geometry.attributes
  for(let i=0;i<paint.count;i++)if(!paint.getW(i))paint.setW(i,.21)
  glow(root,0,.46,0,colours[kind],1.22,.56)
 }
 return kind=>{
  const root=templates[kind].clone()
  scene.add(root)
  return root
 }
}
