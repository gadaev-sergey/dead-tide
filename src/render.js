import {lighting} from './illumination.js'
import {clamp,mix,smooth} from './math.js'
export {lighting,clamp,mix,smooth}
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const V=(...a)=>new T.Vector3(...a), PI=Math.PI, TAU=2*PI
export const vec=c=>V((c>>16)/255,(c>>8&255)/255,(c&255)/255)
export const uniform=value=>({value})
export function rng(seed) {return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
export function mesh(parent,g,m,x=0,y=0,z=0){
 const obj=new T.Mesh(g,m);obj.position.set(x,y,z);parent.add(obj);return obj
}
export function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.anisotropy=4;return t
}
export function radial(shadow=false){
 return canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [a,b] of shadow?[[0,1],[.5,.75],[1,0]]:[[0,1],[.08,.74],[.21,.34],[.5,.1],[1,0]])g.addColorStop(a,'rgba(255,255,255,'+b+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
const glare=radial(),dark=radial(true)
export function glow(parent,x,y,z,color,size,opacity=.7,stretch=1){
 const s=new T.Sprite(new T.SpriteMaterial({map:glare,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
 s.position.set(x,y,z);s.scale.set(size*stretch,size,1);parent.add(s);return s
}
const blob=new T.MeshBasicMaterial({map:dark,color:0x000008,opacity:.38,transparent:true,depthWrite:false})
const flat=new T.PlaneGeometry(1,1)
export function shadow(parent,x,z,w,d){
 const s=mesh(parent,flat,blob,x,.014,z);s.rotation.x=-PI/2;s.scale.set(w,d,1);return s
}
export function noiseMap(){
 const rand=rng(4113),w=512,a=new Uint8Array(w*w*4)
 for(let i=0;i<a.length;i++)a[i]=rand()*256
 const tex=new T.DataTexture(a,w,w)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}
// A single draw call per rigid part, including material and emissive details.
export class Batch {
 pieces=[]
 constructor(indexed=false){this.indexed=indexed}
 add(g,c,x,y,z,rx=0,ry=0,rz=0){
  // Animated characters keep shared vertices so that skinning runs
  // once at a joint or a hair root instead of once for each triangle.
  if(this.indexed&&!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  if(!this.indexed&&g.index)g=g.toNonIndexed()
  g.deleteAttribute('uv')
  if(rx||ry||rz)g.rotateX(rx).rotateY(ry).rotateZ(rz)
  g.translate(x,y,z)
  const data=new Float32Array(g.attributes.position.count*4)
  const col=vec(Math.abs(c))
  for(let i=0;i<data.length;i+=4){data[i]=col.x;data[i+1]=col.y;data[i+2]=col.z;data[i+3]=c<0?1:0}
  g.setAttribute('paint',new T.BufferAttribute(data,4))
  this.pieces.push(g)
 }
 box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,r=0){
  this.add(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz)
 }
 cyl(c,x,y,z,r,h,rx=0,rz=0,n=12,top=r){
  this.add(new T.CylinderGeometry(top,r,h,n),c,x,y,z,rx,0,rz)
 }
 beam(c,a,b,r,r2=r,n=7){
  const u=V(...a),v=V(...b),dir=v.clone().sub(u)
  const g=new T.CylinderGeometry(r2,r,dir.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()))
  u.lerp(v,.5);this.add(g,c,u.x,u.y,u.z)
 }
 ball(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=10){
  this.add(new T.SphereGeometry(1,n,Math.ceil(n*.7)).scale(w,h,d),c,x,y,z,rx,ry,rz)
 }
 curve(c,points,width,n=7){
  const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
  const g=new T.TubeGeometry(path,points.length*3,width,n,false)
  this.add(g,c,0,0,0)
 }
 finish(parent,material){
  const g=mergeGeometries(this.pieces)
  this.pieces.length=0
  return mesh(parent,g,material)
 }
}
export const weaponBeads=`
   // Local coordinates keep the water attached to the slide during recoil.
   // A dim lip around each bead separates the sky glint from its caustic.
   vec3 beads(vec2 uv,vec3 col,vec3 bounce,float face){
    vec2 grid=uv*91.;
    vec4 r=texture2D(noiseMap,(floor(grid)+.5)/512.,-8.);
    vec2 q=fract(grid)-.5-(r.xy-.5)*.51;
    float size=.061+.127*r.z*r.z;
    float age=fract(.122*time+r.w);
    q.y+=.107*smoothstep(.35,1.,age)*r.z;
    q.y*=1.-.16*r.z;
    float cover=smoothstep(.11,.48,r.w)*(.45+.55*smoothstep(.16,.76,face));
    float fall=1.-smoothstep(.84,1.,age);
    size*=.6+.4*smoothstep(.0,.13,age);
    float dist=length(q)/size;
    float wet=cover*fall*(1.-smoothstep(.77,1.23,dist));
    vec2 p=q/size;
    vec2 spec=p-vec2(-.28,.46);
    float light=exp(-dot(spec,spec)*8.3);
    float lens=smoothstep(.28,.92,-p.y)*.56;
    vec3 shine=vec3(.51,.72,.92)+.62*bounce+flash*.33;
    return col*(1.-.63*wet)+shine*(light+lens)*wet*.74;
   }
`
export const common=`
 uniform float time, dawn, flash, bang;
 uniform vec3 aim, eye;
 uniform sampler2D noiseMap;
 float noise(vec2 p){return texture2D(noiseMap,p/512.).r;}
 float fbm(vec2 p){return .52*noise(p)+.27*noise(p*2.35)+.14*noise(p*5.7)+.07*noise(p*13.8);}
 const vec3 moon=vec3(.255,.36,-.9);
 vec3 air(vec3 rgb,float d) {
   vec3 haze=mix(vec3(.155,.27,.35)+flash*vec3(.49,.65,.76),vec3(.88,.52,.34),dawn);
   return mix(rgb,haze,1.-exp(-d*(.0085+.004*dawn)));
 }
`
export function surface(uniforms,mode='rig'){
 return new T.ShaderMaterial({uniforms,defines:{[mode]:1,PROJECTORS:1},vertexShader:`
  attribute vec4 paint;
  varying vec4 pigment;varying vec3 world,norm,local;
  void main(){
   pigment=paint; local=position;world=(modelMatrix*vec4(position,1.)).xyz;
   norm=mat3(modelMatrix)*normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,fragmentShader:common+lighting+`
   varying vec4 pigment;varying vec3 world,norm,local;
   #ifdef weapon
   ${weaponBeads}
   #endif
   void main(){
    vec3 n=normalize(norm),p=world;
    vec2 uv=vec2(p.x+p.z*.69,p.y+p.z*.74);
    float gloss=.61;
    float tex=1.;
    vec3 albedo=pigment.rgb;
    #ifdef rig
     float rust=fbm(uv*5.);
     vec4 raw=texture2D(noiseMap,uv*.29);
     float streak=fbm(uv*vec2(32.,1.8));
     float wear=smoothstep(.63,.9,rust*.6+streak*.4+raw.y*.12);
     albedo=mix(albedo,vec3(.29,.105,.05),wear*.78);
     tex=.38+streak*.48+rust*.42+raw.r*.3;
     n=normalize(n+(raw.rgb-.5)*.155);
     gloss*=.3+rust;
    #else
     uv=vec2(local.x+.56*local.z,local.y+.83*local.z);
     vec4 raw=texture2D(noiseMap,uv*1.9);
      float scratch=texture2D(noiseMap,uv*vec2(4.,.12)).r;
      tex=.81+raw.r*.22+scratch*.14;
      n=normalize(n+.045*(raw.rgb-.5));
      gloss=.74;
     #endif
    #ifdef weapon
     vec3 rgb=albedo*(vec3(.47,.53,.6)+vec3(.48,.69,.89)*max(0.,dot(n,vec3(-.25,.84,.49))))*tex;
     vec3 viewDir=normalize(cameraPosition-p);
     vec3 ref=reflect(-viewDir,n);
     float edge=pow(1.-max(0.,dot(n,viewDir)),3.);
     rgb+=vec3(.48,.65,.83)*(.4*pow(max(0.,ref.y),4.)+.32*edge+.065*n.y);
     rgb+=vec3(.97,.31,.095)*pow(max(0.,dot(ref,vec3(.8,.33,.49))),6.)*.76;
     rgb+=vec3(.7,.23,.06)*max(0.,n.x)*.13;
     // Evaluate local bounce at the player, in world space. Keep the
     // separate weapon projection out of the platform shadow cameras.
     vec3 bounce=vec3(.0);
     for(int i=0;i<lightCount;i++){
      vec3 delta=lamps[i]-eye;
      float fall=dot(delta,delta);
      if(fall>196.)continue;
      vec3 L=normalize(delta);
      float side=dot(L,normalize(cross(aim,vec3(0.,1.,0.))));
      float vis=projected(i,eye,vec3(0.,1.,0.),L);
      bounce+=vis*tint[i]*max(0.,16./(fall+9.)-.078)*(.36+.62*max(0.,side*n.x+L.y*n.y));
     }
     rgb=rgb*(vec3(.71,.74,.78)+.72*bounce)+.16*bounce*edge;
     rgb+=bang*vec3(.86,.34,.08)*max(0.,n.y*.72-n.z*.54+.24)+flash*.24;
     rgb+=scratch*raw.y*.034;
     if(pigment.r<.21)rgb*=.73;
     if(pigment.r>pigment.b)rgb*=.79+raw.g*.24;
     rgb=beads(uv,rgb,bounce,n.y);
    #else
     vec3 rgb=shade(p,n,albedo,gloss,tex);
    #endif
    rgb=mix(rgb,pigment.rgb*1.22,pigment.w);
    #ifndef weapon
     rgb=air(rgb,length(world-cameraPosition));
    #endif
    gl_FragColor=vec4(rgb,1.);
   }`})
}
