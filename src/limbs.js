import * as T from 'three'
import {mix,smooth,clamp,TAU} from './render.js'
import {handMesh} from './hands.js'

const cloth=0xffffff,strap=0x323535,reflect=0xb9b798,hem=0x494639,sole=0x181a1b
const exp=(x,r)=>Math.exp(-((x/r)**2))
const lob=(x,z,a)=>Math.max(0,x*Math.sin(a)+z*Math.cos(a))**5
const round=(x,p)=>Math.sign(x)*Math.abs(x)**p

// Signed distance down the bone, half-width, depth, lateral and sagittal
// offsets in mm. Interpolate the silhouette, not the finished rings, so
// that tendons, seams and contact folds can run across several sections.
function section(rows,d){
 let i=0
 while(i<rows.length-2&&rows[i+1][0]<d)i++
 const a=rows[i],b=rows[i+1],c=rows[Math.max(i-1,0)],e=rows[Math.min(rows.length-1,i+2)]
 const h=b[0]-a[0],t=clamp((d-a[0])/h)
 const sample=k=>mix(a[k]||0,b[k]||0,smooth(t))+h*t*(1-t)*(
  (1-t)*((b[k]||0)-(c[k]||0))/(b[0]-c[0])-t*((e[k]||0)-(a[k]||0))/(e[0]-a[0]))
 return [sample(1),sample(2),sample(3),sample(4)]
}
function loft(b,tint,sign,profile,steps,rev,shape,n=24){
 const verts=[],tri=[],colours=[]
 for(let j=0;j<=steps;j++){
  const t=j/steps,d=mix(profile[0][0],profile.at(-1)[0],t)
  const [w,r,c,f]=section(profile,d)
  for(let i=0;i<n;i++){
   const a=TAU*i/n
   const [x,y,z,shade]=shape(d,Math.sin(a),Math.cos(a),w,r,c,f,a,t)
   verts.push(sign*x*.001,y*.001,z*.001)
   colours.push(shade)
   if(!j)continue
   const k=j*n+i,l=j*n+(i+1)%n
   tri.push(k-n,k,l-n,l-n,k,l)
  }
 }
 const end=steps*n
 for(let i=1;i<n-1;i++)tri.push(0,i,i+1,end,end+i+1,end+i)
 if(sign*rev<0)tri.reverse()
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setIndex(tri);g.computeVertexNormals()
 b.add(g,tint,0,0,0)
 const p=g.attributes.paint
 for(let i=0;i<colours.length;i++){
  const c=colours[i]
  if(c) p.setXYZ(i,...c)
 }
}
const sleeve=[
 [-77,11,15,-18,-9],[-64,53,60,-13,-7],[-34,79,85,-9,-6],[5,91,93,-6,-6],
 [42,88,87,-3,0],[90,78,78,0,0],[142,67,75,1,1],[190,64,76,1,3],[234,60,67,0,1],
 [268,57,61,-2,0],[292,61,64,-1,-3],[315,60,61,0,-6],[337,56,57,0,-3],
 [368,63,64,2,2],[404,60,62,1,3],[455,53,50,0,1],[514,46,44,0,0],[548,47,44,0,0],[572,39,36,0,0]]
const pants=[
 [-35,86,87,-5,-9],[9,99,114,0,-10],[69,102,120,4,-9],[141,96,110,4,0],
 [211,89,101,2,4],[283,78,91,2,2],[341,70,78,1,0],[385,71,77,0,4],
 [414,70,75,0,8],[437,69,76,0,5],[463,63,68,1,0],[498,63,75,1,-7],
 [557,70,81,1,-14],[600,67,74,0,-14],[665,58,58,0,-9],[716,54,55,-1,-5],[753,58,59,0,-2],[785,52,48,0,0]]
const forearm=[
 [6,41,46,-2,-2],[32,50,49,1,0],[69,51,50,3,1],[101,45,46,3,0],[154,35,38,1,0],
 [207,29,30,-1,-1],[236,29,25,0,-1],[250,30,22,0,0],[261,28,20,0,0]]
const shin=[
 [2,54,58,0,2],[39,51,58,0,-1],[89,54,64,0,-9],[128,57,68,0,-15],
 [166,52,60,0,-14],[214,43,48,0,-9],[270,34,41,0,-6],[333,29,35,0,0],[356,32,31,0,0]]

