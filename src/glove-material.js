import * as T from 'three'
import {rng,clamp,common,weaponBeads,uniform} from './render.js'
import {count} from './light-shader.js'

// Two seamless 40 mm swatches. R/G are the normal slopes, B the relief
// (dirt in the valleys), A the fibre / roughness variation. Generate once.
function swatch(leather){
 const size=256,n=size*size,seed=rng(leather?7541:927),h=new Float32Array(n)
 const bytes=new Uint8Array(n*4),tau=Math.PI*2
 const wrap=(x,y)=>(x&255)+((y&255)<<8)
 const points=Array.from({length:32*32},()=>[seed(),seed(),seed()])
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=wrap(x,y),f=seed()
  if(leather){
   // Distort a pebble grain before evaluating distance to a grain boundary.
   const a=32*u+.23*Math.sin(tau*(v*6-u*3))+.09*Math.sin(tau*(u*11+v*15))+.05*f
   const b=32*v+.34*Math.cos(tau*(u*4+v*3))+.13*Math.cos(tau*(u*9-v*13))+.08*seed()
   let first=9,second=9,patch=0
   for(let j=Math.floor(b)-1;j<=Math.floor(b)+1;j++)for(let k=Math.floor(a)-1;k<=Math.floor(a)+1;k++){
    const [dx,dy,p]=points[(k&31)+((j&31)<<5)]
    const d=(a-k-dx)**2+(b-j-dy)**2
    if(d<first){second=first;first=d;patch=p}
    else if(d<second)second=d
   }
   h[i]=.46+.085*f+.12*patch-.31*Math.exp((first-second)*7)-.14*first
  }else{
   // Stagger the over/under intersections of the warp and weft.
   const a=tau*(u*24+v*8)+.22*f,b=tau*(v*24-u*8)+.24*seed()
   const over=Math.cos(a)*Math.cos(b)
   h[i]=.38+.14*f+.22*over+.12*Math.cos((over>0?a:b)*4)
  }
  bytes[i*4+3]=255*f
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const j=wrap(x,y)*4
  bytes[j]=255*clamp(.5+(h[wrap(x-1,y)]-h[wrap(x+1,y)])*.84)
  bytes[j+1]=255*clamp(.5+(h[wrap(x,y-1)]-h[wrap(x,y+1)])*.84)
  bytes[j+2]=255*clamp(h[j/4])
 }
 const tex=new T.DataTexture(bytes,size,size)
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.needsUpdate=true
 return tex
}

const cache=new WeakMap()
export function gloveMaterial(U){
 if(cache.has(U))return cache.get(U)
 const m=new T.ShaderMaterial({
  uniforms:{...U,hideGrain:uniform(swatch(true)),twill:uniform(swatch(false)),spill:uniform(new T.Vector3())},
  vertexColors:true,
  vertexShader:`
   #include <morphtarget_pars_vertex>
   attribute float finish;
   varying vec3 base,N,P;
   varying vec2 clothUV;
   varying float layer;
   void main(){
    vec3 objectNormal=normal;
    #include <morphnormal_vertex>
    vec3 transformed=position;
    #include <morphtarget_vertex>
    base=color;
    layer=finish;
    clothUV=uv;
    N=normalMatrix*objectNormal;
    vec4 pos=modelViewMatrix*vec4(transformed,1.);
    P=pos.xyz;
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:common+weaponBeads+`
   varying vec3 base,N,P;
   varying vec2 clothUV;
   varying float layer;
   uniform sampler2D hideGrain,twill;
   uniform vec3 spill;
   void main(){
    vec3 n=normalize(N),v=normalize(-P);
    float leather=1.-smoothstep(.0,.8,abs(layer-1.));
    float rubber=smoothstep(1.45,1.98,layer);
    float metal=smoothstep(2.55,3.,layer);
    vec2 st=clothUV;
    vec4 grain=mix(texture2D(twill,st),texture2D(hideGrain,st),max(leather,rubber));
    vec4 patina=texture2D(noiseMap,st*.026);
    vec3 dX=dFdx(P),dY=dFdy(P);
    vec3 U=cross(dY,n),V=cross(n,dX);
    vec2 dx=dFdx(st),dy=dFdy(st);
    vec3 T=U*dx.x+V*dy.x,B=U*dx.y+V*dy.y;
    float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1.e-19));
    vec2 bump=(grain.rg-.5)*(.61+leather*.52-rubber*.24);
    n=normalize(n+(T*bump.x+B*bump.y)*inv);
    float wear=texture2D(noiseMap,st*.098).g;
    float dirt=.64+.44*patina.b+.17*noise(st*4.)+.18*wear;
    float grit=1.+(grain.b-.48)*(1.13-rubber*.55)+(grain.a-.5)*.31;
    vec3 albedo=base*grit*dirt;
    float ao=smoothstep(.001,.036,max(base.r,base.g))*.74+.26;
    float rough=clamp(.67-leather*.26-rubber*.23-metal*.18+(grain.a-.5)*.29+(patina.g-.5)*.17,.205,.91);
    vec3 key=normalize(vec3(-.57,.82,.22)),rim=normalize(vec3(.74,.37,-.43));
    float sky=max(0.,dot(n,key)),side=max(0.,dot(n,rim));
    vec3 reflected=reflect(-v,n);
    float fresnel=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 blue=vec3(.59,.82,1.13),gold=vec3(1.,.445,.166);
    vec3 light=vec3(.123,.164,.232)+blue*(sky*1.15+.09*n.y)+gold*side*1.27+.19*spill;
    light+=blue*flash*(1.+sky*2.7)+vec3(2.95,1.04,.22)*bang*max(0.,n.y*.79-n.z*.54+.28);
    float gloss=(1.-rough)*(1.-rough);
    vec3 spec=blue*(.25*pow(max(0.,reflected.y),4.)+
     .78*pow(max(0.,dot(reflected,key)),8./rough)+.42*fresnel);
    spec+=gold*.92*pow(max(0.,dot(reflected,rim)),12./rough);
    spec+=vec3(.48,.73,1.)*pow(max(0.,dot(reflected,normalize(vec3(-.3,.29,-.9)))),18./rough);
    vec3 rgb=albedo*light+spec*ao*gloss*(.39+metal*.73+.19*leather)+.038*ao*fresnel*blue;
    rgb+=gold*ao*.052*pow(max(0.,dot(reflected,normalize(vec3(.83,.25,.49)))),9.);
    if(layer<-.5){
     vec2 thread=vec2(2.*st.x-1.,2.8*(fract(st.y)-.5));
     rgb*=.08+.91*(1.-smoothstep(.48,1.,dot(thread,thread)));
    }
    rgb=pow(max(vec3(.0),rgb/(1.+rgb*.78)),vec3(.4545));
    // UVs also bind the rain to the cloth when a phalanx flexes.
    rgb=mix(rgb,beads(st*.041,rgb,spill,n.y),.56+.31*leather);
    if(layer>3.5)rgb=1.09*pow(base,vec3(.4545));
    gl_FragColor=vec4(rgb,1.);
   }`
 })
 // Uniforms for the deck fixtures are added after the weapons are built.
 m.onBeforeRender=()=>{
  const bounce=m.uniforms.spill.value.setScalar(0)
  for(let i=0;i<count;i++){
   const weight=16/(U.lamps.value[i].distanceToSquared(U.eye.value)+9)-.078
   if(weight>0)bounce.addScaledVector(U.tint.value[i],weight)
  }
 }
 cache.set(U,m)
 return m
}
