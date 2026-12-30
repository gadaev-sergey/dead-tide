import * as T from 'three'

const V=(...xyz)=>new T.Vector3(...xyz)
const unit=x=>Math.min(1,Math.max(0,x))
const smooth=x=>unit(x)**2*(3-2*unit(x))
const transparent={transparent:true,depthWrite:false,toneMapped:false}

// A small, repeatable 3D field shared by the burning gas and the fading wisps.
function turbulence(){
 const data=new Uint8Array(32**3)
 let seed=12713
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  data[i]=seed>>>24
 }
 const tex=new T.Data3DTexture(data,32,32,32)
 tex.format=T.RedFormat
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// Integrate a hot, narrow axial jet and short divergent lobes. Rays are
// evaluated in the local volume, so it also works looking into the muzzle.
function flame(field){
 const uniforms={field:{value:field},phase:{value:0},gain:{value:1},seed:{value:0}}
 const mat=new T.ShaderMaterial({...transparent,uniforms,
  vertexShader:`
   varying vec3 origin,ray;
   void main(){
    origin=position;
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 eyeRay=isOrthographic?vec3(0.,0.,-1.):p.xyz;
    ray=eyeRay*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform highp sampler3D field;
   uniform float phase,gain,seed;
   varying vec3 origin,ray;
   void main(){
    vec3 d=normalize(ray);
    vec3 halfSize=vec3(1.86,1.56,1.56);
    vec3 exitD=(halfSize-origin*sign(d))/max(abs(d),vec3(.00001));
    float ds=max(0.,min(exitD.x,min(exitD.y,exitD.z)))/32.;
    vec3 p=origin+.5*ds*d;
    float energy=0.;
    float glow=0.;
    for(int j=0;j<32;j++,p+=ds*d){
     float x=(halfSize.x-p.x)/(1.-.26*phase+.06*sin(seed));
     vec2 q=p.yz/(1.+.26*phase);
     float r=length(q);
     if(r>1.5 || x>3.46)continue;
     vec3 uv=(vec3(x-phase*1.6,q)*vec3(1.9,5.,5.)+seed)/32.;
     float n=texture(field,uv).r+.49*texture(field,uv*2.7).r+.22*texture(field,uv*6.8).r-.855;
     float f=max(0.,1.-x/3.46);
     float a=atan(q.y,q.x+.00001)+seed+x*.21+phase*.6;
     float tongues=pow(.5+.5*cos(a*7.+.55*n),4.);
     float edge=smoothstep(0.,.26,x)*(1.-smoothstep(.42,1.34,x));
     float flare=edge*(.19+.78*tongues);
     float radius=(.123+.58*sqrt(x)*f+.71*flare)*max(.3,1.+n*.98);
     float jet=1.-smoothstep(.12,1.,r/max(.001,radius));
     float heat=max(0.,.79+n*1.9);
     energy+=jet*f*heat+2.35*max(0.,1.-r/.127)*f*f;
     glow+=exp(-3.3*r*r-1.18*(x-.85)*(x-.85));
    }
    energy*=ds*gain;
    glow*=ds*gain;
    float alpha=1.-exp(-energy*5.7-glow*.41);
    vec3 amber=mix(vec3(1.,.092,.009),vec3(1.,.57,.049),smoothstep(.015,.37,energy));
    vec3 color=mix(amber,vec3(1.,1.,.92),smoothstep(.28,.92,energy));
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`
 })
 const body=new T.Mesh(new T.BoxGeometry(3.72,3.12,3.12),mat)
 body.position.set(-1.86,0,0)
 body.renderOrder=8
 return body
}

