import {flexion} from './glove-flex.js'
import * as T from 'three'
import {V,PI,TAU,mix,clamp,smooth,mesh} from './render.js'
import {gloveMaterial} from './glove-material.js'

// Pattern for a pair of full-finger deck gloves. All sections are cut in
// millimetres, including the thread allowance and the lip of each overlay.
const canvas=0x39464a,hide=0x745338,kid=0x583f30,liner=0x252a2d
const carbon=0x242a2c,edge=0x434a4b,cord=0xb39a76,signal=0xd77a29
const {cos,sin,abs,pow}=Math
const round=(x,p)=>Math.sign(x)*pow(abs(x),p)
const hill=(t,w)=>Math.exp(-((t/w)**2))
const vec=a=>V(...a)
const tint=new T.Color()

// A surface chart is addressed by (angle around the hand, distance along
// it, elevation). Seams, binding and armour follow the same chart as the
// underlying cloth, including on the articulated parts.
class Pattern{
 pos=[];normalJoins=[];uv=[];rgb=[];layer=[];index=[]
 vertex(p,u,v,c,l,ao=1){
  this.pos.push(p.x*.001,p.y*.001,p.z*.001)
  this.uv.push(u,v)
  tint.setHex(c).multiplyScalar(Math.max(.04,ao))
  this.rgb.push(tint.r,tint.g,tint.b);this.layer.push(l)
 }
 grid(n,m,draw,closed=false){
  const first=this.pos.length/3
  for(let j=0;j<=m;j++){
   const k=first+j*(n+1)
   if(closed)this.normalJoins.push(k,k+n)
   for(let i=0;i<=n;i++){
    draw(i/n,j/m,i,j)
    if(i&&j){
     const q=k+i
     this.index.push(q-n-2,q-n-1,q-1,q-1,q-n-1,q)
    }
   }
  }
 }
 // A welt has a compressed dark edge, rolled bevel and a worn crown.
 panel(chart,a,b,c,d,h,col,l,opts={}){
  const {n=16,m=12,rounding=.17,bevel=.18,base=-.6,skew=0,width=0,ridge=0}=opts
  this.grid(n,m,(u,v)=>{
   const x=u*2-1,y=v*2-1
   const s=x*(1-rounding*pow(y,6)+width*y),t=y*(1-rounding*.58*pow(x,6))
   const angle=mix(a,b,.5+s*.5)+skew*t,z=mix(c,d,.5+t*.5)
   const f=Math.min(1,(1-abs(x))/bevel,(1-abs(y))/bevel)
   const lip=Math.sqrt(1-(1-f)**2)
   const relief=h*(1-.18*x*x-.14*y*y)-ridge*hill(x,.13)
   const pt=chart.at(angle,z,mix(base,relief,lip))
   this.vertex(pt,angle*chart.w/40,z*chart.len/40,col,l,.22+lip*(.78+.23*hill(f-.84,.18)))
  })
 }
 stitch(chart,a,b,c,d,h,num,thick=.54){
  const along=abs(b-a)*chart.w<abs(d-c)*chart.len
  const da=along?thick/chart.w:0,dv=along?0:thick/chart.len
  const sign=(along?d<c:b>a)?-1:1
  this.grid(1,Math.ceil(num*1.35),(x,y)=>{
   const side=sign*(x*2-1)
   const u=mix(a,b,y)+da*side,v=mix(c,d,y)+dv*side
   this.vertex(chart.at(u,v,h),x,num*y,cord,-1)
  })
 }
 finish(){
  const g=new T.BufferGeometry()
  for(const [name,data,size] of [['position',this.pos,3],['uv',this.uv,2],['color',this.rgb,3],['finish',this.layer,1]])
   g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  g.setIndex(this.index);g.computeVertexNormals()
  const normals=g.attributes.normal
  for(let i=0;i<this.normalJoins.length;i+=2){
   const a=this.normalJoins[i],b=this.normalJoins[i+1]
   const n=V().fromBufferAttribute(normals,a).add(V().fromBufferAttribute(normals,b)).normalize()
   normals.setXYZ(a,...n);normals.setXYZ(b,...n)
  }
  return g
 }
}

