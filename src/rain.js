import * as T from 'three'
import {rng,uniform,mesh,group,common} from './render.js'
import {visibility} from './light-shader.js'
import {FOOTPRINT} from './layout.js'

// A one-metre empty border keeps clamped samples over the sea uncovered.
export const roofX=1+Math.max(...FOOTPRINT.map(o=>o.w-o.x))
export const roofZ=1+Math.max(...FOOTPRINT.map(o=>o.d-o.z))
export const roofWidth=roofX+1+Math.max(...FOOTPRINT.map(o=>o.x+o.w))
const roofDepth=roofZ+1+Math.max(...FOOTPRINT.map(o=>o.z+o.d))
export const roofUV=`(p+vec2(${roofX}.,${roofZ}.))/vec2(${roofWidth}.,${roofDepth}.)`

// Top of the walkable structure in metres. Include the individual stair
// treads, the ceilings and the decks spanning the service passage.
function catchment(platform){
 const scale=16,w=roofWidth*scale,h=roofDepth*scale
 const data=new Float32Array(w*h).fill(-9)
 function roof(x,z,hw,hd,y){
  const u=Math.max(0,Math.round((x-hw+roofX)*scale)),v=Math.min(w,Math.round((x+hw+roofX)*scale))
  const a=Math.max(0,Math.round((z-hd+roofZ)*scale)),b=Math.min(h,Math.round((z+hd+roofZ)*scale))
  for(let i=a;i<b;i++)for(let j=u;j<v;j++)data[i*w+j]=Math.max(y,data[i*w+j])
 }
 for(const o of FOOTPRINT)roof(o.x,o.z,o.w,o.d,0)
 for(const o of platform.obstacles)if(!o.rail&&!o.slope)roof(o.x,o.z,o.w,o.d,o.h)
 for(const o of platform.steps)roof(o.x,o.z,o.w,o.d,o.h)
 roof(21.6,-3.18,4.49,4.69,9.67)
 roof(19.65,6.67,2.73,5,3.89)
 const map=new T.DataTexture(data,w,h,T.RedFormat,T.FloatType)
 map.needsUpdate=true
 return map
}

// Tile a fixed-size field around the eye. Wrap whole cells only beyond
// the fade distance, allowing for the downwind drift of the falling drop.
const width=188,pitch=.315
const cycle=`
 attribute vec4 cell;
 uniform sampler2D roofs;
 float heightAt(vec2 p){
  return texture2D(roofs,${roofUV}).r;
 }
 vec3 drop(float next,out float age,out float size){
  float period=.656+.31*cell.w;
  float clock=time/period+cell.z;
  age=(fract(clock)-next)*period;
  float id=floor(clock)+next;
  vec3 jitter=fract(vec3(cell.z,cell.w,cell.z+cell.w)+id*vec3(.61803,.37223,.82137));
  size=.26+.74*jitter.z*jitter.z;
  const float periodXZ=${(width*pitch).toFixed(3)};
  vec2 tile=floor((eye.xz+vec2(2.4,.9)-cell.xy)/periodXZ+.5);
  vec2 p=cell.xy+periodXZ*tile+.296*(jitter.xy-.5);
  return vec3(p.x,heightAt(p),p.y);
 }
`
const glints=`
 vec3 rainLight(vec3 p,float seed){
  vec3 v=normalize(p-eye);
  vec3 c=vec3(.365,.537,.68)+flash*vec3(.46,.69,1.);
  for(int j=0;j<lightCount;j++){
   vec3 l=lamps[j]-p;
   float d=dot(l,l)+.001;
   if(d>139.)continue;
   l*=inversesqrt(d);
   float cone=beamShape(j,l);
   if(cone<.001)continue;
   float back=.48+1.24*pow(max(0.,dot(v,l)),4.);
   c+=tint[j]*cone*back*min(1.64,25./(d+4.))*transmittance(j,p,vec3(0.),1.,true);
  }
  float lit=smoothstep(.88,.999,dot(v,aim))/(1.+.09*dot(p-eye,p-eye));
  c+=lit*(vec3(.35,.52,.62)+vec3(1.,.452,.19)*bang*2.)*torchVisibility(p,vec3(0.));
  return c*(.79+.41*seed);
 }
`
function quad(instances){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 g.setIndex([0,1,2,0,2,3])
 g.setAttribute('cell',instances)
 return g
}
function streaks(group,U,cells){
 const g=quad(cells)
 const streak=mesh(group,g,new T.ShaderMaterial({
  uniforms:U,defines:{PROJECTORS:1},transparent:true,side:T.DoubleSide,forceSinglePass:true,
  blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:common+visibility+cycle+glints+`
   uniform float viewportH;
   varying vec2 uvDrop;
   varying vec4 colour;
   void main(){
    gl_Position=vec4(3.,3.,3.,1.);
    float age,k;
    vec3 impact=drop(1.,age,k);
    float gust=sin(.94*(time-age)+.095*impact.z);
    vec3 velocity=vec3(3.21+1.03*gust+.59*cell.z,-11.2-5.78*k,1.14+.68*cell.w);
    vec3 p=impact+velocity*age;
    if(impact.y<0.)p.y+=9.;
    float d=length(p-eye);
    if(d>27.||p.y<heightAt(p.xz)||p.y<-.01||d<.33)return;
    vec4 head=viewMatrix*vec4(p,1.);
    if(head.z>-.2)return;
    vec4 test=projectionMatrix*head;
    if(max(abs(test.x),abs(test.y))>test.w*1.35+.3)return;
    float exposure=.009+.012*cell.z;
    vec3 flight=mat3(viewMatrix)*velocity;
    vec2 axis=normalize(flight.xy-head.xy*flight.z/head.z+vec2(.0001));
    float pixel=-2.*head.z/(viewportH*projectionMatrix[1][1]);
    float focus=1.-smoothstep(.42,2.37,d);
    float radius=.00161+.00318*k;
    float w=max(1.26*pixel,radius)+.009*focus;
    float alpha=(.22+.56*k)*min(1.,sqrt((radius+.001)/w))*smoothstep(.4,1.63,d)*(1.-smoothstep(14.,27.,d));
    colour=vec4(rainLight(p,k),alpha);
    // Widen out-of-focus drops and taper their motion trails toward the tail.
    uvDrop=position.xy;
    head.xyz-=flight*exposure*(.5-.5*position.y);
    head.xy+=vec2(axis.y,-axis.x)*w*position.x;
    gl_Position=projectionMatrix*head;
   }`,
  fragmentShader:`
   varying vec2 uvDrop;
   varying vec4 colour;
   void main(){
    float t=.5+.5*uvDrop.y;
    float profile=exp(-uvDrop.x*uvDrop.x*(6.-3.2*t));
    float tail=smoothstep(.0,.84,t)*(1.-smoothstep(.85,1.,t));
    float spec=exp(-185.*(t-.81)*(t-.81));
    gl_FragColor=vec4(colour.rgb,colour.a*profile*(.68*tail+.56*spec));
   }`
 }))
 streak.frustumCulled=false;streak.renderOrder=5
 return g
}

