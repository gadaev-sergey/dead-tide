import {grip} from './grip.js'
import {stock} from './stock.js'
import {forearm} from './forearm.js'
import {bow,roundEdges} from './casting.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {group,object,box,cyl,ring,plate,texture,materials,wrapUV,loft} from '../revolver/prop.js'
import {sample,ejection,exchange,cl,stroke,slowRate,emissions} from './motion.js'
import {muzzleEffects} from './flash.js'
const V=(...xyz)=>new T.Vector3(...xyz)
const {PI:pi,cos,sin,abs}=Math,tau=2*pi
const both=[-1,1]
function finishes(){
 const m=materials()
 const metal=(hex,roughness,metalness=.7)=>{
  const o=m.frame.clone()
  o.color.setHex(hex);o.roughness=roughness;o.metalness=metalness;o.roughnessMap=null
  return o
 }
 m.sand=metal(0x897863,.414,.81)
 m.champagne=metal(0xd3be9c,.364,.79)
 m.clay=metal(0x625546,.463,.71)
 m.tan=metal(0x756451,.445,.74)
 m.graphite=metal(0x353c3e,.414,.59)
 m.navy=metal(0x27323a,.396,.779)
 m.iron=metal(0x586773,.32,.82)
 m.poly=metal(0x282e30,.543,.19)
 m.slate=metal(0x42494c,.48,.32)
 m.paint=metal(0xe35313,.414,.17)
 m.caution=metal(0xb67538,.46,.39)
 // Vary abrasion, grain and specular response at different scales. The
 // material retains its colour under both warm and cool studio lights.
 let seed=9103
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const patina=texture(1024,1024,(ctx,w,h)=>{
  const raw=ctx.createImageData(w,h),a=raw.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x*tau/w,v=y*tau/h,k=4*(y*w+x)
   const stain=5*sin(6*u+2*cos(3*v))+4*sin(11*v+2*cos(9*u))+4*cos(35*v+sin(u*14))
   const value=212+stain+29*(rand()-.5)+rand()**7*26
   a[k]=a[k+1]=a[k+2]=value;a[k+3]=255
  }
  ctx.putImageData(raw,0,0)
  for(let i=0;i<7500;i++){
   const x=w*rand(),y=h*rand(),d=1+rand()**5*81
   const angle=i%3?rand()*.1:rand()*tau
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d*cos(angle),y+d*sin(angle))
   ctx.lineWidth=.25+rand()
   ctx.strokeStyle=rand()<.44?'#2a241b27':'#ffffff81'
   ctx.stroke()
  }
 },true)
 const rough=patina.clone()
 rough.colorSpace=T.NoColorSpace;rough.needsUpdate=true
 for(const mat of [m.sand,m.tan,m.clay,m.iron,m.slate,m.navy,m.poly,m.graphite]){
  mat.map=mat.bumpMap=patina;mat.bumpScale=mat===m.poly?.0038:.0019
  mat.roughnessMap=rough;mat.roughness*=1.178
 }
 return m
}
function screw(p,m,x,y,z,s,r=.08){
 const o=group(p,'Винт',x,y,z)
 if(s<0)o.rotation.y=pi
 cyl(o,m.pit,0,0,0,r*1.16,.02,'z',r*1.15,32)
 cyl(o,m.iron,0,0,.013,r,.033,'z',r*.87,32)
 cyl(o,m.pit,0,0,.028,r*.527,.005,'z',r*.55,6).rotation.z=x*4
}
function socket(p,m,x,y,z,s){
 const obj=group(p,'Антабка',x,y,z)
 if(s<0)obj.rotation.y=pi
 cyl(obj,m.black,0,0,0,.214,.06)
 cyl(obj,m.pit,0,0,.032,.144,.01)
 ring(obj,m.iron,0,0,.029,.16,.022)
 ring(obj,m.steel,0,0,.04,.113,.007)
}
function tube(p,m,points){return loft(p,m,points.map(([x,r])=>[x,0,r]))}

