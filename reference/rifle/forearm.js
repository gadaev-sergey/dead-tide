import * as T from 'three'
import {group,object,box,cyl,ring,plate} from '../revolver/prop.js'

const {sin,cos,PI:pi,abs}=Math
const tau=2*pi
const blend=(a,b,u)=>a+(b-a)*u
function ramp(a,b,x){
 const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return u*u*(3-2*u)
}

// Work in the sleeve's unrolled surface coordinates. The lip of every slot
// turns all the way through to the inner wall. No cutouts in the texture.
function skin(parent,material,point){
 const positions=[],uv=[],triangles=[],indices=new Map()
 function vertex(x,a,r){
  const key=Math.round(x*1e5)+','+Math.round(a*1e5)+','+Math.round(r*1e5)
  if(indices.has(key))return indices.get(key)
  const id=positions.length/3
  positions.push(...point(x,a,r));uv.push(x/2.98,a/tau)
  indices.set(key,id)
  return id
 }
 function strip(A,B,reverse=false){
  if(reverse)[A,B]=[B,A]
  for(let i=1;i<A.length;i++){
   triangles.push(A[i-1],B[i-1],A[i],A[i],B[i-1],B[i])
  }
 }
 function sweep(profile,segments=96,from=-pi/8,to=15*pi/8){
  let last
  for(const [x,r] of profile){
   const row=Array.from({length:segments+1},(_,i)=>vertex(x,blend(from,to,i/segments),r))
   if(last)strip(last,row)
   last=row
  }
 }
 function slot(x0,x1,a0,a1,w,h,depth,radius,bevel,segments=12){
  const a=(a0+a1)*.5,x=(x0+x1)*.5,straight=(w-h)*.5
  function loop(extra,z,border=false){
   const loop=[],r=h*.5+extra
   for(let j=0;j<4;j++)for(let i=0;i<segments;i++){
    const u=i/segments
    if(border){
     const tx=[u,1,1-u,0][j],ty=[0,u,1,1-u][j]
     loop.push(vertex(blend(x0,x1,tx),blend(a0,a1,ty),z))
    }else{
     const phi=pi*(u+(j===1?-.5:.5))
     const dx=[straight*(2*u-1),straight+r*cos(phi),straight*(1-2*u),-straight+r*cos(phi)][j]
     const dy=[-r,r*sin(phi),r,r*sin(phi)][j]
     loop.push(vertex(x+dx,a+dy/radius,z))
    }
   }
   loop.push(loop[0]);return loop
  }
  const rings=[loop(0,0,true),loop(bevel,0),loop(.31*bevel,-.29*bevel),loop(0,-bevel),
   loop(0,bevel-depth),loop(bevel,-depth),loop(0,-depth,true)]
  for(let i=1;i<rings.length;i++)strip(rings[i],rings[i-1])
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(triangles);g.computeVertexNormals()
  const n=g.attributes.normal
  // Weld the shading across the UV seam while retaining the two UV values.
  const lo=Math.round(-pi/8*1e5),hi=Math.round(15*pi/8*1e5),v=new T.Vector3(),w=new T.Vector3()
  for(const [key,i] of indices){
   if(!key.includes(','+lo+','))continue
   const j=indices.get(key.replace(','+lo+',',','+hi+','))
   if(j===undefined)continue
   v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,j)).normalize()
   n.setXYZ(i,...v);n.setXYZ(j,...v)
  }
  object(parent,g,material).userData.noWrap=true
 }
 return {sweep,slot,finish}
}

