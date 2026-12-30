import * as T from 'three'
import {common,uniform,rng,mesh,group} from './render.js'
import {columns,edges,probes} from './swell.js'
import {foamMap,froth} from './sea-foam.js'
import {count} from './light-shader.js'

const launch=`
 attribute vec4 hullPoint;
 attribute vec2 probe;
 uniform sampler2D breakers;
 uniform vec3 lamps[${count}],tint[${count}];
 vec3 jetLight(vec3 p){
  vec3 c=vec3(.43,.609,.732)+flash*vec3(.46,.51,.63);
  for(int j=0;j<${count};j++){
   vec3 l=lamps[j]-p;
   float d=dot(l,l);
   if(d<95.)c+=tint[j]*max(0.,2.1/(d+8.)-.021);
  }
  float d=length(p-eye);
  c+=vec3(.21,.32,.38)*smoothstep(.88,.985,dot(normalize(p-eye),aim))/(1.+.11*d*d);
  return min(c,vec3(.935,.96,1.03));
 }
`

// A folded free surface rises in front of the rail, spills over its top
// and tears into filaments. Adjacent stations have separate launch times.
function sheets(parent,U,geometry){
 const g=geometry(),pos=[],inds=[]
 for(let j=0;j<=11;j++)for(let i=0;i<=9;i++){
  const k=pos.length/3
  pos.push(i/9-.5,j/11,0)
  if(i<9&&j<11)inds.push(k,k+1,k+10,k+10,k+1,k+11)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(inds)
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  vertexShader:common+launch+`
   varying vec3 wp,illum;
   varying vec4 sheet;
   void main(){
    gl_Position=vec4(3.,3.,3.,1.);
    vec4 strike=texelFetch(breakers,ivec2(probe),0);
    float age=time-strike.x,k=strike.y;
    if(age<.0||age>2.32||k<.08)return;
    vec2 origin=hullPoint.xy,dir=hullPoint.zw,side=vec2(dir.y,-dir.x);
    float s=position.x,h=position.y;
    float seed=dot(origin,vec2(4.65,7.27));
    float tooth=noise(vec2(seed+3.1*s,14.4*h-age*4.5));
    float plume=.51+.64*noise(vec2(seed*.56+s*3.,age*1.1));
    float t=clamp(age/(1.16+1.08*k),0.,1.);
    float lift=sin(3.14159*pow(t,.74));
    float tip=lift*(.65+3.14*k*k)*(plume+.32*(tooth-.5));
    float y=-.74+(tip+.74)*h;
    float reach=-.59-.31*sin(h*3.14)+h*h*(.7+2.85*t)*k;
    float along=s*(1.71+1.28*h)+h*(.62*sin(seed)*t+.26*tooth);
    vec2 p=origin+dir*(reach+(.06+.31*h)*(tooth-.5))+side*along;
    wp=vec3(p.x,y,p.y);
    sheet=vec4(s,h,seed,smoothstep(.02,.23,age)*(1.-smoothstep(.57,1.,t))*k);
    illum=jetLight(wp);
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:common+froth+`
   varying vec3 wp,illum;
   varying vec4 sheet;
   void main(){
    float h=sheet.y;
    vec2 p=vec2(sheet.x*1.16+sheet.z,h*1.87-time*1.13);
    vec2 warp=texture2D(noiseMap,p*.013).rg-.5;
    float lobe=fbm(p*vec2(5.32,1.41)+warp*1.1);
    vec3 cells=bubbles(p*vec2(1.71,.96),warp);
    float holes=lobe*.92+cells.x*.38+cells.z*.19;
    float stream=fbm(vec2(p.x*11.3+warp.x*1.9,p.y*1.54));
    float rim=smoothstep(.21,.5,abs(sheet.x))+.78*smoothstep(.61,1.,h);
    float alpha=smoothstep(.46,.918,holes+(stream-.5)*.84-rim*.61)*sheet.w;
    vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
    float light=.48+.34*abs(dot(n,normalize(moon)))+.3*cells.z;
    vec3 salt=illum*light*(.67+.55*holes);
    vec3 tint=mix(vec3(.03,.24,.31),salt,smoothstep(.22,.86,holes));
    gl_FragColor=vec4(air(tint,length(wp-eye)),.71*alpha);
   }`})
 const obj=mesh(parent,g,mat)
 obj.frustumCulled=false;obj.renderOrder=2
 return g
}

function airborne(parent,U,geometry){
 const rand=rng(1134),pos=[],factors=[],g=geometry()
 const count=438
 for(let i=0;i<count;i++){
  pos.push(rand()-.5,rand(),rand())
  factors.push(rand(),rand(),rand(),rand())
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(factors,4))
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
  vertexShader:common+launch+`
   uniform float viewportH;
   attribute vec4 seed;
   varying vec4 colour;
   varying vec4 detail;
   void main(){
    gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;
    vec4 strike=texelFetch(breakers,ivec2(probe),0);
    float age=time-strike.x,k=strike.y;
    if(age<0.||age>4.1||k<.07)return;
    vec2 origin=hullPoint.xy,dir=hullPoint.zw,side=vec2(dir.y,-dir.x);
    float key=fract(dot(origin,vec2(.45719,.39286))+.126*strike.x);
    vec4 hash=fract(seed+key*vec4(2.35,.96,1.28,5.25));
    float delay=hash.x*hash.x*(.62+k*.76);
    float t=age-delay;
    if(t<0.)return;
    bool vapour=hash.y<.16;
    float size=position.z;
    float lift=(.18+.82*k)*(.51+.56*hash.z+.21*sin(4.3*position.x+key*16.))*(1.-delay*.39);
    float speed=(vapour?7.3:11.85)*lift;
    float y=-.48+.92*min(1.,age*4.)+t*(speed-(vapour?2.36:4.905)*t);
    if(y<-.18)return;
    float inland=-.5+t*(.47+3.1*hash.w*k);
    float drift=t*(.35+1.91*position.y);
    float tangent=1.28*position.x+drift*(2.*seed.z-1.);
    vec2 p=origin+dir*inland+side*tangent+vec2(.48,1.04)*t*t*(vapour?1.13:.21);
    vec3 world=vec3(p.x,y,p.y);
    float d=length(eye-world);
    float opacity=smoothstep(.0,.088,t)*(1.-smoothstep(1.45,3.36,t))*smoothstep(-.05,.44,y)*smoothstep(.46,2.1,d);
    float radius=vapour?.79+1.29*t+.37*size:.011+.162*pow(size,5.)*exp(-1.5*t);
    opacity*=vapour?.062*(1.-smoothstep(.31,2.6,t)):.89-.35*size;
    vec4 proj=projectionMatrix*viewMatrix*vec4(world,1.);
    if(proj.w<.14||max(abs(proj.x),abs(proj.y))>proj.w+radius)return;
    float pixels=viewportH*radius/max(.14,proj.w);
    gl_PointSize=clamp(pixels,1.24,vapour?286.:58.);
    gl_Position=proj;
    detail=vec4(hash.x,hash.y,t,vapour?1.:smoothstep(.026,.12,radius)*.64);
    colour=vec4(air(jetLight(world)*(.72+.39*seed.y),d),opacity*min(1.,pixels)*(.44+.56*k));
   }`,
  fragmentShader:common+`
   varying vec4 colour;
   varying vec4 detail;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float r=dot(p,p);
    if(r>.25)discard;
    float mask=1.-smoothstep(.013,.24,r);
    if(detail.w>.03){
     vec2 q=p*(.73+.67*detail.w)+detail.xy*41.+vec2(.05,.14)*detail.z;
     float cloud=fbm(q*6.66+texture2D(noiseMap,q*.013).xy*1.31);
     mask*=mix(1.,smoothstep(.29,.72,cloud)*1.41,detail.w);
    }
    gl_FragColor=vec4(colour.rgb,colour.a*mask);
   }`})
 const cloud=new T.Points(g,mat)
 cloud.frustumCulled=false;cloud.renderOrder=3;parent.add(cloud)
 return low=>g.setDrawRange(0,low?181:count)
}

// Ballistic streamers peel off the sheet. Each vertex sees a slightly
// different emission time, so the entire ribbon follows a curved path.
function streamers(parent,U,geometry){
 const rand=rng(843),g=geometry(),pos=[],inds=[],seeds=[]
 const jets=21,steps=9
 for(let i=0;i<jets;i++){
  const seed=[rand(),rand(),rand(),rand()]
  for(let j=0;j<=steps;j++){
   const id=pos.length/3
   for(const side of [-1,1]){
    pos.push(side,j/steps,0)
    seeds.push(...seed)
   }
   if(j<steps)inds.push(id,id+1,id+2,id+2,id+1,id+3)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
 g.setIndex(inds)
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
  vertexShader:common+launch+`
   attribute vec4 seed;
   varying vec4 ribbon;
   varying vec3 colour;
   void main(){
    gl_Position=vec4(3.,3.,3.,1.);
    vec4 strike=texelFetch(breakers,ivec2(probe),0);
    vec2 origin=hullPoint.xy,dir=hullPoint.zw,side=vec2(dir.y,-dir.x);
    vec4 key=fract(seed+dot(origin,vec2(.2746,.721))*vec4(.17,1.4,.74,.19));
    float k=strike.y,age=time-strike.x-key.z*key.z*1.12;
    if(age<0.||age>1.91||k<.16)return;
    float s=position.y;
    float t=max(.0,age-s*(.084+.261*key.y));
    float speed=(.38+.69*k)*(6.41+4.71*key.x);
    float y=-.34+t*(speed-4.905*t);
    float width=(.024+.145*key.y)*(.36+t+.31*s);
    float noiseX=noise(vec2(8.43*s+key.w*37.,key.x*72.+t*3.1))-.5;
    float a=seed.x-.5+(key.w-.5)*t*2.9+width*(position.x+noiseX*2.);
    float reach=-.39+t*(1.17+2.64*seed.z)*k;
    vec2 p=origin+dir*reach+side*a+vec2(.33,.86)*t*t*.36;
    vec3 wp=vec3(p.x,y,p.y);
    float cover=smoothstep(.0,.13,t)*(1.-smoothstep(.41,1.91,t))*smoothstep(-.05,.28,y);
    ribbon=vec4(position.xy,seed.z*33.+t,cover*k);
    colour=jetLight(wp)*(.71+.51*seed.w);
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:common+`
   varying vec4 ribbon;
   varying vec3 colour;
   void main(){
    float a=fbm(ribbon.xy*vec2(4.3,21.)+ribbon.z);
    float edge=1.-smoothstep(.1,.98,abs(ribbon.x));
    float head=smoothstep(0.,.21,ribbon.y)*(1.-smoothstep(.32,1.,ribbon.y));
    float tear=fbm(ribbon.xy*vec2(1.7,7.3)+ribbon.z);
    float open=smoothstep(.42,.81,a*.61+tear*.39+.063*edge);
    gl_FragColor=vec4(colour*(.65+.54*a),.73*open*edge*head*ribbon.w);
   }`})
 const obj=mesh(parent,g,mat)
 obj.frustumCulled=false;obj.renderOrder=2
 return low=>g.setDrawRange(0,(low?8:jets)*steps*6)
}