// Dark ceramic wave inset into the casting.
function crest(p,m,x,y,z,s){
 const o=group(p,'Бурун',x,y,z)
 if(s<0)o.rotation.y=pi
 const outline=[[-.34,.011],[-.186,.242,.184,.242,.34,.011],[.199,-.201,-.201,-.201,-.34,.011]]
 plate(o,m.clay,outline,.014,0,.005)
 plate(o,m.navy,outline,.019,.008,.008).scale.set(.929,.896,1)
 plate(o,m.champagne,[[-.227,-.03],[-.067,-.019,-.091,.139,.118,.074],
  [.036,.067,.034,-.037,.215,-.029],[.067,-.127,.014,.026,-.09,-.027],[-.169,-.078,-.227,-.03]],.006,.022,.002)
}
function receiver(p,m){
 const o=group(p,'Ствольная коробка')
 const shape=[[-2.965,.185],[-2.956,.564,-2.841,.664,-2.481,.664],[1.756,.664],
  [2.223,.657,2.411,.404,2.399,.025],[2.375,-.434,2.093,-.57,1.767,-.556],
  [1.459,-.551,1.244,-.436,.795,-.432],[-2.487,-.432],[-2.887,-.421,-2.967,-.226,-2.965,.185]]
 const port=[[-2.18,.162],[-2.18,.334,-2.019,.351],[-.364,.351],[-.191,.35,-.181,.244,-.068,.244],
  [1.382,.244],[1.703,.236,1.704,-.199,1.387,-.209],[-.058,-.209],
  [-.189,-.209,-.208,-.324,-.373,-.324],[-2.012,-.324],[-2.184,-.31,-2.18,-.171]]
 const channel=[[-2.413,.066],[-2.357,.292,-2.041,.349,-1.62,.349],
  [-.174,.362,1.52,.332,1.871,.219],[2.063,.17,2.023,.014,1.813,-.008],
  [1.271,-.074,.789,-.019,.368,-.172],[-.031,-.315,-1.614,-.292,-2.046,-.205],
  [-2.235,-.168,-2.449,-.107,-2.413,.066]]
 // Mirror the same convex wall around the window and the scalloped recess.
 const roll=y=>.023-.165*y*y-.529*Math.max(0,y-.229)**2-.36*Math.max(0,-y-.166)**2
 for(const s of both){
  const curve=y=>s*roll(y)
  bow(plate(o,m.sand,shape,.172,s*.576,.048,[s===1?channel:port]),curve)
  const fillet=[[-2.872,.466],[-2.825,.579,-2.753,.668,-2.579,.686],[1.903,.686],
   [2.174,.673,2.253,.511,2.301,.364],[2.074,.481,1.915,.469,1.532,.471],
   [-2.397,.482],[-2.651,.479,-2.739,.404,-2.872,.466]]
  bow(plate(o,m.tan,fillet,.109,s*.624,.029),curve,.047)
  const lower=[[-2.873,-.293],[-2.665,-.442,-2.582,-.443,-2.282,-.454],[.907,-.454],
   [1.367,-.452,1.476,-.587,1.869,-.573],[2.248,-.561,2.321,-.416,2.396,-.31],
   [2.402,-.633,2.227,-.811,2.018,-.879],[1.441,-1.05,1.156,-.837,.609,-1.029],
   [.313,-1.139,-.132,-1.156,-.648,-1.069],[-2.267,-.979],[-2.664,-.934,-2.812,-.65,-2.873,-.293]]
  bow(plate(o,m.graphite,lower,.157,s*.54,.044),y=>-s*.177*(y+.611)**2)
  const trim=[[-1.004,-.554],[.599,-.534],[.826,-.531,1.056,-.477,1.273,-.541],[1.68,-.668,1.918,-.694,2.188,-.614],
   [2.07,-.846,1.701,-.893,1.385,-.861],[.981,-.812,.815,-.851,.565,-.948],[.309,-1.051,-.131,-1.056,-.848,-.955]]
  bow(plate(o,m.tan,trim,.093,s*.604,.032),y=>-s*.244*(y+.699)**2)
  screw(o,m,-2.667,.021,s*.684,s,.11)
  screw(o,m,2.194,.024,s*.682,s,.106)
  for(const [x,y] of [[-2.423,-.262],[1.816,-.323],[.3,-.747],[1.794,-.751]])screw(o,m,x,y,(y<-.5?.651:.658)*s,s,.073)
 }
 box(o,m.navy,-.33,.005,.365,4.981,.791,.208,.039)
 box(o,m.pit,-.454,.014,.261,4.017,.708,.128,.018)
 box(o,m.graphite,-.226,.466,0,5.209,.337,.891,.142)
 box(o,m.navy,-2.548,0,0,.648,1.017,1.09,.176)
 box(o,m.navy,1.986,.052,0,.596,.844,1.038,.16)
 for(const y of [.205,-.161]){
  box(o,m.iron,-.765,y,.142,2.966,.044,.123,.02)
  box(o,m.frame,-1.052,y,.073,1.989,.018,.011,.004)
 }
 // Relieved inner panel with tapering flutes and an undercut shadow.
 bow(plate(o,m.clay,channel,.101,.529,.022),roll)
 const ribs=[[-2.254,.064],[-2.057,.279,-1.562,.298,-.135,.268],[.663,.244,1.377,.215,1.729,.121],
   [1.332,.079,.625,.102,.164,-.083],[-.29,-.24,-1.882,-.181,-2.144,-.027]]
 const flutes=[[-.971,.144],[-1.011,.023]].map(([x,y],i)=>{
  const tip=.072-.152*abs(i-1)
  return [[-2.02+i*.089,y*.697+.013],[-1.69,y+.029,x-.322,y+.048,x,y+.047],
   [tip,y+.024],[tip-.048,y-.024],[x,y-.032],[-1.445,y-.039,-1.779,y*.697-.019,-2.02+i*.089,y*.697+.013]]
 })
 // The two visible banks lie either side of the lever.
 const marks=[.45,.699,.948,1.197].map((x,i)=>[[x,.093+i*.01],[x+.059,.19],[x+.132,.19],[x+.076,.093+i*.01]])
 bow(plate(o,m.navy,ribs,.062,.589,.016,[...flutes,...marks]),roll)
 for(const s of both){
  // Recessed selector, enamel position markers and raised thumb paddle.
  cyl(o,m.pit,1.041,-.75,s*.657,.232,.057)
  cyl(o,m.iron,1.041,-.75,s*.69,.193,.08)
  cyl(o,m.graphite,1.041,-.75,s*.728,.162,.055)
  plate(o,m.navy,[[.931,-.704],[.93,-.61,1.116,-.625],[1.524,-.756],[1.654,-.816,1.57,-1,1.421,-.965],[1.011,-.846],[.924,-.806,.931,-.704]],.137,s*.786,.034)
  for(let i=0;i<4;i++)box(o,m.iron,1.245+i*.08,-.783-i*.025,s*.86,.033,.131,.026,.011).rotation.z=-.29
  for(const [x,y,a] of [[.692,-.792,1.52],[.802,-.512,-.73],[1.121,-.476,.311]])
   box(o,a>1?m.bone:m.signal,x,y,s*.646,.04,.083,.012,.005).rotation.z=a
  box(o,m.paint,1.054,-.733,s*.86,.097,.022,.011,.004).rotation.z=-.276
 }
 box(o,m.navy,.884,-.732,0,2.834,.554,1.029,.089)
 // Bell-shaped magazine skirt around an open socket. The rear edge climbs
 // into the swept guard and leaves the path of both magazines unobstructed.
 for(const s of both){
  const skirt=[[-2.759,-.451],[-2.55,-.436,-1.229,-.42,-.942,-.462],[-.57,-.522,-.501,-.701,-.51,-.922],
   [-.539,-1.157,-.457,-1.244,-.473,-1.357],[-.544,-1.47,-1.693,-1.382,-2.588,-1.523],
   [-2.749,-1.466,-2.478,-1.205,-2.759,-.451]]
  const inset=[[-2.429,-.759],[-2.25,-.61,-1.72,-.586,-1.27,-.637],[-.924,-.683,-.77,-.853,-.894,-1.034],
   [-1.012,-1.198,-2.01,-1.316,-2.27,-1.227],[-2.449,-1.166,-2.546,-.891,-2.429,-.759]]
  const swell=y=>s*(.026+.087*(y+1)-.088*(y+.817)**2+.059*Math.exp(-(((y+1.452)/.131)**2)))
  bow(plate(o,m.tan,skirt,.16,s*.544,.044,[inset]),swell,.041)
  bow(plate(o,m.clay,inset,.102,s*.536,.02),swell)
  const base=plate(o,m.sand,inset,.046,s*.57,.013)
  bow(base,swell)
  crest(o,m,-1.659,-.908,.629*s,s)
  for(const x of [-2.239,-1.128])screw(o,m,x,-.905,.625*s,s,.053)
  const lip=[[-2.666,-1.442],[-2.135,-1.365,-1.291,-1.412,-.48,-1.32],[-.426,-1.404,-.441,-1.502],
   [-1.692,-1.572,-2.22,-1.503,-2.714,-1.637],[-2.731,-1.549,-2.666,-1.442]]
  bow(plate(o,m.graphite,lip,.255,s*.555,.043),y=>-s*.39*(y+1.464)**2)
 }
 for(const x of [-2.54,-.571]){
  const h=x<-1?1.095:.94
  box(o,m.navy,x,-.464-h*.5,0,.175,h,.972,.068)
  box(o,m.graphite,x,-.417-h,0,.267,.191,1.243,.084)
 }
 plate(o,m.navy,[[-.525,-1.053],[-.286,-1.213,-.461,-1.788,-.125,-1.996],
  [.085,-2.125,.611,-2.109,.827,-2.037],[1.176,-1.928,1.139,-1.305,1.424,-1.012],
  [.87,-.954],[.192,-.964,-.226,-.989,-.525,-1.053]],.352,0,.038,[
  [[-.285,-1.146],[-.125,-1.294,-.32,-1.768,.023,-1.873],[.243,-1.944,.587,-1.929,.752,-1.866],
   [.988,-1.776,.896,-1.293,1.097,-1.099],[.753,-1.097,.193,-1.175,-.285,-1.146]]
 ])
 const trigger=group(p,'Спуск',.462,-1.024)
 plate(trigger,m.iron,[[-.128,.029],[.03,-.39,-.115,-.591,-.335,-.719],
  [-.291,-.79,-.077,-.699],[.178,-.473,.185,-.197,.146,.051]],.201,0,.021)
 const release=group(p,'Защёлка магазина',-.423,-.782,-.652)
 box(release,m.black,0,0,0,.515,.314,.161,.071)
 box(release,m.iron,0,0,-.088,.384,.237,.061,.03)
 for(let j=0;j<5;j++)box(release,m.navy,-.14+j*.07,0,-.123,.041,.203,.018,.007)
 const latch=group(p,'Рычаг',-.419,-.348,.693)
 plate(latch,m.graphite,[[-.151,-.383],[-.16,-.598,.154,-.571,.145,-.399],[.059,-.082,.071,.122,.111,.326],[-.098,.375],[-.049,.101,-.06,-.166,-.151,-.383]],.197,0,.04)
 box(latch,m.black,-.026,.321,.071,.397,.291,.164,.053)
 for(let j=0;j<4;j++)box(latch,m.iron,-.027,.223+j*.064,.161,.311,.025,.014,.006)
 screw(latch,m,0,-.198,.099,1,.072)
 const bolt=group(p,'Затвор')
 box(o,m.navy,.696,.016,-.259,2.053,.537,.07,.029)
 box(bolt,m.iron,-.859,.012,-.385,2.700,.698,.149,.061)
 box(bolt,m.steel,-1.152,.102,-.461,1.941,.334,.035,.017)
 box(bolt,m.edge,-1.203,.19,-.481,1.773,.063,.023,.011)
 box(bolt,m.navy,-1.161,-.117,-.47,1.715,.111,.023,.011)
 box(bolt,m.steel,-1.36,-.117,-.488,1.182,.058,.021,.008)
 box(bolt,m.black,-2.021,0,-.467,.061,.617,.022,.009)
 for(let j=0;j<3;j++)box(bolt,m.blue,-.819+.117*j,.055,-.485,.061,.161,.024,.009).rotation.z=.319
 // Bevels, collar and ribbed pull knob move as one with the slide.
 cyl(bolt,m.graphite,-.302,.02,-.658,.128,.429)
 cyl(bolt,m.iron,-.302,.02,-.865,.16,.135)
 cyl(bolt,m.navy,-.302,.02,-1.11,.216,.386,'z',.184)
 for(let j=0;j<5;j++)ring(bolt,m.graphite,-.302,.02,-.962-j*.067,.191+.005*j,.016)
 screw(bolt,m,-.302,.02,-1.305,-1,.123)
 return {trigger,release,latch,bolt}
}

