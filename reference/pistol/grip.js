import * as T from 'three'
import {group,object,texture,ring,cyl,plate} from '../revolver/prop.js'

const V=(...a)=>new T.Vector3(...a)
const {PI,abs,sin,cos}=Math
const tau=2*PI
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

// Local sections perpendicular to the magazine. Each finger relief and the
// long swell across the back contribute to the outline, even end-on.
const profile=[
 [-.28,-1.37,1.744,.747],[.11,-1.391,1.594,.754],
 [.41,-1.395,1.336,.749],[.72,-1.398,1.202,.763],
 [1.052,-1.378,1.177,.778],[1.24,-1.315,1.195,.786],
 [1.57,-1.199,1.25,.809],[1.954,-1.297,1.341,.836],
 [2.35,-1.215,1.393,.843],[2.718,-1.277,1.411,.831],
 [3.15,-1.213,1.368,.81],[3.58,-1.242,1.33,.796],
 [3.767,-1.267,1.335,.802],[3.933,-1.327,1.392,.841],
 [4.035,-1.381,1.442,.86],[4.12,-1.391,1.452,.864],
 [4.15,-1.386,1.447,.854],[4.18,-1.368,1.428,.827]
]
const spline=new T.CatmullRomCurve3(profile.map(([,a,b,z])=>V(a,b,z)),false,'catmullrom',.385)
function skin(t,d,extra=0){
 let i=0
 while(i<profile.length-2&&profile[i+1][0]<d)i++
 const f=(d-profile[i][0])/(profile[i+1][0]-profile[i][0])
 const {x:a,y:b,z}=spline.getPoint((i+f)/(profile.length-1))
 const k=3.14+.79*smooth((d-3.63)/.52)+.51*smooth((1.17-d)/.96)
 const u=cos(t),v=sin(t),r=(abs(u)**k+abs(v)**k)**(-1/k)
 const x=(a+b)*.5+((b-a)*.5+extra)*u*r
 return V(x,-d-.25*x*smooth((.775-d)/1.055),(z+extra)*v*r)
}

// A real opening all the way through, with a rolled edge at the heel.
function inner(t,d,relief){
 const x=cos(t),z=sin(t),a=.921+relief,b=.556+relief,r=.15+relief
 const h=Math.min(a/abs(x),b/abs(z))
 let scale=h
 if(abs(x)*h>a-r&&abs(z)*h>b-r){
  const proj=abs(x)*(a-r)+abs(z)*(b-r)
  scale=proj+Math.sqrt(Math.max(0,proj**2+r*r-(a-r)**2-(b-r)**2))
 }
 return V(x*scale,-d-.25*x*scale*smooth((.775-d)/1.055),z*scale)
}

function surface(p,mat,cols,rows,point,flip=false,closed=false){
 const index=[],pts=[],uv=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const n=j*(cols+1)+i,u=i/cols,v=j/rows
  const pt=point(u,v,i,j)
  pts.push(...pt)
  uv.push((pt.x+pt.z*.42)/1.53,pt.y/1.53)
  if(i&&j)index.push(n-cols-2,n-cols-1,n-1,n-cols-1,n,n-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(flip?index.reverse():index);g.computeVertexNormals()
 if(closed){
  const a=g.attributes.normal
  for(let j=0;j<=rows;j++){
   const k=j*(cols+1),n=V().fromBufferAttribute(a,k).add(V().fromBufferAttribute(a,k+cols)).normalize()
   a.setXYZ(k,...n);a.setXYZ(k+cols,...n)
  }
 }
 object(p,g,mat).userData.noWrap=true
}

function stipple(){
 // Overlapping pebble grains with worn tops. The random field wraps on all
 // four sides so that diagonal light does not reveal the texture repeat.
 const map=texture(512,512,(c,w,h)=>{
  let state=4312
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const data=c.createImageData(w,h),a=new Float32Array(w*h)
  for(let k=0;k<7100;k++){
   const x=w*rand(),y=h*rand(),r=1.98+3.99*rand(),strength=60+70*rand()
   const width=r*(.75+.48*rand())
   for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-width);i<=x+width;i++){
    const v=((x-i)/width)**2+((y-j)/r)**2
    if(v<1){
     const n=(j&511)*w+(i&511)
     a[n]=Math.max(a[n],strength*Math.sqrt(1-v))
    }
   }
  }
  for(let n=0;n<a.length;n++){
   const v=Math.floor(111+a[n]+19*rand())
   data.data.set([v,v,v,255],n*4)
  }
  c.putImageData(data,0,0)
 },true)
 return new T.MeshStandardMaterial({color:0x363c42,metalness:.08,roughness:.72,
  map,bumpMap:map,bumpScale:.0046})
}

