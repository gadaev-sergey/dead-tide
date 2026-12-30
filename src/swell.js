import {MAIN,WEST,EAST,FOOTPRINT} from './layout.js'

// Fixed world coordinates are shared by the GPU water surface and the
// hull probes. Length, amplitude, bearing, phase anchor and crest skew.
const trains=[
 [83,5.46,.236,.972,0,-17,2.73,.182],
 [51,2.26,-.136,.991,1,-17,2.35,.174],
 [43,1.52,.953,.303,-17,3,2.45,.144],
 [34,1.23,.54,-.84,-1,17,5.86,.119],
 [21,.58,.625,.78,3,-17,2.39,.113],
 [15.4,.34,-.67,.75,-1,-17,2.09,.102],
 [10.8,.21,.23,.973,0,-17,3.54,.11],
 [7.6,.137,.865,.5,0,-17,2.94,.09],
 [5.1,.089,-.425,.905,0,-17,1.26,.08],
 [3.05,.049,.12,.993,0,-17,1.5,.07]
].map(([length,a,x,z,px,pz,t,skew])=>{
 const k=Math.PI*2/length,w=Math.sqrt(9.81*k)
 const kx=k*x/Math.hypot(x,z),kz=k*z/Math.hypot(x,z)
 return {a,kx,kz,w,phase:w*t-kx*px-kz*pz,skew}
})

export function elevation(x,z,t){
 let y=-3.64
 for(const {a,kx,kz,w,phase,skew} of trains){
  const u=kx*x+kz*z+phase-w*t
  y+=a*(Math.cos(u)+skew*Math.cos(2*u-.78))
 }
 return y
}
// The central strip overlaps both wings so the joints at +/-17 are
// interior everywhere except the two open ends of the strip.
export const hull=`
 const vec2 stripHalf=vec2(${(EAST.x+EAST.w).toFixed(1)},${MAIN.d.toFixed(1)});
 const vec2 wingHalf=vec2(${EAST.w.toFixed(1)},${EAST.d.toFixed(1)});
 const vec2 wingCentre=vec2(${EAST.x.toFixed(1)},${EAST.z.toFixed(1)});
 float hull(vec2 p){
   vec2 strip=abs(p)-stripHalf;
   vec2 wing=abs(vec2(abs(p.x),p.y)-wingCentre)-wingHalf;
   return min(max(strip.x,strip.y),max(wing.x,wing.y));
 }
`
export const swell=hull+`
 // Point towards the nearest rail, including inside the recessed bays.
 vec2 toHull(vec2 p){
   vec2 q=p-vec2(p.x<0.?-wingCentre.x:wingCentre.x,wingCentre.y);
   vec2 a=clamp(p,-stripHalf,stripHalf)-p;
   vec2 b=clamp(q,-wingHalf,wingHalf)-q;
   vec2 delta=dot(a,a)<dot(b,b)?a:b;
   return delta*inversesqrt(max(.00001,dot(delta,delta)));
 }
 void wave(vec2 p,float t,vec2 k,float w,float phase,float a,float skew,
           inout float y,inout vec2 slope,inout vec2 orbital,inout float compression){
   float u=dot(p,k)+phase-w*t;
   float s=sin(u),c=cos(u);
   float lift=c+skew*cos(2.*u-.78);
   y+=a*lift;
   slope-=a*k*(s+2.*skew*sin(2.*u-.78));
   float f=length(k);
   orbital+=a*.62*s*k/f;
   compression+=a*f*(c+skew*1.7*cos(2.*u-.78));
 }
 float oceanHeight(vec2 p,float t,out vec2 slope,out vec2 orbital,out float comp){
   float y=-3.64;
   slope=vec2(0.);orbital=vec2(0.);comp=0.;
   ${trains.map(({a,kx,kz,w,phase,skew})=>
    'wave(p,t,vec2('+kx+','+kz+'),'+w+','+phase+','+a+','+skew+',y,slope,orbital,comp);').join('\n   ')}
   return y;
 }
`

