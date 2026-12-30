import {footSpray} from './spray.js'
import * as T from 'three'
import {V,PI,TAU,uniform,rng,noiseMap,mesh,glow,common,Batch} from '../src/render.js'
import {horde} from '../src/monsters.js'
import {optics} from '../src/optics.js'
import {perform,path,boot,duration,period} from './gait.js'

const worldVertex=`
 varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
`
function background(U){
 const scene=new T.Scene(),b=new Batch(),random=rng(1959)
 const sky=mesh(scene,new T.SphereGeometry(88,32,14),new T.ShaderMaterial({uniforms:U,side:T.BackSide,vertexShader:worldVertex,fragmentShader:common+`
 varying vec3 world;
 void main(){
  vec3 ray=normalize(world-eye);
  vec2 p=vec2(atan(ray.x,ray.z)*2.,ray.y*4.);
  float fog=fbm(p*3.+vec2(.036*time,0.));
  vec3 horizon=vec3(.229,.364,.439)*(.63+.64*fog);
  vec3 haze=mix(horizon,vec3(.018,.064,.095),smoothstep(.0,.48,abs(ray.y)+.04*fog));
  gl_FragColor=vec4(haze,1.);
 }`}))
 for(let i=0;i<32;i++){
  const a=i/32*TAU
  const p=(r,h,side)=>[r*Math.sin(a)+side*Math.cos(a),h,2.64+r*Math.cos(a)-side*Math.sin(a)]
  for(let y of [.17,.55,.99])b.beam(0x736448,p(7.84,y,-.8),p(7.84,y,.8),y>.8?.039:.026)
  b.beam(0x5a4f3c,p(7.84,0,.76),p(7.84,1.02,.76),.036)
  if(i%4===2||i===15){
   const cold=i%3===0,colour=cold?0xaff6ff:0xff5d1a
   const y=1.28+random()*.255
   b.beam(0x192934,p(7.84,0,0),p(7.84,y,0),.06)
   const q=p(7.84,y,0)
   b.ball(-colour,...q,.076,.129,.076)
   glow(scene,...q,colour,2.1,.64)
   glow(scene,...q,colour,.27,.54,7)
  }
  if(i%3!==1){
   const r=13+random()*5,h=.17+random()*2.2
   b.box(0x1a2328,...p(r,h*.5-.36,0),2.88,h+.72,3,0,a)
   for(let j=0;j<3;j++)b.beam(0x38414b,p(r-1.6,.24*j-.17,-3.87),p(r-1.6,.24*j-.17,3.87),.086)
   for(let j=0;j<4;j++)b.cyl(0x38414b,...p(r-.71,h*.55,j*.48-.72),.111,h+random()*.38)
   for(let j=0;j<5;j++)if(random()<.63)b.box(-0xff7f3b,...p(r-1.54,h-.21,j*.44-.94),.22,.13,.06,0,a)
  }
  if(i%5===3||i===18){
   const h=7+random()*6,r=11.2+random()*5
   for(let s of [-1,1])b.beam(0x192a33,p(r,0,s*1.32),p(r,h,s*.34),.091)
   for(let j=0;j<10;j++){
    const t=j/10,y=t*h,d=1.32-t
    b.beam(0x263e48,p(r,y,d),p(r,y,-d),.049)
    b.beam(0x263e48,p(r,y,-d),p(r,y+h*.1,d-.1),.065)
    b.beam(0x263e48,p(r,y,d),p(r,y+h*.1,-d+.1),.065)
   }
   for(let j=0;j<3;j++)b.curve(0x17242c,[p(r,h,j*.23),p(r,h*.43+j*.24,3.8),p(r,2+j*.25,8),p(r,1.86+j*.18,12),p(r,7,22)],.023)
   const q=p(r-.3,3.65,0)
   b.box(-0xd4faff,...q,.74,.19,.3,0,a)
   glow(scene,...q,0x88dfff,5.3,.55)
  }
 }
 b.finish(scene,new T.ShaderMaterial({uniforms:U,
  vertexShader:`attribute vec4 paint; varying vec4 pigment; varying vec3 N;`+
   worldVertex.replace('world=(model','pigment=paint;N=normal;world=(model'),
  fragmentShader:common+`
   varying vec4 pigment;varying vec3 N,world;
   void main(){
    float dist=length(world-eye);
    vec3 n=normalize(N);
    vec3 rgb=pigment.rgb*(.25+.46*max(n.y,0.)+.13*dot(n,normalize(vec3(1.,.6,-.5))));
    float fog=smoothstep(3.,21.,dist);
    vec3 c=mix(rgb,vec3(.18,.292,.34),fog*.88);
    if(pigment.a>.5)c=pigment.rgb*mix(2.2,.72,fog);
    gl_FragColor=vec4(c,1.);
   }`}))
 return scene
}

