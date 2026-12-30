import * as T from 'three'
import {group,object,box,cyl,ring,plate} from '../revolver/prop.js'

const V=(...xyz)=>new T.Vector3(...xyz)
const {PI,abs,sin,cos}=Math
const signed=(a,p)=>Math.sign(a)*abs(a)**p

// Cross-sections [station, crown, underside, half-width]. The seam runs
// underneath the comb, with a continuous normal and a separate UV at each end.
function contour(parent,mat,sections,steps,power,warp=null){
 const row=new T.CatmullRomCurve3(sections.map(([x,hi,lo])=>V(x,hi,lo)),false,'catmullrom',.36)
 const span=new T.CatmullRomCurve3(sections.map(([x,,,z])=>V(x,z,0)),false,'catmullrom',.36)
 const g=new T.BufferGeometry(),pos=[],uv=[],index=[],n=64
 for(let i=0;i<=steps;i++){
  const t=i/steps,{x,y:hi,z:lo}=row.getPoint(t),w=span.getPoint(t).y
  for(let j=0;j<=n;j++){
   const a=j*2*PI/n
   const y=(hi+lo)/2-(hi-lo)/2*signed(cos(a),power),z=-w*signed(sin(a),power)
   const k=i*(n+1)+j
   pos.push(warp?warp(x,y,z):x,y,z)
   uv.push(x/2.5,j/n)
   if(i&&j)index.push(k-n-2,k-n-1,k-1,k-n-1,k,k-1)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 const normal=g.attributes.normal
 for(let i=0;i<=steps;i++){
  const k=i*(n+1),v=V().fromBufferAttribute(normal,k).add(V().fromBufferAttribute(normal,k+n)).normalize()
  normal.setXYZ(k,...v);normal.setXYZ(k+n,...v)
 }
 object(parent,g,mat).userData.noWrap=true
}

function buttpad(p,m){
 // Every layer follows the same concave shoulder line, including the ribs.
 const warp=(x,y,z)=>x+.073*(y+.72)**2-.091*z*z
 const top=.491,bottom=-2.584
 contour(p,m.navy,[[7.751,.104,-2.208,.263],[7.841,.369,-2.41,.481],
  [7.967,top,bottom,.562],[8.045,top,bottom,.579],[8.093,.439,-2.532,.544]],36,.71,warp)
 contour(p,m.clay,[[8.04,.459,-2.539,.563],[8.067,.485,-2.583,.582],
  [8.102,.479,-2.577,.581],[8.12,.421,-2.524,.544]],12,.71,warp)
 contour(p,m.rubber,[[8.087,.457,-2.56,.566],[8.114,.505,-2.615,.595],
  [8.228,.525,-2.619,.607],[8.332,.482,-2.56,.598],[8.394,.371,-2.467,.551],
  [8.428,.141,-2.243,.448],[8.434,-.236,-1.884,.298],[8.435,-1.032,-1.034,.001]],52,.73,warp)
 for(let i=0;i<16;i++){
  const y=.304-.18*i,w=.828-.142*(y+1.06)**2
  // Curvature of the raised tread matches the crown of the moulded pad.
  const tread=box(p,m.poly,0,0,0,.094,.069,w,.031)
  const g=tread.geometry,v=g.attributes.position
  for(let j=0;j<v.count;j++){
   const h=y+v.getY(j),z=v.getZ(j)
   v.setXYZ(j,warp(8.43+v.getX(j)-.112*z*z-.009*(y+1.03)**4,h,z),h,z)
  }
  g.computeVertexNormals()
 }
}

export function stock(root,m,{screw,socket,tube}){
 const p=group(root,'Приклад')
 for(const s of [-1,1]){
  plate(p,m.navy,[[2.144,.579],[2.718,.558,2.833,.251],[2.833,-.211],
    [2.717,-.524,2.111,-.807]],.243,s*.43,.049)
  screw(p,m,2.52,.153,s*.551,s,.137)
  screw(p,m,2.453,-.346,s*.551,s,.098)
 }
 cyl(p,m.navy,2.677,-.008,0,.326,1.144,'y')
 for(const y of [.464,.291,-.139,-.493])ring(p,m.steel,2.677,y,0,.322,.016,'y')
 tube(p,m.graphite,[[2.558,.398],[2.831,.428],[2.911,.428],[2.982,.396],[3.307,.393],[3.362,.347],[5.738,.347]])
 for(const x of [3.03,3.124,3.217])ring(p,m.iron,x,0,0,.39,.01,'x')
 box(p,m.navy,4.294,-.371,0,2.05,.212,.419,.063)
 for(let i=0;i<5;i++)cyl(p,m.pit,3.62+i*.215,-.477,0,.064,.007,'y')

 // A single cast web with a swept lower strut, a thinning waist and a
 // through-slot at the heel. Its concave sides narrow below the socket.
 const shell=[[4.227,.034],[4.708,.293,7.596,.24,7.922,.159],
  [7.985,-.704,7.961,-1.526,8.126,-2.396],[8.011,-2.56,7.62,-2.468],
  [7.243,-2.389,6.437,-1.694,5.641,-1.345],[4.742,-1.006,4.318,-.969,4.226,-.507]]
 const hollow=[[5.537,-.89],[5.685,-.686,6.428,-.731,6.852,-.674],
  [7.137,-.656,7.229,-.768,7.263,-1.052],[7.28,-1.403,7.488,-1.888,7.224,-1.865],
  [6.985,-1.826,6.641,-1.51,6.05,-1.244],[5.743,-1.106,5.435,-1.019,5.537,-.89]]
 const eye=[[7.543,-.943],[7.556,-.791,7.78,-.808,7.791,-.952],
  [7.856,-1.77],[7.868,-1.923,7.616,-1.933,7.604,-1.782]]
 const web=plate(p,m.tan,shell,.961,0,.062,[hollow,eye])
 const g=web.geometry,a=g.attributes.position,n=g.attributes.normal,v=V()
 for(let j=0;j<a.count;j++){
  const x=a.getX(j),y=a.getY(j),z=a.getZ(j)
  const waist=Math.exp(-((y+1.558)**2)/.516)
  const swell=Math.exp(-((x-7.55)**2)/.532)
  const f=.99-.229*waist+.081*swell
  a.setZ(j,z*f)
  // Transform the original face normals as well. The unsplit triangles of
  // the plate would otherwise give the swept sides a faceted appearance.
  v.fromBufferAttribute(n,j)
  v.z/=f
  v.x+=v.z*z*.162*(x-7.55)*swell/.532
  v.y-=v.z*z*.458*(y+1.558)*waist/.516
  n.setXYZ(j,...v.normalize())
 }

 // Curved cheek rest and a recessed lower carrier beneath the overhang.
 contour(p,m.graphite,[[4.011,-.081,-.093,.003],[4.018,.238,-.323,.322],
  [4.091,.366,-.445,.458],[4.248,.409,-.57,.544],[4.584,.441,-.617,.572],
  [5.346,.459,-.554,.57],[6.522,.424,-.437,.566],[7.397,.394,-.368,.537],
  [7.807,.335,-.314,.479],[7.964,.199,-.258,.436],[8.007,.021,-.132,.276]],64,.77)
 contour(p,m.poly,[[4.156,.116,.112,.002],[4.235,.226,-.133,.344],
  [4.39,.38,-.275,.539],[4.666,.531,-.327,.617],[5.102,.619,-.278,.658],
  [5.787,.652,-.188,.673],[6.568,.656,-.091,.655],[7.233,.63,-.007,.631],
  [7.547,.585,.043,.591],[7.788,.475,.095,.483],[7.881,.298,.186,.266],[7.89,.23,.229,.001]],76,.78)
 for(const s of [-1,1]){
  cyl(p,m.navy,7.555,-.464,.477*s,.279,.139,'z')
  socket(p,m,7.555,-.464,.556*s,s)
  cyl(p,m.clay,7.811,-2.204,.439*s,.144,.09,'z')
  screw(p,m,7.811,-2.204,.483*s,s,.101)
  cyl(p,m.graphite,4.69,-.517,.486*s,.203,.151,'z')
  screw(p,m,4.69,-.517,.564*s,s,.131)
 }
 // Separate thumb lever with a rolled edge under the front of the comb.
 plate(p,m.navy,[[4.312,-.581],[4.87,-.732],[5.472,-1.176],
  [5.374,-1.292,5.156,-1.261],[4.782,-1.186,4.397,-1.053,4.296,-.847]],.629,0,.055)
 for(let j=0;j<7;j++){
  const t=j/6
  box(p,m.graphite,4.522+.658*t,-1.106-.211*t+.039*t*t,0,.061,.084,.631,.027).rotation.z=-.31+.11*t
 }
 buttpad(p,m)
}