function palm(p,{wrist,side,digits,size,bow}){
 const start=vec(wrist),last=vec(digits[3][0]),first=vec(digits[0][0])
 const across=first.clone().sub(last),end=last.lerp(first,.5)
 const len=start.distanceTo(end)
 const w=across.length()*.5+13*size
 across.normalize()
 const along=end.clone().sub(start).normalize()
 const normal=V().crossVectors(across,along).normalize().multiplyScalar(-side)
 const offset=bow?vec(bow):normal.clone().multiplyScalar(5*size)
 const axis=across.multiplyScalar(-side)
 const mid=V(),dorsal=V(),lateral=V()
 let prev,span,depth
 function section(v){
  if(v===prev)return
  prev=v
  const t=clamp(v)
  mid.copy(start).lerp(end,v).addScaledVector(offset,4*v*(1-v))
  const dir=V().subVectors(end,start).addScaledVector(offset,4-8*v).normalize()
  dorsal.crossVectors(axis,dir).normalize()
  lateral.crossVectors(dir,dorsal).lerp(axis,smooth(v)).normalize()
  const tip=Math.sqrt(Math.max(.0001,1-clamp((v-.93)/.18)**2))
  span=mix(38*size,w+size*2,smooth(t*1.57))*tip
  depth=size*(29-8*t+3.1*hill(t-.45,.26)-3.4*smooth((t-.8)/.21))*tip
 }
 const chart={w,len,at(a,v,h=0){
  section(v)
  const x=round(sin(a),.77),z=round(cos(a),.66)
  const arch=hill(x,.74)*smooth(v)*5*size
  const tendons=cos(4*PI*x+.4)*hill(v-.68,.24)
  const pleat=.99*hill(v-.53+.095*x,.035)-.84*hill(v-.49+.095*x,.019)
  const pad=7*hill(x-side*.54,.47)*hill(v-.44,.32)
  return mid.clone().addScaledVector(lateral,x*(span+h))
   .addScaledVector(dorsal,arch+z*(depth+h+size*(z>0?tendons+pleat:pad)))
 }}
 p.grid(48,38,(u,t)=>{
  const a=TAU*(u-.5),v=mix(-.12,1.11,t),x=abs(a)
  const inside=x>1.55,ao=.56+.44*smooth((v-.06)/.22)
  p.vertex(chart.at(a,v),a*w/40,v*len/40,inside?kid:canvas,inside?1:0,ao*(inside?.70:1))
 },true)
 // Full wrap at the wrist. The outer face carries the strap and a folded
 // high-visibility pull tab, beside a line of lock stitching.
 p.grid(48,10,(u,v)=>{
  const a=TAU*(u-.5),y=mix(-.12,.21,v)
  const k=smooth(Math.min(v,1-v)*9)
  p.vertex(chart.at(a,y,size*(k*4-1+1.6*hill(v-.84,.068))),u*6,v,liner,2,.5+.5*k)
 },true)
 p.panel(chart,-1.23,1.24,-.042,.174,6*size,kid,1,{n:28,base:2*size,rounding:.047})
 p.stitch(chart,-1.06,1.06,.124,.124,5.95*size,24)
 p.panel(chart,-.92,.56,-.029,.12,7.7*size,carbon,2,{base:4*size,rounding:.05})
 for(let i=0;i<3;i++)p.panel(chart,-.74+.141*i,-.65+.141*i,-.006,.095,8.2*size,signal,2,
  {n:4,m:4,base:6.4*size,skew:.062,rounding:0})
 // Suede reinforcements follow the outside edges, protecting the thumb
 // web and little-finger side. Leave stretch fabric visible between them.
 for(const s of [-1,1]){
  const a=s*1.26
  p.panel(chart,a-.48,a+.53,.17,1.021,2.4*size,hide,1,{skew:-.155*s,width:.14,m:24})
  p.stitch(chart,a-.292*s,a-.495*s,.30,.87,2.28*size,17)
  p.panel(chart,a-.23,a+.29,.31,.76,4*size,kid,1,{skew:-.095*s,base:.6})
  for(let j=0;j<4;j++){
   const y=.38+j*.077
   p.panel(chart,a-.19,a+.17,y,y+.056,5.2*size,carbon,2,{n:8,m:4,base:1.75,skew:-.03*s})
  }
 }
 // Scalloped metacarpal shield with four separately domed impact pads.
 p.panel(chart,-1.09,1.09,.49,1.052,3.8*size,kid,1,{n:40,m:20,width:.17})
 p.panel(chart,-.94,.94,.558,1.048,5.7*size,carbon,2,{n:36,m:18,base:1.5,width:.18})
 p.stitch(chart,-.69,.69,.541,.541,3.8*size,18)
 for(let i=0;i<4;i++){
  const a=[-.693,-.212,.212,.693][i],s=Math.sign(a)
  const y=.643+.038*abs(a)
  p.panel(chart,a-.214,a+.214,y,1.014,(11.5-abs(a))*size,0x353c3e,2,
   {base:3.1*size,rounding:.30,width:.09,skew:s*.046,ridge:1.15,n:14,m:14})
  for(let j=0;j<2;j++){
   const v=y+.06*j+.031
   p.panel(chart,a-.123,a+.108,v,v+.039,12.05*size,carbon,2,{base:6.5*size,n:8,m:4,skew:.014*s})
  }
 }
 p.panel(chart,-.57,.57,.27,.462,2.6*size,liner,2,{base:-.35,skew:.13*side})
 // Recessed chevrons moulded into the back of the gauntlet.
 for(const sign of [-1,1])for(let i=0;i<2;i++){
  const a=sign*.147-.055*side
  p.panel(chart,a-.138,a+.138,.318+i*.063,.357+i*.063,3.22*size,i?edge:signal,2,
   {n:8,m:4,skew:.04*side,base:1.5})
 }
 return normal
}

