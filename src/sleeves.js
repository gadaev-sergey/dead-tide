import {BufferGeometry,Color,Float32BufferAttribute,Matrix4,Mesh,Quaternion,Vector3} from 'three'
import {smooth} from './math.js'

const {sin,cos,PI}=Math,turn=2*PI
const bell=(x,w)=>Math.exp(-((x/w)**2))
const canvas=0x354649,hem=0x25363b,seal=0x1b2428,strap=0x283336,thread=0x8c8672
const steel=0x687278,bronze=0xb76c31,black=0x10171b

// Local +Y points to the hand, +Z is the back of the wrist. Cut the fabric
// in millimetres so that a longer reach never stretches the weave or dial.
function sleeve(side){
 const positions=[],colours=[],uv=[],finish=[],index=[],palette=new Map()
 function vertex(x,y,z,c,material,ao=1,u=x,v=y){
  if(!palette.has(c))palette.set(c,new Color(c))
  const {r,g,b}=palette.get(c)
  positions.push(x*.001,y*.001,z*.001)
  colours.push(r*ao,g*ao,b*ao);finish.push(material);uv.push(u/40,v/40)
 }
 function sheet(w,h,point){
  const start=positions.length/3
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   point(i/w,j/h,j)
   if(i&&j){
    const k=start+j*(w+1)+i
    index.push(k-w-2,k-w-1,k-1,k-1,k-w-1,k)
   }
  }
 }

 // The cloth is gathered where it meets the gasket. Each fold crosses
 // only part of the arm and casts a dark crease on its compressed side.
 const folds=[[94,7,9,1.3,1],[113,10,12,2,-1],[151,16,19,1,1],
  [185,13,20,2.4,-1],[230,11,26,1.3,1],[289,17,35,3.8,-1],[360,15,34,2,1]]
 const seam=d=>-side*(.46+.0011*d)
 function cloth(a,d,offset,c,shade){
  const phase=a*side+.38*side,t=smooth((d-67)/40)
  let r=47+13*t+20*smooth((d-83)/188)+10*smooth((d-270)/110)
  let ao=.54+.46*t
  for(const [at,size,slope,angle,sign] of folds){
   const q=phase+angle
   const x=(d-at-slope*(sin(q)+.24*sin(3*q)))*sign/size
   const weight=.52+.47*cos(q+angle)
   const crease=bell(x+.74,.46),lip=bell(x-.26,.83)
   r+=t*weight*size*(lip-.49*crease)
   ao*=1+t*weight*(.17*lip-.71*crease)
  }
  const gather=bell(d-93,39)
  r+=t*((1.5+gather)*sin(6*a+d*.019)+1.4*cos(4*a-d*.041)+gather*1.9*sin(13*a+.027*d))
  // Felled seam with an undercut shadow along the overlapping panel.
  const edge=a-seam(d)
  ao*=1-.56*bell(edge+.06,.051)
  r+=offset+.42*bell(edge,.09)*cos(turn*d/5.5)
  vertex(r*sin(a),-d,r*cos(a)*(.87+.033*t),c,0,shade*ao,a*67,d)
 }
 const distances=[1090,820,630,510,450,410]
 for(let d=402;d>68;d-=d>195?6:3)distances.push(d)
 distances.push(68,65)
 sheet(48,distances.length-1,(u,v,j)=>cloth(turn*(u-.5),distances[j],0,canvas,1))
 sheet(5,distances.length-1,(u,v,j)=>{
  const d=distances[j],h=sin(u*PI)
  cloth(seam(d)+u*.14-.043,d,-1+3.1*h**.45,hem,.56+.52*h)
 })
 for(let d=83;d<315;d+=5.5)sheet(1,1,(u,v)=>{
  const y=d-v*3.4
  cloth(seam(y)+.016*u,y,2.36,d<106?bronze:thread,.71)
 })

 // Elastic inner cuff, leather binding and recessed textile watch strap.
 // The closure follows the elliptical wrist and thickens at its free end.
 function band(profile,material,start=-PI,width=turn,segments=48,tuck=0){
  sheet(segments,profile.length-1,(u,v,j)=>{
   const [dist,radius,c,shade=1]=profile[j],a=start+width*u
   const r=radius-(u===0||u===1?tuck:0)
   const d=dist+1.6*sin(a+.45)+.65*cos(3*a)
   vertex(r*sin(a),-d,r*.871*cos(a),c,material,shade,50*a,d)
  })
 }
 band([[86,47,hem,.5],[69,51,hem],[59,50,seal],[26,47,hem],[15,46,hem],
  [6,47,seal],[1,46,seal],[-5,42,black],[-7,31,black,.52],[-7,.01,black,.25]],2)
 band([[30,46,black],[28,49,hem,.44],[25,50,hem],[13,50,hem],[10,49,hem],
  [8,47,black]],1)
 band([[77,48,black],[73,53,seal,.62],[70,55,seal],[67,54,seal],[65,52,black],
  [32,51,black],[30,52,seal],[27,51,seal],[24,48,black,.68]],2)
 band([[66,51,black],[64,54,strap,.64],[61,54,strap],[37,53,strap],[34,53,strap],
  [32,50,black]],0)
 const start=side<0?.45:-.64
 band([[64,51,black],[62,56,black],[60,57,hem],[38,56,hem],[36,55,seal],[34,51,black]],
  1,start,1.56,24,4)
 for(let j=0;j<14;j++){
  const a=start+.09+.102*j
  for(const d of [40,58])band([[d+.5,56+(d-38)/22+.27,thread],[d-.5,56+(d-38)/22+.27,thread]],0,a,.063,1)
 }
 for(let j=0;j<2;j++)band([[61,57.3,bronze],[39,56.35,bronze]],1,start+1.2+j*.092,.05,2)
 band([[68,50,black],[65,58,seal],[61,59,seal],[36,58,seal],[32,57,seal],[29,49,black]],
  2,start+.84,.254,9,4)
 const clock=side<0?chronometer(sheet,vertex,positions):null
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(positions,3))
 g.setAttribute('color',new Float32BufferAttribute(colours,3))
 g.setAttribute('finish',new Float32BufferAttribute(finish,1))
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 return {geometry:g,clock}
}

