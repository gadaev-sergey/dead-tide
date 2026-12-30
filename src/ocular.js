import * as T from 'three'
import {rng,clamp} from './render.js'

// The exposed portion of each globe and the two rolled lids have the same
// meridians. The vertex shader slides their shared edges with each blink.
export function eyes(b,put,head,p,id){
 for(const lid of [false,true]){
  const coords=[],tri=[],uv=[]
  const n=40,m=lid?8:16
  for(const s of [-1,1])for(const band of lid?[-1,1]:[0]){
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const t=i*2/n-1,r=j/m,k=coords.length/3
    coords.push(s*(p.eyes+t*.0147),.05,.1)
    uv.push(t,r,band,id)
    if(i&&j){
     const a=k-n-2,c=k-n-1
     if((band||1)*s>0)tri.push(a,c,k,a,k,k-1)
     else tri.push(a,k,c,a,k-1,k)
    }
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(coords.map((_,i)=>i%3===2?1:0),3))
  geo.setIndex(tri)
  b.add(geo,0,0,0,0)
  geo.setAttribute('paint',new T.Float32BufferAttribute(uv,4))
  put(head,lid?11:10)
 }
}

// Each corner sends smaller branches inward. Sampling this image on the
// globe, rather than in screen space, keeps the capillaries still on turns.
export function scleraMap(){
 const w=384,h=192,data=new Uint8Array(w*h),random=rng(317)
 function trace(x,y,dir,span,radius,level){
  let a=(random()-.5)*.8
  for(let i=0;i<span;i++){
   const r=radius*(1-.69*i/span)
   for(let j=Math.floor(y)-2;j<=y+2;j++)for(let k=Math.floor(x)-2;k<=x+2;k++){
    if(j<0||j>=h||k<0||k>=w)continue
    const d=Math.hypot(j-y,k-x)
    data[j*w+k]=Math.max(data[j*w+k],clamp(r+.56-d)*192)
   }
   if(level&&i>8&&random()<.054)trace(x,y,dir,span*.38,r*.74,level-1)
   a=.924*a+(random()-.5)*.36
   x+=dir;y+=a+.004*(h*.5-y)
  }
 }
 for(const s of [-1,1])for(let i=0;i<42;i++)
  trace(s>0?0:w-1,random()*h,s,44+random()*121,.83+random()*1.14,2)
 const texture=new T.DataTexture(data,w,h,T.RedFormat)
 texture.generateMipmaps=true;texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter;texture.needsUpdate=true
 return texture
}

export const eyeControls=`
 uniform vec4 vision;
 // Coordinates in the local frontal plane. Left/right eyes converge at
 // the current target depth and diverge a little as fixation is lost.
 vec2 opticalAxis(float s){
  return vec2(eyes.z*.0054-s*vision.y+s*.00145*mimic.w,
   .0048*eyes.w+.00043*s*sin(features.w*25.));
 }
`
export const eyeVertex=`
  if(joint.y==10.||joint.y==11.){
   float s=sign(position.x),t=paint.x,w=paint.y,band=paint.z;
   float x=t*.0147;
   float shutAmount=shut(s);
   float arc=pow(max(0.,1.-t*t),.92);
   float seam=.00125*t-.0017*arc+.00028*sin(t*4.+features.w*8.);
   float open=(.84+.08*lips.z)*(1.-shutAmount);
   float upper=seam+arc*(.0072-.00105*features.w-.00052*t)*open;
   float lower=seam-arc*(.00344+.00039*t-.00027*features.w)*open;
   float y=mix(lower,upper,w);
   float roll=0.;
   if(band!=0.){
    float edge=band>0.?upper:lower;
    y=mix(edge,band*.0117*arc+seam,w);
    roll=(.00018+.00093*sin(3.14*pow(w,.58))-.0042*w*w)*arc;
   }
   // The orbital plane recedes at the temples. The corneal dome follows
   // the optical axis while the curved sclera remains in the socket.
   vec2 xy=vec2(x*s,y),delta=xy-opticalAxis(s);
   float bulge=exp(-dot(delta,delta)*23300.);
   float z=.10084-.437*x-29.*x*x-30.*y*y+.00145*bulge+roll-.00175*pow(abs(t),7.);
   pos=vec3(position.x,.05+y,z);
   normalLocal=normalize(vec3(.437*s+58.*xy.x,60.*y,1.)+vec3(delta*76.*bulge,0.));
   if(band!=0.)normalLocal.y+=band*(w-.2)*1.6;
   else{
    vec3 dome=normalize(vec3(opticalAxis(s)*57.+delta*115.,1.));
    normalLocal=mix(normalLocal,dome,smoothstep(.15,.43,bulge));
   }
  }
`