function finger(p,links,w,out,thumb){
 const points=links.map(vec),[base,middle,last,tip]=points
 const lens=[base.distanceTo(middle),middle.distanceTo(last),last.distanceTo(tip)]
 const len=lens[0]+lens[1]+lens[2]
 const stops=[0,lens[0],len-lens[2],len]
 const directions=points.slice(1).map((pt,i)=>pt.clone().sub(points[i]).normalize())
 const frames=[],turn=new T.Quaternion(),n=vec(out)
 // Parallel transport along each phalanx. Blend the basis across the
 // knuckle, keeping rigid stretches on both sides of the flexion crease.
 n.addScaledVector(directions[0],-n.dot(directions[0])).normalize()
 for(let j=0;j<3;j++){
  const t=directions[j]
  if(j)n.applyQuaternion(turn.setFromUnitVectors(directions[j-1],t))
  frames.push({n:n.clone(),b:V().crossVectors(t,n).normalize()})
 }
 const centre=V(),normal=V(),lateral=V()
 let prev,width,height,bend,pleat,tipFade
 function section(t){
  if(t===prev)return
  prev=t
  const y=t*len,dist=len-y
  const j=y<stops[1]?0:y<stops[2]?1:2
  centre.copy(points[j]).addScaledVector(directions[j],y-stops[j])
  normal.copy(frames[j].n);lateral.copy(frames[j].b)
  bend=0;pleat=0
  for(let i=1;i<=2;i++){
   const x=(y-stops[i])/w
   if(abs(x)>1.3)continue
   const f=smooth(.5+x*.43)
   normal.copy(frames[i-1].n).lerp(frames[i].n,f).normalize()
   lateral.copy(frames[i-1].b).lerp(frames[i].b,f).normalize()
   // Ease the centreline inside the bend to leave room for the cover.
   const pull=w*.22*(1-smooth(abs(x)/1.3))
   centre.addScaledVector(directions[i],pull).addScaledVector(directions[i-1],-pull)
   bend+=hill(x,.57)
   pleat+=hill(x-.29,.105)+hill(x+.25,.098)-.93*hill(x,.11)
  }
  const cap=clamp(1-dist/(w*.78))
  tipFade=pow(Math.max(.00001,1-cap**2.48),.44)
  const scale=w*tipFade*(1-.20*clamp(t)+.055*hill(t-.87,.097)+.074*hill(t,.21))
  // The thumb starts inside the mitt. Its first bone is covered by the
  // broad thenar pad and the folds of the web, not a free phalanx.
  const web=thumb?1-smooth((t-.05)/.49):0
  width=scale*(1+.055*bend+.76*web)
  height=scale*(1+.135*bend+.083*pleat+.60*web)
  centre.addScaledVector(normal,-w*.31*web)
  centre.addScaledVector(normal,-w*.082*hill(t-.90,.094))
 }
 const chart={w,len,at(a,t,h=0){
  section(t)
  const x=round(sin(a),.74),z=round(cos(a),.69)
  const pad=.082*hill(t-.88,.12)-.075*bend
  const fold=thumb?.064*hill(t-.24,.26)*sin(54*t+2.6*x):0
  const depth=height*((z<0?1+pad:1)+fold)
  return centre.clone().addScaledVector(lateral,x*(width+h*tipFade))
   .addScaledVector(normal,z*(depth+h*tipFade))
 }}
 p.grid(28,52,(u,v)=>{
  const a=(u-.5)*TAU,t=mix(-.146,1,v)
  const pt=chart.at(a,t)
  const gusset=abs(a)>1.08&&abs(a)<2.06,back=abs(a)<=1.08
  const ao=(.42+.58*smooth((t+.04)/.21))*(1-.21*bend+.17*pleat)*(gusset?.69:1)
  p.vertex(pt,a*w/40,t*len/40,back?canvas:gusset?liner:kid,back||gusset?0:1,ao)
 },true)
 const j1=stops[1]/len,j2=stops[2]/len
 // Sewn end cap wraps the pad and both sidewalls. Its asymmetric toe
 // flattens against the grip. The fourchettes run down either side.
 const toe=j2+.024
 p.panel(chart,-1.99,1.99,toe,1,1.14,hide,1,{n:26,m:12,rounding:.04,base:-.25})
 p.stitch(chart,-1.52,1.52,toe+.032,toe+.032,1.12,10,.42)
 for(const s of [-1,1]){
  const a=s*1.57
  p.panel(chart,a-.32,a+.32,.028,.963,1.22,kid,1,{n:6,m:30,rounding:.07})
  p.stitch(chart,a-s*.09,a-s*.09,.088,.93,1.23,20,.43)
 }
 // Separate protective shells leave both joint hinges free to deform.
 for(const [a,b] of [[.035,j1-.069],[j1+.064,j2-.058]]){
  p.panel(chart,-1.14,1.14,a,b,1.46,hide,1,{n:14,m:10,width:-.06})
  if(thumb&&a<.05){
   p.panel(chart,-.92,.94,a+.036,b-.02,2.52,kid,1,{n:14,m:10,base:.65,skew:.12})
   p.stitch(chart,-.58,-.52,a+.046,b-.036,2.47,8)
   continue
  }
  p.panel(chart,-.78,.78,a+.017,b-.012,2.67,carbon,2,{n:12,m:8,base:.71,rounding:.28})
  for(let j=0;j<3;j++){
   const v=mix(a,b,.17+j*.241)
   p.panel(chart,-.58,.58,v,v+.175*(b-a),3.34,j===0&&thumb?signal:edge,2,
    {n:8,m:4,base:1.6,skew:.062})
  }
 }
 for(const j of [j1,j2]){
  for(let i=-1;i<=1;i++){
   const t=j+i*.032
   p.panel(chart,-.97,.97,t-.012,t+.012,.84,liner,2,{n:12,m:4,base:-.54})
  }
 }
}