// A dive timer inset into the left cuff. The raised bevel, winding grip,
// luminous indices and both hands are part of the same indexed draw.
function chronometer(sheet,vertex,xyz){
 const y=-49
 function dial(profile,material,teeth=0,x=0,dy=0,n=64){
  sheet(n,profile.length-1,(u,v,j)=>{
   const [r,z,c,shade=1]=profile[j],a=turn*u
   const radius=r+teeth*cos(a*n/2)
   vertex(x+radius*sin(a),y+dy+radius*cos(a),z,c,material,shade)
  })
 }
 function bar(a,lo,hi,width,z,c,material,bevel=false){
  sheet(bevel?4:1,1,(u,v)=>{
   const x=(u-.5)*width,r=lo+v*(hi-lo)
   vertex(sin(a)*r+cos(a)*x,y+cos(a)*r-sin(a)*x,z,c,material,bevel&&u%1===0?.12:1)
  })
 }
 dial([[.01,58,0x102126],[14,58,0x122629],[22.8,58,0x071318]],2)
 dial([[22.6,58,black],[23,60,steel],[23.6,61,steel],[24.4,61,black],
  [25.1,62,strap],[29.2,62,strap],[30,61,steel],[30,58,seal]],3)
 dial([[29.6,59,seal],[30.8,58.4,steel],[31,54,strap],[29,53,black]],3,.29,0,0,128)
 dial([[27,54,black],[31,53.8,seal],[32.5,51,strap],[32.6,39,black],[24,35,black]],2)
 const crown=[[30,4,black],[33,4,steel],[33,5.4,bronze],[37,5.4,bronze],[38,4,strap],[38,.01,seal]]
 sheet(32,crown.length-1,(u,v,j)=>{
  const [x,r,c]=crown[j],a=u*turn,h=r*(1+.068*cos(16*a))
  vertex(x,y-h*sin(a),48+h*cos(a),c,3)
 })
 for(let i=0;i<60;i++){
  const a=i*turn/60
  if(i%5===0){
   bar(a,16,21.3,i%15===0?3.12:2.08,58.3,0x61b8ac,4,true)
   bar(a,25.9,28.6,1.24,62.2,i?steel:bronze,3)
  }else bar(a,19.8,21.3,.94,58.3,0x426563,4,true)
 }
 for(let i=0;i<4;i++){
  const a=i*PI/2+PI/4,x=27.35*sin(a),dy=27.35*cos(a)
  dial([[.01,62.55,black],[.7,62.55,black],[1.05,62.95,steel],[1.59,62.95,steel],[1.83,61.83,black]],3,0,x,dy,8)
 }
 dial([[.01,60.9,bronze],[1.12,60.9,bronze],[1.66,60.4,steel],[1.9,58,black]],3,0,0,0,16)
 const start=xyz.length
 bar(0,-2.5,12,2.5,59,0x91cebb,4)
 bar(0,-5,18,1.11,59.7,0xd78b43,4)
 const original=xyz.slice(start)
 return (position,time)=>{
  for(let hand=0;hand<2;hand++){
   const angle=turn*time/(hand?60:3600),s=sin(angle),c=cos(angle)
   for(let i=12*hand;i<12*hand+12;i+=3){
    const x=original[i],dy=original[i+1]-y*.001
    position.array[start+i]=x*c+dy*s
    position.array[start+i+1]=y*.001+dy*c-x*s
   }
  }
  position.clearUpdateRanges()
  position.addUpdateRange(start,original.length)
  position.needsUpdate=true
 }
}

// Cache the pair for all weapon slots. The arm rotates around its wrist
// instead of scaling a watch and cuffs between the elbow and gun.
let pair
export function sleeves(scene,body,material,slot){
 pair??=[sleeve(-1),sleeve(1)]
 const arms=pair.map(({geometry})=>{
  const arm=new Mesh(geometry,material)
  arm.scale.setScalar(slot===3?.765:1)
  scene.add(arm)
  return arm
 })
 const elbows=[new Vector3(-.256,-.37,-.048),new Vector3(.292,-.365,-.015)]
 const x=new Vector3(),y=new Vector3(),z=new Vector3(),basis=new Matrix4(),rotation=new Quaternion()
 return (wrists,time)=>{
  body.getWorldQuaternion(rotation)
  for(let i=0;i<2;i++){
   const arm=arms[i]
   arm.position.copy(wrists[i])
   y.subVectors(wrists[i],elbows[i]).normalize()
   z.set(0,.39,0).applyQuaternion(rotation)
   z.y+=.61;z.x+=i?.23:-.15
   x.crossVectors(y,z).normalize()
   z.crossVectors(x,y)
   arm.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z))
  }
  pair[0].clock(arms[0].geometry.attributes.position,time)
 }
}
