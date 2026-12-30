import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,Euler} from 'three'
import {capsule,bounds,nearby,overlap,hit} from './contact.js'
import {V,TAU,smooth,clamp,mix} from './render.js'

// Positions on the metacarpal arch, proximal/middle/distal lengths,
// half-width and natural spread. The palmar side is +Z, distances in mm.
const digits=[
 [25,85,40,23,19,9.3,.095],
 [5,91,44,26,20,9.6,.019],
 [-15,89,41,25,19,9.05,-.046],
 [-33,81,33,19,17,7.86,-.175],
 [22,28,35,29,23,12.35,.9]
]
const first=s=>s<0?16:31
const bell=(v,w)=>Math.exp(-((v/w)**2))
const mm=(x,y,z)=>[x*.001,y*.001,z*.001]
const at=(s,d,j)=>first(s)+3*d+j
const pivot=digits.map(([x,y,a,b])=>[y,y+a,y+a+b])

// A palm and five articulating digits. Two neighbouring joint transforms
// are blended across each crease. Nails follow the last phalanx rigidly.
export function handMesh(b,put,hand,s){
 const wrist=s<0?6:12
 const pos=[],tri=[],attr=[],skin=[]
 function vertex(x,y,z,shade,blood,crease,i=-1,nail=false){
  let a=wrist,c=wrist,t=0
  if(i>=0){
   const stops=pivot[i]
   const j=y<stops[1]-10?0:y<stops[2]-8?1:2
   a=j===0?wrist:at(s,i,j-1);c=at(s,i,j)
   t=smooth(.5+(y-stops[j])/(j===0?25:j===1?20:16))
   if(nail)a=c=at(s,i,2)
  }
  pos.push(...mm(x*s,-y,z));attr.push(shade,blood,crease,0)
  skin.push(a,1,c,t)
 }
 function surface(n,rows,point,open=false){
  const count=open?n+1:n
  const base=pos.length/3,from=tri.length
  for(let j=0;j<=rows;j++)for(let i=0;i<count;i++){
   point(i/n,j/rows,i,j)
   if(!j||open&&!i)continue
   const k=base+j*count+i,p=i?k-1:k+count-1
   tri.push(p-count,p,k-count,k-count,p,k)
  }
  if(!open){
   const end=base+rows*count
   for(let i=1;i<count-1;i++)tri.push(base,base+i,base+i+1,end,end+i+1,end+i)
  }
  if(s<0)for(let k=from;k<tri.length;k+=3)[tri[k],tri[k+1]]=[tri[k+1],tri[k]]
 }
 // Broad, arched palm. The thenar and hypothenar pads are carved out of
 // the same surface as the wrist. The dorsal tendons fan into four heads.
 const rows=[[-13,26,19],[-6,29,21],[2,31,22],[12,31,20],[23,35,20],[38,41,21],
  [51,44,20],[66,45,19],[80,44,17.4],[87,42,16],[93,38,12],[99,32,5],[101,22,1]]
 surface(48,36,(u,v)=>{
  const n=Math.min(rows.length-2,Math.floor(v*12)),k=v*12-n
  const [y,w,h]=rows[n].map((x,i)=>mix(x,rows[n+1][i],k))
  const a=u*TAU,x=w*Math.sin(a),z=Math.cos(a),palm=Math.max(0,z),back=Math.max(0,-z)
  let height=Math.sign(z)*Math.abs(z)**.64*h+4*(x/44)**2+1
  let ridge=0,knuckle=0
  for(const [cx,cy] of digits.slice(0,4)){
   const dx=x-cx*(.21+.79*smooth((y+5)/94))
   ridge+=bell(dx,2.7)*bell(y-45,38)
   knuckle+=bell(dx,7.8)*bell(y-cy+3,10)
  }
  const pad=bell(x-21,14)*bell(y-39,24)*7+bell(x+25,14)*bell(y-48,27)*4.7
  const lines=bell(y-69+.28*x,1.9)+bell(y-54-.24*x,1.6)+bell(x-4-.011*(y-41)**2,1.8)
  const crease=lines*palm+bell(y-6,1.75)*Math.abs(z)
  height+=palm*(pad-lines*1.6-4*bell(x,14)*bell(y-39,29))-(ridge*1.96+knuckle*5.2)*back
  const slope=Math.min(1,y*.012)*Math.max(0,-x/43)**2*11
  vertex(x,y-slope,height,1-.23*crease+.049*ridge,.76*knuckle+.08*pad,crease)
 })
 for(const [i,[cx,cy,a,b,c,r]] of digits.entries()){
  const thumb=i===4,l=a+b+c,end=cy+l,start=cy-(thumb?17:10)
  const [base,mid,tip]=pivot[i]
  function size(y){
   const u=clamp((y-base)/l),d=end-y
   const swell=1+.1*bell(y-base,9)+.085*bell(y-mid,5)+.075*bell(y-tip,4)+.045*bell(d-7,4)
   return r*swell*(1-.239*u)*Math.sqrt(1-.999*clamp(1-d/7.7)**2)
  }
  const centre=y=>(thumb?7:2)+.025*(y-cy)+1.72*bell(end-y-8,7)
  surface(14,32,(u,v)=>{
   const y=mix(start,end,v),radius=size(y),x=Math.sin(u*TAU),z=Math.cos(u*TAU)
   const joint=bell(y-mid,6)+bell(y-tip,4)+bell(y-base,7)
   const fold=bell(y-mid+1.6,1.71)+bell(y-tip,1.65)+.6*bell(y-mid-2.5,1.46)
   const pad=bell(y-mid+14,11)+bell(y-tip+11,8)+bell(y-end+9,6)
   const shift=z>0?1.22*pad-1.36*fold:-1.64*joint+.65*fold
   const side=cx+radius*x
   const depth=centre(y)+z*radius*(1.066-.113*smooth((y-tip)/c))+shift*Math.abs(z)**2
   vertex(side,y,depth,.97-.21*fold-.21*bell(y-start,8),joint*.64+.21*pad,fold,i)
  })
  // Arched nail plate. Its width narrows at the cuticle and the
  // discoloured free edge has an irregular broken corner.
  surface(10,9,(u,t)=>{
   const X=1-u*2
   const width=r*(.45+.127*Math.sin(t*2.7))
   const y=end-14.2+12.86*t+X*X*(2.44-4.1*t)-bell(X+.55,.23)*t**6*(.68+1.54*(i%2))
   const x=X*width,depth=centre(y)-Math.sqrt(Math.max(0,size(y)**2-x*x))*.99-1.05
   vertex(cx+x,y,depth,.71+.145*t,.18,-1-t,i,true)
  },true)
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(pos,3))
 g.setIndex(tri);g.computeVertexNormals();b.add(g,0xffffff,0,0,0)
 g.setAttribute('paint',new Float32BufferAttribute(attr,4))
 put(hand,1,'hand').userData.weights=new Float32Array(skin)
}

