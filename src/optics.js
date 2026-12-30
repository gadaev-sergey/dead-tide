import {visibility} from './light-shader.js'
import {hull} from './swell.js'
import * as T from 'three'
import {uniform} from './render.js'

// Render the sea and deck with a depth buffer, composite the illuminated rain,
// then draw the hands on their own depth plane before blooming the highlights.
export function optics(renderer,U){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer,generateMipmaps:false
 })
 const world=target(true),film=target(true),mist=target()
 world.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 film.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const glow=[target(),target(),target(),target()]
 const plane=new T.PlaneGeometry(2,2),screen=new T.Mesh(plane),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 screen.frustumCulled=false
 const tex=uniform(null),dx=uniform(new T.Vector2()),quality=uniform(1)
 const inverse=uniform(new T.Matrix4()),raster=uniform(new T.Vector2())
 const lens=uniform(new T.Vector2(8,0))
 const uniforms={...U,lens,tex,dx,quality,inverseVP:inverse,raster,depthMap:uniform(world.depthTexture),mist:uniform(mist.texture)}
 uniforms.handZ=uniform(film.depthTexture)
 glow.forEach((g,i)=>uniforms['bloom'+i]=uniform(g.texture))
 function pass(fragment){
  return new T.ShaderMaterial({defines:U.lightVP?{PROJECTORS:1}:{},depthWrite:false,depthTest:false,uniforms,vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,fragmentShader:`
   varying vec2 st;
   uniform sampler2D tex,depthMap,noiseMap;
   uniform vec2 dx,raster;
   uniform float quality,time;
   float rangeAt(vec2 uv){return .045/(1.-texture2D(depthMap,uv).r*(1.-.045/245.));}
  `+fragment})
 }
 const scatter=pass(visibility+`
  uniform vec3 eye,aim;
  uniform mat4 inverseVP;
  uniform float flash,bang;
  vec3 shaft(vec3 p,vec3 ray,int i){
   vec3 delta=lamps[i]-p;
   float r=dot(delta,delta)+.0001;
   if(r>196.)return vec3(0.);
   vec3 l=delta*inversesqrt(r);
   float cone=beamShape(i,l);
   if(cone<.001)return vec3(0.);
   // Forward scattering is brightest when looking into the lamp.
   // Test both the rig and the live silhouettes along the light path.
   float phase=.52+1.23*pow(max(0.,dot(ray,l)),5.);
   float lit=transmittance(i,p,vec3(0.),1.,true);
   return tint[i]*lit*phase*cone*max(0.,5.2/(1.4+r)-.026);
  }
  void main(){
   vec4 farPoint=inverseVP*vec4(st*2.-1.,1.,1.);
   vec3 dir=normalize(farPoint.xyz/farPoint.w-eye);
   float z=rangeAt(st);
   float len=min(27.,z/max(.15,dot(dir,aim)));
   float count=mix(8.,17.,quality);
   float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   vec3 sum=vec3(0.);
   float beam=smoothstep(.924,.995,dot(dir,aim));
   for(int i=0;i<17;i++){
    if(float(i)>=count)break;
    float u=(float(i)+jitter)/count,t=len*u*(.62+.38*u);
    float stride=(.62+.76*u)*len/count;
    vec3 p=eye+dir*t;
    vec2 uv=vec2(p.x+p.z*.7,p.y*.65+p.z*.32)-time*vec2(.58,.13);
    float density=.17+.83*texture2D(noiseMap,uv*.0023).r+.36*texture2D(noiseMap,uv*.0071).g;
    vec3 lum=vec3(0.);
    #ifdef PROJECTORS
     for(int j=0;j<lightCount;j++)lum+=shaft(p,dir,j);
     lum*=.105;
    #endif
    lum+=vec3(.46,.69,.76)*beam*.006/(1.+.055*t*t);
    lum+=vec3(1.,.36,.1)*bang*beam*.051/(1.+t*t);
    sum+=density*(lum+vec3(.00045,.00093,.00145)*(1.+flash*2.7))*exp(-.054*t)*stride;
   }
   gl_FragColor=vec4(sum,clamp(log2(1.+z)/8.,0.,1.));
  }
 `)
 const composite=pass(hull+`
  uniform sampler2D mist;
  uniform mat4 inverseVP;
  uniform vec2 lens;
  // Far-field circle of confusion. The focus band extends a little
  // behind the eyes so hands and the back of the head stay legible.
  vec3 defocus(float z){
   vec3 centre=texture2D(tex,st).rgb;
   float gap=max(0.,1.-(lens.x*1.065+.52)/z);
   float radius=gap*lens.y*mix(.68,1.,quality);
   if(radius<.42)return centre;
   vec3 sum=centre;
   float total=1.;
   float count=mix(7.,16.,quality);
   vec2 axis=vec2(.7071068);
   for(int i=0;i<16;i++){
    if(float(i)>=count)break;
    float r=sqrt((float(i)+.69)/count);
    vec2 uv=st+axis*r*radius*raster;
    axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
    float sampleZ=rangeAt(uv);
    // Discard nearer silhouettes instead of smearing them over the sky.
    float accept=smoothstep(.0,.32,sampleZ-lens.x-.18)
      *smoothstep(.48,.91,sampleZ/z);
    vec3 col=texture2D(tex,uv).rgb;
    float w=accept*(1.+.62*smoothstep(.62,1.42,max(col.r,max(col.g,col.b))));
    sum+=w*col;total+=w;
   }
   return mix(centre,sum/total,smoothstep(.42,1.14,radius));
  }
  void main(){
   float z=rangeAt(st);
   vec3 c=defocus(z);
   // Paired depth samples reject a sloping plane while preserving
   // creases where furniture, boots and rail posts meet a receiver.
   vec2 spread=clamp(90./max(1.,z),3.,32.)*raster;
   float occlusion=0.;
   if(z<32.)for(int i=0;i<6;i++){
    float a=2.4*float(i);
    vec2 offset=vec2(cos(a),sin(a))*spread*(.15+.16*float(i));
    float l=z-rangeAt(st-offset),r=z-rangeAt(st+offset);
    float bend=smoothstep(.004,.072,l+r);
    float fade=1.-smoothstep(.15,.55,max(abs(l),abs(r)));
    occlusion+=bend*fade;
   }
   #ifdef PROJECTORS
   // Mist and breaking crests should not acquire the hard contact lines
   // used for steel on steel. Limit contact shading to the rig.
   vec4 point=inverseVP*vec4(st*2.-1.,texture2D(depthMap,st).r*2.-1.,1.);
   vec2 world=point.xz/max(.0001,point.w);
   occlusion*=1.-.94*smoothstep(.04,1.08,hull(world));
   #endif
   c*=1.-occlusion*.061;
   vec3 sum=vec3(0.);float w=0.;
   for(int i=0;i<4;i++){
    vec2 offset=vec2(i==0||i==2?-.5:.5,i<2?-.5:.5);
    vec4 s=texture2D(mist,st+offset*dx);
    float k=1./(.004+abs(log2(1.+z)*.125-s.a));
    sum+=s.rgb*k;w+=k;
   }
   gl_FragColor=vec4(c+sum/w,1.);
  }
 `)
 const down=pre=>pass(`
  void main(){
   vec2 d=dx*.91;
   vec3 c=texture2D(tex,st).rgb*4.;
   c+=texture2D(tex,st+d).rgb+texture2D(tex,st-d).rgb;
   c+=texture2D(tex,st+vec2(-d.x,d.y)).rgb+texture2D(tex,st+vec2(d.x,-d.y)).rgb;
   c*=.125;
   ${pre?'float l=max(c.r,max(c.g,c.b));c*=smoothstep(.62,1.14,l)*min(1.,2.6/max(.001,l));':''}
   gl_FragColor=vec4(c,1.);
  }
 `)
 const extract=down(true),blur=down(false)
 const grade=pass(`
  uniform sampler2D bloom0,bloom1,bloom2,bloom3;
  uniform highp sampler2D handZ;
  // The weapon pass cleared depth after compositing the deck. Use only its
  // depth to catch the shadows between fingers and against the receiver.
  float viewRange(vec2 p){
   return .012/(1.-texture2D(handZ,p).r*.996);
  }
  float horizon(float dz,float r){
   return dz*inversesqrt(dz*dz+r*r)*(1.-smoothstep(.032,.118,abs(dz)));
  }
  float contact(){
   float z=viewRange(st);
   if(z>1.65||quality<.5)return 1.;
   float sum=0.;
   vec2 axis=vec2(.92388,.38268);
   for(int i=0;i<6;i++){
    float r=.0027+.0026*float(i);
    vec2 d=axis*dx*clamp(r/(dx.y*z),1.5,26.);
    // Opposite taps cancel the slope of a flat or slanted panel.
    float h=horizon(z-viewRange(st+d),r)+horizon(z-viewRange(st-d),r);
    sum+=max(0.,h-.08);
    axis=mat2(-.737,.676,-.676,-.737)*axis;
   }
   return 1.-min(.47,.077*sum);
  }
  void main(){
   vec3 c=texture2D(tex,st).rgb;
   // Edge-aware filter on subpixel rails and hair.
   vec3 luma=vec3(.299,.587,.114);
   float tl=dot(texture2D(tex,st+vec2(-dx.x,dx.y)).rgb,luma);
   float tr=dot(texture2D(tex,st+dx).rgb,luma);
   float bl=dot(texture2D(tex,st-dx).rgb,luma);
   float br=dot(texture2D(tex,st+vec2(dx.x,-dx.y)).rgb,luma);
   float lo=min(min(min(tl,tr),min(bl,br)),dot(c,luma));
   float hi=max(max(max(tl,tr),max(bl,br)),dot(c,luma));
   vec2 axis=vec2(tl+tr-bl-br,tl+bl-tr-br);
   float scale=min(abs(axis.x),abs(axis.y))+max(.012,(tl+tr+bl+br)*.031);
   axis=clamp(axis/scale,-5.,5.)*dx;
   vec3 inner=(texture2D(tex,st-axis*.1667).rgb+texture2D(tex,st+axis*.1667).rgb)*.5;
   vec3 outer=inner*.5+(texture2D(tex,st-axis*.5).rgb+texture2D(tex,st+axis*.5).rgb)*.25;
   float avg=dot(outer,luma);
   c=mix(c,(avg<lo||avg>hi)?inner:outer,.82*smoothstep(.055,.185,hi-lo));
   c*=contact();
   vec3 bloom=texture2D(bloom0,st).rgb*.058+texture2D(bloom1,st).rgb*.082;
   bloom+=texture2D(bloom2,st).rgb*.114+texture2D(bloom3,st).rgb*.146;
   c=max(c,vec3(0.))+bloom;
   // Compress the HDR shoulder, keep colour in the red work lights.
   vec3 highlights=max(c-.69,vec3(0.));
   c=min(c,vec3(.69))+.34*(1.-exp(-highlights*3.1));
   float l=dot(c,vec3(.2126,.7152,.0722));
   c=mix(vec3(l),c,.87);
   c=(c-.33)*1.091+.303;
   c+=vec3(-.013,.009,.021)*(1.-smoothstep(.04,.46,l)) + vec3(.024,.012,-.015)*smoothstep(.47,1.,l);
   c*=1.025-.34*dot(st-.5,st-.5);
   c+=(texture2D(noiseMap,gl_FragCoord.xy/512.+floor(time*24.)*.139).r-.5)*.014;
   gl_FragColor=vec4(c,1.);
  }
 `)
 function draw(material,input,out){
  screen.material=material;tex.value=input.texture
  dx.value.set(1/input.width,1/input.height)
  renderer.setRenderTarget(out);renderer.render(screen,ortho)
 }
 return {
  focus(distance,amount,ads){
   // Radius scales with field of view and render resolution, before
   // the weapon pass. Close focus opens the background highlights.
   const aperture=(.0045+.0027*ads)*(1+.9/(1+distance*.27))
   lens.value.set(distance,Math.min(9,renderer.domElement.height*aperture*amount))
  },
  resize(low){
   const {width:w,height:h}=renderer.domElement
   quality.value=low?0:1;raster.value.set(1/w,1/h)
   world.setSize(w,h);film.setSize(w,h)
   const div=low?5:3
   mist.setSize(Math.ceil(w/div),Math.ceil(h/div))
   glow.forEach((g,i)=>g.setSize(Math.ceil(w/((low?3:2)<<i)),Math.ceil(h/((low?3:2)<<i))))
  },
  render(scene,camera,gun){
   renderer.setRenderTarget(world);renderer.clear();renderer.render(scene,camera)
   inverse.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
   draw(scatter,world,mist)
   tex.value=world.texture;dx.value.set(1/mist.width,1/mist.height)
   screen.material=composite;renderer.setRenderTarget(film);renderer.render(screen,ortho)
   // The final contact filter samples this depth buffer even with no
   // viewmodel. Discard its silhouette when switching to the shoulder.
   renderer.clearDepth()
   if(gun)renderer.render(gun.scene,gun.camera)
   for(let i=0;i<glow.length;i++)draw(i?blur:extract,i?glow[i-1]:film,glow[i])
   draw(grade,film,null)
  }
 }
}