function optic(root,m){
 const o=group(root,'Коллиматор',.53,0)
 roundEdges(plate(o,m.navy,[[-1.105,.875],[-1.149,1.038,-.896,1.196,-.709,1.238],[.443,1.215],
  [.759,1.198,1.061,1.109,1.036,.863]],1.017,0,.081))
 roundEdges(plate(o,m.graphite,[[-.929,1.096],[-.758,1.33,-.517,1.353],[-.069,1.327],
  [.567,1.304,.799,1.297,.869,1.086]],1.137,0,.069))
 box(o,m.black,.444,1.329,0,.762,.164,.698,.081)
 for(const s of both){
  box(o,m.iron,.001,.922,s*.539,2.088,.219,.12,.028)
  for(const x of [-.779,.765])screw(o,m,x,.929,s*.608,s,.077)
  plate(o,m.graphite,[[-.879,1.051],[-.748,1.123,-.727,1.57,-.515,1.59],
   [-.232,1.447,.136,1.372,.459,1.257],[.609,1.204,.649,1.062]],.131,s*.58,.039)
  cyl(o,m.black,.222,1.209,s*.725,.257,.205)
  cyl(o,m.iron,.222,1.209,s*.827,.197,.041)
  for(let i=0;i<24;i++){
   const a=tau*i/24
   box(o,m.graphite,.222+.253*cos(a),1.209+.253*sin(a),s*.737,.029,.031,.161,.008).rotation.z=a
  }
  screw(o,m,.222,1.209,s*.852,s,.105)
  box(o,m.champagne,.205,1.381,s*.851,.022,.059,.013,.004)
 }
 const hood=group(o,'Рамка',-.371,1.832)
 hood.rotation.z=-.109
 const outline=[[-.622,-.638],[-.639,-.364,-.709,-.086,-.637,.179],
  [-.484,.738,.484,.738,.637,.179],[.709,-.086,.639,-.364,.622,-.638]]
 const cut=[[-.489,-.356],[-.554,-.123,-.564,.111,-.451,.242],
  [-.24,.491,.24,.491,.451,.242],[.564,.111,.554,-.123,.489,-.356],
  [.433,-.481,-.433,-.481,-.489,-.356]]
 const curve=y=>-.162*Math.max(0,y+.34)**2
 const shell=bow(plate(hood,m.navy,outline,.584,0,.046,[cut]),curve,.048)
 shell.rotation.y=-pi/2
 for(const s of both){
  const lining=bow(plate(hood,m.iron,outline,.035,0,.013,[cut]),curve,.048)
  lining.rotation.y=-pi/2;lining.position.x=s*.283
  lining.scale.set(.949,.963,1)
  plate(hood,m.graphite,[[-.248,-.521],[-.219,-.143,-.221,.105,-.077,.147],
   [.058,.176,.178,.113,.25,-.083],[.224,-.378,.175,-.484,.03,-.52]],.123,s*.681,.043)
  screw(hood,m,-.017,-.142,s*.746,s,.086)
 }
 const lens=new T.MeshPhysicalMaterial({color:0x365568,metalness:.34,roughness:.089,
  transparent:true,opacity:.25,side:T.DoubleSide,depthWrite:false,iridescence:.9,
  iridescenceThicknessRange:[225,405],clearcoat:.71,clearcoatRoughness:.068})
 const glass=bow(plate(hood,lens,cut,.031,0,.007),y=>-.12*y*y,.04)
 glass.rotation.y=-pi/2;glass.castShadow=false;glass.receiveShadow=false
 const dot=object(hood,new T.SphereGeometry(.027,24,12),new T.MeshBasicMaterial({color:0xff3609,toneMapped:false}),.061,0,0)
 dot.name='a30-dot';dot.castShadow=false
 const halo=ring(hood,new T.MeshBasicMaterial({color:0xff3f0b,toneMapped:false,transparent:true,opacity:.73}),.06,0,0,.137,.009,'x')
 halo.castShadow=false
 for(const z of [-.239,.239]){
  box(o,m.rubber,.688,1.408,z,.238,.067,.129,.03)
  cyl(o,m.signal,.824,1.299,z,.021,.083,'x')
 }
}