export const eyeFragment=`
 if(info.y>9.5&&info.y<11.5){
  float s=sign(local.x),t=pigment.x,w=pigment.y;
  vec2 xy=local.xy-vec2(features.x*s,.05);
  vec2 axis=opticalAxis(s);
  vec2 dv=xy-axis;
  vec3 ray=normalize(strandDir);
  float variant=fract(.367*pigment.w+.37*features.w+.16*s);
  float blood=texture2D(vessels,vec2(.5)+vec2(t*.455,(xy.y-.33*axis.y)*51.)+vec2(.012*s,.067*(variant-.5))).r;
  float noiseEye=noise(xy*2100.+variant*398.);
  vec3 normalEye=n;
  float film=1.;
  float shine=0.;
  float fall=1.;
  vec3 albedo;
  if(info.y<10.5){
   // A recessed, refracted iris under the moving wet surface. The two
   // rings of radial fibres are interrupted by dark crypts and haze.
   vec2 slope=ray.xy/max(.62,ray.z);
   vec2 recessed=dv-.00165*(slope-axis*68.);
   vec2 q=recessed/(.00592+variant*.00038);
   float radius=length(q);
   float a=atan(q.y,q.x+.00001)*.159155;
   float aa=clamp(fwidth(radius)*.63,.016,.155);
   float cloud=smoothstep(.13,.96,variant);
   float pupil=vision.x+.024*s+.016*sin(pigment.w*7.);
   float fibre=noise(vec2(231.*a,radius*6.)+variant*17.);
   float spoke=noise(vec2(92.*a+.9*fibre,radius*3.1)+s*38.);
   float crypt=smoothstep(.28,.61,spoke+.1*fibre);
   float band=1.-smoothstep(.014,.093,abs(radius-pupil-.14+.057*fibre));
   float stain=.8+.23*band+.31*(spoke-.5)+.37*(fibre-.5)+.19*crypt;
   vec3 tintIris=mix(vec3(.322,.40,.39),vec3(.454,.385,.235),fract(pigment.w*.424+.25*features.w));
   vec3 iris=tintIris*stain;
   iris*=1.-.72*smoothstep(.75,.99,radius+.035*spoke);
   iris=mix(vec3(.039,.032,.029),iris,smoothstep(pupil-aa,pupil+aa,radius+.025*(spoke-.5)));
   float haze=(.21+.63*cloud)*(.63+.36*noiseEye)*(1.-smoothstep(.56,1.08,radius));
   iris=mix(iris,vec3(.603,.656,.625),haze);
   float corner=smoothstep(.29,.98,abs(t));
   vec3 white=mix(vec3(.509,.487,.405),vec3(.401,.206,.172),corner*(.4+.27*noiseEye));
   white*=mix(vec3(1.),vec3(.68,.28,.26),blood*.84);
   float tear=smoothstep(.79,.995,-t);
   albedo=mix(iris,white,smoothstep(.98-aa,1.02+aa,radius));
   albedo=mix(albedo,vec3(.50,.146,.119),tear);
   // Upper lid blocks much more sky than the lower lid. A thin wet
   // meniscus follows the lower rim all the way to the tear duct.
   fall=(.17+.83*smoothstep(0.,.53,1.-w))*(.29+.71*smoothstep(0.,.22,w))*(1.-.71*corner);
   fall*=.49+.51*smoothstep(.04,.74,1.-shut(s));
   fall*=.25+.75*smoothstep(.02,.47,1.-shut(s));
   shine=.103*exp(-sq((w-.034)*32.))*(.22+.78*noiseEye)*(1.-corner);
  }else{
   float rim=exp(-sq((w-.094)*8.));
   float fold=exp(-sq((w-.62)*9.));
   float margin=1.-smoothstep(.09,.29,w);
   vec2 atlas=vec2(mod(pigment.w,3.),floor(pigment.w/3.));
   vec2 eyelid=vec2(.51+s*(.206+.091*t),.317+.053*w+.009*t);
   vec3 foldColour=texture2D(faceMap,(atlas+eyelid)*vec2(.333333,.5)).rgb;
   albedo=mix(foldColour*.81,complexion*.47,.39);
   albedo=mix(albedo,vec3(.352,.113,.113),margin);
   albedo*=(.72+.35*noiseEye-.08*blood)*(1.-.42*fold);
   float shadow=1.-.74*smoothstep(.19,.87,w);
   fall=(.66+.16*rim)*shadow*(.12+.88*smoothstep(.0,.15,w));
   film=.021+.32*rim;
   shine=.062*rim*noiseEye*noiseEye*(1.-shut(s));
  }
  float nv=max(dot(normalEye,v),0.);
  vec3 reflection=reflect(-v,normalEye);
  float key=exp(-62.*sq(length(reflection-normalize(v+vec3(-.21,.26,0.)))));
  key+=.41*exp(-105.*sq(length(reflection-normalize(v+vec3(-.37,.19,0.)))));
  float sky=smoothstep(.02,.85,reflection.y);
  vec3 highlight=vec3(.65,.83,1.)*(.092*sky+key*1.13+flash*.2*sky);
  vec3 light=pow(albedo,vec3(2.2))*(.37+nv*.89+flash*.42+bang*1.4);
  for(int j=0;j<lightCount;j++){
   vec3 l=lamps[j]-wp;
   float d=dot(l,l);
   if(d<95.){
    vec3 dir=normalize(l);
    vec3 incident=tint[j]*projected(j,wp,normalEye,dir);
    highlight+=incident*exp(-89.*max(0.,1.-dot(reflection,dir)))*9./(3.+d);
    light+=pow(albedo,vec3(2.2))*incident*max(0.,dot(normalEye,dir))*4./(3.+d);
   }
  }
  highlight+=vec3(1.,.51,.18)*bang*pow(nv,94.)*2.;
  light=light*fall+highlight*film*(.29+.74*fall)+vec3(.85,.96,1.)*shine;
  gl_FragColor=vec4(air(pow(max(light,vec3(.00001)),vec3(.4545)),dist),1.);
  return;
 }
`
