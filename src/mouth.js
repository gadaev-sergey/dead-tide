import * as T from 'three'
import {V,TAU,mix,clamp,smooth,rng} from './render.js'

// Local measurements in millimetres. Each row describes half an arcade,
// from the central incisor to the first molar: x,z,yaw, half-width, height.
const arcades=[
 [[4.29,112.5,.12,4.27,11.8],[11.85,110.95,.32,3.43,10.4],[18.54,107.39,.69,3.78,12.4],
  [23.67,101.4,1.02,3.74,9.3],[27.06,94.31,1.26,3.87,8.7],[29.21,85.63,1.39,4.97,8.4]],
 [[3.06,107.7,.12,3.04,9.1],[9.08,106.42,.3,3.22,9.4],[15.42,103.15,.59,3.62,10.5],
  [20.95,97.84,.93,3.62,9.4],[24.49,90.68,1.28,3.81,8.7],[26.69,82.08,1.39,4.83,8.3]]
]
// Missing teeth are deliberately asymmetric, and never mirrored by the jaw.
const missing=[[2,-5,9],[-4,7],[-2,11],[4,-9,8],[1,-3,10],[-1,3,-7,-10]]
const ridge=(x,w)=>Math.exp(-(x*x)/(w*w))
const signedPow=(x,r)=>Math.sign(x)*Math.abs(x)**r