// Secondary droplets follow short ballistic arcs above each impact.
function beads(parent,U,cells){
 const g=new T.InstancedBufferGeometry()
 const directions=[0,0,1]
 for(let i=0;i<5;i++){
  const phi=i*2.39
  directions.push(Math.cos(phi),Math.sin(phi),i/5)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(directions,3))
 g.setAttribute('cell',cells)
 const points=new T.Points(g,new T.ShaderMaterial({
  uniforms:U,defines:{PROJECTORS:1},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:common+visibility+cycle+glints+`
    varying vec4 colour;
    varying vec3 crown;
    uniform float viewportH;
    void main(){
     gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;
     float age,k;
     vec3 p=drop(0.,age,k);
     float d=distance(eye,p);
     if(age>.248||d>11.||p.y<0.)return;
     crown=vec3(0.);
     // The first few milliseconds form a thin, serrated crown before
     // the secondary droplets detach. Compress the rim at grazing angles.
     if(position.z==1.){
      if(age>.086||k<.42||d>7.)return;
      float t=age/.086;
      float height=sin(t*3.14159);
      p.y+=.004+.012*height;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(viewportH*(.032+.046*t)*k/max(.52,d),2.,56.);
      crown=vec3(t,.27+.57*abs(p.y-eye.y)/d,cell.z);
      colour=vec4(rainLight(p,k),(.23+.62*k)*(1.-t*t));
      return;
     }
     float u=fract(cell.z+position.z*3.18);
     float rise=age*((.56+.61*u)*(.58+.57*k)-4.905*age);
     if(rise<0.)return;
     vec2 spin=normalize(vec2(cell.z-.5,cell.w-.5)+.0001);
     vec2 radial=mat2(spin.x,spin.y,-spin.y,spin.x)*position.xy;
     p.xz+=radial*(.005+age*(.146+.54*k)*(1.-.56*u))+vec2(.245,.084)*age;
     p.y+=rise+.004;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
     float diam=viewportH*(.003+.0048*u)*(.5+.51*k)/max(.4,d);
     gl_PointSize=clamp(diam,1.61,8.);
     colour=vec4(rainLight(p,k),(.19+.58*k)*min(1.,diam*.63)*(1.-smoothstep(6.5,11.,d)));
    }`,
  fragmentShader:`
   varying vec4 colour;
   varying vec3 crown;
   void main(){
    if(crown.y>0.){
     vec2 q=(gl_PointCoord-.5)*vec2(2.,2./crown.y);
     float angle=atan(q.y,q.x+.0001);
     float fringe=sin(9.*angle+31.*crown.z)*cos(3.*angle+7.*crown.x);
     float rim=length(q)-.62-fringe*.18;
     gl_FragColor=vec4(colour.rgb,colour.a*(.64+.29*fringe)*exp(-47.*rim*rim));
     return;
    }
    vec2 p=(gl_PointCoord-.5)*vec2(2.62,2.);
    gl_FragColor=vec4(colour.rgb,colour.a*(1.-smoothstep(.06,1.,dot(p,p))));
   }`
 }))
 points.frustumCulled=false;points.renderOrder=4;parent.add(points)
 return g
}

