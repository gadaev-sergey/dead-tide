import * as T from 'three'
import {box,group,object,plate,ring,cyl,loft} from '../revolver/prop.js'
import {roundEdges,bow} from '../rifle/casting.js'
import {ramp} from './motion.js'

const {PI}=Math
const sides=[-1,1]
const front=-5.15,back=4.129
// YZ profile, from the left rail over the crown to the right rail.
// The two extra vertices at the window corners turn into the inside face.
const flank=[
 [-.896,.531],[-.896,.627],[-.884,.68],[-.855,.718],[-.764,.766],[-.739,.772],
 [-.704,.772],[-.663,.771],[-.614,.77],[-.574,.769],[-.46,.768],[-.338,.77],[-.231,.773],
 [-.078,.772],[.038,.769],[.105,.762],[.16,.753],[.18,.75],[.218,.742],[.264,.723],
 [.304,.697],[.407,.609],[.469,.561],[.544,.488],[.584,.424],[.624,.317],[.636,.27]
]
const outer=flank.concat(flank.slice().reverse().map(([y,z])=>[y,-z]))
const cutA=22,cutB=outer.length-1-11
const inside=outer.map(([y,z],i)=>{
 const s=Math.sign(z)
 if(i===cutA)return [.348,.479]
 if(i===cutB)return [-.338,-.56]
 if(y<=.104)return [y,.547*s]
 return [y*.722,.694*z]
})

