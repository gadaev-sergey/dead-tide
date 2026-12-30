import {mouth} from './mouth.js'
import {eyes} from './ocular.js'
import * as T from 'three'
import {Batch,group,V,TAU,mix,clamp,smooth,rng} from './render.js'
import {groom,whiskers} from './groom.js'
import {bindCrew} from './crew-material.js'

// Landmarks in each 512px tile: pupil midpoint, pupil spacing / 2, eyes,
// nostrils, mouth and chin. Eye spacing and widths below are in metres.
export const crew=[
 {scan:[268,108,132,279,369,510],eyes:.034,brow:1.24,nose:1.09,jowl:.98,cheek:1.1,
  head:[.99,1.04,1],build:.98,skin:0x998276,hair:0x645b52,style:'bald',beard:.046,gape:1.16},
 {scan:[262,110,137,270,368,503],eyes:.035,brow:1.06,nose:1.25,jowl:1.13,cheek:.65,
  head:[1.025,.99,.99],build:1.06,skin:0x644939,hair:0x211c19,style:'buzz',beard:.009,gape:.83},
 {scan:[264,106,144,297,385,504],eyes:.033,brow:.81,nose:.83,jowl:.82,cheek:.86,
  head:[1,1.025,.96],build:.886,skin:0xb0978b,hair:0x321f19,style:'long',beard:0,gape:.96},
 {scan:[268,103,145,300,394,510],eyes:.033,brow:.94,nose:1.08,jowl:1.08,cheek:.8,
  head:[1.052,.953,1.02],build:1.02,skin:0xa68872,hair:0x241e1a,style:'crop',beard:0,gape:1.05},
 {scan:[258,105,137,291,378,510],eyes:.032,brow:1.15,nose:.96,jowl:.91,cheek:1.25,
  head:[.98,1.05,.99],build:.938,skin:0xaf9981,hair:0x6a543b,style:'fringe',beard:0,gape:1.22},
 {scan:[265,110,130,287,374,507],eyes:.034,brow:1.32,nose:1.18,jowl:1.14,cheek:.55,
  head:[1.02,1.02,1.04],build:1.089,skin:0x977662,hair:0x49423e,style:'receding',beard:0,gape:.76}
]
// Skull profile: height, half-width, depth offset and half-depth.
const skull=[
 [-.086,.021,.063,.029],[-.079,.044,.063,.046],[-.068,.058,.056,.059],
 [-.055,.066,.042,.071],[-.043,.072,.03,.084],[-.034,.077,.022,.097],
 [-.028,.078,.021,.097],[-.021,.08,.019,.101],[-.015,.082,.017,.101],
 [-.008,.083,.015,.1],[0,.085,.014,.1],[.009,.086,.012,.102],
 [.018,.089,.009,.102],[.031,.09,.005,.104],[.042,.09,.003,.106],
 [.05,.09,.002,.107],[.058,.09,.001,.109],[.068,.091,.001,.112],
 [.081,.092,0,.115],[.099,.092,-.002,.117],[.119,.09,-.004,.113],
 [.139,.081,-.005,.101],[.155,.068,-.008,.087],[.17,.048,-.011,.065],
 [.179,.029,-.011,.039],[.184,.001,-.012,.002]
]
function surface(b,head,jaw,put,id,p){
 const [cx,span,eye,nose,lip,chin]=p.scan
 const n=132,halfLip=12,rim=2*halfLip+1
 const upperEdge=[],edges=[]
 for(const lower of [false,true]){
  const coords=[],tri=[],uv=[],rows=[]
  const source=lower?skull.slice(0,7):skull.slice(6)
  for(const [i,row] of source.entries()){
   if(i)for(const t of [1/3,2/3])rows.push(row.map((v,k)=>mix(source[i-1][k],v,t)))
   rows.push(row)
  }
  for(const [i,[y,w,cz,d]] of rows.entries())for(let j=0;j<n;j++){
   const a=j*TAU/n,front=Math.cos(a),q=Math.max(0,front)
   const beard=id===0?smooth((-y-.039)/.042):0
   const x=(w+.009*beard)*Math.sin(a)*mix(p.jowl,1,smooth((y+.065)/.088))
   const ax=Math.abs(x)
   const bump=(u,v,r,h)=>Math.exp(-(((ax-u)/r)**2+((y-v)/h)**2))
   let z=cz+d*front
   if(front>0){
    // Nasal bridge, tip, wings, nostrils and philtrum.
    z+=.013*bump(0,.026,.014,.032)+.019*bump(0,.006,.015*p.nose,.014)
    z+=.011*bump(.013*p.nose,.002,.008,.009)-.005*bump(.012*p.nose,-.004,.005,.004)
    z-=.003*bump(0,-.013,.003,.008)
    // Orbital rim and globes beneath two raised eyelid ridges.
    const delta=ax-p.eyes
    z+=.008*p.brow*bump(p.eyes,.069+delta*.22,.032,.011)-.014*bump(p.eyes,.051,.023,.016)
    z+=.009*bump(p.eyes,.05,.014,.007)+.0026*bump(p.eyes,.041,.018,.003)
    z+=.0018*bump(p.eyes,.056-.002*(delta/.014)**2,.016,.0026)
    z-=.0015*bump(p.eyes,.037-.002*Math.sin(delta*96),.019,.0022)
    z+=.0019*bump(.014,-.009,.013,.0035)-.0018*bump(.016,-.005,.007,.0026)
    z+=.009*bump(.054,.022,.023,.022)-.011*p.cheek*bump(.057,-.015,.018,.025)
    z-=.0028*bump(.022-.44*y,-.013,.004,.023)
    z+=.005*bump(.011,-.021,.023,.006)+.004*bump(.008,-.038,.023,.006)
    z-=.004*bump(.001,-.048,.023,.005)
    z+=.0016*bump(.008,-.020,.006,.003)+.002*bump(.012,-.036,.016,.004)
    if(id===0)z+=.015*smooth((-y-.03)/.035)*q
   }
   // Recess the skin behind the corneal caps, with a continuous rim
   // under the moving lids and a gradual transition into the temples.
   const tiltEye=.0018*Math.sin(74*x+id)*q
   if(front>.48&&Math.abs(y-.05)<.022){
    const dx=ax-p.eyes,dy=y+tiltEye-.05
    const orbit=Math.hypot(dx/.015,dy/.0106)
    const bowl=.1003-.437*dx-29*dx*dx-30*dy*dy
    z=mix(z,bowl-.0023*(1-smooth(orbit)),1-smooth((orbit-.78)/.58))
   }
   const opening=smooth((.033-ax)/.019)*q**2
   const gap=Math.exp(-((y+.028)**2)/.00014)*opening
   const tilt=.0018*Math.sin(74*x+id)*q+.0025*Math.sin(42*x)*gap
   coords.push(x,y+tilt+gap*(lower?-.003:.0025)-.022*beard,z)
   // Stretch less around the temples. The lip edges sample opposite sides
   // of the photographed mouth, leaving the teeth entirely in 3D.
   const sy=y>.05?eye-(y-.05)*2060:y>0?mix(nose,eye,y/.05):
    y>-.028?mix(nose,lip,-y/.028):mix(lip,chin,(-y-.028)/.058)
   const sx=cx+x*span/p.eyes*(1-.18*smooth((ax-.035)/.058))
   const sy2=sy+gap*(lower?13:-13)-22*beard
   // The photographed jaw tapers in from the tile edge. Fade to
   // procedural skin before the dark studio background reaches the cheek.
   const margin=31+(id===0?8:71)*smooth((sy2-260)/231)
   const mask=smooth((q-.23)/.33)*smooth((Math.min(sx,512-sx)-margin)/42)*smooth((sy2-5)/39)*smooth((511-sy2)/34)
   uv.push([(id%3+clamp(sx/512,.013,.987))/3,((id/3|0)+clamp(sy2/512,.013,.987))/2,mask])
   if(i){
    const u=(i-1)*n+j,v=(i-1)*n+(j+1)%n
    tri.push(u,v,u+n,v,v+n,u+n)
   }
  }
  const edge=lower?coords.length/3-n:0
  edges.push(Array.from({length:rim},(_,j)=>V().fromArray(coords,3*(edge+(j-halfLip+n)%n))))
  // Close the underside of the chin and crown. Both can come into view
  // when a hit throws the head back or the actor lands on the deck.
  const cap=lower?0:coords.length/3-n
  const centre=coords.length/3
  coords.push(0,lower?-.089-(id===0?.022:0):.1843,lower?.063:-.012)
  uv.push([.5,.5,0])
  for(let j=0;j<n;j++){
   const k=cap+j,m=cap+(j+1)%n
   if(lower)tri.push(centre,m,k)
   else tri.push(centre,k,m)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setIndex(tri);geo.computeVertexNormals()
  b.add(geo,0,0,0,0)
  const paint=b.pieces.at(-1).attributes.paint
  const normals=b.pieces.at(-1).attributes.normal
  for(let index=0;index<uv.length;index++){
   paint.setXYZ(index,...uv[index])
   if(!lower&&index<n)upperEdge[index]=V().fromBufferAttribute(normals,index)
   if(lower&&index>=centre-n&&index<centre&&Math.abs(coords[index*3])>.033){
    const v=upperEdge[index%n]
    normals.setXYZ(index,v.x,v.y,v.z)
   }
  }
  put(lower?jaw:head,lower?3:2)
 }
 // A continuous surface turned in behind the lips. The edge positions
 // and skinning weights match the two facial rings even at full extension.
 const pos=[],tri=[],paint=[]
 const depths=[0,.002,.006,.022,.059,.079,.059,.022,.006,.002,0]
 for(const [row,depth] of depths.entries()){
  const t=[0,.006,.014,.025,.17,.5,.83,.975,.986,.994,1][row]
  for(const [j,top] of edges[0].entries()){
   const bottom=edges[1][j],point=top.clone().lerp(bottom,t)
   const strength=smooth((.035-Math.abs(bottom.x))/.026)
   const centre=1-smooth((Math.abs(top.x)-.013)/.027)
   const z=depth*centre
   point.z-=z
   point.y+=Math.cos(t*Math.PI)*Math.min(z,.019)*.59
   const k=paint.length
   pos.push(point.x,point.y,point.z)
   paint.push([z/.079,t,1-strength*t])
   if(row&&j)tri.push(k-rim-1,k-1,k,k-rim-1,k,k-rim)
  }
 }
 const inner=new T.BufferGeometry()
 inner.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 inner.setIndex(tri);inner.computeVertexNormals()
 b.add(inner,0,0,0,0)
 const attr=b.pieces.at(-1).attributes.paint
 paint.forEach((value,k)=>attr.setXYZ(k,...value))
 put(jaw,6)
}


// Curved pinna with a rolled helix, a forked antihelix, recessed concha
// and soft lobule. The underside rolls back into the side of the skull.
function ear(b,skin,side,size){
 const xyz=[],tri=[],n=48
 for(let k=0;k<=23;k++)for(let j=0;j<n;j++){
  const t=TAU*j/n,r=k<=20?Math.max(.001,k/20):1-.14*(k-20)
  const u=Math.cos(t)*r,v=Math.sin(t)*r
  const ridge=(d,w)=>Math.exp(-(d*d)/(w*w))
  const lobe=ridge(u+.72,.34)
  const y=.018+size*.031*u
  const z=-.004-.007*u+v*(.017+.003*u-.002*lobe)
  const helix=.0054*ridge(r-.87,.124)*(1-.59*lobe)
  const inner=.004*ridge(r-.53,.11)*smooth((.25-v)*2.6)
  const fork=.0034*ridge(v-.64*u+.23,.104)*ridge(u-.32,.29)
  const bowl=.005*ridge(v-.14,.39)*ridge(u+.09,.44)
  const tragus=.0054*ridge(v-.52,.2)*ridge(u+.08,.28)
  const x=.094+.003*u-.007*v+helix+inner+fork+tragus-bowl+.003*lobe
  xyz.push(side*(k<=20?x:mix(x,.079,(k-20)/3)),y,z)
  if(k){
   const a=(k-1)*n+j,c=(k-1)*n+(j+1)%n
   if(side>0)tri.push(a,a+n,c+n,a,c+n,c)
   else tri.push(a,c+n,a+n,a,c,c+n)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setIndex(tri);geo.computeVertexNormals();b.add(geo,skin,0,0,0)
}

export function portrait(id){
 const p=crew[id],rand=rng(id*593+353)
 const root=new T.Group(),head=group(root),jaw=group(head),b=new Batch(true)
 root.name='chest';head.name='head';jaw.name='jaw'
 const put=(parent,kind=0)=>{b.finish(parent,null).userData.kind=kind}
 surface(b,head,jaw,put,id,p)
 for(const s of [-1,1])ear(b,p.skin,s,.95+.095*Math.sin(id+1.3))
 put(head,1)
 eyes(b,put,head,p,id)
 const teeth=mouth(b,put,head,jaw,id)
 const strands=groom(b,p,rand,skull);put(head,4)
 if(p.beard){whiskers(b,p,rand);put(jaw,4)}
 const geometry=bindCrew(root).geometry
 geometry.userData.strands=strands
 geometry.userData.teeth=teeth
 return geometry
}
