import * as T from 'three'
import {group,object,texture} from '../revolver/prop.js'

const V=(...a)=>new T.Vector3(...a)
const {PI,abs,sin,cos,pow}=Math
const signed=(a,p)=>Math.sign(a)*pow(abs(a),p)
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

// Longitudinal stations of the grip. The inner edge curves around the
// fingers and the backstrap rises into a palm swell below the narrow neck.
const sections=[
 [-.76,1.091,1.943,.382],[-.829,.916,2.284,.451],[-.952,.898,2.249,.476],
 [-1.104,.982,1.998,.461],[-1.331,1.052,1.853,.443],[-1.615,1.123,1.919,.465],
 [-1.926,1.093,2.127,.478],[-2.08,1.086,2.246,.486],
 [-2.341,1.214,2.426,.521],[-2.596,1.229,2.558,.543],
 [-2.865,1.339,2.665,.555],[-3.096,1.359,2.71,.548],
 [-3.355,1.464,2.743,.514],[-3.591,1.483,2.775,.502],
 [-3.761,1.508,2.843,.526],[-3.885,1.42,2.961,.561],
 [-3.96,1.395,2.986,.553],[-4.019,1.466,2.923,.524]
]
const curve=new T.CatmullRomCurve3(sections.map(([y,a,b])=>V(y,a,b)),false,'catmullrom',.42)
const depth=new T.CatmullRomCurve3(sections.map(([y,,,r])=>V(y,r,0)),false,'catmullrom',.42)
function station(v){
 const {x:y,y:a,z:b}=curve.getPoint(v)
 const width=depth.getPoint(v).y
 return function point(angle,relief=0){
  const u=signed(cos(angle),.793),z=signed(sin(angle),.806)
  const roll=smooth((v-.59)/.35)*.135
  return V((a+b)*.5+((b-a)*.5+relief)*u,y+u*roll,(width+relief)*z)
 }
}

function patch(p,mat,cols,rows,point,flip=false,closed=false){
 const index=[],pts=[],uv=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const n=j*(cols+1)+i,u=i/cols,v=j/rows
  const pt=point(u,v)
  pts.push(...pt)
  uv.push(pt.x/1.211,pt.y/1.211)
  if(i&&j)index.push(n-cols-2,n-cols-1,n-1,n-cols-1,n,n-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(flip?index.reverse():index);g.computeVertexNormals()
 if(closed){
  const a=g.getAttribute('normal')
  for(let j=0;j<=rows;j++){
   const k=j*(cols+1),n=V().fromBufferAttribute(a,k).add(V().fromBufferAttribute(a,k+cols)).normalize()
   a.setXYZ(k,...n);a.setXYZ(k+cols,...n)
  }
 }
 object(p,g,mat).userData.noWrap=true
}
function cord(o,mat,points,r){
 const path=new T.CatmullRomCurve3(points)
 object(o,new T.TubeGeometry(path,points.length*2,r,8),mat)
}
export function grip(p,m){
 const o=group(p,'Анатомическая рукоять')
 const pebbles=texture(512,512,(c,w,h)=>{
  let state=4312
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  c.fillStyle='#929292';c.fillRect(0,0,w,h)
  for(let i=0;i<6200;i++){
   const x=rand()*w,y=rand()*h,r=1.5+3.26*rand()
   c.fillStyle='#41414199';c.beginPath();c.arc(x,y,r,0,PI*2);c.fill()
   c.fillStyle='#e3e3e3c9';c.beginPath();c.arc(x,y-r*.28,r*.83,0,PI*2);c.fill()
  }
 },true)
 const inset=new T.MeshStandardMaterial({color:0x43484d,roughness:.71,metalness:.06,
  map:pebbles,bumpMap:pebbles,bumpScale:.0046})
 patch(o,m.poly,80,103,(u,v)=>station(v)(u*2*PI),false,true)
 for(const s of [-1,1]){
  // Insets follow the surface to the edge of the moulding. Rounded ends
  // prevent the two panels looking like flat stickers from either side.
  function pad(u,v,d){
   const t=2*u-1
   const start=.243+.098*t*t+.052*t
   const end=.886-.025*t*t+.024*t
   const angle=s*(PI*.5+t*(.704+.223*sin(PI*v))+.081-.088*v)
   return station(start+(end-start)*v)(angle,d)
  }
  patch(o,inset,44,68,(u,v)=>pad(u,v,.013),s<0)
  const edge=(f,r,mat)=>cord(o,mat,Array.from({length:46},(_,i)=>f(i/45)),r)
  for(const a of [0,1]){
   edge(v=>pad(a,v,.013),.02,m.graphite)
   edge(u=>pad(u,a,.013),.018,m.graphite)
  }
  for(const [u,v] of [[.45,.186],[.533,.846]]){
   const at=pad(u,v,.01),normal=pad(u,v,.21).sub(at).normalize()
   const boss=group(o,'Штифт',...at)
   boss.quaternion.setFromUnitVectors(V(0,0,1),normal)
   for(const [r,h,z,mat,n] of [[.093,.043,.004,m.navy,32],[.062,.026,.023,m.iron,32],[.032,.008,.036,m.pit,6]]){
    const pin=object(boss,new T.CylinderGeometry(r*.92,r,h,n),mat,0,0,z)
    pin.rotation.x=PI/2
   }
  }
 }
 for(let i=0;i<14;i++){
  const t=.357+.037*i
  cord(o,m.graphite,Array.from({length:17},(_,j)=>station(t-.008*cos(PI*j/8))((j-8)*.055,.005)),.014)
 }
 const end=station(1),mid=V(2.19,-4.019,0)
 const rim=(u,scale,dist)=>{
  const pt=end(u*2*PI).sub(mid).multiplyScalar(scale).add(mid)
  pt.y-=dist
  return pt
 }
 patch(o,m.black,80,4,(u,v)=>rim(u,1.009,.041*v),false,true)
 patch(o,m.rubber,80,14,(u,v)=>rim(u,1.02-.147*v*v,.042+.148*sin(v*1.57)),false,true)
 patch(o,m.navy,80,5,(u,v)=>rim(u,.87*(1-v),.188-.016*v),false,true)
}