// One continuously rolled hollow surface with two banks of recessed
// slant grooves. A complete portion of the wrap is absent at the port.
function jacket(slide,m){
 const stations=[
  [front,0,0,.029],[front+.019,0,0,.011],[front+.067,0,0,0],[-4.92,0,0,0],
  [-4.6,0,0,0],[-4.28,0,0,0]]
 function teeth(x,n,step,len){
  const cut=[[0,0],[.09,0],[.18,.006],[.336,.067],[.435,.074],[.738,.074],[.805,.069],[.94,.008],[1,0]]
  for(let j=0;j<n;j++)for(const [a,d] of cut)stations.push([x+j*step+a*len,d,1,0])
 }
 teeth(-3.87,6,.22,.151)
 stations.push([-1.89,0,0,0],[-1.05,0,0,0],[-.964,0,0,0],[-.935,0,0,0],
  [1.078,0,0,0],[1.121,0,0,0],[1.782,0,0,0],[1.934,0,0,0])
 teeth(2.327,7,.217,.146)
 stations.push([3.949,0,.36,0],[4.006,0,0,0],[4.064,0,0,.007],[4.1,0,0,.027],[back,0,0,.055])
 const g=new T.BufferGeometry(),positions=[],indices=[],uv=[]
 const n=outer.length,stride=2*n
 const quad=(a,b,c,d)=>indices.push(a,b,d,d,b,c)
 for(let row=0;row<stations.length;row++){
  const [x,depth,tilt,edge]=stations[row]
  for(const layer of [outer,inside]){
   for(let i=0;i<n;i++){
    const [y,z]=layer[i]
    const wall=layer===outer
    const face=ramp(y,-.739,-.577)*(1-ramp(y,.218,.469))
    const nose=1-ramp(x,-5.15,-3.63)
    const lean=tilt*(.239*y+.067)
    const dy=(y>.15?-.11:0)*nose*ramp(y,.15,.537)
    const sx=x+lean+(1-ramp(x,front,-4.67))*.145*ramp(-y,.1,.821)
    const radius=wall?depth*face+edge+.073*nose:0
    positions.push(sx,y+dy-(wall?edge*Math.sign(y):0),z-Math.sign(z)*radius)
    uv.push(x/2.21,(i<n/2?y:-y)/2.21)
   }
  }
  const b=row*stride,a=b-stride
  if(row){
   const opening=x===1.078
   for(let i=0;i<n-1;i++){
    if(opening&&i>=cutA&&i<cutB)continue
    quad(a+i,b+i,b+i+1,a+i+1)
    quad(a+n+i+1,b+n+i+1,b+n+i,a+n+i)
   }
   for(const i of [0,n-1,...(opening?[cutA,cutB]:[])]){
    if(i===0||i===cutB)quad(b+i,a+i,a+n+i,b+n+i)
    else quad(a+i,b+i,b+n+i,a+n+i)
   }
  }
 }
 // Separate hard surfaces on the ends and the cut edges.
 for(const x of [front,back,-.935,1.078]){
  const edge=x===front||x===back
  const p=stations.findIndex(k=>k[0]===x)*stride
  for(let i=edge?0:cutA;i<(edge?n-1:cutB);i++){
   const k=p+i
   if(x===front||x===1.078)quad(k,k+1,k+n+1,k+n)
   else quad(k+1,k,k+n,k+n+1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 roundEdges(object(slide,g,m.slide))
}
function endPlate(p,m,path,x,w,edge,holes=[]){
 const panel=plate(p,m,path,w,0,edge,holes)
 panel.rotation.y=PI/2;panel.position.x=x
 return roundEdges(panel)
}
function hole(y,r){
 return Array.from({length:72},(_,i)=>[Math.cos(2*PI*i/72)*r,y+Math.sin(2*PI*i/72)*r])
}
function sights(o,m){
 const front=group(o,'Мушка',-4.537,.572,0)
 box(front,m.navy,0,0,0,.536,.091,.397,.036)
 plate(front,m.iron,[[-.198,.011],[.194,.011],[.194,.344],[.148,.387],[-.094,.387],[-.201,.207]],.178,0,.018)
 cyl(front,m.pit,.211,.267,0,.084,.013,'x')
 cyl(front,m.orange,.222,.267,0,.065,.019,'x')
 cyl(front,m.bone,.234,.267,0,.025,.004,'x')
 group(front,'p12-front',.234,.267,0)
 for(const s of sides)box(front,m.signal,.054,.272,.091*s,.137,.036,.011,.004)
 const rear=group(o,'Целик',3.515,.644,0)
 group(rear,'p12-rear',.434,.237,0)
 box(rear,m.iron,.026,-.074,0,.736,.137,.986,.051)
 box(rear,m.navy,.025,.004,0,.811,.119,1.192,.042)
 box(rear,m.graphite,0,.061,0,.738,.095,1.156,.027)
 for(const s of sides){
  roundEdges(plate(rear,m.iron,[[-.301,.104],[-.269,.159],[-.158,.187],[-.1,.333],[-.022,.374],
    [.351,.374],[.378,.342],[.378,.066],[-.296,.066]],.36,s*.364,.024))
  for(let i=0;i<5;i++)box(rear,m.graphite,.403,.108+.053*i,s*.364,.013,.024,.299,.006)
  cyl(rear,m.pit,.414,.237,s*.321,.098,.017,'x')
  cyl(rear,m.navy,.424,.237,s*.321,.073,.014,'x')
  cyl(rear,m.green,.434,.237,s*.321,.052,.009,'x')
  cyl(rear,m.black,.127,.398,s*.373,.08,.008,'y')
  box(rear,m.steel,.127,.404,s*.373,.093,.003,.022,.001).rotation.y=-.539
 }
 cyl(rear,m.black,-.133,.118,0,.091,.021,'y')
 cyl(rear,m.steel,-.133,.134,0,.064,.022,'y')
 box(rear,m.pit,-.133,.147,0,.088,.007,.021,.002)
}

export function upper(root,m){
 const o=group(root,'Затвор')
 jacket(o,m)
 const face=[[-.521,-.804],[-.635,-.66],[-.641,.052],[-.614,.208,-.489,.309],[-.342,.441],
 [-.257,.509,-.145,.514],[.145,.514],[.257,.509,.342,.441],[.489,.309],[.614,.208,.641,.052],
 [.635,-.66],[.521,-.804],[.26,-.832],[-.26,-.832]]
 const mask=plate(o,m.slide,face,.188,0,.022,[hole(0,.46),hole(-.654,.181)])
 // Tessellate across the sweep before rolling the lower nose. The rims of
 // both bores follow the face, instead of forming a fan of flat triangles.
 bow(mask,y=>.145*ramp(-y,.1,.821),.035)
 mask.rotation.y=PI/2;mask.position.x=-5.105
 ring(o,m.iron,-5.197,0,0,.448,.019,'x')
 ring(o,m.edge,-5.21,0,0,.442,.007,'x')
 ring(o,m.black,-5.075,-.654,0,.174,.02,'x')
 // Inner breech cheek is visible both through the port and from below.
 box(o,m.navy,2.528,-.086,0,2.954,1.19,1.108,.104)
 box(o,m.graphite,2.756,-.715,0,2.617,.28,1.12,.071)
 box(o,m.iron,1.103,.04,0,.172,.84,.96,.059)
 cyl(o,m.black,1.011,.012,0,.128,.018,'x')
 cyl(o,m.pit,.999,.012,0,.053,.013,'x')
 for(const s of sides){
  box(o,m.graphite,-.55,-.862,s*.562,8.755,.097,.214,.018)
  box(o,m.iron,-.471,-.819,s*.726,8.61,.026,.015,.006)
  // Narrow wear line where the rack rides the lower frame.
  box(o,m.steel,-.455,-.802,.734*s,8.65,.011,.009,.004)
 }
 // A lowered top rib with milled transverse grooves.
 for(const [a,b] of [[-3.98,-1.035],[1.177,3.148]]){
  box(o,m.iron,(a+b)/2,.638,0,b-a,.04,.419,.018)
  for(let i=a+.078;i<b-.064;i+=.081)
   box(o,m.navy,i,.659,0,.033,.011,.365,.004)
 }
 // A shallow relief in the long flank and an inset extractor opposite it.
 const slot=[[-2.228,-.325],[-2.048,-.255,-1.933,-.245],[1.259,-.245],[1.616,-.248,1.745,-.315],
  [1.401,-.404,1.142,-.416],[-1.883,-.416],[-2.085,-.387,-2.228,-.325]]
 plate(o,m.iron,slot,.025,.768,.009)
 plate(o,m.slate,[[-2.13,-.324],[-1.866,-.269],[1.276,-.269],[1.596,-.316],[1.194,-.374],[-1.826,-.374]],.014,.784,.005)
 for(let i=0;i<3;i++)box(o,i===2?m.bronze:m.steel,-1.812+i*.131,-.321,.795,.057,.086,.011,.004).rotation.z=-.42
 const claw=[[1.139,.067],[1.244,.094],[1.959,.095],[2.116,-.036],[2.117,-.194],[1.87,-.293],[1.139,-.293]]
 plate(o,m.pit,claw,.045,-.764,.016)
 const extractor=group(o,'Выбрасыватель',1.973,-.105,-.777)
 plate(extractor,m.iron,[[-.856,.119],[-.677,.147],[.011,.147],[.102,.067],[.096,-.056],[-.173,-.13],[-.81,-.13]],.074,0,.015)
 cyl(extractor,m.black,0,0,-.045,.076,.023)
 cyl(extractor,m.steel,0,0,-.061,.049,.016)
 box(extractor,m.signal,-.752,-.001,-.049,.048,.164,.015,.006)
 // Rounded recessed backplate with striker cap.
 endPlate(o,m.graphite,[[-.533,-.856],[-.533,.139],[-.486,.376,-.263,.445],[.263,.445],[.486,.376,.533,.139],[.533,-.856]],4.023,.18,.044)
 endPlate(o,m.navy,[[-.427,-.689],[-.427,.074],[-.361,.298,-.237,.341],[.237,.341],[.361,.298,.427,.074],[.427,-.689]],4.129,.048,.017)
 for(let i=0;i<5;i++)box(o,m.iron,4.157,-.584+i*.063,0,.027,.028,.701,.012)
 cyl(o,m.black,4.164,.018,0,.236,.065,'x')
 ring(o,m.slate,4.201,.018,0,.192,.019,'x')
 cyl(o,m.iron,4.216,.018,0,.141,.064,'x',.117)
 cyl(o,m.pit,4.252,.018,0,.064,.015,'x')
 cyl(o,m.bronze,4.263,.018,0,.042,.016,'x')
 sights(o,m)
 return {slide:o,extractor}
}

export function barrel(root,m){
 const tube=group(root,'Ствол',-5.253,0,0)
 const turn=(mat,profile,y=0)=>loft(tube,mat,profile.map(([x,r])=>[x,y,r]))
 turn(m.iron,[[-.039,.291],[-.053,.318],[-.052,.388],[-.038,.403],[.005,.415],[.123,.418],[.143,.395],
  [.167,.394],[.215,.386],[3.474,.374],[3.85,.391],[4.048,.439],[4.687,.44]])
 turn(m.pit,[[3.91,.236],[.176,.252],[.01,.252],[-.024,.266],[-.039,.291]])
 turn(m.steel,[[.113,.26],[.002,.263],[-.026,.27],[-.045,.295],[-.051,.318]])
 ring(tube,m.slate,-.048,0,0,.369,.008,'x')
 cyl(tube,m.pit,3.84,0,0,.267,.015,'x')
 const hood=group(tube,'Казённая часть',5.303,0,0)
 // The block remains attached to the barrel as the slide clears it.
 box(hood,m.iron,-.175,-.054,0,2.12,.899,.964,.112)
 box(hood,m.barrel,-.027,.049,0,1.859,.953,.978,.127)
 box(hood,m.barrel,.036,.502,0,1.758,.19,.887,.077)
 box(hood,m.iron,.043,.585,.003,1.612,.039,.738,.017)
 for(let i=0;i<4;i++)box(hood,m.slate,.552+i*.071,.607,0,.027,.009,.505,.004)
 const chamfer=[[-.751,.219],[-.604,.285],[.634,.285],[.764,.227],[.53,.201],[-.567,.201]]
 plate(hood,m.tan,chamfer,.022,-.487,.008)
 box(hood,m.iron,.93,-.016,0,.054,.756,.781,.024)
 cyl(hood,m.black,.96,-.01,0,.328,.017,'x')
 cyl(hood,m.pit,.976,-.01,0,.269,.017,'x')
 // A captured guide with a recessed face below the open barrel.
 cyl(root,m.iron,-3.125,-.654,0,.135,3.933,'x')
 cyl(root,m.navy,-5.018,-.654,0,.15,.149,'x')
 ring(root,m.slate,-5.091,-.654,0,.123,.012,'x')
 cyl(root,m.black,-5.099,-.654,0,.078,.024,'x')
 cyl(root,m.pit,-5.116,-.654,0,.034,.017,'x')
 return tube
}