function cartridge(p,m,spent){
 const o=group(p,spent?'Стреляная гильза':'Патрон')
 tube(o,m.brass,[[-.456,.091],[-.448,.097],[-.331,.097],[-.248,.135],[.341,.143],
  [.367,.119],[.389,.117],[.401,.144],[.441,.144],[.456,.131],[.456,.047]])
 ring(o,m.bronze,.456,0,0,.105,.006,'x')
 ring(o,m.bronze,.455,0,0,.059,.006,'x')
 cyl(o,m.bright,.457,0,0,.053,.01,'x')
 if(spent){
  cyl(o,m.pit,.463,0,0,.017,.007,'x')
  tube(o,m.bronze,[[-.329,.078],[-.449,.081],[-.456,.092]])
  cyl(o,m.pit,-.331,0,0,.079,.011,'x')
 }else tube(o,m.copper,[[-.78,.001],[-.761,.024],[-.688,.056],[-.608,.078],[-.533,.09],[-.442,.091]])
 return o
}

// Curved magazine. Use one continuous bend for body, ribs and witness windows
// so that the highlights run along the length of the stamping.
function magazine(parent,m,full){
 const mag=group(parent,full?'Полный магазин':'Пустой магазин')
 const body=group(mag,'Корпус'),rows=[]
 // Bend the complete stamping around one shared arc. The neck stays straight,
 // while even the end cap and the witness windows follow the changing tangent.
 function mould(mat,y,w,h,depth,r,x=0,z=0,target=body){
  const mesh=box(target,mat,0,0,0,w,h,depth,r)
  let g=mesh.geometry
  if(h>1){
   const b=new T.BoxGeometry(w,h,depth,12,54,10),p=b.attributes.position
   const inner=V(w,h,depth).multiplyScalar(.5).subScalar(r),lo=inner.clone().negate(),v=V(),a=V(),n=V()
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);a.copy(v).clamp(lo,inner)
    n.copy(v).sub(a)
    if(n.lengthSq()<1e-10)n.fromBufferAttribute(b.attributes.normal,i)
    n.normalize();v.copy(a).addScaledVector(n,r)
    p.setXYZ(i,...v);b.attributes.normal.setXYZ(i,...n)
   }
   mesh.geometry=b;g.dispose();g=b
  }
  const pos=g.attributes.position,n=g.attributes.normal,R=8.45,neck=-1.538
  for(let i=0;i<pos.count;i++){
   const X=x+pos.getX(i),Y=y+pos.getY(i),Z=z+pos.getZ(i)
   const t=Math.min(0,Y-neck)/R,a=sin(t),b=cos(t)
   const nx=n.getX(i),ny=n.getY(i)/(1+(t<0?X/R:0)),nz=n.getZ(i)
   const inv=1/Math.hypot(nx,ny,nz)
   n.setXYZ(i,(nx*b-ny*a)*inv,(ny*b+nx*a)*inv,nz*inv)
   pos.setXYZ(i,(R+X)*b-R,t<0?neck+(R+X)*a:Y,Z)
  }
 }
 mould(m.poly,-2.889,1.574,4.087,.717,.148)
 mould(m.graphite,-1.712,1.602,.119,.783,.056)
 mould(m.navy,-1.815,1.593,.054,.749,.024)
 mould(m.graphite,-4.604,1.597,.371,.773,.105)
 mould(m.poly,-4.876,1.68,.37,.829,.127)
 mould(m.navy,-4.891,1.739,.187,.873,.089)
 mould(m.graphite,-5.012,1.614,.144,.809,.069)
 for(const s of both){
  for(const x of [-.505,-.172,.142]){
   mould(m.navy,-3.123,.207,2.426,.068,.031,x,s*.344)
   mould(m.slate,-3.114,.149,2.31,.081,.039,x,s*.361)
   mould(m.graphite,-3.111,.087,2.232,.026,.012,x,s*.396)
  }
  mould(m.slate,-3.102,.265,2.395,.079,.035,.485,s*.349)
  mould(m.navy,-3.115,.231,2.344,.062,.025,.485,s*.378)
  mould(m.pit,-3.11,.168,2.207,.034,.016,.485,s*.398)
  for(let i=0;i<9;i++){
   const y=-2.165-i*.235
   if(full){
    const row=rows[i]??=group(mag,'Окно '+i)
    mould(m.bronze,y,.154,.172,.028,.013,.485,s*.413,row)
    mould(m.brass,y+.038,.155,.044,.019,.008,.485,s*.422,row)
   }else if(i%2===0)mould(m.iron,y,.146,.032,.019,.007,.485,s*.419)
  }
  for(let i=0;i<6;i++)mould(m.navy,-4.587,.085,.202,.048,.023,-.53+i*.207,s*.379)
  mould(m.caution,-4.881,.322,.07,.029,.012,.287,s*.437)
 }
 for(const x of [-.748,.75])mould(m.graphite,-3.106,.108,2.56,.566,.052,x,0)
 mould(m.rubber,-5.083,1.21,.062,.435,.03)
 for(const s of both){
  box(body,m.navy,0,-.778,s*.306,1.573,.282,.116,.045)
  box(body,m.iron,0,-.651,s*.25,1.257,.082,.154,.027)
 }
 box(body,m.graphite,.736,-.752,0,.102,.203,.566,.026)
 box(body,full?m.black:m.slate,0,-.843,0,1.416,.06,.491,.024)
 const top=group(mag,'Верхние патроны')
 if(full)for(const d of [1,-1]){
  const live=cartridge(top,m,false)
  live.position.set(.085,-.623+.068*d,d*.138)
  bake(live)
 }
 bake(body)
 return {mag,fill(count){
  top.visible=count>0
  if(full)top.children[1].visible=count>1
  for(let i=0;i<rows.length;i++)rows[i].visible=i<Math.ceil(count/2)-6
 }}
}