const waveVertex=common+cycle+`
 uniform vec3 waveArea;
 varying vec2 delta;
 varying vec3 wave;
 void main(){
  gl_Position=vec4(3.,3.,3.,1.);
  float age,k;
  #ifdef BOOTS
   vec3 p=vec3(cell.x,0.,cell.y);
   age=time-cell.z;
   if(age<0.||age>1.18)return;
   k=cell.w;
   float span=.78;
  #else
   vec3 p=drop(0.,age,k);
   if(p.y!=0.||age>.654)return;
   float span=.287;
  #endif
  vec2 centre=(p.xz-waveArea.xy)*waveArea.z;
  if(max(abs(centre.x),abs(centre.y))>1.1)return;
  delta=position.xy*span;
  wave=vec3(age,k,cell.w);
  gl_Position=vec4(centre+delta*waveArea.z,0.,1.);
 }
`
const waveFragment=`
 varying vec2 delta;
 varying vec3 wave;
 void main(){
  float age=wave.x,k=wave.y;
  vec2 dir=delta;
  dir.x+=(.018+.046*wave.z)*dir.y;
  float r=length(dir);
  #ifdef BOOTS
   float radius=.052+.59*age;
   float width=.022+.021*age;
   float amp=.67*k*(1.-smoothstep(.04,1.18,age));
  #else
   float radius=.009+(.316+.093*k)*age;
   float width=(.014+.021*age)*(.84+.27*k+.14*wave.z);
   float amp=(.134+.51*k)*(1.-smoothstep(.035,.654,age));
  #endif
  float x=(r-radius)/width;
  if(x>2.||x< -6.)discard;
  float phase=x*(2.08-.13*x+.31*k);
  float damp=exp(-abs(x)*.57);
  vec2 slope=delta/max(.002,r)*amp*damp*sin(phase)*smoothstep(.0,.016,r);
  // Positive and negative components accumulate separately in RGBA8.
  gl_FragColor=vec4(max(slope,0.),max(-slope,0.));
 }
`
function waveField(U,cells){
 const waves=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:false})
 const buffer=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const area=new T.Vector3(0,0,1/8)
 Object.assign(U,{waveArea:uniform(area),waves:uniform(waves.texture)})
 const foot=new T.InstancedBufferAttribute(new Float32Array(32*4),4)
 foot.setUsage(T.DynamicDrawUsage)
 function layer(attr,boots){
  const g=quad(attr)
  const m=new T.ShaderMaterial({uniforms:U,defines:boots?{BOOTS:1}:{},depthWrite:false,depthTest:false,
   blending:T.AdditiveBlending,premultipliedAlpha:true,transparent:true,vertexShader:waveVertex,fragmentShader:waveFragment})
  mesh(buffer,g,m).frustumCulled=false
  return g
 }
 const rainfall=layer(cells,false),steps=layer(foot,true)
 let cursor=0
 steps.instanceCount=0
 return {
  resize(low){
   const size=low?768:1536
   waves.setSize(size,size)
   rainfall.instanceCount=low?Math.floor(cells.count*.58):cells.count
  },
  disturb(x,z,strength){
   foot.setXYZW(cursor++%foot.count,x,z,U.time.value,strength)
   foot.needsUpdate=true
   steps.instanceCount=Math.min(cursor,foot.count)
  },
  clear(){steps.instanceCount=cursor=0},
  render(renderer){
   // Snap in world units so the normal field does not swim with the camera.
   const pitch=2/(area.z*waves.width)
   area.x=Math.round(U.eye.value.x/pitch)*pitch
   area.y=Math.round(U.eye.value.z/pitch)*pitch
   const alpha=renderer.getClearAlpha()
   renderer.setClearAlpha(0)
   renderer.setRenderTarget(waves);renderer.clear(true,false,false)
   renderer.render(buffer,camera)
   renderer.setRenderTarget(null);renderer.setClearAlpha(alpha)
  }
 }
}
export function rain(scene,U,platform){
 U.roofs=uniform(catchment(platform))
 const random=rng(881),data=[]
 for(let x=-width/2;x<width/2;x++)for(let z=-width/2;z<width/2;z++)data.push([x*pitch,z*pitch,random(),random()])
 // Shuffling gives the low quality subset the same spatial distribution.
 for(let i=data.length-1;i>0;i--){
  const j=Math.floor(random()*(i+1))
  ;[data[i],data[j]]=[data[j],data[i]]
 }
 const cells=new T.InstancedBufferAttribute(new Float32Array(data.flat()),4)
 const field=group(scene),drops=streaks(field,U,cells),spray=beads(field,U,cells)
 const waves=waveField(U,cells)
 return {
  field,waves,
  resize(low){
   drops.instanceCount=spray.instanceCount=low?Math.floor(cells.count*.58):cells.count
   waves.resize(low)
  }
 }
}
