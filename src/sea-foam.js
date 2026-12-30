import * as T from 'three'
import {rng} from './render.js'
import {edges,runup} from './swell.js'

// Tileable froth. The distance between two neighbouring air cells controls
// the thickness of the film, the second grid supplies smaller bubbles.
export function foamMap(){
 const size=512,data=new Uint8Array(size*size*4),rand=rng(317)
 for(const [cells,channel] of [[17,0],[53,2]]){
  const grid=Array.from({length:cells*cells},()=>[.06+rand()*.88,.06+rand()*.88,rand()])
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x*cells/size,v=y*cells/size,i=Math.floor(u),j=Math.floor(v)
   let a=8,b=8,seed=0
   for(let z=j-1;z<=j+1;z++)for(let k=i-1;k<=i+1;k++){
    const c=grid[((z+cells)%cells)*cells+(k+cells)%cells]
    const d=(k+c[0]-u)**2+(z+c[1]-v)**2
    if(d<a){b=a;a=d;seed=c[2]}else if(d<b)b=d
   }
   const index=4*(y*size+x)+channel
   data[index]=255*Math.min(1,(Math.sqrt(b)-Math.sqrt(a))*2.2)
   data[index+1]=255*Math.min(1,Math.sqrt(a)*(.72+seed*.64))
  }
 }
 const tex=new T.DataTexture(data,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.needsUpdate=true
 return tex
}

export const froth=`
 uniform sampler2D foamCells;
 // Shred the cell walls with two independently advected fields.
 vec3 bubbles(vec2 uv,vec2 flow){
  vec4 a=texture2D(foamCells,uv+flow*.092);
  vec4 b=texture2D(foamCells,uv*2.83-flow*.062);
  float veil=(1.-smoothstep(.0,.51,a.x))*.39+(1.-a.z)*.26+.2*b.y+.15*b.w;
  float silk=.44*a.y+.29*a.w+.27*b.x;
  return vec3(veil,silk,.31*a.z+.34*b.z+.35*b.w);
 }
`

// A strip of time-of-impact samples per side of the rig. Resolve each
// neighbour before blending so a new wave cannot rewind the previous one.
export const backwash=froth+`
 uniform sampler2D breakers;
 vec3 tongue(ivec2 cell,float inland,float variation){
  vec4 strike=texelFetch(breakers,cell,0);
  float age=time-strike.x;
  float power=strike.y;
  if(age<${runup.lag}||age>5.9||power<.01)return vec3(0.);
  float t=age-${runup.lag};
  float push=1.-pow(max(0.,1.-t/(1.+power*${runup.duration})),2.);
  float ebb=smoothstep(1.48+power*.22,5.3,t);
  float limit=min(strike.z+${runup.margin},${runup.base}+${runup.range}*power*power);
  float front=limit*push*(1.-ebb)+variation*min(1.,t*1.6)*power;
  float gap=front-inland;
  float film=smoothstep(-.075,.046,gap)*(1.-smoothstep(3.21,5.2,t));
  float lip=1.-smoothstep(.02,.49,abs(gap+.04));
  float residue=smoothstep(.02,.58,limit*push-inland+variation)*ebb;
  return vec3(film,max(film*.58+lip*.84,residue*.39)*(1.-smoothstep(2.4,5.61,t)),power*push*(1.-ebb));
 }
 void washEdge(vec2 p,int row,float along,float span,float inland,vec2 direction,inout vec3 wash,inout vec2 current){
  if(along<0.||along>span||inland<0.||inland>6.7)return;
  float twist=fbm(vec2(along*1.5,inland*.88)-time*vec2(.31,1.05));
  float spread=(twist-.5)*1.71+.28*sin(along*2.14-inland*.84);
  int id=min(int(along),int(span)-1);
  vec3 a=tongue(ivec2(id,row),inland,spread);
  vec3 b=tongue(ivec2(id+1,row),inland,spread);
  vec3 value=mix(a,b,along-float(id));
  if(value.y> wash.y)current=direction;
  wash=max(wash,value);
 }
 vec3 runup(vec2 p,out vec2 current){
  vec3 wash=vec3(0.);current=vec2(0.);
  ${edges.map(([x,z,tx,tz,nx,nz,len],id)=>{
   const u=tx?'p.x-('+x+'.)':'p.y-('+z+'.)'
   const v=tx?'(p.y-('+z+'.))*('+nz+'.)':'(p.x-('+x+'.))*('+nx+'.)'
   return 'washEdge(p,'+id+','+u+','+len+'.,'+v+',vec2('+nx+'.,'+nz+'.),wash,current);'
  }).join('\n  ')}
  return wash;
 }
 vec3 skim(vec3 color,vec2 p,vec3 wash,vec2 current,vec3 light,vec3 mirrorLight){
  if(wash.y<.001)return color;
  vec2 tang=vec2(-current.y,current.x);
  vec2 q=vec2(dot(p,tang),dot(p,current)-wash.z*4.38);
  vec2 drift=texture2D(noiseMap,q*.013-time*.002).gb-.5;
  vec2 whirl=texture2D(noiseMap,q*vec2(.0038,.00182)+.0007*time).gb-.5;
  q+=whirl*.39+.094*drift;
  float plume=fbm(q*vec2(2.7,.96)+drift*.75+time*.21);
  float floss=fbm(q*vec2(8.7,3.8)-drift*.75);
  vec3 film=bubbles(q*vec2(1.63,.88),drift);
  float foam=smoothstep(.972,1.366,wash.y*.47+plume*.69+floss*.39+film.x*.43+whirl.y*.42);
  foam=mix(foam,foam*film.z,.36);
  foam*=smoothstep(.014,.29,wash.y);
  vec3 salt=vec3(.59,.755,.806)*(.48+.44*film.z+.68*film.x)*(.64+.65*light);
  vec3 glaze=mix(color,mirrorLight*vec3(.63,.86,.92)+vec3(.013,.072,.088),.23*wash.x);
  return mix(glaze,salt,min(.98,foam));
 }
`