function compass(p,m,pos,normal){
 const badge=group(p,'Роза ветров',...pos)
 badge.quaternion.setFromUnitVectors(V(0,0,1),normal)
 cyl(badge,m.graphite,0,0,.001,.318,.074)
 ring(badge,m.navy,0,0,.028,.306,.018)
 cyl(badge,m.bronze,0,0,.036,.264,.017)
 ring(badge,m.sand,0,0,.047,.259,.009)
 cyl(badge,m.navy,0,0,.046,.233,.014)
 for(let i=0;i<8;i++){
  const a=tau*i/8,r=i%2?.14:.214
  const tip=[r*cos(a),r*sin(a)]
  for(const s of [-1,1]){
   const edge=[.061*cos(a+s*PI/8),.061*sin(a+s*PI/8)]
   plate(badge,s===1?m.sand:m.brass,[[0,0],tip,edge],.007,.056,.001)
  }
 }
 cyl(badge,m.graphite,0,0,.06,.035,.01)
 cyl(badge,m.bronze,0,0,.066,.022,.005)
}

export function grip(parent,m){
 const o=group(parent,'Рукоять',2.31,-1.30,0)
 o.rotation.z=.245
 const pebble=stipple()
 const stations=profile.flatMap(([d],i)=>i?Array.from({length:5},(_,j)=>d+(profile[i-1][0]-d)*(4-j)/5):[d])
 surface(o,m.poly,96,stations.length-1,(u,v,i,j)=>skin(tau*u,stations[j]),false,true)
 const throat=[[4.18,.13],[4.168,.088],[4.142,.052],[4.089,.01],[4.042,0],[.775,0],[.24,0],[-.28,0]]
 surface(o,m.graphite,96,1,(u,v)=>skin(tau*u,4.18).lerp(inner(tau*u,...throat[0]),v),false,true)
 surface(o,m.navy,96,throat.length-1,(u,v,i,j)=>inner(tau*u,...throat[j]),false,true)
 surface(o,m.poly,96,1,(u,v)=>inner(tau*u,-.28,0).lerp(skin(tau*u,-.28),v),false,true)
 const seam=(mat,fn,r,n=48,closed=false)=>{
  const path=new T.CatmullRomCurve3(Array.from({length:n+Number(!closed)},(_,i)=>fn(i/n)),closed)
  object(o,new T.TubeGeometry(path,n,r,7,closed),mat)
 }
 seam(m.graphite,u=>skin(tau*u,3.951,.002),.014,96,true)
 for(const s of [-1,1]){
  // Round the corners before projection. The thumb relief dips at the
  // front of the side panel and flows into the curved front strap.
  function pad(u,v,r=.022){
   let a=2*u-1,b=2*v-1
   const x=a*Math.sqrt(1-.105*b**14)
   const z=b*Math.sqrt(1-.081*a**12)
   const start=.874+.326*x+.224*x*x
   const end=3.755-.056*x-.061*x*x
   const d=start+(end-start)*(z+1)/2
   const t=s*(PI/2-.025+x*(.695+.094*sin(v*PI))-.053*z)
   return skin(t,d,r)
  }
  surface(o,pebble,44,62,(u,v)=>pad(u,v),s<0)
  for(const a of [0,1]){
   seam(m.graphite,t=>pad(a,t,.017),.029)
   seam(m.graphite,t=>pad(t,a,.017),.029)
  }
  const pos=pad(.461,.386)
  const norm=pad(.462,.386).sub(pos).cross(pad(.461,.387).sub(pos)).normalize().multiplyScalar(s)
  compass(o,m,pos,norm)
 }
 // Raised transverse moulding diminishes into the sides of each scallop.
 for(const back of [false,true]){
  const mid=back?0:PI,half=back?.536:.545
  function strap(u,v,r){
   const x=2*u-1
   const start=(back?.616:1.425)+.099*x*x
   const d=start+v*(3.772-.058*x*x-start)
   return skin(mid+x*half,d,r)
  }
  surface(o,pebble,32,52,(u,v)=>strap(u,v,.013))
  for(const a of [0,1]){
   seam(m.graphite,t=>strap(a,t,.01),.019)
   seam(m.graphite,t=>strap(t,a,.01),.019)
  }
  for(let i=1;i<(back?17:13);i++){
   const k=i/(back?17:13)
   seam(m.poly,u=>strap(.069+.862*u,k+.023*sin(PI*u),.005+.012*sin(PI*u)),.021,19)
  }
 }
}
