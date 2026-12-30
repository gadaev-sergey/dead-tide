import * as T from 'three'
import {common,mesh,rng} from './render.js'
import {swell,hull,edges} from './swell.js'
import {FOOTPRINT} from './layout.js'
import {froth} from './sea-foam.js'
import {count} from './light-shader.js'

// Keep most vertices at the hull. The outer grid covers the horizon with
// progressively wider cells. The shorter waves turn into surface normals.
export function ocean(scene,U,sky){
 const g=new T.PlaneGeometry(2,2,344,344);g.rotateX(-Math.PI/2)
 const p=g.attributes.position
 // Spend three quarters of each axis on the rig and the breaking crests.
 // Outside that collar the grid opens gradually towards the horizon.
 const stretch=(v,span)=>v*span+Math.sign(v)*156*Math.max(0,4*Math.abs(v)-3)**3
 for(let i=0;i<p.count;i++){
  p.setXYZ(i,stretch(p.getX(i),88),0,stretch(p.getZ(i),48))
 }
 // Skip expensive wave evaluations under solid deck plates.
 const under=(x,z,inset)=>FOOTPRINT.some(o=>Math.abs(x-o.x)<o.w-inset&&Math.abs(z-o.z)<o.d-inset)
 const indices=[],base=g.index.array
 for(let i=0;i<base.length;i+=6){
  if(under(p.getX(base[i]),p.getZ(base[i]),1))continue
  for(let j=0;j<6;j++)indices.push(base[i+j])
 }
 g.setIndex(indices)
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
 vertexShader:common+swell+`
  varying vec3 wp,waveNormal;
  varying vec2 coord;
  varying vec3 crest;
  void main(){
   vec2 p=position.xz,slope,orbit;
   float comp;
   float y=oceanHeight(p,time,slope,orbit,comp);
   float edge=hull(p);
   float wall=1.-smoothstep(.01,4.1,edge);
   float hit=smoothstep(-1.85,.64,y)*wall;
   float noiseRidge=noise(p*2.41-orbit*.48+time*.85)-.5;
   float peak=smoothstep(.18,.75,comp+.045*y);
   float erosion=fbm(p*vec2(.81,.44)-vec2(.91,2.55)*time)-.5;
   // Lift and aerate the water against the beams. Submerge it just
   // inside the hull, where the sheet of spray takes over.
   float height=y+peak*(noiseRidge*.31+erosion*1.24);
   height+=hit*(erosion*2.33+noiseRidge*.61);
   // The sheltered side dissipates more energy in the piles. Bend the
   // upper lip back toward the rig as the front collapses.
   float lee=smoothstep(14.,21.,p.y);
   height-=max(0.,height)*lee*.41*(1.-smoothstep(3.,11.,edge));
   height=mix(min(height,-.15),height,smoothstep(-.06,4.85,edge));
   vec2 inward=toHull(p);
   float fold=smoothstep(.35,4.,height)*(1.-smoothstep(2.4,6.6,edge));
   p+=inward*fold*(.98+erosion*.87);
   crest=vec3(comp,y,hit);
   coord=p+.47*orbit;
   waveNormal=normalize(vec3(-slope.x,1.,-slope.y));
   wp=vec3(p.x,height,p.y);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,fragmentShader:common+sky+froth+hull+`
  varying vec3 wp,waveNormal;
  varying vec2 coord;
  varying vec3 crest;
  uniform vec3 lamps[${count}],tint[${count}];
  void main(){
   vec2 world=wp.xz;
   float edge=hull(world);
   if(edge<0.)discard;
   vec3 v=normalize(cameraPosition-wp);
   float dist=length(cameraPosition-wp);
   vec2 flow=vec2(dot(coord,vec2(.963,-.27)),dot(coord,vec2(.27,.963)));
   vec2 drift=flow-vec2(.26,.85)*time;
   vec2 eddies=texture2D(noiseMap,drift*vec2(.0016,.0037)).gb-.5;
   vec2 ripples=texture2D(noiseMap,(flow+eddies*.78)*vec2(.009,.027)-time*.004).rg-.5;
   vec2 fine=texture2D(noiseMap,flow*vec2(.061,.108)+time*vec2(.007,-.023)).gb-.5;
   vec2 chop=eddies*.44+ripples*.31+fine*.171;
   vec3 gn=normalize(cross(dFdx(wp),dFdy(wp)));
   vec3 n=normalize(mix(waveNormal,gn,.11+.42*crest.z)+vec3(chop.x,0.,chop.y));
   vec3 r=reflect(-v,n);r.y=abs(r.y);
   float fresnel=pow(1.-clamp(dot(n,v),0.,1.),4.);
   float ridge=smoothstep(.16,.84,crest.x+.036*crest.y);
   float peak=smoothstep(-2.,6.,crest.y);
   vec3 sun=normalize(moon);
   float back=pow(max(0.,dot(-v,sun)),2.);
   float lambert=max(0.,dot(n,sun));
   float vein=fbm(drift*vec2(1.13,.37)+eddies*2.64);
   float light=(.15+.85*peak)*(.36+.51*vein+.39*back);
   vec3 water=vec3(.009,.042,.063)+vec3(.021,.071,.103)*lambert;
   water+=vec3(.028,.275,.296)*light*(.51+.65*ridge+.47*back);
   vec3 col=mix(water,skyColor(r)*.89,.113+fresnel*.69);
   float ndl=max(0.,dot(r,sun));
   col+=vec3(.65,.86,1.)*(pow(ndl,275.)*1.52+.22*pow(ndl,34.));
   vec3 spill=vec3(0.);
   if(edge<15.)for(int j=0;j<${count};j++){
    vec3 l=lamps[j]-wp;
    float d=dot(l,l)+.01;
    if(d>216.)continue;
    l*=inversesqrt(d);
    vec3 beam=tint[j]*max(0.,26./(d+6.)-.12);
    spill+=beam*.098;
    col+=beam*pow(max(0.,dot(r,l)),61.)*.89;
   }
   // Foam is advected in material coordinates. The thin traces down
   // the back of a broken wave run perpendicular to the rolling lip.
   vec2 path=flow+eddies*.43+ripples*.06-time*vec2(.12,.39);
   // Sample the face of the wave in vertical coordinates as well, so
   // foam cells keep their scale even when the lip is nearly vertical.
   vec2 face=vec2(dot(coord,vec2(.783,.621)),wp.y*.83-time*.87);
   vec2 warp=texture2D(noiseMap,face*.0064).gb-.5;
   face+=warp*.28+eddies*.13;
   float steep=smoothstep(.15,.55,1.-gn.y);
   float clumps=mix(fbm(path*vec2(.72,1.48)+ripples*.54),fbm(face*1.31),steep);
   float streak=mix(fbm(path*vec2(2.83,.69)+eddies*1.42),fbm(face*vec2(3.76,1.31)),steep);
   vec3 lace=mix(bubbles(path*vec2(.79,.97),eddies),bubbles(face*.91,warp),steep);
   float torn=(clumps-.5)*.87+.51*(streak-.5)+.54*(lace.x-.39)+.29*(lace.z-.5);
   float boil=(1.-smoothstep(.0,4.1,edge))*(.15+.09*crest.z+.08*crest.x);
   float driver=clamp(crest.x*.57+.024*crest.y,-.32,.65)-.137*crest.z;
   float white=smoothstep(.472,.86,driver+torn+boil);
   float threads=smoothstep(.606,.903,streak*.67+vein*.36+lace.x*.34);
   float foam=clamp(white*.88+threads*(.12+.34*ridge+.28*boil),0.,1.);
   vec3 foamLight=vec3(.577,.746,.822)*(.57+.23*lambert+.22*peak+.31*flash)+spill;
   foamLight*=.45+.32*clumps+.37*lace.x+.29*lace.z;
   col=mix(col+spill*.26,foamLight,foam);
   col+=flash*.24+dawn*vec3(.112,.045,.015);
   gl_FragColor=vec4(air(col,dist*1.04),1.);
  }`})
 const sea=mesh(scene,g,mat)
 sea.frustumCulled=false
 // Small groups of spray peel away from compressing crests and follow
 // the wind after detaching. Sample the water only at the takeoff time.
 const rand=rng(797),data=[],perimeter=edges.reduce((sum,e)=>sum+e[6],0)
 for(let i=0;i<63100;i++){
  let x,z
  if(i%3){
   // Weight each rail by length so all sides of both wings throw spray.
   let d=rand()*perimeter,row=0
   while(d>edges[row][6])d-=edges[row++][6]
   const [ox,oz,tx,tz,nx,nz]=edges[row],off=1.4+5.8*rand()
   x=ox+tx*d-nx*off
   z=oz+tz*d-nz*off
  }else{
   x=(rand()*2-1)*110
   z=(rand()*2-1)*80
  }
  if(!under(x,z,0))data.push(x,rand(),z)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 const m=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:common+swell+`
   varying float opacity;varying vec3 seed;
   uniform float viewportH;
   void main(){
    gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;
    float life=fract(position.y+time*1.32),k=fract(position.y*881.2);
    vec2 p=position.xz,slope,orbit;
    float c;
    float edge=hull(p);
    bool collar=edge<7.2;
    float y=oceanHeight(p,time-life*(collar?.21:.7576),slope,orbit,c);
    float intensity=smoothstep(.33,.86,c+.043*y);
    if(collar)intensity=max(intensity,smoothstep(-1.,2.,y));
    if(intensity<.019||edge<1.4)return;
    y-=max(0.,y)*smoothstep(14.,21.,p.y)*.41*(1.-smoothstep(3.,11.,edge));
    y*=smoothstep(.0,4.85,edge);
    vec3 world=vec3(p.x,y,p.y);
    if(collar){
     vec2 inward=toHull(p);
     world.xz+=inward*(.85+life*(1.97+1.6*k));
     world.xz+=vec2(.91,1.08)*life;
     world.y+=life*(2.08+2.83*k-3.27*life);
    }else{
     world+=life*vec3(1.11+k*1.68,2.41+2.67*k-2.43*life,7.61);
    }
    opacity=intensity*(1.-life)*(.74-.35*k)*smoothstep(0.,.14,life)*(collar?.315:1.);
    seed=vec3(position.y*73.,k*37.,life);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    gl_PointSize=clamp(viewportH*(.057+1.61*k*k)*(.48+life)/gl_Position.w,1.,150.);
   }`,fragmentShader:common+`varying float opacity;varying vec3 seed;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float mist=fbm(p*6.3+seed.xy+seed.z*vec2(1.27,1.64));
    gl_FragColor=vec4(.54,.705,.785,opacity*(1.-smoothstep(.02,.249,dot(p,p)))*smoothstep(.2,.72,mist));
   }`})
 const spray=new T.Points(geo,m);spray.frustumCulled=false;sea.add(spray)
 return sea
}
