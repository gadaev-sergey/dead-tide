import * as T from 'three'
import {V,mix,smooth,TAU,rng} from './render.js'

import {makeStrands} from './fibres.js'

// A curved strip models a small clump of wet fibres. The cross-section
// rolls along the strand, but its normal stays tangent to the scalp.
function comb(batch){
 const xyz=[],index=[],paint=[],flow=[],normal=[],chain=[]
 function lock(points,width,tint,flex,start,twist,id=-1,split=0){
  let previous=null
  for(let i=0;i<points.length;i++){
   const p=points[i],t=i/(points.length-1)
   const tangent=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize()
   const radial=V(p.x,Math.max(0,p.y-.075),.8*(p.z+.01)).normalize()
   const across=V().crossVectors(tangent,radial)
   if(across.lengthSq()<.001)across.copy(previous||V(1,0,0))
   across.normalize()
   if(previous){
    if(previous.dot(across)<0)across.negate()
    across.lerp(previous,.62).normalize()
   }
   previous=across.clone()
   across.applyAxisAngle(tangent,twist*(.36+Math.sin(4*t)))
   const free=smooth((t-start)/(1-start))
   const r=width*(.16+.84*smooth(t*5))*(.022+.978*(1-free**1.26))
   for(let j=0;j<2;j++){
    const edge=j*2-1,k=xyz.length/3
    const v=p.clone().addScaledVector(across,r*edge)
    xyz.push(v.x,v.y,v.z);normal.push(across.x,across.y,across.z)
    flow.push(tangent.x*r,tangent.y*r,tangent.z*r)
    paint.push(tint,flex*free*free,j,t)
    chain.push(id+1,4*Math.max(0,i-split)/(points.length-1-split))
    if(i&&j)index.push(k-3,k-1,k,k-3,k,k-2, k,k-1,k-3,k-2,k,k-3)
   }
  }
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('chain',new T.Float32BufferAttribute(chain,2))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
  g.setIndex(index);batch.add(g,0,0,0,0)
  g.setAttribute('paint',new T.Float32BufferAttribute(paint,4))
 }
 return {lock,finish}
}

