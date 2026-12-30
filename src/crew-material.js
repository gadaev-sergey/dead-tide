import {visibility} from './light-shader.js'
import {fingerCount} from './hands.js'
import {mouthVertex,mouthFragment} from './mouth.js'
import {eyeControls,eyeVertex,eyeFragment,scleraMap} from './ocular.js'
import {skinMaps,skinShader,skinDetail} from './skin.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {uniform,common,rng,clamp,smooth,mix,V} from './render.js'
import {hairVertex,hairFragment} from './groom.js'
import {controls,muscles,eyeSurface} from './face-shader.js'
import faces from '../assets/faces.png'
import clothing from '../assets/workwear.png'
import skinFile from '../assets/skin.png'

const loader=new T.TextureLoader()
const faceMap=loader.load(faces),hideMap=loader.load(skinFile),clothesMap=loader.load(clothing)
faceMap.flipY=clothesMap.flipY=false
clothesMap.anisotropy=4
hideMap.wrapS=hideMap.wrapT=T.MirroredRepeatWrapping
faceMap.anisotropy=hideMap.anisotropy=4

// Tileable RG tangent normals, B perceptual roughness, A cavity occlusion.
// Integrate coarse folds with a diagonal twill or a finer irregular pore field.
function relief(seed,weave){
 const rand=rng(seed),n=512,size=n*n
 const height=new Float32Array(size),rough=new Float32Array(size),pixels=new Uint8Array(size*4)
 const index=(x,y)=>(x&511)+((y&511)<<9)
 for(let pitch=64;pitch>1;pitch>>=1){
  const grid=Float32Array.from({length:size},()=>rand()-.5)
  for(let y=0;y<n;y++){
   const j=y-y%pitch,v=smooth((y-j)/pitch)
   for(let x=0;x<n;x++){
    const i=x-x%pitch,u=smooth((x-i)/pitch),idx=index(x,y)
    const at=k=>mix(grid[index(i,k)],grid[index(i+pitch,k)],u)
    const value=mix(at(j),at(j+pitch),v)
    height[idx]+=value*Math.sqrt(pitch)*(weave?.69:.36)
    rough[idx]+=value*.14
   }
  }
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=index(x,y)
  height[i]+=(rand()-.5)*.24+(weave?.16*Math.sin((x+y%4)*Math.PI*.5)*Math.cos(y*Math.PI*.5):0)
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=index(x,y),h=(a,b)=>height[index(x+a,y+b)]
  const slopeX=h(-1,0)-h(1,0),slopeY=h(0,-1)-h(0,1)
  const ao=.94+Math.min(0,h(0,0)*4-h(3,0)-h(-3,0)-h(0,3)-h(0,-3))*.055
  pixels[i*4]=clamp(.5+slopeX*.21)*255
  pixels[i*4+1]=clamp(.5+slopeY*.21)*255
  pixels[i*4+2]=clamp((weave?.57:.42)+rough[i],.19,.89)*255
  pixels[i*4+3]=clamp(ao,.3,1)*255
 }
 const map=new T.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
 return map
}
let pores,fabric,skin,vessels