// Bake only parts which share a transform. The glazing, moving bolt, trigger,
// cases and the two magazines can still be animated independently.
function bake(part){
 part.updateWorldMatrix(true,true)
 const inverse=part.matrixWorld.clone().invert(),buckets=new Map()
 part.traverse(o=>{
  if(!o.isMesh||o.material.transparent||!o.castShadow)return
  const g=o.geometry
  if(o.material.map&&!o.userData.noWrap)wrapUV(g,2.86)
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
  const list=buckets.get(o.material)||[]
  list.push(o);buckets.set(o.material,list)
 })
 for(const [mat,list] of buckets){
  object(part,mergeGeometries(list.map(o=>o.geometry)),mat)
  for(const o of list){o.removeFromParent();o.geometry.dispose()}
 }
}
function fade(part){
 const materials=[]
 part.traverse(o=>{
  if(o.isMesh){
   o.material=o.material.clone()
   o.material.transparent=true
   materials.push(o.material)
  }
 })
 return a=>{
  part.visible=a>.001
  for(const m of materials)m.opacity=cl(a)
 }
}
const shoulder=V(7.74,-.45,0)
function displacement(s,q,pos){
 q.setFromEuler(new T.Euler(-.29*s.tilt-.013*s.yaw,.096*s.tilt-.011*s.yaw,-.035*s.kick-.033*s.rise+.063*s.tilt-.012*s.tap))
 pos.copy(shoulder).applyQuaternion(q).negate().add(shoulder)
 pos.x+=.216*s.kick+.152*s.rise-.19*s.tilt
 pos.y+=.279*s.tilt+.08*s.tap
}