function platform(scene,U,mirror){
 const vp=new T.Matrix4(),left=new T.Vector4(),right=new T.Vector4()
 const floor=mesh(scene,new T.PlaneGeometry(27,30),new T.ShaderMaterial({
  uniforms:{...U,mirror:uniform(mirror.texture),vp:uniform(vp),left:uniform(left),right:uniform(right)},
  vertexShader:worldVertex,fragmentShader:common+`
 varying vec3 world;
 uniform mat4 vp;uniform sampler2D mirror;uniform vec4 left,right;
 float foot(vec4 b){
  vec2 q=world.xz-b.xz;
  float shadow=exp(-dot(q,q)*4.3)*.52;
  q.y-=.049;
  vec2 norm=q/vec2(.102,.194);
  return min(1.,shadow+exp(-dot(norm,norm))*.97*exp(-b.y*9.));
 }
 void main(){
  vec2 p=world.xz;
  float edge=length(p-vec2(0.,2.64));
  if(edge>7.85)discard;
  vec3 ray=normalize(eye-world);
  vec2 s=vec2(abs(fract(p.x*.644+.5)-.5),abs(fract(p.y*.891+.12)-.5));
  float seam=min(.5-s.x,.5-s.y);
  float mask=smoothstep(.002,.005,seam);
  float bolt=1.-smoothstep(.006,.009,length(s-.463));
  vec3 grain=texture2D(noiseMap,p*vec2(.43,1.2)).rgb;
  vec2 drip=texture2D(noiseMap,p*.067).rg-.5;
  float stains=fbm(p*3.1)+.14*grain.x;
  float wet=smoothstep(.18,.65,stains);
  float stripe=1.-smoothstep(.036,.041,abs(abs(p.x)-1.021));
  float dash=(1.-smoothstep(.027,.033,abs(abs(p.x)-1.137)))*step(.39,fract(p.y*1.7-p.x*1.4));
  vec3 metal=vec3(.098,.141,.161)*(.59+.63*grain.g+.43*stains);
  metal=mix(metal,vec3(.61,.367,.122),max(stripe,dash)*smoothstep(.245,.69,stains+.28*grain.g));
  float slot=abs(abs(p.x)-1.365);
  if(slot<.111)metal*=.32+.54*smoothstep(.37,.45,fract(p.y*27.));
  vec2 coord=p*2.15;
  vec3 seed=texture2D(noiseMap,(floor(coord)+.5)/512.).rgb;
  vec2 radial=fract(coord)-.5+.47*(seed.xy-.5);
  float elapsed=fract(seed.z+time*2.39);
  float ring=(1.-smoothstep(.006,.019,abs(length(radial)-elapsed*.24)))*(1.-elapsed);
  vec2 wave=(grain.xy-.5)*.51+drip*.47+ring*radial*8.;
  vec3 n=normalize(vec3(.052*wave.x,1.,.069*wave.y));
  vec3 L=reflect(-ray,n);
  float sheen=pow(max(0.,dot(L,normalize(vec3(-.43,.37,-.81)))),12.);
  vec3 sky=vec3(.22,.38,.48)*(.31+sheen+.29*wet);
  float strip=exp(-abs(L.x+.57)*4.5-abs(L.z+.72)*4.);
  sky+=strip*vec3(.48,.204,.065)*(.27+.89*grain.x);
  float shine=pow(max(0.,.998-ray.y),2.1);
  vec4 projected=vp*vec4(world,1.);
  vec2 uv=projected.xy/projected.w*.5+.5+wave*vec2(.013,.06)*(.3+.59*wet);
  float border=smoothstep(0.,.125,min(uv.y,1.-uv.y));
  vec4 m=texture2D(mirror,uv);
  vec3 gloss=mix(sky,m.rgb*.86,border*m.a);
  vec3 rgb=(metal*(.69+.66*sheen)+gloss*(.47+.63*shine)*(.42+.64*wet))*(.36+.64*mask);
  rgb+=vec3(.45,.58,.67)*(ring*.14+.18*(1.-smoothstep(.004,.006,abs(seam-.009))));
  rgb*=1.-.72*bolt;
  rgb*=1.-.72*max(foot(left),foot(right));
  vec2 rel=p-.5*(left.xz+right.xz);
  rel-=vec2(.21,-.19);
  rgb*=1.-.43*exp(-dot(rel,rel)*2.8);
  rgb+=exp(-pow(abs(edge-7.5)*7.,2.))*vec3(.21,.125,.044);
  float spot=pow(abs(sin(4.*atan(p.x,p.y-2.64)+.25)),12.);
  rgb+=vec3(.028,.057,.089)*spot*smoothstep(1.8,5.3,edge);
  gl_FragColor=vec4(mix(rgb,vec3(.115,.194,.226),smoothstep(3.,8.35,edge)*.8),1.);
 }`}),0,0,2.4)
 floor.rotation.x=-PI/2
 return {floor,vp,feet(a,b){
  left.set(a.ankle.x,a.clearance,a.ankle.z,a.roll)
  right.set(b.ankle.x,b.clearance,b.ankle.z,b.roll)
 }}
}