// Vertices stay in local bone space. A second coordinate in the parent bind
// frame gives flexible elbows and an unbroken cheek when the jaw opens.
export const joints=['hips','chest','head','jaw',...[-1,1].flatMap(s=>['arm','elbow','hand','leg','calf','foot'].map(key=>key+s))]
export function bindCrew(root){
 const meshes=[]
 root.traverse(obj=>{if(obj.isMesh)meshes.push(obj)})
 for(const m of meshes){
  const bone=m.parent,g=m.geometry,part=joints.indexOf(bone.name),parent=joints.indexOf(bone.parent.name)
  const {flex,weights}=m.userData
  const {position:p}=g.attributes,attr=new Float32Array(p.count*4),rest=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   let weight=0
   if(flex==='hand'){
    attr.set(weights.subarray(i*4,i*4+4),i*4);rest.set([x,y,z],i*3)
    continue
   }
   if(flex==='sleeve'||flex==='trousers'){
    const arm=flex==='sleeve',length=arm?.319:.433
    if(y<-.17){
     const u=(length+y)/(arm?.082:.095)
     attr.set([part,0,part+1,smooth(.5-.5*u)],i*4)
     rest.set([x,length+y,z],i*3)
     continue
    }
    // The top of the deltoid rolls with the moving shoulder. Keep only
    // the inner seam anchored to the chest as the arm swings overhead.
    const inner=smooth(.56-x*Math.sign(bone.position.x)*6)
    weight=arm?smooth((y+.119)/.196)*(.19+.58*inner):.64*smooth((y+.115)/.16)
   }else if(flex==='pad')weight=smooth(.49+y/.15)
   else if(flex==='fixed')weight=0
   else if(m.userData.kind===3){
    // Weld the split rings at both corners and behind the ears. Only
    // the front of the lower lip follows the jaw all the way to its rim.
    const lip=smooth((.035-Math.abs(x))/.026)*smooth((z-.06)/.023)
    weight=(1-lip)*smooth((y+.074)/.039)
   }
   else if(m.userData.kind===6)weight=g.attributes.paint.getZ(i)
   else if(/^(elbow|calf|hand|foot)/.test(bone.name))weight=.5*smooth((y+.086)/.106)
   else if(bone.name.startsWith('arm'))weight=.48*smooth((y+.109)/.18)
   const chain=g.attributes.chain
   if(chain)attr.set([part,4,chain.getX(i),chain.getY(i)],i*4)
   else attr.set([part,m.userData.kind,Math.max(0,parent),weight],i*4)
   rest.set([x+bone.position.x,y+bone.position.y,z+bone.position.z],i*3)
  }
  g.setAttribute('joint',new T.BufferAttribute(attr,4));g.setAttribute('rest',new T.BufferAttribute(rest,3))
  if(g.attributes.flow){
   g.setAttribute('rest',g.attributes.flow)
   g.deleteAttribute('flow');g.deleteAttribute('chain')
  }
  m.removeFromParent()
 }
 // Lay translucent fibre edges over opaque cheeks, beard roots and scalp.
 meshes.sort((a,b)=>Number(a.userData.kind===4)-Number(b.userData.kind===4))
 const geometry=mergeGeometries(meshes.map(m=>m.geometry))
 geometry.boundingSphere=new T.Sphere(V(0,.84,0),3.12)
 return {rig:root,geometry}
}
const vertexShader=muscles+eyeControls+`
 attribute vec4 joint,paint;
 attribute vec3 rest;
 uniform mat4 pose[${joints.length+fingerCount}];
 uniform float time,salt,buildX,hairFloor;
 uniform vec3 lag;
 uniform highp sampler2D fibres;
 uniform float closeHair,viewportH,helmet;
 varying vec3 wp,N,local,strandDir;
 varying float fibreAlpha;
 varying vec4 pigment;
 varying vec2 info;
 void main(){
  float weight=joint.y==4.?0.:joint.w;
  mat4 a=pose[int(joint.x)],b=pose[int(joint.y==4.?0.:joint.z)];
  vec3 pos=position,anchor=rest,normalLocal=normal;
  if(joint.x==1.){
   pos.x*=buildX;
   normalLocal.x/=buildX;
  }else if(joint.z==1.)anchor.x+=(rest.x-position.x)*(buildX-1.);
  if(joint.y==1.&&(joint.x==5.||joint.x==11.)){
   // Distribute pronation along the radius rather than twisting a single
   // ring at the wrist. The last centimetre follows wrist flexion too.
   mat4 palm=pose[int(joint.x+1.)];
   vec3 z=normalize(palm[2].xyz);
   float swing=atan(dot(z,a[0].xyz),dot(z,a[2].xyz));
   float roll=swing*smoothstep(.095,.253,-position.y);
   mat2 twist=mat2(cos(roll),-sin(roll),sin(roll),cos(roll));
   pos.xz=twist*pos.xz;
   normalLocal.xz=twist*normalLocal.xz;
   if(position.y<-.231){
    float align=smoothstep(.231,.256,-position.y);
    mat3 wrist=transpose(mat3(a))*mat3(palm)/dot(a[0].xyz,a[0].xyz);
    vec3 jointCentre=vec3(0.,-.261,0.);
    pos=mix(pos,jointCentre+wrist*(position-jointCentre),align);
    normalLocal=mix(normalLocal,wrist*normal,align);
   }
  }
  if(joint.y==2.||joint.y==3.||joint.y==6.){
   vec3 delta=sculptFace(position);
   if(joint.y==6.)delta*=1.-paint.x;
   pos+=delta;anchor+=delta;
  }
  ${mouthVertex}
  ${eyeVertex}
  vec4 p=mix(a*vec4(pos,1.),b*vec4(anchor,1.),weight);
  if(joint.y==0.&&joint.x>=4.&&joint.z==joint.x+1.&&weight>0.&&weight<1.){
   // Correct joint volume lost by linear skinning around the hinge.
   vec3 radial=vec3(0.,0.,anchor.z);
   vec3 arc=mix(mat3(a)*radial,mat3(b)*radial,weight);
   p.xyz+=arc*clamp(length(mat3(a)*radial)/max(.0001,length(arc))-1.,0.,.49);
  }
  ${hairVertex}
  wp=p.xyz;local=position;info=joint.xy;pigment=paint;
  if(joint.x>=16.)info.x=joint.x<31.?6.:12.;
  if(joint.y==10.||joint.y==11.){
   local=pos;
   strandDir=transpose(mat3(a))*(cameraPosition-wp);
  }
  if(joint.x==1.&&joint.y==1.){
   // Locate the top of the neck relative to the skull even when the head
   // has rotated back against the collar during a fall.
   mat3 head=mat3(pose[2]);
   strandDir=(transpose(head)*(wp-pose[2][3].xyz))/
     vec3(dot(head[0],head[0]),dot(head[1],head[1]),dot(head[2],head[2]));
  }
  N=normalize(mix(mat3(a)*normalLocal,mat3(b)*normalLocal,weight));
  gl_Position=projectionMatrix*viewMatrix*p;
 }`