// One indexed surface per organ, merged into the existing portrait draw.
function surface(b,cols,rows,point,flip=false,closed=true){
 const pos=[],attr=[],tri=[]
 const width=closed?cols:cols+1
 for(let j=0;j<=rows;j++)for(let i=0;i<width;i++){
  const [x,y,z,u,v,h=0,k=0]=point(i/cols,j/rows,i,j)
  pos.push(.001*x,.001*y,.001*z)
  attr.push(u,v,h,k)
  if(j&&(closed||i)){
   const a=j*width+i,c=i?a-1:a+width-1
   if(flip)tri.push(c-width,c,a,a,a-width,c-width)
   else tri.push(c-width,a-width,a,a,c,c-width)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setIndex(tri);geo.computeVertexNormals()
 b.add(geo,0,0,0,0)
 geo.setAttribute('paint',new T.Float32BufferAttribute(attr,4))
}

// Rounded roots broaden into a crown and then taper to the cutting edge.
// Incisors have three shallow lobes. Canines have a single offset cusp.
// The damage profile is cut into the geometry, including the biting edge.
function crown(b,tooth,rand){
 const {x,z,y,yaw,sign,w,length,index,age}=tooth
 const molar=index>2,fang=index===2
 const dx=(rand()-.5)*1.17,dz=(rand()-.5)*.81
 const chip=rand()<.42?(1.04+rand()*2.94):.18
 const cut=rand()*1.7-.85,tilt=(rand()-.5)*1.64
 const tone=rand(),decay=rand()
 const levels=[-.29,-.15,0,.13,.32,.56,.73,.85,.94,.984,1]
 surface(b,24,levels.length-1,(u,v,i,j)=>{
  const t=levels[j],a=TAU*u,X=signedPow(Math.sin(a),molar?.86:.644)
  const Z=signedPow(Math.cos(a),molar?.82:.61)
  const end=smooth((t-.86)/.14)
  const broad=.76+.235*smooth((t+.1)/.49)-.22*smooth((t-.75)/.25)
  const tip=fang?3.9*Math.abs(X-.13)**1.39:molar?1.64*(1-Math.abs(X*Z)):1.31*X**6+.23*Math.cos(X*8.6)
  const broken=chip*ridge(X-cut,.24)*smooth((t-.56)/.44)
  const depth=molar?4.1:fang?3.57:2.99
  const flute=.17*Math.cos(8.7*X)*smooth((Z+.2)/.94)
  const h=t*length+tilt*X*t-tip*smooth((t-.48)/.54)-broken
  const right=X*w*broad+dx*t
  const front=(depth*Z+flute)*(.8+.24*Math.sin(t*3.1)-(molar?.28:.52)*smooth((t-.48)/.52))*(1-.98*end)+dz*t
  return [x+right*Math.cos(yaw)+front*Math.sin(yaw),y+sign*h,
   z+front*Math.cos(yaw)-right*Math.sin(yaw),X,t,tone,clamp(decay*.7+age*.3+.135*broken)]
 },sign<0)
}

function gum(b,arch,sign){
 const path=new T.CatmullRomCurve3(arch.map(t=>V(t.x,t.y,t.z)))
 // A scalloped gingival cuff between adjacent roots. Empty sockets dip
 // under the rim instead of retaining a floating crown.
 const columns=11*10
 surface(b,16,columns,(u,v)=>{
  const t=v*11,i=Math.min(10,Math.floor(t)),s=t-i
  const left=arch[i],right=arch[i+1]
  const yaw=mix(left.yaw,right.yaw,s)
  const exposed=mix(+left.gone,+right.gone,smooth(s))
  const peak=Math.sin(Math.PI*s)**2
  const p=path.getPoint(v)
  const a=TAU*u
  const radius=mix(3.43,4.49,Math.abs(2*v-1))-.45*peak-.72*exposed
  const bulk=Math.cos(a)*radius-.44
  const up=Math.sin(a)*5.82-4.1+1.97*peak-1.6*exposed
  return [p.x+Math.sin(yaw)*bulk,p.y+up*sign,p.z+Math.cos(yaw)*bulk,
   v,Math.sin(a),peak,exposed]
 },sign>0)
}

function tongue(b){
 // The tip curves down behind the lower incisors. A broad base joins
 // the floor of the mouth. The median sulcus continues down the blade.
 surface(b,36,29,(u,t)=>{
  const a=u*TAU,X=Math.sin(a),Y=Math.cos(a)
  const tip=Math.sqrt(1-.9999*clamp((t-.74)/.26)**2)
  const breadth=(19.4+3.3*Math.sin(4.5*t))*tip
  const arch=Y*(10.2-5.3*t)*tip
  const groove=ridge(X,.123)*(1.36+.38*Math.cos(12*t))*smooth(Y)*tip
  return [X*breadth,-42.3+arch+2.25*Math.sin(t*3.45)+2.2*t-groove,
   41+58*t,X*tip,t,Y*tip,0]
 },true)
}

export function mouth(b,put,head,jaw,id){
 const rand=rng(3871+id*741)
 const aging=[.78,.42,.29,.45,.62,.94][id]
 const records=[]
 for(let row=0;row<2;row++){
  const bone=row?jaw:head,sign=row?1:-1,arch=[]
  for(const s of [-1,1])for(const [index,[cx,cz,a,r,h]] of arcades[row].entries()){
   const gone=missing[id].includes(s*(index+1+row*6))
   const length=h*(.92+.137*rand())
   const tooth={x:s*cx+(rand()-.5)*.29,y:(row?-38:-17.73)+(rand()-.5)*1.06,
    z:cz+(rand()-.5)*.94,yaw:s*a+(rand()-.5)*.25,sign,length,w:r*(.94+.08*rand()),index,age:aging,gone}
   arch.push(tooth)
   if(!gone)crown(b,tooth,rand)
  }
  put(bone,8)
  arch.sort((a,b)=>a.x-b.x)
  gum(b,arch,sign)
  put(bone,9)
  records.push(arch)
 }
 // Transverse palatal ridges and paired folds at the back of the mouth.
 surface(b,26,16,(u,t)=>{
  const x=2*u-1
  const y=-21+8.8*(1-x*x)-3*t+.47*Math.sin(44*t+2*x*x)
  return [x*(29-14*t),y,43+62*t,u,t,.3,0]
 },false,false)
 for(const s of [-1,1]){
  b.ball(0x642329,s*.015,-.029,.056,.008,.015,.008,.21,0,-s*.29,12)
 }
 b.ball(0x8c2935,0,-.021,.057,.0035,.0085,.004,.26,0,0,12)
 put(head,9)
 // The sublingual floor fills the crescent behind the lower incisors.
 b.ball(0x7d2630,0,-.045,.085,.025,.0076,.022,.035,0,0,22)
 put(jaw,9)
 tongue(b);put(jaw,7)
 // Thin bridges of moisture between the two dental arches. Their ends
 // are transformed by different bones and meet the enamel at every gape.
 for(let j=0;j<3;j++){
  const s=j===0?-1:1
  const x=s*(j===2?9.8+rand()*3:17.2+rand()*2.8)
  const z=j===2?111.6:106.7
  const shift=rand()*2.5-1.25
  const limit=j===2?.18+rand()*.07:.29+rand()*.13
  surface(b,6,16,(u,t)=>{
   const a=u*TAU,r=.226+.57*Math.abs(2*t-1)**6
   return [x+Math.sin(a)*r+t*shift,-22.3-t*12,z+Math.cos(a)*r-t*2.7,
    t,u,limit,j]
  },true)
 }
 put(jaw,12)
 return records
}

export const mouthVertex=`
  if(joint.y==7.){
   float t=paint.y;
   float tip=smoothstep(.35,.95,t);
   // Tongue base stays high. The blade cups and then draws back as
   // the jaw swings down, with a delayed recoil at the tip.
   pos.y+=.0021*mouthPose.x+.0021*mouthPose.y*tip-.0026*mimic.w
    +paint.x*paint.x*.0015*mouthPose.x;
   pos.z+=tip*(.0026*mouthPose.y-.003*mouthPose.x);
   pos.x+=tip*mouthPose.z*.0029;
   weight=.34*(1.-smoothstep(.0,.58,t));
  }
  if(joint.y==12.){
   float t=paint.x,k=4.*t*(1.-t);
   weight=1.-t;
   float tension=clamp(vision.w/paint.z,0.,1.);
   pos.x+=k*(.0011*sin(time*12.+paint.w*7.+salt)+.0016*mouthPose.z);
   pos.z-=k*.0026*(1.-tension);
   pos.y-=k*.0031*(1.-tension);
   anchor=pos;
  }
`

export const mouthFragment=`
 if(info.y>5.5){
  float kind=info.y;
  bool tooth=kind>7.5&&kind<8.5;
  float aperture=smoothstep(.018,.285,vision.w);
  if(kind>11.5){
   float thread=smoothstep(.046,.124,vision.w)*(1.-smoothstep(pigment.z-.052,pigment.z,mouthPose.w));
   if(thread<.02||mimic.w>.45)discard;
   float streak=.36+.64*pow(abs(sin(pigment.x*10.+pigment.w)),14.);
   vec3 tintS=vec3(.69,.78,.85)*(.53+.33*streak+bang);
   gl_FragColor=vec4(air(tintS,dist),thread*streak*.78);
   return;
  }
  vec2 coord=local.xy+local.z*vec2(.34,.69);
  float patches=fbm(coord*281.+salt*13.);
  float grain=texture2D(noiseMap,coord*4.6).r;
  float depth=smoothstep(.043,.115,local.z);
  float cheek=1.-smoothstep(.012,.036,abs(local.x));
  float wet=.69;
  float gloss=74.;
  float ao=mix(.17,.74,aperture)*(.44+.56*cheek);
  vec3 colour;
  float height=0.;
  if(tooth){
   float x=pigment.x,t=pigment.y,seed=pigment.z,damage=pigment.w;
   float root=1.-smoothstep(.07,.53,t+patches*.19-.135*damage);
   float edge=smoothstep(.74,1.04,t);
   float crack=abs(x-.89*sin(seed*54.)+.14*t+.052*(patches-.5)+.028*grain);
   float split=(1.-smoothstep(.016,.09,crack))*smoothstep(.54,.91,t)*smoothstep(.18,.67,damage);
   float crust=smoothstep(.69,1.03,patches*.72+damage*.47+.23*root+.18*abs(x));
   float enamel=1.-root*.47-.12*damage;
   vec3 dentin=mix(vec3(.74,.647,.466),vec3(.87,.818,.7),seed);
   colour=dentin*enamel*(.85+.22*patches+.073*grain);
   colour=mix(colour,vec3(.45,.245,.09),.34*root);
   colour=mix(colour,vec3(.20,.091,.04),.91*crust);
   colour=mix(colour,colour*vec3(.92,.98,1.07),edge);
   colour*=1.-.77*split;
   ao=(.58+.29*aperture)*(.21+.79*cheek)*(.23+.77*depth);
   ao*=1.-.58*smoothstep(.74,1.,abs(x));
   ao*=.38+.62*smoothstep(.0,.41,t);
   ao*=info.x==3.?.77:1.;
   height=.00003*sin(14.*x)+.000063*patches-.00021*split-.000095*crust;
   wet=.79-.28*crust;gloss=83.;
  }else if(kind>8.5){
   // Gum and soft palate. Scalloped papillae darken in the interdental gaps.
   float peak=pigment.z;
   colour=mix(vec3(.214,.056,.073),vec3(.55,.18,.17),patches);
   colour*=.95+.13*grain-.21*peak;
   height=.0002*patches+.000048*grain;
   ao=(.26+.43*aperture)*(.2+.8*cheek)*(.24+.76*depth);
   wet=.59;
  }else if(kind>6.5){
   float mid=abs(pigment.x+.012*(patches-.5));
   float groove=(1.-smoothstep(.016,.115,mid))*smoothstep(.18,.76,pigment.z);
   float buds=texture2D(tissue,local.xz*15.3).a;
   float coat=smoothstep(.52,.75,.81*patches+.23*grain)*smoothstep(.2,.8,pigment.z);
   colour=mix(vec3(.26,.061,.092),vec3(.58,.195,.205),patches);
   colour=mix(colour,vec3(.60,.426,.36),coat*.46);
   colour*=.78+.22*buds-.22*groove;
   height=.00011*buds+.00015*patches-.00024*groove;
   ao=(.24+.52*aperture)*(.34+.66*depth)*(.49+.51*cheek);
   ao*=.52+.48*smoothstep(.57,.93,pigment.y);
   wet=.67;gloss=86.;
  }else{
   // Inside of the lips, buccal wall and the shadowed throat.
   float rim=1.-smoothstep(.0,.133,pigment.x);
   float corner=1.-smoothstep(.23,.48,abs(pigment.y-.5));
   colour=mix(vec3(.35,.076,.083),vec3(.52,.144,.146),rim);
   colour*=.71+.48*patches;
   ao=(.24+.38*rim+.32*aperture)*(.95-.31*corner);
   ao*=exp(-1.68*pigment.x);
   height=.00016*patches;wet=.61*rim;
  }
  vec3 g=normalize(cross(dFdx(wp),dFdy(wp))+vec3(1.e-13));
  vec3 norm=foldNormal(normalize(mix(n,g,kind==6.?.56:.13)),height);
  float nv=max(0.,dot(norm,v));
  float beam=smoothstep(.67,.967,dot(-v,aim));
  vec3 reflectV=reflect(-v,norm);
  vec3 base=pow(max(colour,vec3(.01)),vec3(2.2));
  vec3 fill=vec3(.205,.143,.132)+vec3(.73,.765,.8)*(.31+.69*beam)*nv;
  vec3 fire=bang*vec3(4.,1.4,.36);
  fill+=fire*nv;
  vec3 wetLight=vec3(.87,.93,1.)*pow(max(0.,dot(reflectV,normalize(v+vec3(-.21,.32,0.)))),gloss)*(.31+.58*beam);
  wetLight+=vec3(.11,.145,.2)*pow(max(0.,reflectV.y),4.);
  vec3 sky=normalize(moon);
  fill+=vec3(.33,.49,.73)*max(0.,dot(norm,sky))*(.64+2.7*flash);
  for(int j=0;j<lightCount;j++){
   vec3 l=lamps[j]-wp;
   float d=dot(l,l);
   if(d<80.){
    vec3 incoming=tint[j]*projected(j,wp,norm,normalize(l))*9./(d+4.);
    fill+=incoming*max(0.,dot(norm,normalize(l)))*.66;
    wetLight+=incoming*pow(max(0.,dot(reflectV,normalize(l))),.56*gloss);
   }
  }
  vec3 lit=(base*fill+wetLight*wet*(.32+.58*grain))*ao;
  lit+=base*ao*(tooth?vec3(.04,.023,.011):vec3(.21,.053,.035));
  gl_FragColor=vec4(air(pow(max(lit,vec3(.000014)),vec3(.4545)),dist),1.);
  return;
 }
`
