import * as T from 'three'
import {rng,mesh} from './render.js'

// Ring of impact events. Each instance launches a fan of ballistic quads.
// Only the two input vectors per event cross the CPU/GPU boundary.
export function effects(scene,U){
 const count=96,rand=rng(391)
 const g=new T.InstancedBufferGeometry()
 function channel(name){
  const attr=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
  attr.setUsage(T.DynamicDrawUsage);g.setAttribute(name,attr);return attr
 }
 const start=channel('start'),axis=channel('axis'),seeds=[],verts=[]
 for(let i=0;i<34;i++){
  const seed=[rand(),rand(),rand(),i/34]
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
   verts.push(x,y,0);seeds.push(...seed)
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
  attribute vec4 start,axis,seed;
  uniform float time;
  varying vec2 coord;varying vec4 colour;
  void main(){
   float age=time-start.w;
   if(axis.w==0.){
    // A fan of drops at the tread, delayed along the dragging toe.
    float skid=length(axis.xz);
    age-=seed.z*(.06+.11*skid);
    float phi=6.283*seed.x+start.w;
    vec2 radial=vec2(cos(phi),sin(phi));
    float speed=(.28+.86*seed.y*seed.y)*axis.y;
    vec3 loc=start.xyz;
    loc.xz+=radial*(vec2(.056,.097)+speed*age)+axis.xz*age;
    loc.y+=speed*age-4.9*age*age;
    if(age<0.||loc.y<start.y){gl_Position=vec4(3.,3.,3.,1.);return;}
    coord=position.xy;
    vec4 clip=viewMatrix*vec4(loc,1.);
    clip.xy+=coord*vec2(.0026,.0048)*(.74+seed.x)*max(1.,axis.y*.65);
    colour=vec4(.56,.82,1.,.67*(1.-smoothstep(.055,.218*max(1.,axis.y*.82),age)));
    gl_Position=projectionMatrix*clip;
    return;
   }
   bool organic=axis.w>0.;
   bool blunt=organic&&axis.w<1.8;
   bool mist=organic&&seed.w>.72;
   float life=mist?.41+seed.z*.23:.16+seed.x*.31;
   if(blunt)life*=.55;
   if(age>life||age<0.){gl_Position=vec4(3.,3.,3.,1.);return;}
   float phi=6.283*seed.x+start.w*3.;
   vec3 spread=vec3(cos(phi),seed.y*2.-.72,sin(phi));
   float scale=abs(axis.w);
   vec3 v=(spread*(.26+seed.z*.97)+axis.xyz*(seed.y+.55))*scale;
   if(mist)v*=.36;
   vec3 p=start.xyz+v*age/(1.+age*1.82);
   p.y-=(mist?.78:4.9)*age*age;
   vec4 q=viewMatrix*vec4(p,1.);
   vec2 d=(mat3(viewMatrix)*(v-vec3(0.,9.8*age,0.))).xy;
   vec2 along=normalize(d+vec2(.0001));
   float width=mist?.047+age*.39:organic?.003+.009*seed.z:.0036;
   float len=mist?width:width+.008*length(d);
   // At arm's length keep the impact local, even on a hand near the eye.
   if(blunt){
    float k=clamp(-q.z*.68,.08,.56);
    width*=k;len*=k;
   }
   coord=position.xy;
   q.xy+=along*len*coord.x+vec2(-along.y,along.x)*width*coord.y;
   float fade=1.-smoothstep(.04,life,age);
   vec3 red=mix(vec3(.12,.009,.007),vec3(.46,.052,.022),seed.y);
   colour=vec4(organic?red:vec3(3.,.94+.9*seed.x,.34),fade*(mist?.41:.93));
   gl_Position=projectionMatrix*q;
  }`,fragmentShader:`
  varying vec2 coord;varying vec4 colour;
  void main(){
   gl_FragColor=vec4(colour.rgb,colour.a*(1.-smoothstep(.04,1.,dot(coord,coord))));
  }`})
 const cloud=mesh(scene,g,mat)
 cloud.frustumCulled=false;cloud.renderOrder=4
 let cursor=0
 g.instanceCount=0
 return {
  surge(actor,f){
   for(let j=-2;j<=2;j++){
    const i=cursor++%count,lateral=j*.123
    start.setXYZW(i,actor.x+f.nz*lateral,.022+actor.y,actor.z-f.nx*lateral,U.time.value)
    axis.setXYZW(i,f.nx*1.6,1.3+1.6*f.force,f.nz*1.6,0)
   }
   g.instanceCount=Math.min(count,cursor)
   start.needsUpdate=axis.needsUpdate=true
  },
  splash(foot,angle){
   const i=cursor++%count,{world,s,scrape}=foot
   const x=Math.sin(angle),z=Math.cos(angle),offset=scrape?.16:-.013
   start.setXYZW(i,world.x+offset*x,world.y+.005,world.z+offset*z,U.time.value)
   axis.setXYZW(i,scrape?.74*x:0,s<0?1:.82,scrape?.74*z:0,0)
   g.instanceCount=Math.min(count,cursor)
   start.needsUpdate=axis.needsUpdate=true
  },
  add(p,flesh,dead,dir,blunt=false){
   const i=cursor++%count
   start.setXYZW(i,p.x,p.y,p.z,U.time.value)
   const strength=blunt?(dead?1.65:1.16):flesh?(dead?3.55:2.08):-3.87
   axis.setXYZW(i,-dir.x,-dir.y,-dir.z,strength)
   g.instanceCount=Math.min(count,cursor)
   start.needsUpdate=axis.needsUpdate=true
  },
  clear(){cursor=g.instanceCount=0}
 }
}