export function resetGrasp(e){
 const u=e.material.uniforms
 e.grasp=[-1,1].map(s=>({s,hold:.25,rate:0,fan:.2,fanRate:0,wrist:0,speed:0,
  links:digitLinks(s,e.dna.size),touch:0,pressure:0,wristPoint:V(),near:[],
  phase:e.breath+.85*s,pose:u.pose.value.slice(first(s),first(s)+15)}))
}
function spring(state,key,velocity,target,hz,dt){
 // Analytic critically damped response, stable across slow frames.
 const dx=state[key]-target,q=state[velocity]+hz*dx,f=Math.exp(-hz*dt)
 state[key]=target+(dx+q*dt)*f
 state[velocity]=(state[velocity]-hz*q*dt)*f
}
export function reach(e,s,dt,raise,hit,follow,flinch,step){
 const g=e.grasp[+(s>0)],lead=s===e.leading||e.type===2,dead=e.hp<=0
 const strain=lead?1:.27
 const catchUp=smooth((e.attack-(e.type===1?.26:e.type===2?.56:.41))/.16)
 const clench=strain*hit*catchUp
 const idle=e.age*3.6+g.phase
 const hold=dead?.36+.08*Math.sin(g.phase):.27+.055*Math.sin(idle)+.09*Math.sin(step+g.phase)*e.gait
   +strain*(.216*raise-.36*hit)+.95*clench+.63*Math.abs(flinch)
 const fan=dead?.09:.18+strain*(.72*raise+.84*hit)-.72*clench+.18*Math.cos(idle)
 const brace=e.down&&e.flow.age<e.flow.duration*.67
 spring(g,'hold','rate',brace?.046:clamp(hold,.032,1),dead?8:28,dt)
 spring(g,'fan','fanRate',brace?.86:clamp(fan),dead?7:24,dt)
 spring(g,'wrist','speed',dead?0:.18*Math.sin(step+.84)*e.gait+.052*Math.sin(idle)+.19*raise-.42*hit+.42*follow+.7*flinch,dead?6:17,dt)
 return g.wrist
}
const bend=new Quaternion(),angles=new Euler(),shift=new Matrix4()
export const fingerCount=30
// The same pivots drive contact geometry and vertex transforms. Each
// phalanx has its own angular spring, momentum, limits and contact reaction.
function digitLinks(s,scale){
 const links=[]
 for(let i=0;i<5;i++){
  const [x,y,a,b,c,r]=digits[i],thumb=i===4
  for(let j=0;j<3;j++){
   const h=pivot[i][j],z=(thumb?7:2)+.025*(h-y),len=[a,b,c][j]
   const joint=capsule(.001*r*scale*(1-.093*j))
   Object.assign(joint,{i,j,pivot:V(x*s,-h,z).multiplyScalar(.001),
    end:V(x*s,-h-len+(j===2?6:0),z+len*.025+(j===2?1.5:0)).multiplyScalar(.001),
    axis:V(),angle:0,velocity:0,goal:0,gradient:0,fan:0,twist:0,
    min:thumb?[.04,-.075,-.12][j]:[-.39,-.06,-.13][j],
    max:thumb?[1.21,1.08,1.25][j]:[1.46,1.81,1.26][j]})
   links.push(joint)
  }
 }
 return links
}

