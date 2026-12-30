import * as T from 'three'
import {group,box,cyl,plate} from '../revolver/prop.js'
import {canvasTape,mesh} from '../melee/surface.js'
import {enamel,hickory} from './finish.js'
import {clamp,smooth,mix} from '../../src/math.js'

const {PI,sin,cos,abs}=Math
export const METRES=.05,GRIP=3.8

// Height, profile of toe and heel, half thickness, curvature of the grind.
// The cheek flattens at the eye and turns into a four-sided pick at the poll.
const sections=[
 [-3.55,-7.55,-4.13,.009,.275],[-3.526,-7.55,-4.13,.024,.274],
 [-3.45,-7.53,-4.16,.058,.259],[-3.426,-7.52,-4.172,.063,.252],
 [-2.95,-7.365,-4.418,.176,.173],[-2.91,-7.35,-4.442,.184,.167],
 [-2.82,-7.32,-4.497,.193,.153],[-2.54,-7.234,-4.681,.224,.117],
 [-2.04,-7.125,-4.937,.279,.068],[-1.59,-7.05,-5.117,.337,.027],
 [-1.25,-7.006,-5.195,.394,0],[-1.02,-6.99,-5.212,.435,0],
 [-.79,-6.985,-5.207,.472,0],[-.65,-6.985,-5.19,.486,0],
 [-.48,-6.985,-5.18,.494,0],[.44,-6.985,-5.18,.494,0],
 [.626,-6.981,-5.18,.486,0],[.71,-6.966,-5.183,.475,0],
 [.786,-6.913,-5.215,.457,0],[.939,-6.708,-5.359,.418,0],
 [1.145,-6.52,-5.485,.36,0],[1.381,-6.391,-5.594,.311,0],
 [1.708,-6.277,-5.702,.25,0],[2.12,-6.144,-5.828,.18,0],
 [2.28,-6.094,-5.864,.152,0],[2.81,-5.955,-5.894,.049,0],
 [2.942,-5.907,-5.884,.013,0]
]
function head(root,fps){
 const {pt,bridge,finish}=mesh(root,'Полотно, проушина и клюв',enamel(fps))
 const half=[0,.002,.009,.022,.042,.065,.09,.13,.18,.245,.31,.375,.435,.48,.5]
 const across=half.concat(half.slice(0,-1).reverse().map(u=>1-u))
 let prev
 for(const [y,left,right,r,curve] of sections){
  const pair=[]
  for(const s of [1,-1]){
   const row=across.map((u,i)=>{
    const d=Math.min(u,1-u),t=smooth((y-.71)/.99)
    const edge=Math.min(i,across.length-1-i)
    const land=[0,.45,.72,.865,.946,.981,.997][edge]??1
    const z=r*mix(land,Math.min(1,d*2.15)**.86,t)
    // Give the narrow sides UV space in proportion to their depth.
    const strip=[0,.031,.053,.069,.084,.099,.113,.14][edge]??d
    const tex=mix(d,strip,clamp(2*r))
    return pt(mix(left,right,u),y+curve*(u*2-1)**2,s*z,(u<.5)===(s>0)?tex:1-tex,(3-y)/6.7)
   })
   pair.push(row)
   if(prev)bridge(prev[pair.length-1],row,s<0)
  }
  if(!prev)bridge(pair[1],pair[0])
  prev=pair
 }
 bridge(prev[0],prev[1])
 finish()
}

// Oval cross-sections along the grain. Separate rings let the grip follow
// the palm swell, the bent foot and the shoulder under the overstrike guard.
function haft(parent,name,mat,rows,fps,colour){
 const n=fps?20:44,{pt,bridge,finish}=mesh(parent,name,mat)
 let prev
 for(const [x,cy,ry,rz,shade=1] of rows){
  const row=[]
  if(!ry&&!rz){
   const pole=pt(x,cy,0,(x+7.13)/15,.5,colour,shade)
   for(let i=0;i<=n;i++)row.push(pole)
  }else for(let i=0;i<=n;i++){
   const a=2*PI*i/n
   row.push(pt(x,cy+ry*cos(a),rz*sin(a),colour?x*.72:(x+7.13)/15,i/n,colour,shade))
  }
  if(prev)bridge(prev,row)
  prev=row
 }
 finish()
}

function badge(parent,iron,gold,light){
 const shield=[[0,-.55],[-.41,-.321,-.435,-.07],[-.46,.337],[-.26,.345,0,.487],
  [.26,.345,.46,.337],[.435,-.07],[.41,-.321,0,-.55]]
 const fire=[[-.056,-.311],[-.239,-.239,-.28,-.112,-.174,.081],[-.175,.017,-.136,-.014,-.122,-.02],
  [-.16,.14,.031,.196,-.03,.319],[.162,.223,.171,.101,.134,-.036],
  [.197,-.002,.202,.04,.203,.074],[.307,-.19,.128,-.295,.061,-.315],
  [.152,-.169,.048,-.124,.016,-.037],[.012,-.149,-.111,-.165,-.056,-.311]]
 plate(parent,iron,shield,.054,0,.022)
 plate(parent,gold,shield,.033,.026,.012).scale.set(.957,.957,1)
 plate(parent,iron,shield,.027,.046,.009).scale.set(.82,.83,1)
 plate(parent,light,fire,.031,.066,.006)
}