export function breakers(scene,U,platform,sound){
 const state=probes(platform.obstacles),jets=group(scene)
 const data=new T.DataTexture(state.samples,columns,edges.length,T.RGBAFormat,T.FloatType)
 data.needsUpdate=true
 Object.assign(U,{breakers:uniform(data),foamCells:uniform(foamMap())})
 const layers=[],capacity=state.stations.length
 const anchors=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 const coords=new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage)
 function geometry(){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('hullPoint',anchors);g.setAttribute('probe',coords)
  g.instanceCount=0
  layers.push(g)
  return g
 }
 sheets(jets,U,geometry)
 const particles=airborne(jets,U,geometry),threads=streamers(jets,U,geometry)
 function resize(low){particles(low);threads(low)}
 function impact(x,z,gain){
  const eye=U.eye.value,aim=U.aim.value
  const dx=x-eye.x,dz=z-eye.z
  const pan=(aim.x*dz-aim.z*dx)/Math.max(1,Math.hypot(dx,dz))
  sound.surf?.(pan,gain)
 }
 return {jets,resize,reset:state.reset,samples:state.samples,update(){
  const time=U.time.value
  if(!state.advance(time,U.eye.value,impact))return
  data.needsUpdate=true
  // Keep the full probe texture for gameplay and deck wash, but submit
  // only recent impacts to the three spray passes at the 24 Hz probe rate.
  let count=0
  for(const {x,z,nx,nz,j} of state.stations){
   if(time-state.samples[j]>4.1||state.samples[j+1]<.07)continue
   anchors.setXYZW(count,x,z,nx,nz)
   coords.setXY(count,(j/4)%columns,Math.floor(j/4/columns))
   count++
  }
  anchors.needsUpdate=coords.needsUpdate=true
  for(const layer of layers)layer.instanceCount=count
 }}
}