function articulate(g,hand,i){
 for(let j=0;j<3;j++){
  const t=i*3+j,u=g.links[t],m=g.pose[t],p=u.pivot
  const parent=j?g.pose[t-1]:hand.matrixWorld
  angles.set(-u.angle,u.twist,u.fan,'ZXY')
  m.copy(parent).multiply(shift.makeTranslation(p.x,p.y,p.z))
  m.multiply(shift.makeRotationFromQuaternion(bend.setFromEuler(angles)))
  m.multiply(shift.makeTranslation(-p.x,-p.y,-p.z))
  u.a.copy(p).applyMatrix4(parent);u.b.copy(u.end).applyMatrix4(m)
  u.axis.set(-Math.cos(u.fan),-Math.sin(u.fan),0).transformDirection(parent)
  bounds(u)
 }
}

const radial=V(),torque=V()
function pushFinger(g,hand,u,other){
 if(!nearby(u,other))return 0
 const depth=overlap(u,other)
 if(depth<.00008)return 0
 const first=u.i*3
 let sum=0
 for(let k=0;k<=u.j;k++){
  const joint=g.links[first+k]
  const slope=torque.crossVectors(radial.subVectors(hit.p,joint.a),hit.n).dot(joint.axis)
  const blocked=slope<0?joint.angle<=joint.min:joint.angle>=joint.max
  joint.gradient=blocked?0:slope
  sum+=joint.gradient**2
 }
 if(other.player)g.touch|=1<<u.i
 g.pressure=Math.max(g.pressure,depth)
 if(sum<1e-8)return 0
 const impulse=(depth+.00016)/(sum+.000002)
 for(let k=0;k<=u.j;k++){
  const joint=g.links[first+k],delta=clamp(impulse*joint.gradient,-.19,.19)
  joint.angle=clamp(joint.angle+delta,joint.min,joint.max)
  if(joint.velocity*delta<0)joint.velocity*=.08
 }
 articulate(g,hand,u.i)
 return depth
}
export function fingers(e,dt=0){
 for(const g of e.grasp){
  const s=g.s,hand=e.parts['hand'+s],links=g.links
  g.pressure=g.touch=0
  for(let i=0;i<5;i++){
   const spread=digits[i][6],thumb=i===4,roll=(i-1.5)*.064
   const q=clamp(g.hold*(.87+.081*i)+.048*Math.sin(g.phase+i*2.48)+roll*.54,.025,1)
   const open=thumb?spread+.33*g.fan-.42*q:spread*(.59+g.fan*1.52-.36*q)
   for(let j=0;j<3;j++){
    const u=links[i*3+j]
    u.goal=thumb?[.43+.4*q,.061+.62*q,.082+.55*q][j]:[-.09+1.04*q,.13+1.21*q,.034+.75*q][j]
    u.fan=j?thumb?-.18*s:0:s*open
    u.twist=thumb&&!j?-s*(.87+.49*q):0
    if(!u.ready||!dt){u.angle=u.goal;u.velocity=0}
    else spring(u,'angle','velocity',u.goal,e.hp<=0?13:68+4*i-7*j,dt)
   }
   articulate(g,hand,i)
  }
  for(const u of links)u.ready=true
 }
}

// Run after the whole crowd has a current hand pose, so an attacker
// cannot collide with a neighbour's fingers from the preceding frame.
export function contactFingers(e,g,neighbours,refresh){
 const hand=e.parts['hand'+g.s],links=g.links
 if(refresh)for(let i=0;i<5;i++)articulate(g,hand,i)
 g.wristPoint.setFromMatrixPosition(hand.matrixWorld)
 g.near.length=0
 for(const list of neighbours)for(const obstacle of list){
  const {x,y,z}=g.wristPoint,r=.197*e.dna.size
  if(x+r<obstacle.left||x-r>obstacle.right||y+r<obstacle.bottom||y-r>obstacle.top||
   z+r<obstacle.back||z-r>obstacle.front)continue
  g.near.push(obstacle)
 }
 if(g.near.length||g.hold>.48){
  for(let k=0;k<8;k++){
   let worst=0
   for(const u of links){
    // Opposed thumb and neighbouring free tips share the space in a fist.
    if(u.j>0&&k<4)for(let m=1;m<u.i*3;m++){
     const v=links[m]
     if(v.j>0&&(u.i===4||u.i-v.i===1))worst=Math.max(worst,pushFinger(g,hand,u,v))
    }
    for(const c of g.near)worst=Math.max(worst,pushFinger(g,hand,u,c))
   }
   if(worst<.0003)break
  }
 }
}