const fragmentShader=common+controls+eyeControls+visibility+`
 varying vec3 wp,N,local,strandDir;
 varying float fibreAlpha;
 varying vec2 info;
 varying vec4 pigment;

 uniform sampler2D hideMap,faceMap,pores,fabric,clothesMap,tissue,water,vessels;
 uniform vec3 complexion,hairTint,dye;
 uniform float cloth,helmet;
 uniform vec4 wounds[6];
 uniform vec3 paths[6];
 uniform float salt,opacity,buildX;
 const float PI=3.14159265;
 float sq(float x){return x*x;}
 ${skinShader}
 // Trowbridge-Reitz distribution, Schlick Fresnel, correlated Smith masking.
 vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 base,float rough,float metal){
  vec3 h=normalize(l+v);
  float nl=max(dot(n,l),0.),nv=max(dot(n,v),.025),nh=max(dot(n,h),0.);
  float a2=sq(sq(rough));
  float D=a2/(PI*sq(nh*nh*(a2-1.)+1.));
  float vis=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 F=mix(vec3(.032),base,metal);
  F+=(1.-F)*pow(clamp(1.-dot(v,h),0.,1.),5.);
  return ((1.-F)*(1.-metal)*base/PI+F*min(5.,D*vis))*nl;
 }
 vec3 reliefNormal(vec3 n,vec2 uv,vec2 slopes){
  vec3 X=dFdx(wp),Y=dFdy(wp);
  vec2 u=dFdx(uv),v=dFdy(uv);
  vec3 a=cross(Y,n),b=cross(n,X);
  vec3 t=a*u.x+b*v.x,s=a*u.y+b*v.y;
  return normalize(n+(t*slopes.x+s*slopes.y)*inversesqrt(max(1.e-14,max(dot(t,t),dot(s,s)))));
 }
 void main(){
  if(opacity<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>opacity)discard;
  vec3 n=normalize(N),v=normalize(cameraPosition-wp);
  float dist=length(eye-wp);
  if(info.x==1.&&info.y==1.){
   vec3 cavity=(strandDir-vec3(0.,-.038,.077))*vec3(22.,20.,16.);
   if(dot(cavity,cavity)<1.)discard;
  }
  bool flesh=info.y>.5&&info.y<3.5;
  bool face=info.y>1.5&&info.y<3.5;
  bool hair=info.y>3.5&&info.y<4.5;
  ${hairFragment}
  ${eyeFragment}
  ${mouthFragment}
  float threadWeight=clamp(-pigment.w,0.,1.);
  bool textile=!flesh&&!hair&&((pigment.r>.999&&pigment.g>.999)||threadWeight>.0);
  vec2 uv=vec2(local.x+.62*local.z,local.y+.35*local.z);
  if(flesh){
   vec3 h=local;
   if(info.x==1.)h.z-=.099;
   if(face)h.z+=.009;
   float radius=face?.104:info.x==1.?.076:.042;
   uv=vec2(radius*atan(h.x,h.z+.00001),h.y);
   if(face)uv.y+=.16*local.z;
   if(!face&&info.x==2.)uv=vec2(.79*abs(h.x)-.82*h.z,h.y);
   if(info.x>3.5){
    float part=mod(info.x-4.,6.);
    if(part==2.)uv=vec2(local.x+.28*local.z,local.y+.32*local.z);
    else uv.x=radius*atan(local.z,(info.x<10.?-1.:1.)*local.x+.00001);
   }
  }
  // Cylindrical mapping keeps the weave continuous round a flexed arm.
  // Place its seam on the inside, away from the back of the hand.
  float limb=mod(info.x-4.,6.);
  bool limbCloth=info.x>=4.&&!flesh&&(limb==0.||limb==3.);
  if(limbCloth){
   float side=info.x<10.?-1.:1.;
   uv=vec2(.073*atan(local.z,side*local.x+.00001),local.y);
  }else if(info.x>=4.&&textile){
   float side=info.x<10.?-1.:1.;
   vec2 polar=vec2(.068*atan(local.z,side*local.x+.00001),local.y);
   uv=mix(vec2(local.x,local.z),polar,smoothstep(.038,.081,length(local.xz)));
  }
  vec2 offset=vec2(salt,.772*(face?2.:info.x));
  vec2 tile=uv*(flesh?4.7:2.6)+offset;
  vec4 map=flesh?texture2D(pores,tile):texture2D(fabric,tile);
  float dirt=fbm(uv*16.+offset*71.);
  float flecks=texture2D(noiseMap,tile*1.6).r;
  float streak=fbm(uv*vec2(102.,8.)+offset*11.);
  vec3 raw=texture2D(hideMap,uv*2.35+offset*.38).rgb;
  vec3 colour=pigment.rgb;
  float metal=0.,rough=map.b,ao=map.a;
  float wet=smoothstep(.43,.64,.59*streak+.41*dirt);
  float stain=0.,scalp=0.,albedoL=0.,creases=0.,coat=0.,thin=0.;
  if(flesh){
   float vein=abs(fbm(uv*42.+offset+.15*streak)-.49);
   float infection=(1.-smoothstep(.004,.033,vein))*smoothstep(.38,.62,dirt);
   colour=complexion*(.48+.65*raw.g+.093*flecks);
   float facial=0.;
   if(info.x>3.5){
    float blood=clamp(pigment.g,0.,1.);
    float wrinkles=max(pigment.b,0.);
    colour*=pigment.r*mix(vec3(1.),vec3(.87,.57,.53),blood);
    ao*=.97-.25*wrinkles;
    if(limb==2.){
     float tip=smoothstep(.062,.161,-local.y);
     stain+=tip*.34*smoothstep(.41,.72,dirt+.19*blood);
     if(pigment.b<-.5){
      float nail=-pigment.b-1.;
      float chipped=smoothstep(.46,.79,dirt+.15*streak);
      colour=mix(vec3(.286,.202,.151),vec3(.735,.643,.45),.23+.46*nail+.29*flecks);
      colour*=.93-.54*chipped;
      ao*=.65+.35*smoothstep(.0,.21,nail);
      rough=.33;stain*=.24;
     }
    }
   }
   if(face){
    // Project in bind space. Underlying scanned albedo carries stubble,
    // pigment variation, brows and under-eye folds along with the skin.
    vec3 portrait=texture2D(faceMap,pigment.rg).rgb;
    float value=dot(portrait,vec3(.39,.46,.15));
    albedoL=value;
    // Suppress highlights inside deep wrinkles, keep the wet edges bright.
    rough+=pigment.b*(.4-value)*.24;
    facial=pigment.b;
    ${eyeSurface}
    creases=wrinkle;
    float jaw=length(vec2(local.x*17.,(local.y+.042)*22.));
    float drip=smoothstep(.49,.75,fbm(local.xy*vec2(167.,8.)+offset*11.));
    float scab=length((local.xy-vec2(.055*sin(salt*7.),.023*sin(salt*2.7)))*vec2(46.,32.));
    float crack=abs(local.x+.49*local.y-.079*sin(salt)+.006*(streak-.5));
    float scar=(1.-smoothstep(.0008,.0032,crack))*smoothstep(.48,.6,dirt)*facial;
    stain+=scar*.71;creases+=.66*scar;
    ao*=1.-scar*.49;
    stain+=facial*(.45*(1.-smoothstep(.49,1.39,jaw+.58*dirt-.5*drip))
      +.84*(1.-smoothstep(.45,1.09,scab+.93*dirt-.67*streak))
      +.28*drip*(1.-smoothstep(-.032,.043,local.y)));
    // Follicles below the locks blend into a higher, irregular hairline.
    float hairline=features.y-.085*(1.-clamp(local.z/.109,-1.,1.));
    scalp=features.z*smoothstep(hairline-.012,hairline+.008,local.y+.016*(streak-.5)+.011*(flecks-.5));
    if(features.y>.18)scalp*=1.-smoothstep(-.02,.054,local.z);
    if(features.y>.15)scalp*=1.-.91*smoothstep(.103,.171,local.y+.036*(dirt-.5));
    if(features.z<.7)scalp*=.59+.41*smoothstep(.24,.67,flecks);
   }
   vec3 pallor=vec3(dot(colour,vec3(.33,.51,.16)))*vec3(.94,1.02,1.01);
   colour=mix(colour,pallor,.29);
   colour*=mix(vec3(.59)+.73*raw,vec3(1.),.43);
   colour*=mix(vec3(1.),vec3(.75,.63,.74),infection);
   colour=mix(colour,hairTint*(.49+.71*flecks),scalp);
   if(features.z<.7)colour*=1.-scalp*(.24+.52*flecks);
   stain+=smoothstep(.06,.32,raw.r-raw.g)*.78;
   stain*=1.-scalp;
  }else{
   metal=(colour.b>colour.r&&colour.r>.32)?.71:.015;
   if(textile){
    colour=dye;
    if(cloth==1.)rough*=.73;
    if(cloth==3.&&(info.x>1.5||info.x<.5))colour=mix(colour,vec3(.16,.196,.21),.76);
    if(info.x>3.5){
     // Use the unprinted fabric below the pockets for sleeves and trousers.
     vec2 patchUV=abs(fract(uv*vec2(1.47,1.66)+offset*.57)*2.-1.);
     vec2 swatch=vec2(.05,.61)+patchUV*vec2(.38,.29);
     float sampleL=texture2D(clothesMap,(swatch+vec2(cloth==1.?1.:0.,0.))*.5).g;
     colour*=.38+sampleL*1.01;
     ao*=.77+sampleL*.37;
    }
    if(info.y>4.5){
     vec2 st=vec2(local.x*2.36+.5,(.584-local.y)*1.95);
     vec2 origin=vec2(mod(cloth,2.),floor(cloth*.5));
     vec3 clothMap=texture2D(clothesMap,(origin+clamp(st,.012,.988))*.5).rgb;
     float print=dot(clothMap,vec3(.27,.59,.14));
     float visible=smoothstep(.008,.066,local.z)*(1.-smoothstep(.42,.51,abs(st.x-.5)));
     float strap=(cloth==3.||cloth==1.)?1.-smoothstep(.26,.41,print):0.;
     float trim=smoothstep(.72,.89,print);
     vec3 dyed=mix(dye*1.65,vec3(1.13),max(strap,trim))*clothMap;
     colour=mix(colour,dyed,visible);
     ao*=mix(1.,.62+.6*print,visible);
     rough+=visible*(.11*strap-.09*trim);
    }
   }
   if(threadWeight>0.){
    vec3 trim=clamp((pigment.rgb-threadWeight)/max(.001,1.-threadWeight),0.,1.);
    colour=mix(trim,colour,smoothstep(.27,.69,threadWeight));
   }
   if(limbCloth&&textile){
    float line=abs(local.z+.006+.006*sin(local.y*12.));
    float seam=1.-smoothstep(.002,.006,line);
    float stitch=(1.-smoothstep(.0005,.0018,abs(line-.0035)))*smoothstep(.1,.45,sin(1040.*local.y));
    float weave=1.-smoothstep(.0007,.003,length(fwidth(local)));
    colour*=(.97-.36*seam)+.71*weave*stitch;
    float joint=local.y+(limb==0.?.319:.433);
    ao*=1.-.19*exp(-sq(joint*15.))*(.5+.5*sign(limb==0.?local.z:-local.z));
   }
   if(info.x>3.5&&limb==5.){
    float wear=smoothstep(.052,.185,local.z)*smoothstep(.38,.62,dirt);
    colour+=vec3(.116,.095,.072)*wear;
    colour*=.53+.47*smoothstep(-.075,-.009,local.y);
   }
   colour*=.59+.59*dirt+.13*flecks;
   float grime=smoothstep(.42,.715,dirt*.42+streak*.29+raw.r*.29);
   colour*=1.-grime*.53;
   if(info.x>.5&&info.x<1.5){
    float bib=length(vec2((local.x+.045)*3.95,(local.y-.59)*3.1));
    float runoff=fbm(vec2(uv.x*128.,uv.y*8.)+offset*5.);
    stain+=.86*(1.-smoothstep(.22,.99,bib+.91*dirt-.86*runoff));
   }
   stain+=smoothstep(.58,.8,dirt*.58+streak*.3+.12*flecks);
  }
  float impact=0.;
  for(int j=0;j<6;j++){
   vec4 hit=wounds[j];
   bool distal=limbCloth&&abs(hit.w-info.x-1.)<.1;
   if(abs(hit.w-info.x)<.1||distal||(info.x==3.&&hit.w==2.)){
    vec3 travel=local*vec3(info.x==1.?buildX:1.,1.,1.)-hit.xyz;
    if(distal)travel.y+=limb==0.?.319:.433;
    vec3 d=paths[j];
    vec3 crossSection=travel-d*clamp(dot(travel,d),-.028,.156);
    float r=length(crossSection*vec3(1.,.81,1.));
    float speck=.046*(flecks-.5)+.112*(dirt-.5);
    impact+=1.-smoothstep(.009,.077,r+speck);
    colour*=.36+.64*smoothstep(.011,.026,r+speck*.33);
   }
  }
  stain=clamp(stain+impact,0.,1.);
  rough=clamp(rough-.09*wet-.115*stain,.22,.85);
  colour*=1.-(flesh?.095:.19)*wet;
  colour=mix(colour,vec3(.286,.055,.033)*(.35+dirt),stain*.93);
  colour*=1.-.61*smoothstep(.63,1.23,impact);
  if(face){
   vec3 g=cross(dFdx(wp),dFdy(wp));
   n=normalize(mix(n,g*inversesqrt(max(1.e-22,dot(g,g))),.38*max(mimic.x,max(mimic.y,mimic.z))));
  }
  n=reliefNormal(n,tile,(map.rg*2.-1.)*(flesh?.39:.51));
  ${skinDetail}
  vec3 base=pow(max(colour,vec3(.004)),vec3(2.2));
  #ifdef PROJECTORS
  vec3 lamp=handPos-wp;
  #else
  vec3 lamp=eye-wp;
  #endif
  vec3 f=normalize(lamp);
  float beam=smoothstep(.74,.988,dot(-f,aim));
  #ifdef PROJECTORS
  beam=smoothstep(.87,.982,dot(-f,aim));
  #endif
  float rim=pow(1.-max(0.,dot(n,v)),3.);
  vec3 light=base*(vec3(.14,.213,.28)*(.83+.46*n.y)+.08);
  vec3 key=flesh?dermal(n,v,normalize(moon),base,rough,coat,thin):brdf(n,v,normalize(moon),base,rough,metal);
  float open=transmittance(lightCount,wp,n,dot(n,normalize(moon)),false);
  light+=vec3(.65,.825,1.)*key*(2.6+flash*6.)*open;
  vec3 torch=flesh?dermal(n,v,f,base,max(rough,.39),coat,thin):brdf(n,v,f,base,max(rough,.4),metal);
  light+=torch*torchVisibility(wp,n)*
    (vec3(.73,.88,.93)*beam*3.2/(1.+dist*dist*.025)+bang*vec3(29.,9.,2.)/(1.+dist*dist));
  for(int j=0;j<lightCount;j++){
   vec3 l=lamps[j]-wp;
   float d=dot(l,l);
   if(d<145.){
    vec3 fill=flesh?dermal(n,v,normalize(l),base,rough,coat,thin):brdf(n,v,normalize(l),base,rough,metal);
    #ifdef PROJECTORS
    light+=tint[j]*fill*min(5.,max(0.,92./(d+6.)-.604))*projected(j,wp,n,normalize(l));
    #else
    light+=tint[j]*fill*max(0.,49./(d+3.)-.33);
    #endif
   }
  }
  light+=vec3(.058,.096,.134)*rim*(.45+.53*n.y+.46*wet)*(flesh?.56:1.);
  light+=vec3(.122,.182,.24)*pow(max(0.,reflect(-v,n).y),5.)*(1.-rough);
  light*=ao;
  light*=1.-.68*scalp;
  if(flesh){
   light=light*vec3(1.16,1.064,1.02)+base*vec3(.079,.042,.032);
   if(face)light*=1.-.18*smoothstep(.1,.14,local.y);
  }
  light+=max(0.,pigment.w)*colour;
  vec3 rgb=pow(max(vec3(.0),light),vec3(.4545));
  gl_FragColor=vec4(air(rgb,dist),1.);
 }`
