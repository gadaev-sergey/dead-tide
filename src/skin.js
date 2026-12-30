import * as T from 'three'
import {clamp,rng} from './render.js'

// A periodic 76 mm patch, sampled on the moving skin. Build once for the
// whole cast. Slopes integrate to zero in the mip chain at gameplay range.
export function skinMaps(){
 const n=512,count=n*n,random=rng(9812)
 const height=new Float32Array(count),pigment=new Float32Array(count)
 const drops=new Float32Array(count),oil=new Float32Array(count)
 const at=(x,y)=>(x&511)+((y&511)<<9)
 const texture=bytes=>{
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.anisotropy=4
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  return map
 }
 function spot(cx,cy,rx,ry,fn){
  for(let y=Math.ceil(cy-ry);y<=cy+ry;y++)for(let x=Math.ceil(cx-rx);x<=cx+rx;x++){
   const u=(x-cx)/rx,v=(y-cy)/ry,q=u*u+v*v
   if(q<1)fn(at(x,y),q,u,v)
  }
 }
 for(let i=0;i<count;i++)height[i]+=(random()-.5)*.064
 // Slightly elliptical follicles with a raised, asymmetric lip.
 for(let i=0;i<15800;i++){
  const r=.86+1.93*random()**2,depth=.1+.34*random()
  spot(random()*n,random()*n,r,r*(1+random()*.56),(j,q,u,v)=>{
   const pit=(1-q)**3
   height[j]+=depth*(.16*(1+v)*q*(1-q)*4-pit)
   oil[j]+=depth*pit
  })
 }
 // Short intersecting furrows break up the grain. Longer branching
 // capillaries sit under it and only affect the colour of the dermis.
 function trace(x,y,angle,length,size,strength,blood){
  const turn=random()-.5
  for(let i=0;i<length;i++){
   const t=i/length,r=size*(.35+.65*Math.sin(Math.PI*t))
   spot(x,y,r,r,(j,q)=>{
    const a=strength*(1-q)**2*(1-t*.54)
    if(blood)pigment[j]=Math.min(1,pigment[j]+a*.47)
    else height[j]-=a
   })
   if(blood&&length>51&&(i===24||i===46))trace(x,y,angle+.92*(i===24?1:-1),29,r*.72,strength*.84,true)
   angle+=turn*.019+(random()-.5)*(blood?.52:.16)
   x+=Math.cos(angle);y+=Math.sin(angle)
  }
 }
 for(let i=0;i<1400;i++)trace(random()*n,random()*n,(i%3)*1.047+random()*.57,6+random()*26,1+random()*1.34,.04*random()+.01,false)
 for(let i=0;i<29;i++)trace(random()*n,random()*n,6.28*random(),62+random()*38,1.28+random()*1.9,.27+random()*.62,true)
 for(let i=0;i<370;i++){
  const r=1.6+random()**3*9,s=.1+random()*.64
  spot(random()*n,random()*n,r,r*.79,(j,q)=>pigment[j]+=s*(1-q)**2)
 }
 // Rain beads merge into one film where their footprints overlap.
 for(let i=0;i<590;i++){
  const r=1.3+random()**4*6.8,ry=r*(1+random()**3*.83)
  spot(random()*n,random()*n,r,ry,(j,q,u,v)=>{
   drops[j]=Math.max(drops[j],r*Math.sqrt(1-q)*(.71-.16*v))
  })
 }
 const tissue=new Uint8Array(count*4),water=new Uint8Array(count*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const j=at(x,y),i=j*4
  for(let k=0;k<2;k++){
   const a=at(x+k-1,y-k),b=at(x+1-k,y+k)
   tissue[i+k]=Math.round(255*clamp(.5+.97*(height[a]-height[b])))
   water[i+k]=Math.round(255*clamp(.5+.31*(drops[a]-drops[b])))
  }
  tissue[i+2]=255*clamp(.46+oil[j]+.47*height[j]+(random()-.5)*.14)
  tissue[i+3]=255*clamp(.983+height[j]*1.3)
  water[i+2]=255*clamp(drops[j]*.9)
  water[i+3]=255*clamp(pigment[j])
 }
 return {tissue:texture(tissue),water:texture(water)}
}

