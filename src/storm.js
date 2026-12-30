import * as T from 'three'
import {rain} from './rain.js'
import {breakers} from './breakers.js'
import {ocean} from './ocean.js'
import skyImage from '../assets/sky.png'
import {PI,uniform,common,mesh,rng,group,glow} from './render.js'

const skyTexture = new T.TextureLoader().load(skyImage)
const sky=`
 uniform sampler2D clouds;
 vec3 skyColor(vec3 d){
  float a=atan(d.x,-d.z)/6.2831853;
  float u=abs(fract(a+.22)*2.-1.);
  vec2 uv=vec2(1.-u,.086+asin(clamp(d.y,-.99,.99))*.941);
  uv.x+=(noise(uv*6.+time*.025)-.5)*.009;
  // Only the forward half of the sky contains the moon.
  if(fract(a+.22)>.5)uv.y+=.21*(1.-smoothstep(.04,.31,abs(uv.x-.53)))*smoothstep(.08,.38,uv.y);
  vec3 c=texture2D(clouds,uv).rgb;
  if(fract(a+.22)>.5){
   vec3 rear=texture2D(clouds,vec2(.34+uv.x*.1,uv.y)).rgb;
   c=mix(c,rear,1.-smoothstep(.034,.12,abs(uv.x-.53)));
  }
  float haze=exp(-abs(d.y)*6.);
  c=mix(c,vec3(.17,.28,.37),haze*.72);
  c=mix(c,vec3(.022,.055,.092),smoothstep(.85,1.42,uv.y));
  float shine=max(0.,dot(d,normalize(vec3(.26,.08,-1.))));
  vec3 sunrise=vec3(.19,.21,.27)+vec3(.51,.21,.06)*haze+vec3(.32,.13,.025)*pow(shine,8.);
  sunrise+=vec3(.9,.57,.21)*pow(shine,220.);
  c=mix(c,c*.46+sunrise,dawn);
  return c+flash*(c+.24)*vec3(.72,.86,1.);
 }`
function atmosphere(scene,U){
 U.clouds=uniform(skyTexture)
 const dome=mesh(scene,new T.SphereGeometry(195,48,32),new T.ShaderMaterial({
  uniforms:U,side:T.BackSide,depthWrite:false,vertexShader:`
    varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:common+sky+`
   varying vec3 dir;
   void main(){gl_FragColor=vec4(skyColor(normalize(dir)),1.);}
  `
 }))
 dome.renderOrder=-10
 return dome
}
function lightning(scene){
 const groupRoot=group(scene)
 const random=rng(826)
 const pts=[]
 function bolt(start,end,amount,depth){
  if(depth===0){pts.push(...start,...end);return}
  const mid=start.map((v,i)=>(v+end[i])*.5+(random()-.5)*amount*(i===0?1:.4))
  bolt(start,mid,amount*.61,depth-1)
  bolt(mid,end,amount*.61,depth-1)
  if(depth>3&&random()<.47)bolt(mid,[mid[0]+amount*1.5,mid[1]-amount*1.3,mid[2]],amount*.53,depth-2)
 }
 bolt([0,44,-59],[7,-3,-59],21,8)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 groupRoot.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe5faff})))
 glow(groupRoot,0,26,-60,0x81bfff,48,.85)
 return groupRoot
}
export function storm(scene,U,sound,platform){
 const dome=atmosphere(scene,U),surf=breakers(scene,U,platform,sound)
 const sea=ocean(scene,U,sky),weather=rain(scene,U,platform),bolt=lightning(scene)
 let phase=10,next=5
 return {sea,rain:weather.field,waves:weather.waves,samples:surf.samples,advanceSurf:surf.update,
 resize(low){weather.resize(low);surf.resize(low)},
 reset(){phase=10;next=5;weather.waves.clear();surf.reset()},
 update(dt,settings){
  phase+=dt;next-=dt
  dome.position.copy(U.eye.value)
  if(next<0){
   phase=0;next=6+Math.random()*11;bolt.rotation.y=(Math.random()-.5)*2.65
   sound.thunder()
  }
  U.flash.value=settings.flashes?(1.-U.dawn.value*.84)*(1.-U.bang.value*.55)*Math.max(0,1-phase*9,.74-Math.abs(phase-.22)*11,.35-Math.abs(phase-.36)*4):0
  bolt.visible=U.flash.value>.32
 }}
}