// A continuous, subtly flattened oval. The crown rises into the receiver
// while the leading lip sweeps back below the barrel.
function contour(x,a,r){
 const v=sin(a),u=cos(a),neck=ramp(-8.14,-6.87,x),shoulder=ramp(-4.53,-3.04,x)
 const n=2.24+.33*neck+.57*shoulder
 const scale=(abs(u)**n+abs(v)**n)**(-1/n)
 const top=.479+.066*neck+.068*shoulder
 const bottom=.436+.173*neck-.039*shoulder
 const width=.471+.068*neck+.089*shoulder
 const shift=(.058-.129*v)*(1-ramp(-8.128,-7.41,x))
 return [x+shift,(top-bottom)*.5+((top+bottom)*.5+r)*v*scale,(width+r)*u*scale]
}
function casing(p,m,screw,socket){
 const shell=skin(p,m.sand,contour),front=-7.409,rear=-3.518
 const thick=.085
 // Collar, open mouth and the transition to the first row of slots.
 shell.sweep([[front,-thick],[-7.71,-thick],[-8.026,-thick],[-8.078,-.061],
  [-8.079,-.036],[-8.056,-.011],[-8.009,0],[-7.933,0],[-7.813,0],[-7.719,0],[-7.564,0],[front,0]])
 for(let j=0;j<8;j++){
  const a=(j-.5)*pi/4,b=a+pi/4,upper=j===1||j===3
  if(j===0||j===4||upper){
   for(let i=0;i<6;i++){
    const x0=blend(front,rear,i/6),x1=blend(front,rear,(i+1)/6)
    shell.slot(x0,x1,a,b,upper?.407:.52,upper?.114:.201,thick,.55,.019)
   }
  }else{
   const rows=Array.from({length:73},(_,i)=>[blend(front,rear,i/72),0])
   shell.sweep(rows,12,a,b)
   shell.sweep(rows.reverse().map(([x])=>[x,-thick]),12,a,b)
  }
 }
 shell.sweep([[rear,0],[-3.344,0],[-3.137,0],[-3.011,0],[-2.982,-.013],[-2.976,-thick],[rear,-thick]])
 shell.finish()
 const bands=skin(p,m.graphite,contour)
 bands.sweep([[-8.137,-.074],[-8.149,-.041],[-8.139,-.006],[-8.117,.009],[-8.087,.009],[-8.062,-.023],[-8.057,-.083],[-8.137,-.074]])
 bands.sweep([[-3.201,-.047],[-3.2,.004],[-3.184,.02],[-3.064,.023],[-2.985,.037],[-2.933,.031],[-2.906,-.013],[-2.902,-.157],[-3.2,-.174],[-3.201,-.047]])
 bands.finish()
 const seam=skin(p,m.iron,contour)
 seam.sweep([[-3.128,.01],[-3.125,.027],[-3.103,.028],[-3.093,.01]])
 seam.finish()
 for(const s of [-1,1]){
  const [x,y,z]=contour(-7.74,0,0)
  cyl(p,m.clay,x,y,z*s,.243,.069)
  socket(p,m,x,y,(z+.04)*s,s)
  screw(p,m,-3.364,.002,.633*s,s,.092)
 }
}

function grip(p,m){
 // Fold the textured pad around the lower arc. Shallow curved grooves
 // fan out from the heel and recede at the two polished side beads.
 const pad=skin(p,m.poly,(x,a,r)=>{
  const t=(x+7.437)/3.963,b=a-1.5*pi,lateral=abs(b)
  const span=ramp(0,.18,t)*ramp(1,.855,t)
  const ang=1.5*pi+b*(.635+.365*span)
  const wrap=ramp(1.13,.97,lateral),base=ramp(0,.07,t)*ramp(1,.95,t)
  const curl=.206*Math.exp(-((t-.074)**2)/.0027)+.096*Math.exp(-((t-.908)**2)/.004)
  const u=t*14+.436*b*b
  const channel=(.5+.5*cos(tau*u))**2.5
  const rise=.048+wrap*base*(.093+curl+.033*sin(t*pi)-.051*channel*span)
   -.076*ramp(1.13,1.235,lateral)
  return contour(x,ang,r+rise)
 })
 const front=-7.437,rear=-3.474
 const path=[[front,-.086],[front,-.042],[front+.016,-.009]]
 for(let i=0;i<=216;i++)path.push([blend(front+.032,rear-.032,i/216),0])
 path.push([rear-.014,-.009],[rear,-.039],[rear,-.078])
 // The outside arcs share the same vertices as the main patch.
 pad.sweep(path,38,1.5*pi-1.13,1.5*pi+1.13)
 pad.sweep(path,4,1.5*pi-1.235,1.5*pi-1.13)
 pad.sweep(path,4,1.5*pi+1.13,1.5*pi+1.235)
 pad.finish()
}