// Contact points are authored on the actual weapon in each pose. The
// finger pads, seams and normals all use identical topology in every pose.
// Only the morph weights and a wrist transform change during a frame.
export function glove(parent,U,pose,targets=[]){
 const p=new Pattern(),back=palm(p,pose)
 const hand=mesh(parent,p.finish(),gloveMaterial(U))
 hand.name=pose.side>0?'Правая перчатка':'Левая перчатка'
 const radius=[12.95,13.43,12.86,11.59,15.46]
 function cut(digits,thumb=pose.thumb){
  const cut=new Pattern()
  for(let i=0;i<5;i++){
   const path=digits[i]||pose.digits[i]
   const normal=i===4?thumb:back
   finger(cut,path,radius[i]*pose.size,normal,i===4)
  }
  return cut.finish()
 }
 const g=cut(pose.digits)
 const flex=pose.side<0?flexion(pose,back):null
 for(const {paths,thumb} of [...targets.map(paths=>({paths})),...flex?.shapes||[]]){
  const target=cut(paths,thumb)
  for(const a of ['position','normal'])(g.morphAttributes[a]??=[]).push(target.attributes[a])
 }
 const fingers=mesh(hand,g,hand.material)
 fingers.name='Пальцы'
 const pivot=vec(pose.wrist).multiplyScalar(.001),point=V()
 return {
  hand,weights:fingers.morphTargetInfluences,
  wrist(player){
   if(flex)flex.animate(hand,player,pivot,fingers.morphTargetInfluences,targets.length)
   return hand.localToWorld(point.copy(pivot))
  }
 }
}