function rain(scene,U){
 const n=4350,random=rng(4812),data=[]
 for(let i=0;i<n;i++){
  const x=random()*12-6,y=random()*5,z=random()*15-5
  data.push(x,y,z,x,y+.095,z)
 }
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute(data,3))
 const line=new T.LineSegments(geom,new T.ShaderMaterial({
  uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float time;
   varying float opacity;
   void main(){
    float f=fract(27.27*position.x+1.79*position.z);
    float t=time*(6.7+f*2.);
    float offset=mod(float(gl_VertexID),2.)*.095;float y=mod(position.y-offset-t,5.)+offset;
    vec3 p=vec3(position.x+.152*(y-2.),y,position.z);
    vec4 v=viewMatrix*vec4(p,1.);
    float d=-v.z;
    opacity=(.019+.143*pow(f,6.))*smoothstep(1.7,3.8,d)*(1.-smoothstep(6.,9.,d));
    gl_Position=projectionMatrix*v;
   }`,fragmentShader:`varying float opacity;void main(){gl_FragColor=vec4(.55,.78,.85,opacity);}`
 }))
 line.frustumCulled=false;scene.add(line)
 return line
}

export function stage(element,w,h,look=2,style=2){
 Math.random=rng(870)
 const renderer=new T.WebGLRenderer({canvas:element,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
 renderer.autoClear=false;renderer.setClearColor(0,0)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,w/h,.045,245),empty={scene:new T.Scene(),camera}
 const l=Array.from({length:16},()=>V(0,80,0)),c=Array.from({length:16},()=>V())
 const U={time:uniform(0),dawn:uniform(0),flash:uniform(0),bang:uniform(0),noiseMap:uniform(noiseMap()),lamps:uniform(l),tint:uniform(c),
  eye:uniform(V()),aim:uniform(V()),viewportH:uniform(h)}
 const actors=horde(scene,U,{level:()=>0,support:()=>0})
 let e
 for(let i=0;i<100;i++){
  actors.clear();actors.spawn(0,0,0,1)
  e=actors.live[0]
  if(e.identity===look&&e.outfit===style)break
 }
 e.material.uniforms.dye.value.set(.725,.236,.093)
 // Use soft deck lights in place of the first-person flashlight.
 e.material.fragmentShader=e.material.fragmentShader.replace('beam*3.2','beam*1.16')
 const back=background(U)
 const sky=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter})
 const copy=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const blurry=new T.WebGLRenderTarget(1,1)
 const aperture=mesh(new T.Scene(),new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{source:uniform(sky.texture),ratio:uniform(1)},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D source;uniform float ratio;
   void main(){
    vec3 sum=vec3(0.);
    for(int i=0;i<18;i++){
     float a=2.39996*float(i);
     vec2 jitter=vec2(ratio*cos(a),sin(a))*.00134*sqrt(float(i));
     vec3 col=texture2D(source,v+jitter).rgb;
     sum+=col*col;
    }
    gl_FragColor=vec4(sqrt(sum/18.)*.899,1.);
   }`
 }))
 const mirror=new T.WebGLRenderTarget(1,1)
 const ground=platform(scene,U,mirror)
 const drizzle=rain(scene,U),spray=footSpray(scene,U)
 const reflection=camera.clone(),post=optics(renderer,U)
 function resize(width,height){
  renderer.setSize(width,height,false)
  camera.aspect=width/height
  U.viewportH.value=height
  sky.setSize(Math.ceil(width/1.94),Math.ceil(height/1.94))
  blurry.setSize(sky.width,sky.height);aperture.material.uniforms.ratio.value=height/width
  mirror.setSize(Math.ceil(width/2.5),Math.ceil(height/2.5))
  post.resize(false)
 }
 resize(w,h)
 let last=-100,contacts
 function motion(t){
  if(t===last)return contacts
  if(t<last||t-last>.15){
   last=t-.19
   e.face.fresh=true
   for(const g of e.grasp)for(const u of g.links)u.ready=false
  }
  let steps=Math.max(1,Math.ceil((t-last)*120-.000001)),dt=(t-last)/steps,feet

  for(let j=1;j<=steps;j++){
   const tick=last+j*dt
   U.time.value=tick
   // The gaze follows an off-camera target, independent of the reviewing angle.
   U.eye.value.set(.11,1.58,path(tick)+3.24)
   feet=perform(e,tick,dt)
  }
  ground.feet(...feet);last=t;contacts=feet
  return feet
 }
 function draw(t,angle=0,zoom=1,height=1.13,centre=.85,lead=.127){
  const z=path(t),track=t/period*1.32
  const distance=4.43/zoom*Math.max(1,.82/camera.aspect)
  const focus=V(0,centre,.33*track+.67*z+lead)
  camera.position.copy(focus).add(V(Math.sin(angle)*distance,height-centre,Math.cos(angle)*distance))
  camera.fov=27
  camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  motion(t)
  U.eye.value.copy(camera.position);camera.getWorldDirection(U.aim.value)
  l[1].set(-2.39,3.54,z+2.42);c[1].set(1.09,1.24,1.26)
  l[9].set(1.67,1.85,z-.94);c[9].set(.62,.152,.036)
  l[10].set(-.91,2.25,z-1.6);c[10].set(.168,.48,.74)
  l[11].set(2.85,1.64,z+2.66);c[11].set(.33,.51,.73)
  renderer.setRenderTarget(sky);renderer.clear();renderer.render(back,camera)
  renderer.setRenderTarget(blurry);renderer.clear();renderer.render(aperture.parent,copy)
  reflection.position.copy(camera.position);reflection.position.y*=-1
  reflection.lookAt(focus.x,-focus.y,focus.z)
  reflection.projectionMatrix.copy(camera.projectionMatrix);reflection.updateMatrixWorld()
  ground.vp.multiplyMatrices(reflection.projectionMatrix,reflection.matrixWorldInverse)
  scene.background=null;ground.floor.visible=spray.visible=drizzle.visible=false
  renderer.setRenderTarget(mirror);renderer.clear();renderer.render(scene,reflection)
  scene.background=blurry.texture;ground.floor.visible=spray.visible=drizzle.visible=true
  post.render(scene,camera,empty)
 }
 return {draw,resize,actor:e,motion}
}