export function crewMaterial(U,parts){
 pores??=relief(7861,false);fabric??=relief(382,true);skin??=skinMaps();vessels??=scleraMap()
 const uniforms={...U,buildX:uniform(1),pores:uniform(pores),fabric:uniform(fabric),hideMap:uniform(hideMap),faceMap:uniform(faceMap),
  tissue:uniform(skin.tissue),water:uniform(skin.water),helmet:uniform(0),
  clothesMap:uniform(clothesMap),cloth:uniform(0),dye:uniform(V()),
  vessels:uniform(vessels),vision:uniform(new T.Vector4()),mouthPose:uniform(new T.Vector4()),
  mimic:uniform(new T.Vector4()),eyes:uniform(new T.Vector4()),lips:uniform(V()),
  lag:uniform(V()),hairFloor:uniform(-100),fibres:uniform(null),closeHair:uniform(0),
  features:uniform(new T.Vector4()),complexion:uniform(V()),hairTint:uniform(V()),
  pose:uniform(joints.map(key=>parts[key].matrixWorld).concat(Array.from({length:fingerCount},()=>new T.Matrix4()))),salt:uniform(0),opacity:uniform(1),
  paths:uniform(Array.from({length:6},()=>V())),
  wounds:uniform(Array.from({length:6},()=>new T.Vector4(0,0,0,-1)))}
 return new T.ShaderMaterial({defines:U.lightVP?{PROJECTORS:1}:{},vertexShader,fragmentShader,uniforms,blending:T.CustomBlending,
  blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor})
}