// A parting off the centreline. Guide curves fan sideways over the skull,
// then hang free from the temples. Fine offshoots follow the guide at the root.
export function groom(b,p,rand,skull){
 const {lock,finish}=comb(b),strands=makeStrands(),detail=rng(731)
 const short=p.style==='crop',long=p.style==='long',fair=p.style==='fringe'
 const shaved=p.style==='buzz',bald=p.style==='bald',sparse=bald||p.style==='receding'
 // Interpolate the same skull sections used by the skin, especially
 // the rapid taper at the nape. Root ends start just inside the surface.
 function scalp(angle,theta,h){
  const y=.072+.112*Math.cos(theta)
  let i=1
  while(i<skull.length-1&&skull[i][0]<y)i++
  const a=skull[i-1],b=skull[i],t=(y-a[0])/(b[0]-a[0])
  const radius=mix(a[1],b[1],t)*mix(p.jowl,1,smooth((y+.065)/.088))
  const x=radius*Math.sin(angle),z=mix(a[2],b[2],t)+Math.cos(angle)*mix(a[3],b[3],t)
  const r=h*Math.sin(theta)
  return V(x+r*Math.sin(angle),y+.0018*Math.sin(74*x+1)*Math.max(0,Math.cos(angle))+h*Math.cos(theta),z+r*Math.cos(angle))
 }
 const count=shaved?2450:sparse?188:long?171:fair?155:137
 for(let j=0;j<count;j++){
  const a=TAU*(j+rand()*.83)/count
  const fw=Math.cos(a),side=Math.sin(a)
  if(sparse&&fw>(bald?.16:.71))continue
  if(shaved){
   // Close stubble follows the convex surface rather than a solid cap.
   const theta=.057+rand()*(1.38-.49*fw)
   const path=[]
   for(let k=0;k<3;k++)path.push(scalp(a+k*.006,theta+k*.013,k*.00184-.0014))
   lock(path,.00053,.48+rand()*.47,0,.19,.2)
   continue
  }
  const split=long?-.21:fair?.38:-.42
  const front=smooth((fw-.54)/.41)
  const temple=1-front
  const part=side>split?1:-1
  const wisp=rand()<.16
  const lift=(.004+rand()*(sparse?.006:.014))*(wisp?1.32:1)
  const spread=long?.34:fair?-.49:short?.39:.13
  const wave=(rand()-.5)*(long?.28:.18)
  const phase=rand()*TAU
  const tip=(rand()-.5)*.043
  const curl=.002+rand()*(long?.013:.006)
  const tint=.51+rand()*.66
  const loose=rand()
  const length=long?mix(.191,.048,front):fair?mix(.057,.066,front):short?.032:.041
  const end=1.59-.57*fw+wave+.055*Math.sin(6*a)+(long?.055:0)
  const start=sparse?.46+rand()*.78:rand()*.56
  const n=long?14:11
  const guide=[]
  for(let k=0;k<=n;k++){
   const t=k/n
   const theta=mix(start,end,t)
   const angle=a+spread*(1-t)+wave*Math.sin(t*5+phase)*t
   const h=lift*Math.sin(t*2.35)*smooth(t*7)
   const v=scalp(angle,theta,h-.0013*(1-t))
   if(long&&fw>.08){
    const sweep=(1-t)**2*fw
    v.x=mix(v.x,split*.081+part*.012,sweep)
    v.y+=.004*sweep*smooth(t*6)
   }
   guide.push(v)
  }
  const fringe=long?(.047*part*front):fair?-.021*front:.009*front
  const reach=length*(.46+.76*loose)*(wisp?1.25:1)
  const top=guide[n],countTips=long?12:7
  for(let k=1;k<=countTips;k++){
   const t=k/countTips
   const bend=curl*(Math.sin(t*5+phase)-Math.sin(phase))
   const x=top.x+(tip+fringe)*t+bend*fw+t*(1-t)*side*.018+.008*Math.sin(t*3)*spread
   const z=top.z+(front*.013-temple*.019)*t-bend*side
   const y=top.y-reach*t
   // Keep the fringe outside the brow and the longer locks clear of the ears.
   const jaw=smooth((-y-.025)/.091),rear=smooth((.096-y)*12)
   const depth=z<0?.125-.038*rear+.011*jaw:.123-.038*jaw
   const radius=Math.hypot(x/(.097-.015*jaw),z/depth)
   const limit=1-.166*smooth((y-.081)/.067)
   const push=Math.max(1,limit/Math.max(radius,.01))
   guide.push(V(x*push,y,z*push))
  }
  for(let pass=0;pass<3;pass++){
   const prev=guide.map(v=>v.clone())
   for(let i=1;i<guide.length-1;i++)
    guide[i].multiplyScalar(.42).addScaledVector(prev[i-1],.29).addScaledVector(prev[i+1],.29)
  }
  const flex=(long?.91*temple+.26:fair?.37:short?.13:.18)*(.68+.5*loose)
  const width=(wisp?.00056:.0024+rand()*.0039)*(sparse?.244:1)
  const splitAt=n
  const leader=strands.add(guide,splitAt,-1,.88+detail()*.21,phase)
  lock(guide,width,tint,flex,.46,rand()-.5,leader,splitAt)
  if(long&&fw<.82){
   // A shadowed inner layer behind the dangling hair. Keep this layer
   // on the same guide as the tips, including the inertial response.
   const under=guide.map((v,k)=>{
    const t=k/(guide.length-1)
    return V(v.x*.92,v.y+.027*t*t,v.z*.93)
   })
   lock(under,.010,.47,flex*.91,.72,.16,leader,splitAt)
  }
  // Narrow, uneven satellite strands break the silhouette and the ends.
  for(let i=0;i<(sparse?1:3);i++){
   const offset=(rand()-.5)*width*3,fly=(rand()-.5)*.022
   const points=[]
   const height=rand()*.0025
   for(let k=0;k<guide.length;k++){
    const t=k/(guide.length-1)
    const r=guide[k],s=smooth((t-.36)/.64)
    const d=offset+fly*s+.003*Math.sin(phase+9*t+i)*t
    points.push(V(r.x+d*fw+height*side,r.y+fly*s+height,r.z-d*side+height*fw))
   }
   const id=strands.add(points,splitAt,leader,.76+.54*detail(),phase+.83*i)
   lock(points,.000145+rand()*.00058,tint*(.61+rand()*.73),flex*(.79+rand()*.42),.46,rand()*1.7-.85,id,splitAt)
  }
  // Wispy, broken ends have separate attachment points and no adhesion.
  // Keep the roots tucked under a lock, then part above the outer surface.
  if(detail()<(long?.94:.68)){
   const bend=(detail()-.5)*.043,lift=.001+detail()*.009
   const loose=guide.map((p,k)=>{
    const t=smooth((k/n-.41)*.97)
    const s=bend*t+.0028*Math.sin(phase+k*.78)*t
    return V(p.x+s*fw+t*side*lift,p.y+t*(lift+.009*Math.sin(k*.24)),p.z-s*side+t*fw*lift)
   })
   const start=n-1
   const id=strands.add(loose,start,-1,.62+detail()*.38,phase*2)
   lock(loose,.000114+.000146*detail(),tint*1.25,flex*1.14,.62,detail()-.5,id,start)
  }
 }
 finish()
 return strands.pack()
}