// Each exposed rail gives a first probe, tangent, inward normal and span.
// Rows 0..5 are the north/south pairs used by salvage deliveries.
export const edges=[
 ...FOOTPRINT.flatMap(({x,z,w,d})=>[[x-w,z-d,1,0,0,1,2*w],[x-w,z+d,1,0,0,-1,2*w]]),
 ...[WEST,EAST].map(({x,z,w,d})=>[x+Math.sign(x)*w,z-d,0,1,-Math.sign(x),0,2*d]),
 ...[WEST,EAST].flatMap(({x,z,w,d})=>{
  const nx=Math.sign(x),side=x-nx*w
  return [[side,z-d,0,1,nx,0,d-z-MAIN.d],[side,MAIN.d,0,1,nx,0,z+d-MAIN.d]]
 })
]
export const columns=1+Math.max(...edges.map(e=>e[6]))
// Metres and seconds, shared by the GPU wash and the advancing hit front.
export const runup={lag:.19,margin:.03,base:.68,range:5.33,duration:.98}
const clamp=v=>Math.max(0,Math.min(1,v))
function crossing(x,z,t,prev,y){
 const at=t-(y+.74)/(y-prev)/24
 const rise=(y-prev)*24
 const depth=Math.max(elevation(x,z,at+.55),elevation(x,z,at+1.09))
 return {at,rise,power:clamp(.14+.072*rise+.068*depth)}
}
// Look ahead only at the two stations next to the player. A warning at
// the rail needs to arrive before the first jets rise above the beam.
export function upcoming(x,z,time,last){
 const tick=Math.floor(time*24+.00001)
 let prev=elevation(x,z,tick/24)
 for(let i=1;i<=12;i++){
  const t=(tick+i)/24
  const y=elevation(x,z,t)
  if(y>=-.74&&prev<-.74&&t-last>2.5)return crossing(x,z,t,prev,y)
  prev=y
 }
 return null
}
export function probes(obstacles=[]){
 const stations=[],samples=new Float32Array(columns*edges.length*4)
 for(let row=0;row<edges.length;row++){
  const [x0,z0,tx,tz,nx,nz,span]=edges[row]
  for(let i=0;i<=span;i++){
   const x=x0+tx*i,z=z0+tz*i,j=(columns*row+i)*4
   // The foam can pass through the rails but stops at a solid bulkhead.
   let reach=6.6
   for(const box of obstacles){
    if(box.rail||box.base>.3)continue
    if(Math.abs(x-box.x)>box.w+.12&&nx===0||Math.abs(z-box.z)>box.d+.12&&nz===0)continue
    const to=(box.x-x)*nx+(box.z-z)*nz,r=Math.abs(nx)*box.w+Math.abs(nz)*box.d
    if(to+r>0)reach=Math.min(reach,Math.max(0,to-r))
   }
   stations.push({x,z,nx,nz,j,reach})
  }
 }
 let last,heard,peak,deadline,bx,bz,prior
 function reset(){
  last=-161;heard=-1;prior=peak=0;deadline=Infinity;samples.fill(0)
  for(const s of stations){
   samples[s.j]=-30;samples[s.j+2]=s.reach
   s.prev=elevation(s.x-s.nx*.42,s.z-s.nz*.42,last/24)
  }
 }
 reset()
 function advance(time,eye,onImpact){
  // Sample the rise through the lower beam at fixed intervals even on
  // a slow frame. Interpolate the crossing for smooth travel along a rail.
  const target=Math.floor(time*24+.00001)
  if(target===last)return false
  while(last<target){
   const t=++last/24
   for(const s of stations){
    const {x,z,nx,nz,j}=s,px=x-nx*.42,pz=z-nz*.42
    const y=elevation(px,pz,t)
    if(y>=-.74&&s.prev<-.74&&t-samples[j]>2.5){
     const {at,rise,power}=crossing(px,pz,t,s.prev,y)
     samples[j]=at;samples[j+1]=power;samples[j+3]=rise
     if(t>=0&&onImpact){
      const gain=power/(1+.0068*((x-eye.x)**2+(z-eye.z)**2))
      // Aggregate a short line of impacts. The loudest section can
      // be much closer to the listener than the first one to break.
      if(gain>.12&&gain>peak&&(t>heard||gain>Math.max(.4,prior*1.53))){
       if(!peak)deadline=t+.27
       peak=gain;bx=x;bz=z
      }
     }
    }
    s.prev=y
   }
   if(t>=deadline){
    if(onImpact)onImpact(bx,bz,peak)
    prior=peak;heard=t+(peak<.25?.59:1.04)
    peak=0;deadline=Infinity
   }
  }
  return true
 }
 return {stations,samples,reset,advance}
}
