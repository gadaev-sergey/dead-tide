import * as T from 'three'
import {V,rng,TAU} from '../src/render.js'
import {boot,timeAt} from './gait.js'

// Short ballistic arcs from the edge of the tread at heel strike and
// from the toe as the trailing boot scrapes forward through surface water.
export function footSpray(scene,U){
 const r=rng(311),positions=[],velocities=[],times=[]
 for(let i=-1;i<=4;i++)for(const type of [0,1,2]){
  const scuff=type===2,s=type===0?-1:1,phase=i+[0,.57,.204][type]
  const count=[51,27,19][type]
  for(let j=0;j<count;j++){
   const tick=timeAt(phase)+(scuff?.148:.082)*r()
   const mark=boot(tick,s)
   const theta=r()*TAU,h=.21+r()**3*.83
   const x=Math.cos(theta),z=Math.sin(theta)
   positions.push(mark.x+.053*x,.006,mark.z+(scuff?.16:-.013)+.091*z)
   velocities.push(.84*x*h,.28+.82*r()**2,z*h*.69+(scuff?.73:.09))
   times.push(tick,1.6+r()*3.4)
  }
 }
 const geo=new T.BufferGeometry()
 for(const [name,data,size] of [['position',positions,3],['velocity',velocities,3],['timing',times,2]])geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
 const drops=new T.Points(geo,new T.ShaderMaterial({uniforms:U,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   attribute vec3 velocity;attribute vec2 timing;
   varying float opacity;uniform float time,viewportH;
   void main(){
    float t=time-timing.x;
    vec3 loc=position+velocity*t-vec3(0.,4.905*t*t,0.);
    vec4 p=viewMatrix*vec4(loc,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(timing.y*viewportH/(-p.z*426.),1.,6.);
    opacity=step(0.,t)*smoothstep(.0,.012,loc.y)*(1.-smoothstep(.06,.27,t));
   }`,fragmentShader:`varying float opacity;void main(){
    float d=distance(gl_PointCoord,vec2(.5));gl_FragColor=vec4(.59,.83,1.,.67*opacity*(1.-smoothstep(.1,.5,d)));
   }`}))
 drops.frustumCulled=false;scene.add(drops)
 return drops
}