export function whiskers(b,p,rand){
 const {lock,finish}=comb(b)
 const full=p.beard>.01
 for(let j=0;j<(full?570:190);j++){
  const a=(rand()-.5)*(full?2.54:1.56),q=Math.cos(a)
  const x=.061*Math.sin(a),z=.055+(full?.073:.06)*q
  const y=-.042-.038*rand()+.032*(1-q)
  const h=full?.014+.031*rand():.005+.012*rand(),curl=(rand()-.5)*.007
  const pts=[]
  for(let k=0;k<7;k++){
   const t=k/6
   pts.push(V(x*(1-t*.1)+curl*Math.sin(7*t),y-h*t,z+.007*Math.sin(t*4.5-1)+curl*t))
  }
  lock(pts,.00044+rand()*.00134,.48+rand()*.95,full?.08:.022,.18,rand()-.5)
 }
 finish()
}

// Hair has no parent blend, so its rest attribute stores the comb direction.
// Only the free end can deflect. Project inward travel away from the head.
export const hairVertex=`
  strandDir=vec3(0.);fibreAlpha=1.;
  if(joint.y==4.){
   vec3 tangent=normalize(mat3(a)*rest);
   float phase=time*4.8+salt+position.x*23.+position.z*19.;
   vec3 wind=vec3(.012+.006*sin(phase),.002*sin(1.7*phase),.006*cos(phase*1.35));
   vec3 gravity=(normalize(a[1].xyz)-vec3(0.,1.,0.))*.064;
   vec3 bend=lag+wind*(1.-.86*mimic.w)+gravity;
   vec3 radial=normalize(mat3(a)*vec3(position.x,max(position.y-.07,0.),position.z+.009));
   bend-=radial*min(dot(bend,radial),0.);
   bend-=.68*tangent*dot(tangent,bend);
   // Broaden sub-pixel ribbons and conserve their coverage. This avoids
   // sparkling outlines as individual tips cross a pixel during a turn.
   vec3 across=mat3(a)*normal;
   float radius=length(rest),edge=paint.b*2.-1.;
   p.xyz-=radius*edge*across;
   vec3 offset=paint.g*bend;
   strandDir=normalize(tangent+offset*6.);
   if(closeHair>0.&&joint.z>.5){
    // The pinned root is texel zero. Interpolate displacements, preserving
    // the original combed curl between the live particles.
    int row=int(joint.z)-1;
    float at=joint.w;
    int a0=min(3,int(at));
    vec3 left=texelFetch(fibres,ivec2(a0,row),0).xyz;
    vec3 right=texelFetch(fibres,ivec2(a0+1,row),0).xyz;
    offset=mix(offset,mat3(a)*mix(left,right,at-float(a0)),closeHair);
    vec3 slope=mat3(a)*(right-left);
    strandDir=normalize(strandDir+smoothstep(0.,.6,at)*closeHair*slope*min(46.,.8/(length(slope)+.001)));
   }
   if(helmet>.5&&joint.x==2.){
    vec3 up=normalize(a[1].xyz);
    float clearance=max(0.,(.103-position.y-.042*position.z)*length(a[1].xyz));
    offset-=up*max(0.,dot(offset,up)-clearance);
   }
   p.xyz+=offset;
   vec3 observer=cameraPosition-p.xyz;
   float pixel=min(.0023,length(observer)*1.24/(viewportH*projectionMatrix[1][1]));
   vec3 screen=normalize(cross(strandDir,observer)+vec3(.000001));
   // Reconstruct from the centreline. A thin strand always presents at
   // least one pixel of coverage even if its parent lock turns edge-on.
   float worldR=radius*length(across);
   float thin=1.-smoothstep(.00068,.00156,worldR);
   vec3 edgeVector=mix(across*radius,screen*max(worldR,pixel),thin);
   p.xyz+=edgeVector*edge;
   fibreAlpha=clamp(worldR/pixel,.085,1.);
   vec3 shade=normalize(cross(across,tangent));
   if(dot(shade,radial)<0.)shade=-shade;
   normalLocal=normalize(transpose(mat3(a))*(shade+.41*edge*normalize(across)));
   p.y=max(p.y,hairFloor);
  }
`
// A narrow primary lobe and a shifted, tinted secondary reflection run
// across the fibres. Filter the striations when the strip is subpixel.
export const hairFragment=`
  if(hair){
   if(helmet>.5&&local.y+.042*local.z>.113)discard;
   vec3 t=normalize(strandDir),toLight=normalize(moon);
   float root=pigment.w,across=pigment.b;
   float x=across*5.+pigment.r*63.+.12*sin(11.*root+salt);
   float aa=1.-smoothstep(.21,.88,fwidth(x));
   float fibre=.84+aa*(.15*cos(6.283*x)+.12*sin(11.9*x+.67));
   float edge=1.-smoothstep(.21,.53,abs(across-.5));
   float diffuse=(.68+.46*root)*fibre*(.77+.23*edge);
   vec3 dyeHair=hairTint*pigment.x*diffuse;
   float facing=max(0.,dot(n,v));
   float m=dot(t,normalize(v+toLight));
   float lightBand=exp(-92.*sq(m+.11))+.41*exp(-27.*sq(m-.19));
   float key=exp(-70.*sq(dot(t,v)+.12));
   float wet=(.33+.52*fibre)*(.24+.76*smoothstep(.04,.57,root));
   vec3 L=pow(dyeHair,vec3(2.2))*(.36+.56*facing+bang*1.6);
   L+=vec3(.062,.092,.128)*lightBand*wet*(.63+flash*2.7);
   L+=vec3(.043,.052,.059)*key*wet*facing;
   L+=vec3(.027,.04,.057)*pow(1.-facing,3.)*edge;
   float sheen=sq(1.-abs(dot(v,t)))*sq(1.-facing);
   L+=vec3(.07,.101,.136)*sheen*(.46+.54*edge)*wet;
   for(int j=0;j<lightCount;j++){
    vec3 l=lamps[j]-wp;
    float d=dot(l,l);
    if(d<70.)L+=tint[j]*projected(j,wp,n,normalize(l))*wet*exp(-60.*sq(dot(t,normalize(v+normalize(l)))+.085))*.32/(d+4.);
   }
   float alpha=fibreAlpha*mix(.52,1.,smoothstep(0.,.26,min(across,1.-across)));
   if(alpha<.043)discard;
   gl_FragColor=vec4(air(pow(max(L,vec3(.0005)),vec3(.4545)),dist),alpha);
   return;
  }
`