// All smoke from a burst is submitted together. Each wisp samples its own
// evolving slice through the field and has zero density at its boundary.
function vapor(parent,field,muzzle,port){
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 const count=5*34
 const attr=(name,n)=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n)
  a.setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const center=attr('particle',4),shade=attr('mist',3)
 const mat=new T.ShaderMaterial({...transparent,uniforms:{field:{value:field}},
  vertexShader:`
   attribute vec4 particle;
   attribute vec3 mist;
   varying vec2 offset;
   varying vec3 haze;
   void main(){
    offset=position.xy;
    haze=mist;
    vec4 p=modelViewMatrix*vec4(particle.xyz,1.);
    p.xy+=particle.w*offset;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform highp sampler3D field;
   varying vec2 offset;
   varying vec3 haze;
   void main(){
    float falloff=max(0.,1.-dot(offset,offset));
    vec3 q=vec3(offset*.095,haze.y);
    float n=.66*texture(field,q).r+.34*texture(field,q*3.23).r;
    float alpha=haze.x*falloff*falloff*smoothstep(.15,.83,n);
    gl_FragColor=vec4(mix(vec3(.073,.102,.136),vec3(.56,.64,.68),haze.z),alpha);
    #include <colorspace_fragment>
   }`
 })
 const cloud=new T.Mesh(g,mat)
 cloud.name='Пороховой дым'
 cloud.frustumCulled=false
 cloud.renderOrder=7
 parent.add(cloud)
 const inverse=new T.Quaternion(),offset=V(),source=V()
 let n=0
 function stream(origin,side,time,index){
  const u=(time-(side?.033:.008))/(side?.54:.75)
  if(u<=0||u>=1)return
  // Leave the point of discharge behind as the model recoils.
  source.copy(origin).sub(parent.position).applyQuaternion(inverse)
  source.lerp(origin,1-smooth(u/.24))
  const k=side?.57:1,span=side?12:22
  const spread=(.07+.33*u)*k,drift=.76*u+1.26*u*u
  const pressure=.12+.88*(1-Math.exp(-11*u))
  const alpha=.21*smooth(u/.095)*(1-smooth((u-.065)/.935))
  for(let i=0;i<span;i++){
   const j=i/span,a=j*8+index*2.39+u*5.7
   const x=k*(j*(1.73+u)+.68*u)*pressure
   const y=k*drift+spread*(Math.sin(a)+.32*Math.sin(i*2.4))
   const z=spread*(Math.cos(a)+.41*Math.cos(i*2.4))
   if(side)offset.set(x*.42+z,y,-x)
   else offset.set(-x,y,z)
   offset.applyQuaternion(inverse).add(source)
   const size=k*(.111+.58*u+.268*j)*(1+.21*Math.cos(i*2.39))
   center.setXYZW(n,offset.x,offset.y,offset.z,size)
   shade.setXYZ(n++,alpha*(1-.57*j),i*.173+index*.47+.17*u,.24+.24*Math.cos(i*2.1))
  }
 }
 return ages=>{
  inverse.copy(parent.quaternion).invert()
  n=0
  for(let i=0;i<Math.min(5,ages.length);i++){
   stream(muzzle,false,ages[i],i)
   stream(port,true,ages[i],i)
  }
  g.instanceCount=n
  cloud.visible=n>0
  if(n)center.needsUpdate=shade.needsUpdate=true
 }
}

export function muzzleEffects(parent,muzzle=V(-10.5,0,0),port=V(-.92,0,-.65)){
 const field=turbulence(),smoke=vapor(parent,field,muzzle,port)
 const fx=new T.Group()
 fx.name='Дульная вспышка'
 fx.position.copy(muzzle)
 parent.add(fx)
 const fire=flame(field),u=fire.material.uniforms
 fx.add(fire)
 const spill=new T.PointLight(0xff9a41,0,5.6,1.62)
 spill.position.copy(muzzle).x-=.64
 parent.add(spill)
 // Keep the light in the scene at zero intensity to avoid recompiling
 // every metal shader at the first flash.
 const grain=new T.SphereGeometry(1,7,5)
 const sparks=Array.from({length:10},(_,i)=>{
  const s=new T.Mesh(grain,new T.MeshBasicMaterial({...transparent,color:i%3===0?0xffbd3d:0xf85b0a}))
  s.renderOrder=9
  fx.add(s)
  return s
 })
 const axis=V(1,0,0),dir=V()
 function pose(ages){
  smoke(ages)
  const i=ages.findIndex(t=>t>=-1e-8&&t<.091)
  fx.visible=i>=0
  spill.intensity=0
  if(i<0)return
  const age=Math.max(0,ages[i]),phase=unit(age/.036),gain=1-smooth(phase)
  fire.visible=gain>0
  u.gain.value=gain
  u.phase.value=phase
  u.seed.value=i*5.39+1.27
  spill.intensity=13*gain
  for(let j=0;j<sparks.length;j++){
   const s=sparks[j],a=i*3.43+j*2.399
   const life=age/(.063+.026*Math.cos(a*1.9))
   s.visible=life<1
   if(!s.visible)continue
   const spread=.43+.28*Math.sin(5.1*a)
   dir.set(-1,spread*Math.cos(a),spread*Math.sin(a)).normalize()
   s.position.copy(dir).multiplyScalar((.54+.35*Math.cos(a*3.1)+age*37)*(1+.24*Math.sin(a)))
   s.position.y-=age*age*10
   s.quaternion.setFromUnitVectors(axis,dir)
   const r=.009+.005*Math.cos(a)
   s.scale.set((.105+.064*Math.sin(a))*(1-life),r,r)
   s.material.opacity=.93*(1-smooth(life))
  }
 }
 pose([])
 return pose
}
