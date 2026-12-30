import {MAIN,WEST,EAST} from './layout.js'
import * as T from 'three'
import {backwash} from './sea-foam.js'
import {roofUV} from './rain.js'
import {V,PI,TAU,uniform,common,lighting,mesh,canvas,rng} from './render.js'

// Plates, seams, tread, and paint share the same world coordinates in both passes.
function panel(){
 return canvas(1024,1024,(ctx,w,h)=>{
  const random=rng(3323)
  ctx.fillStyle='#565e63';ctx.fillRect(0,0,w,h)
  for(let i=0;i<1900;i++){
   let x=random()*w,y=random()*h,s=random()*28
   ctx.fillStyle='rgba(20,14,9,'+random()*.15+')'
   ctx.fillRect(x,y,s,random()*2)
  }
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   const x=i*256,y=j*256
   ctx.fillStyle='rgba(30,26,24,'+random()*.31+')';ctx.fillRect(x,y,256,256)
   ctx.strokeStyle='#1f2227';ctx.lineWidth=4;ctx.strokeRect(x,y,256,256)
   ctx.strokeStyle='#969fa3';ctx.lineWidth=1;ctx.strokeRect(x+3,y+3,250,250)
   for(let a of [12,244])for(let b of [12,244]){
    ctx.fillStyle='#24282c';ctx.beginPath();ctx.arc(x+a,y+b,4,0,TAU);ctx.fill()
    ctx.fillStyle='#697077';ctx.fillRect(x+a-2,y+b-2,4,4)
   }
   if((i+j)%3===1){
    for(let k=0;k<15;k++)for(let l=0;l<15;l++){
     ctx.save();ctx.translate(x+16+16*k,y+16+16*l);ctx.rotate((l+k)%2?PI/4:-PI/4)
     ctx.fillStyle='#323a3f';ctx.fillRect(-6,-1,12,3);ctx.fillStyle='#71777a';ctx.fillRect(-6,-2,12,2);ctx.restore()
    }
   }
  }
  ctx.fillStyle='#1b2024';ctx.fillRect(0,234,1024,44)
  for(let i=0;i<205;i++){
   ctx.fillStyle='#555e63';ctx.fillRect(i*5,235,2,42)
  }
  ctx.fillStyle='#687077';ctx.fillRect(0,255,1024,2)
 })
}
function markings(){
 return canvas(2048,2048,(c,w,h)=>{
  c.translate(w*.5,h*.5);c.scale(w/34,h/34)
  const yellow='#eb9f28'
  c.fillStyle=c.strokeStyle=yellow;c.lineWidth=.11
  c.strokeRect(-16,-16,32,32)
  for(let i=0;i<4;i++){
   c.strokeRect(-2.2,6.65,4.4,8.7)
   for(let j=0;j<9;j++)c.fillRect(-.06,7+j,.12,.43)
   for(let j=-16;j<=16;j+=.55){
    c.beginPath();c.moveTo(j,16.55);c.lineTo(j+.21,16.27);c.lineTo(j+.5,16.27);c.lineTo(j+.29,16.55);c.fill()
   }
   c.rotate(PI/2)
  }
  for(let [x,z,r] of [[0,0,5.9],[0,0,6.13]]){
   c.beginPath();c.arc(x,z,r,0,TAU);c.stroke()
  }
  c.fillStyle='#e2e1cd';c.font='bold 6px Arial';c.textAlign='center';c.fillText('H',0,2.1)
  for(let i=0;i<4;i++){c.fillRect(-1.3,4,2.6,.19);c.rotate(PI/2)}
 })
}
export function deck(scene,U,renderer){
 const tiles=panel()
 tiles.wrapS=tiles.wrapT=T.RepeatWrapping
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const mirror=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
 })
 mirror.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const view=new T.PerspectiveCamera()
 const vp=new T.Matrix4(),invVP=new T.Matrix4()
 Object.assign(U,{plates:uniform(tiles),paintMap:uniform(markings()),mirror:uniform(mirror.texture),
  mirrorDepth:uniform(mirror.depthTexture),vp:uniform(vp),invMirror:uniform(invVP)})
 const mat=new T.ShaderMaterial({uniforms:U,defines:{PROJECTORS:1},vertexShader:`
  varying vec3 world;
  void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
 `,fragmentShader:common+lighting+backwash+`
  varying vec3 world;
  uniform sampler2D plates,paintMap,mirror,mirrorDepth,roofs,waves;
  uniform mat4 vp,invMirror;
  uniform vec3 waveArea;
  float basin(vec2 p,vec2 c,vec2 r){
   vec2 v=(p-c)/r;
   return max(0.,1.-dot(v,v));
  }
  // Standing water collects in shallow, uneven depressions. Deck seams
  // break up the shore and water drains away from the transverse grates.
  float waterDepth(vec2 p,vec2 uv,float exposed,float grain){
   vec2 bend=texture2D(noiseMap,p*.005).rg-.5;
   vec2 q=p+.46*bend;
   float hollow=fbm(q*1.14)+.26*fbm(q*.39+vec2(12.,44.));
   float low=basin(q,vec2(-.34,3.21),vec2(3.21,2.34));
   low=max(low,basin(q,vec2(1.05,6.94),vec2(2.53,1.59)));
   low=max(low,basin(q,vec2(-1.9,5.63),vec2(1.91,1.17)));
   low=max(low,basin(q,vec2(2.95,6.48),vec2(1.64,2.44)));
   low=max(low,basin(q,vec2(2.1,1.28),vec2(1.6,2.33)));
   vec2 seam=abs(fract(uv*4.+.5)-.5);
   float edge=1.-smoothstep(.0,.017,min(seam.x,seam.y));
   float drain=abs(fract(uv.y)-.75);
   float height=hollow+.415*low+.063*(grain-.5)+.043*edge;
   height-=.47*(1.-smoothstep(.024,.088,drain));
   return (height-.687)*exposed-.26*(1.-exposed);
  }
  // Reproject a perturbed reflection ray, scaled by the depth of the
  // reflected object. Boots stay attached to the deck while the sky and
  // distant lights break up with each passing capillary wave.
  vec3 reflected(vec3 v,vec3 n,float lod){
   vec4 proj=vp*vec4(world,1.);
   vec2 q=proj.xy/proj.w*.5+.5;
   float z=texture2D(mirrorDepth,q).r;
   vec4 hit=invMirror*vec4(vec3(q,z)*2.-1.,1.);
   float h=z>.99999?90.:max(0.,hit.y/max(hit.w,.0001));
   vec4 ray=vp*vec4(reflect(-v,n),0.);
   vec2 offset=ray.xy/max(.14,ray.w)*.5+.5-q;
   vec2 st=q+clamp(offset,vec2(-.051),vec2(.051))*h/(eye.y+h);
   return textureLod(mirror,clamp(st,.001,.999),lod).rgb;
  }
  void main(){
   vec2 p=world.xz,uv=p/8.+.125;
   vec3 v=cameraPosition-world;
   float d=length(v);
   v/=d;
   vec3 plate=texture2D(plates,uv).rgb;
   vec4 paint=texture2D(paintMap,p/34.+.5);
   if(abs(p.x)>17.)paint.a=0.;
   vec3 grain=texture2D(noiseMap,uv*2.7).rgb;
   float dirt=fbm(p*2.)+.36*grain.r;
   float exposed=1.-step(.04,texture2D(roofs,${roofUV}).r);
   float drain=smoothstep(.018,.024,abs(fract(uv.y)-.75));
   float depth=waterDepth(p,uv,exposed,grain.g);
   vec2 current;
   vec3 wash=runup(p,current)*exposed;
   depth+=wash.x*.26;
   float pool=smoothstep(-.008,.054,depth)*drain;
   float rim=1.-smoothstep(.0,.023,abs(depth));
   float damp=.21+.79*smoothstep(-.24,.0,depth);
   vec2 grid=(p-waveArea.xy)*waveArea.z;
   vec4 channels=texture2D(waves,grid*.5+.5);
   vec2 ripple=(channels.xy-channels.zw)*(1.-smoothstep(.77,1.,max(abs(grid.x),abs(grid.y))))*exposed;
   float t=time;
   vec2 wind=texture2D(noiseMap,p*vec2(.009,.021)-vec2(.004,.002)*t).rg-.5;
   wind+=.5*(texture2D(noiseMap,p*vec2(.041,.077)-vec2(.012,.008)*t).gb-.5);
   vec2 film=(grain.xy-.5)*.136+wind*.049;
   vec2 water=wind*.013+ripple*.092;
   vec2 slope=mix(film,water,pool);
   slope+=wash.x*(wind*.084+current*(grain.y-.5)*.064);
   slope+=rim*.079*(grain.rg-.5);
   vec3 n=normalize(vec3(slope.x,1.,slope.y));
   vec3 base=mix(plate,paint.rgb,paint.a*smoothstep(.38,.75,dirt)*.89);
   // Suppress diffuse light under water. Reserve broad specular lobes
   // for rough metal so the reflected lamps retain their silhouettes.
   float gloss=mix(.235+.23*damp,.083,pool)+.54*length(ripple);
   vec3 metal=shade(world,n,base,gloss,.46+.48*dirt)*.79;
   float grazing=pow(1.-clamp(dot(n,v),.0,1.),3.);
   float lod=mix(2.47+.71*grain.b,.15+.58*length(ripple),pool);
   vec3 image=reflected(v,n,lod);
   float wet=(.035+.16*damp+.19*grazing)*drain;
   float fresnel=.51+.414*grazing;
   float amount=mix(wet,fresnel,pool);
   vec3 color=metal*max(.042,1.-.83*amount-.26*pool)+image*amount*vec3(.91,.982,1.);
   color+=vec3(.11,.166,.201)*(rim*.27+.17*pool);
   // Only the raised side of a wave catches the glint.
   float capillary=max(0.,dot(ripple,normalize(vec2(.35,-.73)-v.xz*.44)));
   color+=vec3(.46,.61,.77)*(.13*length(ripple)+.78*capillary)*(.13+.64*pool)*drain;
   color=skim(color,p,wash,current,metal+vec3(.23,.36,.46),image);
   gl_FragColor=vec4(air(color,d),1.);
  }`})
 const floor=mesh(scene,new T.PlaneGeometry(2*MAIN.w,2*MAIN.d),mat)
 floor.rotation.x=-PI/2
 for(const {x,z,w,d} of [WEST,EAST])mesh(floor,new T.PlaneGeometry(2*w,2*d),mat,x,-z,0)
 const horizon=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
 return {resize(w,h,low){
   const scale=low?.32:.68
   mirror.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
  },
  reflect(renderer,camera,hidden){
   view.position.copy(camera.position);view.position.y*=-1
   view.rotation.set(-camera.rotation.x,camera.rotation.y,-camera.rotation.z,'YXZ')
   view.updateMatrixWorld()
   // Overscan for displaced UVs. Replace the near plane with the water
   // plane, otherwise the piles and undersides occlude the mirrored scene.
   const m=view.projectionMatrix.copy(camera.projectionMatrix).elements
   m[0]/=1.12;m[5]/=1.12
   horizon.setComponents(0,1,0,.002).applyMatrix4(view.matrixWorldInverse)
   clip.set(horizon.normal.x,horizon.normal.y,horizon.normal.z,horizon.constant)
   corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(view.projectionMatrixInverse.copy(view.projectionMatrix).invert())
   clip.multiplyScalar(2/Math.max(.001,clip.dot(corner)))
   m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
   view.projectionMatrixInverse.copy(view.projectionMatrix).invert()
   vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
   invVP.copy(vp).invert()
   const visible=hidden.filter(obj=>obj.visible)
   floor.visible=false
   for(const obj of visible)obj.visible=false
   try{
    renderer.setRenderTarget(mirror);renderer.clear()
    renderer.render(scene,view)
   }finally{
    renderer.setRenderTarget(null)
    floor.visible=true
    for(const obj of visible)obj.visible=true
   }
  }
 }
}
