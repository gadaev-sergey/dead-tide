// The same projector frusta and visibility tests are used by opaque
// materials and the low-resolution volume integral. Depth is WebGL NDC.
// Four tiles for the moon and 24 projectors, including both rescue gates.
export const cols=7,rows=4,count=24
export const visibility=`
 #ifdef PROJECTORS
 const int lightCount=${count};
 #else
 const int lightCount=16;
 #endif
 uniform vec3 lamps[lightCount],tint[lightCount];
 #ifdef PROJECTORS
 uniform vec4 cones[lightCount],shadowSize;
 uniform mat4 lightVP[lightCount+1],handVP;
 uniform vec3 handPos;
 uniform float shadowReady;
 uniform highp sampler2DShadow staticDepth,actorDepth,handDepth;
 const vec2 grid=vec2(${cols}.,${rows}.);
 vec2 tileOrigin(int id){
  if(id==lightCount)return vec2(0.);
  const int width=${cols};
  int k=id-2*(width-2);
  if(k<0)return vec2(2+id%(width-2),id/(width-2));
  return vec2(k%width,2+k/width);
 }
 float filterShadow(highp sampler2DShadow map,vec3 p,vec2 size){
  if(shadowSize.w<.5)return texture(map,p);
  vec2 a=size*vec2(.34,.82),b=size*vec2(-.82,.34);
  return .25*(texture(map,p+vec3(a,0.))+texture(map,p-vec3(a,0.))
             +texture(map,p+vec3(b,0.))+texture(map,p-vec3(b,0.)));
 }
 float beamShape(int id,vec3 L){
  vec4 cone=cones[id];
  float c=dot(-L,cone.xyz);
  return smoothstep(cone.w,mix(cone.w,1.,.61),c)*(.61+.39*smoothstep(cone.w,1.,c));
 }
 float transmittance(int id,vec3 p,vec3 n,float cosine,bool volume){
  if(shadowReady<.5)return 1.;
  float slope=sqrt(max(0.,1.-cosine*cosine));
  float bias=id==lightCount?.036:min(.044,.0048*distance(p,lamps[min(id,lightCount-1)]));
  vec4 h=lightVP[id]*vec4(p+n*bias*slope,1.);
  vec3 q=h.xyz/max(.0001,h.w)*.5+.5;
  if(h.w<=0.||min(q.x,q.y)<.006||max(q.x,q.y)>.994||q.z>1.||q.z<0.)return 1.;
  q.xy=(tileOrigin(id)+q.xy*(id==lightCount?2.:1.))/grid;
  q.z-=id==lightCount?.00013:.000025;
  if(volume)return min(texture(staticDepth,q),texture(actorDepth,q));
  float wall=filterShadow(staticDepth,q,shadowSize.x/grid);
  if(wall<.001)return 0.;
  float body=filterShadow(actorDepth,q,shadowSize.y/grid);
  return min(wall,body);
 }
 float torchVisibility(vec3 p,vec3 n){
  if(shadowReady<.5)return 1.;
  vec4 h=handVP*vec4(p+n*.008,1.);
  if(h.w<.085)return 0.;
  vec3 q=h.xyz/h.w*.5+.5;
  if(q.z>=1.||min(q.x,q.y)<.004||max(q.x,q.y)>.996)return 0.;
  q.z-=.000012;
  return filterShadow(handDepth,q,vec2(shadowSize.z));
 }
 #else
 float beamShape(int id,vec3 L){return 1.;}
 float transmittance(int id,vec3 p,vec3 n,float cosine,bool volume){return 1.;}
 float torchVisibility(vec3 p,vec3 n){return 1.;}
 #endif
 float projected(int id,vec3 p,vec3 n,vec3 L){
  float power=beamShape(id,L);
  if(power<.001)return 0.;
  return power*transmittance(id,p,n,dot(n,L),false);
 }
`