export const skinShader=`
 // Surface gradient in metres. Expression lines stay registered to the
 // face atlas and catch light from either direction as the head moves.
 vec3 foldNormal(vec3 n,float height){
  vec3 dx=dFdx(wp),dy=dFdy(wp);
  vec3 a=cross(dy,n),b=cross(n,dx);
  float d=dot(dx,a);
  vec3 slope=(dFdx(height)*a+dFdy(height)*b)*sign(d)/max(abs(d),1.e-10);
  return normalize(n-slope*min(1.,.51/max(.001,length(slope))));
 }
 // Wrapped red diffuse response at the terminator and a second, narrow
 // reflection from the rain film. The eye still uses the corneal response.
 vec3 dermal(vec3 n,vec3 v,vec3 l,vec3 base,float rough,float coat,float thin){
  float nl=dot(n,l);
  vec3 scatter=vec3(.31,.17,.1)+thin*vec3(.28,.11,.07);
  vec3 diffuse=max(vec3(0.),(nl+scatter)/(1.+scatter));
  float through=thin*max(0.,-nl)*sq(max(0.,dot(-l,v)));
  vec3 result=base*(diffuse+vec3(.53,.13,.066)*through)*.3;
  if(nl<=0.)return result;
  vec3 h=normalize(l+v);
  float nh=max(0.,dot(n,h)),nv=max(dot(n,v),.06);
  float fresnel=.026+.974*pow(clamp(1.-dot(v,h),0.,1.),5.);
  vec2 a2=pow(vec2(rough,clamp(rough*.62,.166,.32)),vec2(4.));
  vec2 d=a2/(PI*pow(nh*nh*(a2-1.)+1.,vec2(2.)));
  vec2 vis=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec2 spec=min(d*vis,vec2(5.,26.));
  return result+nl*fresnel*(spec.x*(.72-.26*coat)+spec.y*coat*.69);
 }
`

export const skinDetail=`
  if(flesh){
   float skinWeight=1.-scalp;
   float ear=info.x==2.&&!face?1.:0.;
   float neck=info.x==1.?1.:0.;
   float nose=0.,lip=0.,socket=0.,creaseHeight=0.;
   if(face){
    float x=abs(local.x),y=local.y;
    nose=exp(-sq(x*52.)-sq((y-.009)*43.))*pigment.b;
    lip=exp(-sq((y+.029)*95.)-sq(x*39.))*pigment.b;
    socket=exp(-sq((x-features.x)*39.)-sq((y-.05)*69.))*pigment.b;
    // Crow's feet, tension at the glabella, and small horizontal folds.
    float spread=x-features.x-.013;
    float fold=sin((y-.05+spread*.32+.0011*(dirt-.5))*1340.);
    float fan=exp(-sq((spread-.009)*81.)-sq((y-.051)*108.));
    float strain=clamp(.22+.53*mimic.x+.64*mimic.z+.27*shut(local.x),0.,1.);
    float forehead=exp(-sq((y-.098)*66.)-sq(x*26.));
    float line=sin((y+.003*cos(104.*x)+.003*streak)*944.);
    float fine=(fan*fold+.66*line*forehead)*strain;
    float relief=dot(texture2D(faceMap,pigment.rg,1.75).rgb,vec3(.39,.46,.15));
    float detail=clamp(albedoL-relief,-.16,.16);
    creaseHeight=pigment.b*(.00104*detail-.00034*creases+.000079*fine);
    colour*=1.+pigment.b*skinWeight*(.52*detail+.062*fine);
    // Keep lips, nostrils and the edge under the jaw out of the key light.
    float nostril=exp(-sq((x-.012)*165.)-sq((y+.0038)*258.))*pigment.b;
    float shadow=1.-smoothstep(-.082,-.05,y);
    ao*=1.-.78*nostril-.29*shadow;
    ao*=1.-.43*helmet*smoothstep(.04,.11,y);
    colour*=mix(vec3(1.),vec3(.89,.65,.69),lip);
    colour*=1.-.14*shadow;
   }
   if(neck>.5){
    float chin=smoothstep(.493,.634,local.y);
    ao*=.79-.38*chin;
    colour*=vec3(.88,.87,.9);
   }
   if(ear>.5){
    float cavity=exp(-sq((local.y-.019)*72.)-sq((local.z+.002)*91.));
    ao*=.85-.56*cavity;
    colour*=vec3(.93,.85,.85);
   }
   float focus=1.-smoothstep(.0007,.0034,length(fwidth(local)));
   vec2 dermisUV=uv*13.16+offset;
   vec4 micro=texture2D(tissue,dermisUV);
   vec4 rain=texture2D(water,uv*9.41+offset*2.);
   float blush=rain.a*(.46+.82*dirt)*skinWeight;
   float bead=rain.b*skinWeight*focus;
   float poresMix=(.91+.51*nose-.47*socket-.39*lip)*skinWeight*focus;
   thin=clamp(.12+nose*.47+ear*.88+lip*.48,0.,1.);
   coat=skinWeight*clamp(.064+.27*wet+.08*nose+.12*lip+.98*bead,0.,1.);
   colour*=mix(vec3(1.),vec3(.89,.55,.61),blush);
   colour*=1.-.67*(1.-micro.a)*poresMix-.092*bead;
   ao*=1.-.68*(1.-micro.a)*poresMix;
   rough=mix(rough,clamp(.505+.63*(map.b-.42)+.74*(micro.b-.46)-.072*wet-.126*bead-.064*nose-.083*stain,.29,.71),skinWeight);
   n=foldNormal(n,creaseHeight*focus*skinWeight);
   n=reliefNormal(n,dermisUV,(micro.rg*2.-1.)*poresMix*.68);
   n=reliefNormal(n,uv*9.41,(rain.rg*2.-1.)*bead*.86);
  }
`