function furniture(root,fps){
 const material=(name,color,metalness,roughness)=>new T.MeshStandardMaterial({name,color,metalness,roughness})
 const iron=material('Воронёная сталь',0x303739,.75,.38)
 const gold=material('Латунная окантовка',0xc58a41,.78,.32)
 const light=material('Полированная латунь',0xffcf78,.67,.29)
 const nickel=material('Стальные заклёпки',0xa5abb0,.87,.34)
 const black=material('Тёмная резина',0x181b1c,.12,.67)
 const amber=material('Сигнальная полоса',0xf3b732,.18,.38)
 const band=(m,x,y,r,w,d)=>{
  const e=Math.min(d*.25,.028)
  haft(root,m.name,m,[[x,y,r-.035,w-.035],[x+e,y,r,w],[x+d-e,y,r,w],[x+d,y,r-.035,w-.035]],fps)
 }
 // End grain and a steel wedge driven across the eye.
 band(iron,-7.062,0,.507,.342,.109)
 band(gold,-7.067,0,.447,.295,.061)
 box(root,nickel,-7.115,0,0,.045,.704,.058,.013).rotation.x=.12
 for(const s of [-1,1]){
  const side=group(root,'Щит с пламенем',-6.089,-.074,.503*s)
  if(s<0)side.rotation.y=PI
  badge(side,iron,gold,light)
  const guard=group(root,'Стальная защита топорища',0,0,.303*s)
  if(s<0)guard.rotation.x=PI
  plate(guard,iron,[[-5.34,.344],[-4.83,.344],[-4.62,.322,-4.46,.249],[-3.126,.177],
   [-2.88,0],[-3.126,-.177],[-4.46,-.249],[-4.62,-.322,-4.83,-.344],[-5.34,-.344]],.168,0,.029)
  plate(guard,gold,[[-4.726,.064],[-4.483,.112],[-3.574,.065],[-3.43,0],
   [-3.574,-.065],[-4.483,-.112],[-4.726,-.064]],.028,.084,.008)
  for(const [x,r] of [[-4.977,.137],[-3.205,.09]]){
   cyl(guard,black,x,0,.083,r*1.21,.029,'z',r*1.21,24)
   cyl(guard,gold,x,0,.105,r,.043,'z',r*.825,24)
   cyl(guard,nickel,x,0,.129,r*.57,.013,'z',r*.54,12)
   box(guard,iron,x,0,.137,r*.704,.022,.006,0).rotation.z=.68
  }
 }
 band(iron,-5.265,0,.514,.398,.487)
 band(gold,-4.883,0,.521,.377,.095)
 band(black,-2.86,-.036,.417,.311,.117)
 band(amber,-2.76,-.036,.406,.308,.187)
 band(amber,-2.489,-.036,.392,.3,.071)
 band(iron,2.24,0,.395,.346,.305)
 band(gold,2.276,0,.403,.36,.069)
 band(amber,2.395,0,.402,.36,.131)
 const rows=[[2.48,0,.353,.296],[2.531,0,.418,.376],[2.62,0,.425,.383],[2.75,0,.38,.35]]
 for(let i=0;i<15;i++){
  const x=2.832+i*.277,t=clamp((x-5.3)/1.52)
  const r=.374+.021*cos(x*2.78)+.054*t*t,w=.34+.014*cos(x*2.32)+.03*t
  for(const [offset,m,sh] of [[-.048,1,1],[-.018,.967,.72],[0,.96,.53],[.022,.968,.72],[.05,1,1]]){
   rows.push([x+offset,-.13*t*t,r*m,w*m,sh])
  }
 }
 rows.push([6.87,-.135,.478,.39],[7.09,-.19,.536,.415],[7.21,-.205,.552,.42],[7.25,-.21,.49,.39])
 haft(root,'Рифлёная рукоять',canvasTape(),rows,fps,0x353a3a)
 band(amber,7.19,-.205,.557,.431,.11)
 haft(root,'Тыльник',iron,[[7.28,-.205,.53,.398],[7.32,-.206,.572,.431],
  [7.54,-.208,.585,.436],[7.623,-.21,.552,.395],[7.651,-.21,.485,.32],[7.654,-.21,0,0]],fps)
 for(const s of [-1,1]){
  cyl(root,gold,7.446,-.21,s*.427,.123,.039,'z',.123,32)
  cyl(root,black,7.446,-.21,s*.45,.081,.017,'z',.081,32)
 }
}

export function axe({fps=false}={}){
 const root=new T.Group()
 root.name='Пожарный топор Т-07'
 head(root,fps)
 haft(root,'Топорище из гикори',hickory(fps),[
  [-7.103,0,0,0],[-7.101,0,.377,.235],[-7.077,0,.405,.261],[-6.94,0,.442,.279],
  [-5.2,0,.466,.336],[-4.73,0,.464,.35],[-4.32,-.01,.428,.323],
  [-3.74,-.023,.417,.306],[-3.13,-.033,.403,.299],[-2.72,-.036,.385,.288],
  [-2.22,-.035,.365,.282],[-1.46,-.016,.356,.277],[-.69,.013,.342,.27],
  [.22,.041,.332,.267],[.94,.04,.332,.271],[1.57,.026,.34,.28],[2.3,0,.353,.288],
  [2.65,0,.35,.29],[2.798,0,0,0]],fps)
 furniture(root,fps)
 return {root}
}