// Muscle bellies taper on different sides of a limb. The patella, shin
// and elbow have bony rather than circular cross sections.
function relief(leg,d,x,z){
 const at=(y,w,a,size)=>size*exp(d-y,w)*lob(x,z,a)
 if(leg)return at(186,159,.98,9)+at(215,138,.04,8)+at(326,65,-.66,11)
   +at(209,136,-2.62,8)+at(428,40,0,12)-at(436,30,3.14,10)
   +at(565,93,-2.58,10)+at(538,88,2.52,7)+at(588,140,.13,4)
 return at(33,70,1.56,12)+at(66,63,.59,8)+at(181,94,-.17,11)+at(159,112,2.84,8)
   -at(303,26,.17,7)+at(322,24,3.11,9)+at(388,78,1.13,8)+at(393,68,-.85,5)
}
function garment(b,s,leg,torn,style,heavy,rand){
 const profile=leg?pants:sleeve,joint=leg?433:319
 const end=torn?leg?519:396:leg?757:profile.at(-1)[0]
 const path=[profile[0],[end]],seed=rand()*TAU
 const cuts=leg?[111,165,305,369,407,436,464,503,601,698,727,754]:
  [90,165,209,252,282,308,329,353,403,485,522,543]
 const darts=cuts.map((y,i)=>[y+rand()*12,rand()*TAU,8+rand()*11,11+rand()*19,(i%3-1)*.84])
 function tornEdge(a){
  return Math.sin(a*2+seed)*15+Math.sin(7*a-seed)*7+Math.sin(16*a)*4+Math.sin(26*a+seed)*3
 }
 const fit=(heavy?1.048:1)*(style===1?1.042:style===2?.948:1)
 const band=leg?664:style===3?207:122
 function shape(d,x,z,w,r,c,f,a,t){
  const inner=torn&&t>.999
  if(torn)d+=tornEdge(a)*smooth((d-end+59)/59)-(inner?6:0)
  ;[w,r,c,f]=section(profile,d)
  let fold=0
  for(const [y,k,width,depth,slant] of darts){
   if(Math.abs(y-d)>105)continue
   const along=d-y+depth*Math.sin(a+k)+x*slant*22
   const amp=(.54+.46*Math.cos(a-k))*(Math.abs(y-joint)<93?8.3:6.3)
   fold+=amp*(exp(along,width)-.8*exp(along+width*1.41,width*.79))
  }
  const ridge=.98*Math.sin(a*7+seed+d*.011)+1.2*Math.sin(a*4+seed-d*.022)
  const seam=exp(z+.08+.1*Math.sin(d*.012),.089)*Math.max(0,x)
  const bulk=relief(leg,d,x,z)*.82+fold+ridge+seam*2.7-(inner?8:0)
  const along=d-band+4*x+1.9*Math.sin(2*a+seed)
  const tape=along>0&&along<(leg?37:30)
  const binding=along>=(leg?37:30)&&along<(leg?48:41)
  const trim=torn&&t>.963
  const shade=tape?[.695,.68,.56]:binding||inner?[.125,.132,.122]:trim?[.34,.265,.194]:null
  const radius=bulk+(tape?2.3:0)
  return [c+x*(w*fit+radius),-d,f+z*(r*fit+radius),shade]
 }
 loft(b,cloth,s,path,leg?84:72,1,shape,torn?48:32)
 const marks=b.pieces.at(-1).attributes.paint
 for(let i=0;i<marks.count;i++)marks.setW(i,marks.getX(i)===1?-1:0)
 if(torn){
  for(let i=0;i<31;i++){
   const a=TAU*(i+rand())/31
   const [x,y,z]=shape(end,Math.sin(a),Math.cos(a),0,0,0,0,a,.996)
   b.beam(rand()<.74?cloth:hem,[s*x*.001,(y+8)*.001,z*.001],
    [s*(x-3)*.001,y*.001-.004-rand()*.021,(z+2)*.001],.00126,.00018,4)
  }
 }
}
function exposed(b,s,leg){
 const rows=leg?shin:forearm
 loft(b,cloth,s,rows,leg?42:36,1,(d,x,z,w,r,c,f,a,t)=>{
  const bulk=relief(leg,d+(leg?433:319),x,z)*.72
  const ridge=leg?exp(x-.14,.13)*Math.max(0,z)*exp(d-154,142)*4:
   (exp(x+.68-.23*t,.075)+exp(x-.48+.12*t,.097)+.8*exp(x-.02,.088))*smooth((t-.36)/.49)*Math.abs(z)*1.95
  const bone=leg?0:3.74*exp(d-233,13)*x*x
  const vein=exp(Math.sin(a*4-2.7*t+.61*Math.sin(14*t)),.2)*1.32*smooth(t*3)*smooth((1-t)*7)
  const radius=bulk+ridge+bone+vein
  const tone=.95-.11*vein+.025*ridge-.23*exp(d-(leg?85:67),31)
  return [c+x*(w+radius),-d,f+z*(r+radius),[tone,.13*vein,.11*bone]]
 },32)
}

// Boot last runs heel to toe, with an instep, toe spring, welt and tread.
const last=[[-78,7,21,-4,-27],[-69,42,46,-3,-9],[-43,53,58,-3,1],
 [-6,54,66,-2,8],[32,51,65,-1,7],[64,53,51,0,-6],[107,60,39,1,-18],
 [141,61,35,0,-20],[170,56,32,-5,-20],[191,41,25,-10,-20],[200,6,12,-16,-23]]
