// The face atlas is bound to the unposed mesh, so every fold follows the
// moving skin. Local distances and amplitudes are in metres.
export const controls=`
 uniform vec4 mimic,eyes,features;
 uniform vec3 lips;
 uniform vec4 mouthPose;
 float shut(float x){return x<0.?eyes.x:eyes.y;}
`
export const muscles=controls+`
 float zone(vec2 p,float x,float y,float w,float h){
  vec2 q=(p-vec2(x,y))/vec2(w,h);
  return exp(-dot(q,q));
 }
 vec3 sculptFace(vec3 p){
  float s=sign(p.x),x=abs(p.x),y=p.y;
  vec2 q=vec2(x,y);
  float brow=mimic.x,snarl=mimic.y,pain=mimic.z,slack=mimic.w;
  float strain=s*lips.x,closeEye=shut(p.x);
  float wince=max(0.,pain+.48*strain);
  float arch=zone(q,.026,.072,.031,.013);
  float lid=zone(q,features.x,.05,.016,.009);
  float cheek=zone(q,.047,.021,.022,.023);
  float nose=zone(q,.015,.001,.012,.014);
  float fold=zone(q,.023-.48*y,-.008,.005,.026);
  float corner=zone(q,.029,-.028,.017,.017);
  float upper=zone(q,.009,-.022,.025,.009);
  float lower=zone(q,.008,-.038,.023,.011);
  float effort=snarl+.55*wince+.23*strain;
  vec3 d=vec3(0.);
  // Inner brow compresses before the snarl. The outer brow lifts on pain.
  d.x-=arch*(.0042*brow+.0028*wince-.002*slack);
  d.y+=arch*(-.009*brow+.005*slack+.009*wince+.002*strain)
    +zone(q,.052,.075,.016,.015)*(.003*brow+.004*wince);
  d.z+=arch*(.003*brow+.002*wince-.0016*slack);
  d.y+=lid*(-.0013*closeEye+.001*wince);
  d.z+=lid*.0016*closeEye;
  d.y+=cheek*(.008*effort+.005*wince-.005*slack)+nose*.004*effort;
  d.x+=nose*.0038*effort-cheek*.002*wince;
  d.z+=(cheek*.0037-fold*.0035+nose*.0025)*effort;
  // Lift the lip at the canines. The pull on a mouth corner is shared
  // by both halves of the mesh, including the jaw's parent-space anchor.
  d.x+=corner*(.007*snarl+.004*wince-.003*slack)+upper*.002*effort;
  d.y+=corner*(-.004*snarl+.0068*strain-.003*slack+.003*wince);
  d.z-=corner*(.006*snarl+.003*wince);
  if(y>-.028)d.y+=upper*(1.-smoothstep(.017,.033,x))*(.008*snarl+.003*wince+.002*strain-.002*slack);
  else d.y-=lower*(1.-smoothstep(.017,.033,x))*(.0041*snarl+.003*lips.y-.002*pain);
  d.y+=zone(q,.018,-.024,.008,.007)*(.0033*snarl+.0017*strain);
  d.z+=(upper+lower)*(.002*slack-.0015*snarl);
  d.x*=s;
  float fixedSocket=1.-smoothstep(.76,1.43,length((q-vec2(features.x,.05))*vec2(65.,96.)));
  return d*(1.-fixedSocket)*smoothstep(.04,.087,p.z);
 }
`

export const eyeSurface=`
 // Replace any iris baked into the portrait with recessed eyelid skin.
 vec2 orbit=vec2(abs(local.x)-features.x,local.y-.05);
 float hollow=1.-smoothstep(.42,1.32,length(orbit*vec2(34.,49.)));
 float panel=(1.-smoothstep(.75,1.25,length(orbit*vec2(62.,118.))))*facial;
 vec3 lidSkin=mix(texture2D(faceMap,pigment.rg-vec2(0.,.032)).rgb,complexion,.4);
 portrait=mix(portrait,lidSkin*(.44+.34*flecks),panel);
 vec2 f=vec2(abs(local.x),local.y);
 float action=clamp(mimic.x+.64*mimic.z,0.,1.);
 float crease=abs(f.x-.005-(f.y-.075)*.18-.003*(dirt-.5));
 float wrinkle=(1.-smoothstep(.0006,.0023,crease))*smoothstep(.064,.073,f.y)*(1.-smoothstep(.085,.104,f.y))*action;
 float sneer=abs(f.x-.023+.51*f.y+.003*(streak-.5));
 wrinkle+=mimic.y*(1.-smoothstep(.0006,.0027,sneer))*(1.-smoothstep(.006,.026,abs(f.y+.008)));
 colour=mix(colour,portrait*1.21,facial);
 colour*=1.-hollow*(.3+.12*action)*facial;
 colour*=1.-.53*wrinkle*facial;
 float bag=abs(orbit.y+.01-.16*orbit.x-.0009*streak);
 colour*=1.-.33*hollow*(1.-smoothstep(.00035,.0016,bag))*facial;
 ao*=mix(1.,.61+.62*value,facial);
`
