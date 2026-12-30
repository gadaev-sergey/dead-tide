import * as T from 'three'
import {group,object,box,cyl,ring,plate,texture,materials,wrapUV,insignia,rivet,loft,muzzleLight} from '../revolver/prop.js'
import {sample,ejection,insertion,cl} from './motion.js'
const V=(...a)=>new T.Vector3(...a),pi=Math.PI,tau=2*pi
const {sin,cos,abs,pow}=Math
const signed=(a,p)=>Math.sign(a)*pow(abs(a),p)

// Carved long-grain walnut with fine pores, curling figure and darker winter rings.
// The long axis is shared between the two separate wooden pieces.
function finishes(){
 const m=materials()
 let seed=1343
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const veneer=texture(2048,1024,(ctx,w,h)=>{
  const raw=ctx.createImageData(w,h),data=raw.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=4*(x+y*w),a=x*tau/w,b=y*tau/h
   const u=b+.133*sin(a+1.4*sin(b))+.041*sin(3*a+5*b)+.01*sin(4*a+11*b)
   const figure=.4*sin(a*7+u*5)+.6*cos(a*3+u*11)
   const growth=9*sin(17*u+figure)+6*cos(29*u+2*figure)-14*pow(abs(sin(14*u+figure)),14)
   const grain=4*cos(122*u+.2*sin(a*15)) +4*sin(208*u+figure)+6*figure+growth
   const n=grain+20*(rand()-.5)
   data.set([149+1.31*n,76+.91*n,40+.57*n,255],k)
  }
  ctx.putImageData(raw,0,0)
  for(let i=0;i<27000;i++){
   ctx.fillStyle=rand()<.37?'#ffcd9c24':'#1f0a0328';ctx.fillRect(rand()*w,rand()*h,rand()**3*71+2,.45+rand())
  }
 },true)
 m.walnut=new T.MeshStandardMaterial({map:veneer,color:0xc2a798,bumpMap:veneer,bumpScale:.006,roughness:.352,metalness:.035})
 m.check=m.grip.clone();m.check.color.setHex(0xb28972)
 m.red=new T.MeshStandardMaterial({color:0xbe2418,roughness:.45})
 m.russet=m.red.clone();m.russet.color.setHex(0x951708)
 m.soot=new T.MeshStandardMaterial({color:0x381e19,roughness:.81})
 m.ribbed=texture(256,512,(c,w,h)=>{
  c.fillStyle='#eeeeee';c.fillRect(0,0,w,h)
  for(let i=0;i<w;i+=4){c.fillStyle='#9f9999';c.fillRect(i,0,1,h)}
  for(let i=0;i<600;i++){
   c.fillStyle='#202e384b';c.fillRect(rand()*w,rand()*h,1,1+rand()*55)
  }
 },true)
 for(const a of [m.red,m.russet]){a.map=m.ribbed;a.bumpMap=m.ribbed;a.bumpScale=.0029}
 m.darkBrass=m.brass.clone();m.darkBrass.color.setHex(0xb17637)
 m.olive=m.blue.clone();m.olive.color.setHex(0x454947)
 return m
}