function muzzle(p,m,tube){
 tube(p,m.navy,[[-9.36,.194],[-8.26,.205],[-8.18,.242],[-7.87,.242],[-7.76,.227],[-4,.258],[-3.2,.344],[-2.8,.356]])
 for(const x of [-8.98,-8.92,-8.86,-8.39,-8.32])ring(p,m.iron,x,0,0,.207,.009,'x')
 cyl(p,m.graphite,-5.356,.316,0,.079,5.309,'x')
 for(const x of [-7.93,-3.18]){
  tube(p,m.iron,[[x-.118,.222],[x-.083,.288],[x+.09,.288],[x+.116,.228]])
  box(p,m.navy,x,.251,0,.179,.269,.277,.052)
 }
 tube(p,m.graphite,[[-10.50,.223],[-10.489,.278],[-10.455,.306],[-10.421,.312],[-10.329,.312],
  [-10.306,.299],[-10.275,.297],[-10.275,.21],[-9.61,.21],[-9.61,.301],[-9.58,.315],[-9.39,.315],
  [-9.36,.268],[-9.25,.268],[-9.223,.299],[-9.127,.299],[-9.1,.207]])
 tube(p,m.pit,[[-9.376,.174],[-10.475,.174],[-10.5,.195]])
 tube(p,m.iron,[[-10.5,.192],[-10.506,.218],[-10.5,.238]])
 cyl(p,new T.MeshBasicMaterial({color:0x030507}),-9.4,0,0,.184,.01,'x')
 ring(p,m.steel,-10.475,0,0,.288,.007,'x')
 ring(p,m.steel,-9.438,0,0,.314,.01,'x')
 const shroud=skin(p,m.graphite,(x,a,r)=>[x,(.3+r)*sin(a),(.3+r)*cos(a)])
 for(let j=0;j<8;j++)shroud.slot(-10.278,-9.609,(j-.5)*pi/4,(j+.5)*pi/4,.526,.104,.067,.3,.012)
 shroud.finish()
 for(let j=0;j<20;j++){
  const a=j*tau/20
  box(p,m.black,-9.172,.296*cos(a),.296*sin(a),.091,.028,.052,.007).rotation.x=a
 }
}
function rail(p,m){
 // A low spine splits the two short toothed sections, keeping the optic
 // in its original seat without a full-length, sawtooth silhouette.
 plate(p,m.graphite,[[-8.053,.404],[-7.984,.598,-7.802,.691],[-7.302,.691],
  [-7.169,.69,-7.125,.548,-6.957,.529],[-6.825,.403]],.475,0,.038)
 plate(p,m.navy,[[-3.98,.479],[-3.874,.562,-3.66,.714,-3.543,.714],[2.033,.714],
  [2.209,.679,2.214,.532],[2.091,.504]],.506,0,.032)
 for(const x of [-7.793,-7.537,-7.281,...Array.from({length:22},(_,j)=>-3.363+j*.256)]){
  const rib=[[-.232,.721],[-.366,.804],[-.333,.877],[.333,.877],[.366,.804],[.232,.721]]
  const tooth=plate(p,m.navy,rib,.143,0,.017)
  tooth.rotation.y=-pi/2;tooth.position.x=x
 }
 const spine=skin(p,m.tan,(x,a,r)=>contour(x,a,r-.047*ramp(.266,.36,abs(a-pi/2))))
 spine.sweep([[-7.31,-.012],[-7.227,.019],[-7.115,.034],[-6.772,.034],[-5.37,.034],
  [-4.47,.034],[-4.034,.034],[-3.876,.034],[-3.66,.021],[-3.554,-.019]],18,1.21,pi-1.21)
 spine.finish()
}
export function forearm(root,m,{screw,socket,tube}){
 const p=group(root,'Цевьё')
 muzzle(p,m,tube)
 casing(p,m,screw,socket)
 grip(p,m)
 rail(p,m)
}