function boot(b,s,heavy){
 const ink=heavy?0x3e382e:0x40342c
 loft(b,ink,s,last,36,1,(d,x,z,w,r,c,f)=>{
  const welt=exp(z+.74,.093)*1.6
  const ridge=(d>118?2.5:0)-2.4*Math.cos(d*.28)*exp(d-92,21)
  return [c+round(x,.84)*(w+welt),f+round(z,.8)*(r+ridge),d]
 })
 loft(b,sole,s,last,26,1,(d,x,z,w,r,c)=>{
  const curve=9*smooth((d-136)/60)+6*exp(d-39,29)
  return [c+round(x,.55)*(w+4),-59+curve+round(z,.43)*12,d]
 },16)
 for(let j=0;j<10;j++){
  const d=-54+25.2*j,[w]=section(last,d)
  if(j===4)continue
  for(const k of [-1,1])b.box(sole,k*w*.00048,-.076+.008*smooth((d-136)/60),d*.001,w*.00093,.013,.017,0,.26*k)
 }
 // Gusset, crossed laces and metal eyelets lie on the arched instep.
 for(let k=0;k<5;k++){
  const p=j=>{const z=39+13*j,[,r,,f]=section(last,z);return [(f+.905*r)*.001,z*.001]}
  const [y,z]=p(k),[h,v]=p(k+1)
  for(const q of [-1,1]){
   b.ball(hem,.028*q,y,z,.005,.004,.005,0,0,0,6)
   b.beam(0x877960,[.028*q,y+.003,z],[0,(y+h)*.5+.011,(z+v)*.5],.0025,.0023,5)
   b.beam(0x877960,[0,(y+h)*.5+.011,(z+v)*.5],[-.028*q,h+.003,v],.0023,.0025,5)
  }
 }
}

export function limbs({b,put,boneAt,chest,hips,heavy,style,rand}){
 for(const s of [-1,1]){
  const arm=boneAt('arm'+s,chest,s*.212,.498,-.008)
  const elbow=boneAt('elbow'+s,arm,0,-.319,0),hand=boneAt('hand'+s,elbow,0,-.261,0)
  const torn=!heavy&&(style===2||s===1&&style===0||s===-1&&style===3)
  garment(b,s,false,torn,style,heavy,rand)
  put(arm,0,'sleeve')
  if(!torn){
   loft(b,hem,s,[[-18,47,44],[0,42,40],[6,38,35]],6,1,(d,x,z,w,r)=>[x*w,-244-d,z*r])
   b.box(strap,s*.042,-.241,0,.009,.031,.044,0,0,0,.004)
   put(elbow,0,'fixed')
  }else{
   exposed(b,s,false);put(elbow,1,'fixed')
  }
  handMesh(b,put,hand,s)
  const leg=boneAt('leg'+s,hips,s*.094,0,0)
  const calf=boneAt('calf'+s,leg,0,-.433,0),foot=boneAt('foot'+s,calf,0,-.429,0)
  const ripped=!heavy&&(style===2&&s<0||style===3&&s>0)
  garment(b,s,true,ripped,style,heavy,rand)
  put(leg,0,'trousers')
  // Bellows pocket with a sloping flap follows the outer thigh.
  for(const flap of [false,true]){
   const rows=flap?[[139,9,65,108],[172,10,68,106],[189,5,64,107]]:
    [[151,14,62,95],[206,17,65,93],[268,16,63,85],[283,9,54,83]]
   loft(b,flap?hem:0x453e30,s,rows,flap?8:18,1,(d,x,z,w,r,c)=>{
    const z1=round(z,.49),lip=flap?6*(1-z1*z1):0
    const fold=flap?0:4.7*exp(z1,.153)*exp(d-224,43)
    return [c+w*round(x,.61)-17*z1*z1-fold+(heavy?6:0),-d-lip,r*z1-9]
   },24)
  }
  for(const z of [-.046,.025])b.cyl(strap,(heavy?.117:.111)*s,-.174,z,.006,.003,0,Math.PI*.5,8)
  put(leg)
  if(ripped){exposed(b,s,true);put(calf,1,'fixed')}
  if(heavy||style===0){
   loft(b,strap,s,[[-70,41,13,0,70],[-46,64,26,0,69],[0,69,29,0,72],[45,61,23,0,63],[77,39,9,0,57]],16,1,
    (d,x,z,w,r,c,f)=>[x*w,-d,f+z*r+2.7*Math.cos(.17*d)],18)
   put(calf,0,'pad')
  }
  loft(b,0x231e1b,s,[[302,64,67,0,-4],[310,66,67,0,-4],[321,62,63,0,-4],[346,56,58],
   [375,49,51],[407,48,54],[432,53,56]],25,1,(d,x,z,w,r,c,f)=>[w*x,-d,r*z+f+2.8*Math.sin(.182*d+aPhase(x,z))])
  put(calf,0,'fixed')
  boot(b,s,heavy)
  put(foot,0,'fixed')
 }
}
const aPhase=(x,z)=>1.2*x+.7*z