// Smooth section rings defining the stock, recoil pad and grooved fore-end.
// Cross-section [x, top, bottom, half-width]. Keep the shading seam underneath.
function carve(parent,mat,sections,steps,{power=.71,shift=0,fore=false}={}){
 const positions=[],indices=[],uv=[],segments=88
 const path=new T.CatmullRomCurve3(sections.map(([x,hi,lo])=>V(x,hi,lo)),false,'catmullrom',.36)
 const sizes=new T.CatmullRomCurve3(sections.map(([x,,,z])=>V(x,z,0)),false,'catmullrom',.36)
 for(let i=0;i<=steps;i++){
  const t=i/steps,{x,y:hi,z:lo}=path.getPoint(t)
  const width=sizes.getPoint(t).y
  const gap=fore&&abs(x)<1.618?.084*pow(.5+.5*cos(tau*x/.213),1.6):0
  for(let j=0;j<=segments;j++){
   const a=j*tau/segments
   const z=-(width-gap)*signed(sin(a),power)
   const y=(hi+lo)/2-((hi-lo)/2-gap)*signed(cos(a),power)
   // Saddle behind the upper edges leaves the blued tube distinct in profile.
   const saddle=fore&&cos(a)<0?.263*cl(1-(abs(z)/.47)**2):0
   positions.push(x,y-saddle,z)
   uv.push(.41+x/9.6+shift,j/segments)
   const p=i*(segments+1)+j
   if(i&&j)indices.push(p-segments-2,p-segments-1,p-1,p-segments-1,p,p-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const n=g.attributes.normal
 for(let i=0;i<=steps;i++){
  const j=i*(segments+1),v=V().fromBufferAttribute(n,j).add(V().fromBufferAttribute(n,j+segments)).normalize()
  n.setXYZ(j,...v);n.setXYZ(j+segments,...v)
 }
 g.userData.columns=segments
 const o=object(parent,g,mat);o.userData.noWrap=true
 return o
}
function cord(p,m,points,r){
 const path=new T.CatmullRomCurve3(points.map(v=>V(...v)))
 return object(p,new T.TubeGeometry(path,points.length*7,r,10),m)
}
function sling(p,m,x,y){
 cyl(p,m.blue,x,y,0,.089,.2,'y')
 cyl(p,m.steel,x,y-.12,0,.073,.288)
 cord(p,m.black,[[x,y-.12,-.1],[x-.211,y-.257,-.1],[x-.173,y-.39,-.1],[x+.173,y-.39,-.1],[x+.211,y-.257,-.1],[x,y-.12,-.1]],.035)
}
function stock(p,m){
 const butt=group(p,'Приклад')
 carve(butt,m.black,[[1.691,.524,-.921,.526],[1.895,.554,-.902,.588],
  [2.043,.531,-.879,.594],[2.114,.476,-.835,.553]],28,{power:.67})
 carve(butt,m.steel,[[2.039,.514,-.865,.586],[2.076,.511,-.863,.585]],3,{power:.67})
 const sections=[
  [2.043,.455,-.812,.521],[2.075,.495,-.857,.568],[2.231,.45,-.902,.574],
  [2.578,.277,-1.092,.55],[2.97,.018,-1.503,.523],[3.307,-.182,-2.059,.541],
  [3.454,-.287,-2.252,.566],[3.714,-.392,-2.205,.58],[4.07,-.412,-2.021,.587],
  [4.402,-.283,-1.829,.616],[4.628,-.094,-1.759,.645],[4.948,.002,-1.766,.673],
  [5.683,.009,-1.914,.718],[6.687,-.012,-2.19,.751],[7.632,-.051,-2.521,.783],
  [8.44,-.115,-2.75,.805],[8.796,-.161,-2.81,.809],[8.847,-.196,-2.802,.791]
 ]
 carve(butt,m.walnut,sections,192,{power:.67})
 const profile=new T.CatmullRomCurve3(sections.map(([x,hi,lo])=>V(x,hi,lo)),false,'catmullrom',.36)
 const size=new T.CatmullRomCurve3(sections.map(([x,,,z])=>V(x,z,0)),false,'catmullrom',.36)
 // Share the carved surface between the grip checkering and the shell holder.
 function crossSection(x){
  let a=0,b=1
  for(let h=0;h<16;h++){
   const mid=(a+b)/2
   if(profile.getPoint(mid).x<x)a=mid
   else b=mid
  }
  const {y:hi,z:lo}=profile.getPoint(a),r=size.getPoint(a).y
  const center=(hi+lo)/2,height=hi-lo
  const surface=y=>r*pow(1-pow(abs(2*(y-center)/height),2/.67),.67/2)
  return {center,height,surface}
 }
 for(const s of [-1,1]){
  const vertices=[],uv=[],index=[],border=[],cols=66,rows=22
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows
   const x=2.381+.17*sin(v*pi)+.052*v+u*(1.837-.702*v-.17*sin(v*pi))
   const {center,height,surface}=crossSection(x)
   const k=.242-.544*v+.051*cos(pi*v)+.042*sin(pi*u)*v
   const y=center+height*k
   const z=s*(surface(y)+.011)
   const n=j*(cols+1)+i
   vertices.push(x,y,z);uv.push(x/2.54,y/2.54)
   if(i&&j){
    const tri=[n-cols-2,n-1,n,n,n-cols-1,n-cols-2]
    index.push(...(s>0?tri:tri.reverse()))
   }
   if(j===0||i===cols||j===rows||i===0){
    const ord=j===0?i:i===cols?cols+j:j===rows?2*cols+rows-i:2*(cols+rows)-j
    border[ord]=V(x,y,z)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  object(butt,g,m.check).userData.noWrap=true
  object(butt,new T.TubeGeometry(new T.CatmullRomCurve3(border,true),260,.015,8,true),m.check)
 }
 insignia(butt,m,7.994,-1.31,-.805,-1,.302)
 rack(butt,m,crossSection)
 carve(butt,m.black,[[8.801,-.134,-2.815,.812],[8.872,-.137,-2.829,.829],[8.94,-.155,-2.829,.829]],14,{power:.663})
 carve(butt,m.bronze,[[8.933,-.155,-2.83,.824],[8.97,-.156,-2.83,.822]],3,{power:.66})
 const pad=carve(butt,m.rubber,[[8.967,-.149,-2.826,.819],[9.004,-.142,-2.836,.841],
  [9.295,-.139,-2.845,.855],[9.456,-.181,-2.81,.829],[9.51,-.246,-2.738,.77],
  [9.525,-.592,-2.362,.582],[9.53,-1.489,-1.49,.001]],52,{power:.67})
 pad.name='Затыльник'
 for(let i=0;i<14;i++){
  const k=i/13
  box(butt,m.black,9.525,-.49-k*1.98,0,.072,.054,1.06+.252*sin(pi*k),.023)
 }
 for(const s of [-1,1])for(let i=0;i<8;i++){
  const k=i/7
  box(butt,m.pit,9.206,-.842-k*1.301,s*(.801+.052*sin(pi*k)),.221,.082,.036,.017).rotation.z=-.242
 }
 sling(butt,m,7.843,-2.586)
}

// Separate pieces give the moving fore-end a clean silhouette in grazing light.
function front(p,m){
 const barrel=group(p,'Ствол и прицельная планка')
 const tube=(mat,y,profile)=>loft(barrel,mat,profile.map(([x,r])=>[x,y,r]))
 const b=.24,l=-.593
 tube(m.frame,b,[[-11.8,.377],[-11.76,.387],[-10.77,.387],[-10.71,.378],[-5,.383],[-3.63,.405],[-3,.449],[-2.65,.462],[-2.44,.464]])
 tube(m.pit,b,[[-9.73,.306],[-11.72,.306],[-11.81,.31]])
 cyl(barrel,new T.MeshBasicMaterial({color:0x070b10}),-9.727,b,0,.313,.018,'x')
 tube(m.steel,b,[[-11.78,.308],[-11.842,.31],[-11.858,.322],[-11.858,.37],[-11.842,.386],[-11.793,.386],[-11.788,.38]])
 ring(barrel,m.bright,-11.854,b,0,.353,.005,'x')
 ring(barrel,m.black,-11.759,b,0,.385,.009,'x')
 for(let j=0;j<3;j++)ring(barrel,m.blue,-11.625+.043*j,b,0,.385,.006,'x')
 tube(m.black,l,[[-11.095,.302],[-11.05,.358],[-10.838,.375],[-10.252,.38],[-3.124,.38],[-2.4,.393],[-2.373,.388],[-2.37,.362],[-2.387,.351],[-4.53,.351]])
 tube(m.steel,l,[[-11.09,.292],[-11.06,.376],[-11.027,.393],[-10.809,.393],[-10.779,.381]])
 cyl(barrel,m.blue,-11.069,l,0,.317,.055,'x')
 ring(barrel,m.edge,-11.093,l,0,.255,.014,'x')
 cyl(barrel,m.black,-11.094,l,0,.206,.051,'x',.231)
 for(let j=0;j<36;j++){
  const a=j*tau/36
  box(barrel,m.blue,-10.926,l+.39*cos(a),.39*sin(a),.183,.019,.035,.008).rotation.x=a
 }
 // Band, sling swivel and rolled edges of the barrel rib.
 for(const h of [b,l]){
  tube(m.blue,h,[[-10.492,.371],[-10.469,.434],[-10.445,.455],[-10.13,.455],[-10.096,.44],[-10.081,.376]])
  ring(barrel,m.steel,-10.433,h,0,.45,.008,'x')
 }
 box(barrel,m.blue,-10.297,-.165,0,.353,.302,.801,.07)
 for(const s of [-1,1])rivet(barrel,m,-10.302,-.169,.398*s,s,.099,.6)
 sling(barrel,m,-10.317,-1.099)
 plate(barrel,m.blue,[[-11.563,.702],[-11.467,.765],[-2.366,.765],[-2.375,.69]],.258,0,.013)
 for(const z of [-.085,0,.085])box(barrel,m.black,-6.947,.783,z,8.969,.018,.036,.007)
 for(let i=0;i<8;i++){
  const x=-11.392+i*1.163
  plate(barrel,m.frame,[[x,.58],[x+.043,.697],[x+.238,.697],[x+.342,.573]],.218,0,.015)
 }
 plate(barrel,m.black,[[-11.476,.778],[-11.32,.914],[-11.021,.914],[-10.733,.783]],.21,0,.015)
 cyl(barrel,m.signal,-11.157,.946,0,.062,.36,'x')
 for(const x of [-11.3,-11.026])ring(barrel,m.blue,x,.943,0,.073,.02,'x')
 cyl(barrel,m.bone,-10.976,.946,0,.044,.008,'x')
 tube(m.frame,b,[[-3.158,.44],[-3.114,.478],[-3.069,.488],[-2.45,.49]])
 for(const x of [-3.02,-2.678])ring(barrel,m.blue,x,b,0,.486,.009,'x')
 const fore=group(p,'Ребристое цевьё',-6.68)
 carve(fore,m.walnut,[[-2.101,-.489,-.653,.409],[-2.097,-.254,-.952,.458],
  [-2.037,-.102,-1.136,.536],[-1.954,-.052,-1.21,.589],[-1.812,-.035,-1.246,.654],
  [-1.66,-.021,-1.268,.68],[-1.275,-.016,-1.261,.68],[0,-.041,-1.211,.657],
  [1.32,-.022,-1.275,.699],[1.671,-.001,-1.31,.738],[1.803,.019,-1.347,.754],
  [1.947,.015,-1.349,.755],[2.028,-.028,-1.311,.729],[2.073,-.123,-1.228,.64],
  [2.089,-.303,-.981,.54],[2.09,-.568,-.588,.407]
 ],440,{power:.78,fore:true})
 for(const s of [-1,1]){
  const x=s*2.087
  cyl(fore,m.blue,x,l,0,.461,.18,'x')
  ring(fore,m.edge,x+s*.087,l,0,.432,.012,'x')
  ring(fore,m.black,x+s*.099,l,0,.395,.016,'x')
  box(fore,m.steel,3.217,-.362,.441*s,2.52,.184,.078,.024)
  box(fore,m.blue,3.217,-.332,.479*s,2.46,.029,.015,.006)
 }
 return fore
}

// The two types of cartridge have different ends. The fired one has an
// open, dark mouth and a mark on the base, visible as it tumbles.
function shell(p,m,spent=false){
 const hull=group(p,spent?'Стреляная гильза':'Патрон')
 const red=spent?m.russet:m.red
 const plastic=object(hull,new T.CylinderGeometry(.301,.301,1.058,72,1,true),red,-.137)
 plastic.rotation.z=-pi/2;plastic.userData.noWrap=true
 ring(hull,red,-.661,0,0,.286,.016,'x')
 if(spent){
  loft(hull,m.soot,[[-.267,0,.273],[-.646,0,.273],[-.675,0,.279]])
  cyl(hull,m.pit,-.27,0,0,.285,.025,'x')
 }else{
  cyl(hull,red,-.642,0,0,.281,.036,'x')
  for(let i=0;i<8;i++){
   const a=tau*i/8,f=group(hull,'Складка',-.664,0,0)
   f.rotation.x=a
   box(f,m.russet,0,.136,0,.01,.256,.018,.005).rotation.x=-.128
  }
  cyl(hull,m.russet,-.662,0,0,.052,.009,'x')
 }
 loft(hull,m.brass,[[.349,0,.292],[.358,0,.307],[.372,0,.312],[.577,0,.312],[.609,0,.305],[.619,0,.321],[.63,0,.338],[.668,0,.338],[.68,0,.327],[.68,0,.063]])
 ring(hull,m.darkBrass,.389,0,0,.308,.006,'x')
 ring(hull,m.darkBrass,.679,0,0,.282,.008,'x')
 ring(hull,m.bronze,.679,0,0,.127,.013,'x')
 cyl(hull,m.bright,.681,0,0,.11,.015,'x')
 if(spent)cyl(hull,m.pit,.689,0,0,.032,.006,'x')
 return hull
}
function rack(butt,m,crossSection){
 const rack=group(butt,'Патронташ на прикладе')
 const mid=6.745,half=1.952
 const line=x=>-1.153-.126*(x-mid)
 // Bend the whole pad to the cheek of the stock, including its lower edge.
 const pad=new T.BoxGeometry(2,2,1,80,24,1)
 const pos=pad.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=mid+half*pos.getX(i)
  const end=Math.max(0,abs(x-mid)-half+.14)
  const y=line(x)+pos.getY(i)*(.436+Math.sqrt(Math.max(0,.14**2-end**2)))
  pos.setXYZ(i,x,y,crossSection(x).surface(y)+.046+.108*pos.getZ(i))
 }
 pad.computeVertexNormals()
 object(rack,pad,m.rubber)
 for(const side of [-1,1]){
  const seam=[]
  for(let i=0;i<=24;i++){
   const x=mid+(half-.137)*(i/12-1),y=line(x)+side*.503
   seam.push([x,y,crossSection(x).surface(y)+.1])
  }
  cord(rack,m.black,seam,.013)
  for(const x of [mid-half+.124,mid+half-.124]){
   const y=line(x)+side*.433,z=crossSection(x).surface(y)+.098
   cyl(rack,m.bronze,x,y,z,.057,.032)
   cyl(rack,m.black,x,y,z+.016,.027,.009)
  }
 }
 for(let i=0;i<5;i++){
  const x=mid+(i-2)*.745,y=line(x)+.049
  const z=crossSection(x).surface(y)+.457
  const spare=shell(rack,m)
  spare.position.set(x,y,z);spare.rotation.z=pi/2
  box(rack,m.black,x,y-.102,z-.226,.692,.624,.341,.074)
  for(const [dy,h,mat] of [[-.102,.599,m.rubber],[-.396,.062,m.black],[.184,.054,m.black]]){
   const sleeve=object(rack,new T.CylinderGeometry(.349,.349,h,56,1,true),mat,x,y+dy,z)
   sleeve.userData.noWrap=true
   for(const s of [-1,1])ring(rack,mat,x,y+dy+s*h*.49,z,.33,.02,'y')
  }
  for(let k=-2;k<=2;k++)ring(rack,m.black,x,y-.102+k*.085,z,.347,.007,'y')
 }
}


// The crown rolls into the barrel at the front and sweeps down into the
// walnut wrist at the back. A hollow underside keeps the port unobstructed.
function crown(p,m){
 const stations=[
  [-2.84,.336,.718,.43],[-2.676,.365,.776,.533],[-2.511,.467,.839,.615],
  [-2.356,.592,.886,.652],[-2.147,.646,.913,.66],[-1.28,.65,.916,.663],
  [-.238,.647,.889,.662],[.418,.609,.836,.661],[1.095,.526,.8,.659],
  [1.447,.46,.772,.649],[1.72,.361,.689,.635],[1.998,.235,.539,.571],
  [2.135,.19,.477,.441],[2.31,.154,.364,.266]
 ]
 const heights=new T.CatmullRomCurve3(stations.map(([x,edge,top])=>V(x,edge,top)),false,'catmullrom',.36)
 const widths=new T.CatmullRomCurve3(stations.map(([x,,,w])=>V(x,w,0)),false,'catmullrom',.36)
 const points=[],indices=[],uv=[],rows=108,cols=48
 for(let i=0;i<=rows;i++){
  const {x,y:edge,z:top}=heights.getPoint(i/rows),r=widths.getPoint(i/rows).y
  for(let j=0;j<=cols;j++){
   const a=j*pi/cols
   const z=r*signed(cos(a),.8)
   const y=edge+(top-edge)*pow(sin(a),.84)
   points.push(x,y,z);uv.push(x/2.95,j/cols)
   if(i&&j){
    const n=i*(cols+1)+j
    indices.push(n-cols-2,n-1,n,n,n-cols-1,n-cols-2)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 const cover=object(p,g,m.frame)
 cover.userData.noWrap=true
 // Avoid a view through the top when looking up into the open window.
 box(p,m.pit,-1.192,.692,0,2.426,.095,1.154,.039)
 // Swept longitudinal ridge picking up the narrow sight rib.
 plate(p,m.blue,[[-2.783,.727],[-2.566,.911,-2.189,.925],[-1.524,.932],
  [-.736,.938,.13,.866,.553,.821],[.48,.775],[-2.441,.732]],.25,0,.013)
}

function receiver(p,m){
 const frame=group(p,'Ствольная коробка')
 const side=[[-2.494,-.617],[-2.508,-.182,-2.728,.006,-2.712,.267],
  [-2.701,.511,-2.516,.626,-2.347,.651],[-2.164,.678,-1.876,.676],
  [-.234,.676],[.384,.664,1.031,.578,1.348,.504],
  [1.672,.438,1.898,.316,1.953,.093],[2.014,-.156,1.969,-.48,1.891,-.659],
  [1.788,-.92,1.354,-.977,1.044,-.975],[.472,-.992,.224,-.881,-.029,-.916],
  [-.68,-1.017,-1.82,-1.045,-2.247,-.913],[-2.446,-.852,-2.494,-.617]]
 const port=[[-2.158,-.037],[-2.158,.469],[-2.148,.644,-1.993,.664],
  [-.231,.664],[-.046,.66,-.024,.476],[-.024,-.082],[-.038,-.243,-.222,-.243],
  [-1.922,-.243],[-2.158,-.234,-2.158,-.037]]
 // Recessed, leaf-shaped panel. Its rim belongs to the skin of the body.
 const inset=[[-2.11,.133],[-2.07,.399,-1.865,.493,-1.48,.493],
  [-.478,.487,.186,.39,.937,.173],[1.291,.07,1.323,-.057,1.088,-.147],
  [.651,-.313,.254,-.286,-.16,-.352],[-.666,-.421,-1.094,-.578,-1.65,-.505],
  [-1.966,-.462,-2.178,-.265,-2.11,.133]]
 const satin=m.frame.clone()
 satin.roughnessMap=null;satin.roughness=.405
 plate(frame,satin,side,.149,.584,.055,[inset])
 plate(frame,m.frame,side,.143,-.587,.034,[port])
 // Three tapered recesses with a shared dark bed and polished bevels.
 const flutes=[[-.955,.196,.575,.112],[-.988,-.008,1.063,-.012],[-.955,-.215,.39,-.144]]
 const openings=flutes.map(([x,y,tip,end])=>[
  [x,y-.068],[x-.102,y-.068,x-.102,y+.068,x,y+.068],
  [x+.577,y+.078,tip-.22,end+.059,tip,end],
  [tip-.361,end-.027,x+.443,y-.063,x,y-.068]
 ])
 // Extend the dark bed beyond the bevel to cover the return of the pocket
 // at grazing angles, including the join between the two inner panels.
 plate(frame,m.pit,[[-2.228,.3],[-2.16,.597,-1.517,.593],
  [-.648,.583,.262,.527,1.157,.206],[1.506,.064,1.455,-.215,1.092,-.251],
  [.477,-.424,-.138,-.407,-.709,-.553],[-1.761,-.758,-2.324,-.545,-2.228,.3]],
  .048,.561,.017)
 const bluing=m.blue.clone()
 bluing.roughnessMap=null;bluing.roughness=.373
 plate(frame,bluing,inset,.044,.596,.018,openings)
 crown(frame,m)
 // Echo the compass on the opposite face of the stock.
 cyl(frame,m.pit,-1.524,-.018,.62,.431,.027)
 ring(frame,m.steel,-1.524,-.018,.639,.392,.024)
 insignia(frame,m,-1.524,-.018,.64,1,.313)
 // Rounded shoulder at the barrel and a scalloped bolster at the wrist.
 loft(frame,m.blue,[[-2.931,.24,.477],[-2.888,.24,.524],[-2.743,.223,.558,.571],
  [-2.578,.156,.629,.609],[-2.366,.155,.656,.625]])
 ring(frame,m.steel,-2.874,.24,0,.519,.012,'x')
 plate(frame,m.blue,[[.089,.628],[1.24,.586],[1.65,.536,1.791,.396,1.895,.212],
  [1.998,-.318,1.846,-.854,1.357,-.882],[.09,-.861]],1.139,0,.083)
 box(frame,m.black,-.035,-.106,0,.177,1.487,1.04,.023)
 box(frame,m.pit,-1.235,-.161,.048,2.273,.034,1.069,.012)
 box(frame,m.black,-2.347,.26,0,.307,.85,1.137,.056)
 box(frame,m.pit,-1.308,.22,.51,2.4,.899,.086)
 for(const y of [.515,-.057]){
  box(frame,m.blue,-1.199,y,.427,2.092,.087,.121,.023)
  box(frame,m.steel,-1.199,y,.365,2.027,.023,.02,.009)
 }
 box(frame,m.black,-1.838,.23,.443,.513,.396,.063,.029)
 for(const x of [-1.988,-1.705])rivet(frame,m,x,.234,.413,-1,.067,.7)
 // A rolled lip on each side of the open loading well.
 for(const s of [-1,1]){
  box(frame,m.blue,-1.262,-.935,.492*s,2.241,.137,.199,.052)
  box(frame,m.edge,-1.26,-.973,.402*s,1.984,.029,.028,.011)
  plate(frame,m.blue,[[-2.217,-.685],[-1.517,-.84,-.426,-.595,-.029,-.579],
   [.24,-.58,.148,-.681,-.048,-.698],[-1.159,-.853,-1.963,-.917,-2.217,-.685]],.051,.645*s,.019)
  for(const [x,y,r,a] of [[-2.389,.208,.076,.68],[-2.255,-.438,.067,-.67],[.325,-.613,.102,.282],[1.561,-.493,.094,-.417],[1.423,.254,.067,-.229]])
   rivet(frame,m,x,y,.658*s,s,r,a)
  plate(frame,m.blue,[[1.524,.388],[2.003,.176,2.049,-.151,1.827,-.676],
   [1.62,-.897,1.049,-.93],[1.61,-.759,1.838,-.632,1.766,-.151],
   [1.753,.086,1.646,.256,1.524,.388]],.066,s*.645,.021)
 }
 // The ejection side keeps its moving window and a smaller fan of grooves.
 for(let i=0;i<5;i++){
  const x=.403+.153*i
  box(frame,m.blue,x,.036,-.661,.083,.583-i*.066,.048,.024).rotation.z=.418
  box(frame,m.steel,x+.035,.05,-.684,.012,.529-i*.066,.009,.004).rotation.z=.418
 }
 return frame
}

function action(p,m){
 const frame=receiver(p,m)
 // Dovetailed rear sight with a relieved central notch.
 box(frame,m.black,.985,.788,0,1.153,.125,.86,.036)
 box(frame,m.steel,.996,.848,0,1.002,.066,.709,.027)
 for(const s of [-1,1]){
  plate(frame,m.blue,[[.492,.867],[.712,1.063],[1.176,1.063],[1.313,.867]],.21,s*.272,.017)
  rivet(frame,m,.926,.973,.378*s,s,.064,-.744)
  cyl(frame,m.bone,1.239,.978,s*.27,.039,.037,'x')
 }
 // Keep the side cover inside its channel even at the end of the stroke.
 const bolt=group(frame,'Затвор')
 box(bolt,m.steel,-1.099,.213,-.472,2.196,.915,.084,.041)
 box(bolt,m.bright,-1.148,.32,-.515,2.059,.341,.021,.01)
 box(bolt,m.blue,-1.113,.143,-.521,2.031,.033,.016,.005)
 box(bolt,m.black,-1.59,-.048,-.515,.984,.15,.028,.011)
 box(bolt,m.frame,-1.667,-.043,-.533,.741,.114,.036,.012)
 cyl(bolt,m.black,-1.376,-.054,-.553,.031,.012)
 box(bolt,m.blue,-1.96,.28,-.533,.046,.621,.024,.01)
 // The concealed end of the moving cover is cropped inside the body.
 // Bind a separate material per finish so the rest of the model stays intact.
 const cut=new T.Plane(),finishes=new Map()
 bolt.traverse(o=>{
  if(!o.isMesh)return
  if(!finishes.has(o.material)){
   const mat=o.material.clone()
   mat.clippingPlanes=[cut];mat.clipShadows=true
   finishes.set(o.material,mat)
  }
  o.material=finishes.get(o.material)
 })
 bolt.userData.cut=cut
 const gate=group(frame,'Лоток')
 box(gate,m.steel,-1.259,0,0,2.047,.048,.722,.022)
 box(gate,m.blue,-1.263,-.024,0,1.734,.014,.438,.006)
 for(const s of [-1,1])box(gate,m.edge,-1.321,-.024,s*.26,1.749,.019,.042,.009)
 for(let j=0;j<4;j++)box(gate,m.steel,-.662+.068*j,-.03,0,.032,.013,.333,.005)
 box(frame,m.black,.834,-.951,0,2.144,.204,.975,.085)
 // Guard and trigger are two distinct swept silhouettes.
 const outer=[[-.153,-.998],[.016,-1.32,.031,-1.753,.388,-1.865],
  [.702,-1.963,1.31,-1.956,1.556,-1.776],[1.793,-1.565,1.824,-1.185,2.134,-1.047],
  [2.251,-.99,2.349,-.974,2.451,-.959],[2.424,-.844,2.238,-.779,2.058,-.779],
  [1.478,-.796],[1.211,-.911,.358,-.915,-.153,-.914]]
 const inner=[[.031,-1.065],[.18,-1.354,.194,-1.66,.47,-1.731],
  [.759,-1.806,1.224,-1.79,1.407,-1.666],[1.605,-1.515,1.469,-1.16,1.334,-1.05]]
 plate(frame,m.black,outer,.397,0,.036,[inner])
 for(const s of [-1,1]){
  rivet(frame,m,1.669,-1.16,.205*s,s,.107,.52)
  ring(frame,s<0?m.signal:m.bronze,1.669,-1.16,s*.229,.094,.01)
 }
 const trigger=group(frame,'Спуск',.837,-1.01)
 plate(trigger,m.steel,[[-.215,.058],[-.017,-.142,.004,-.421,-.284,-.599],
  [-.298,-.652,-.188,-.64],[-.022,-.597,.177,-.401,.144,.032]],.189,0,.022)
 return {trigger,gate,bolt}
}

function gases(root){
 const flash=group(root,'Дульная вспышка',-11.858,.24)
 const anchor=group(flash,'Свет',6.186,-.597)
 flash.scale.set(1.48,1.47,1.47)
 const burst=muzzleLight(anchor)
 const cloud=group(root,'Дым',-11.978,.24)
 const smokeOrigin=V(-11.978,.24,0)
 const map=texture(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.27,.83],[.57,.4],[.88,.036],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
 for(let i=0;i<19;i++){
  const sp=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,color:i%3===0?0xc0c6c7:0x758697,toneMapped:false}))
  cloud.add(sp)
 }
 return ({smoke:t,flash:f})=>{
  burst(f);cloud.visible=t>0&&t<1
  if(!cloud.visible)return
  // The smoke drifts away from the point of discharge independently of
  // the recoiling barrel. This also works when the timeline runs backwards.
  cloud.position.copy(smokeOrigin).sub(root.position).applyQuaternion(root.quaternion.clone().invert())
  cloud.quaternion.copy(root.quaternion).invert()
  cloud.children.forEach((o,j)=>{
   const a=j*2.39,b=j/19,spread=(.42+.63*b)*t
   o.position.set(-b*(.75+2.01*t)-t*.41,t*t*1.35+spread*sin(a),spread*cos(a))
   o.scale.setScalar(.41+1.62*t+.192*cos(a))
   o.material.opacity=.153*Math.sin(pi*pow(t,.68))*(1-b*.59)
  })
 }
}

// In the wide views the outlying ends of both paths can be on-screen.
// Soften only those ends. Keep the actual entry and exit completely opaque.
function envelope(hull){
 const parts=[]
 hull.traverse(o=>{
  if(!o.isMesh)return
  const faded=o.material.clone()
  faded.transparent=true
  parts.push([o,o.material,faded])
 })
 return a=>{
  for(const [o,original,faded] of parts){
   faded.opacity=cl(a)
   o.material=a>=1?original:faded
  }
 }
}

export function shotgun({studioFX=true}={}){
 const m=finishes(),root=new T.Group()
 root.name='Шквал П-6'
 stock(root,m)
 const fore=front(root,m)
 const {trigger,gate,bolt}=action(root,m)
 const spent=shell(root,m,true),round=shell(root,m)
 const haze=studioFX?gases(root):null
 root.traverse(o=>{
  if(o.isMesh&&o.material.map&&!o.material.transparent&&!o.userData.noWrap)wrapUV(o.geometry,2.9)
 })
 const leaving=studioFX?envelope(spent):null,arriving=studioFX?envelope(round):null
 const pivot=V(6.54,-1.02,0)
 function pose(s=sample('shot',0)){
  root.rotation.set(.095*s.tilt,-.013*s.kick,-.089*s.kick+.003*s.pump)
  root.position.copy(pivot).applyQuaternion(root.quaternion).negate().add(pivot)
  root.position.x+=.347*s.kick
  trigger.rotation.z=s.wind*.363
  fore.position.x=-6.68+1.65*s.pump
  bolt.position.x=2.216*s.slide
  const feed=insertion(s.u,s.i)
  gate.position.y=-.94+.727*feed.gate
  round.visible=s.clip==='reload'&&s.i<6&&s.u>0&&s.u<.845
  if(round.visible||(!studioFX&&s.clip==='reload')){
   round.position.set(feed.x,feed.y,feed.z)
   round.rotation.set(s.i*.76-.235,feed.ry,feed.rz,'ZYX')
   arriving?.(s.u/.115)
  }
  spent.visible=s.clip!=='reload'&&(s.slide>0||s.eject>0)&&s.eject<.975
  if(spent.visible){
   const b=ejection(s.eject)
   spent.position.set(b.x,b.y,b.z)
   spent.rotation.set(b.rx,b.ry,b.rz)
   leaving?.((.975-s.eject)/.12)
  }
  haze?.(s)
 }
 pose()
 return {root,pose,fore,bolt,trigger,gate,spent,round,materials:m}
}