export function rifle({studioFX=true}={}){
 const root=new T.Group(),m=finishes(),fixed=group(root,'Корпус')
 root.name='Бурун А-30'
 forearm(fixed,m,{screw,socket,tube});stock(fixed,m,{screw,socket,tube});optic(fixed,m);grip(fixed,m)
 const {trigger,release,latch,bolt}=receiver(fixed,m)
 for(const o of [trigger,release,latch,bolt])root.add(o)
 bake(fixed)
 const old=magazine(root,m,!studioFX),next=magazine(root,m,true)
 const empty=old.mag,fresh=next.mag
 const cases=Array.from({length:5},()=>cartridge(root,m,true))
 for(const o of [bolt,...cases])bake(o)
 // In first person the exchange takes place below the frame. Opaque
 // materials keep the depth test intact at the magazine lips and windows.
 const visibility=mag=>studioFX?fade(mag):a=>{mag.visible=a>0}
 const emptyAlpha=visibility(empty),freshAlpha=visibility(fresh),alpha=studioFX?cases.map(fade):null
 for(const casing of cases)casing.visible=false
 const gases=studioFX?muzzleEffects(root):null
 const inverse=new T.Quaternion(),offset=V(),turn=new T.Quaternion(),orient=new T.Quaternion()
 function placeMag(o,fresh,opacity,t){
  const k=exchange(t,fresh)
  o.position.set(-1.55+k.x,k.y,k.z)
  o.rotation.set(k.rx,k.ry,k.rz)
  opacity(k.opacity)
 }
 function pose(s=sample('shot',0)){
  displacement(s,root.quaternion,root.position)
  trigger.rotation.z=s.wind*.349
  latch.rotation.x=s.latch*.335
  release.position.z=-.652+s.release*.088
  bolt.position.x=stroke*s.bolt
  placeMag(fresh,true,freshAlpha,s.clip==='reload'?s.t:2.39)
  placeMag(empty,false,emptyAlpha,s.clip==='reload'?s.t:2.39)
  next.fill(s.remaining??30-s.ages.filter(age=>age>.056).length)
  old.fill(s.previous??0)
  if(!studioFX)return
  inverse.copy(root.quaternion).invert()
  for(let i=0;i<cases.length;i++){
   const age=s.ages[i],o=cases[i]
   if(age===undefined||age<.016||age>=.697){o.visible=false;continue}
   alpha[i]((.697-age)/.1)
   const k=ejection(age,i)
   o.position.set(k.x,k.y,k.z)
   o.rotation.set(k.rx,k.ry,k.rz)
   if(age>.034){
    // After clearing the port, no later recoil impulse can disturb the flight.
    const launch=sample(s.clip,emissions[s.clip][i]+.034/(s.clip==='bolt'?slowRate:1))
    displacement(launch,turn,offset)
    o.position.applyQuaternion(turn).add(offset).sub(root.position).applyQuaternion(inverse)
    o.quaternion.premultiply(orient.multiplyQuaternions(inverse,turn))
   }
  }
  gases?.(s.ages)
 }
 pose()
 return {root,pose,trigger,bolt,release,latch,empty,fresh,cases,materials:m}
}
