import {visibility} from './light-shader.js'

export const lighting=visibility+`
 vec3 shade(vec3 p,vec3 n,vec3 base,float gloss,float detail){
   vec3 v=normalize(cameraPosition-p);
   vec3 lamp=handPos-p;
   float dist=max(.001,length(lamp));
   vec3 f=lamp/dist;
   float axis=dot(-f,aim);
   float cone=smoothstep(.88,.985,axis)*(.48+.52*smoothstep(.966,.999,axis));
   float shadow=cone>0.||bang>.005?torchVisibility(p,n):0.;
   float torch=cone*shadow*max(0.,dot(n,f))*1.56/(1.+.039*dist*dist);
   float rim=pow(clamp(1.-dot(n,v),0.,1.),3.);
   vec3 skyDir=normalize(moon);
   float sky=max(0.,dot(n,skyDir));
   float open=transmittance(lightCount,p,n,sky,false);
   vec3 light=vec3(.149,.221,.294)*(.78+.46*n.y);
   light+=vec3(.39,.594,.855)*sky*open+vec3(.61,.71,.76)*torch;
   light+=flash*vec3(.45,.64,.89)*(.26+open*(.41+1.57*sky));
   vec3 refl=reflect(-v,n);
   vec3 spec=vec3(.54,.79,1.)*(rim*(.074+.24*sky*open)+open*.86*pow(max(dot(refl,skyDir),0.),46.));
   spec+=vec3(.19,.31,.43)*pow(max(0.,refl.y),3.)*.28;
   for(int i=0;i<lightCount;i++){
     vec3 toL=lamps[i]-p;
     float r2=dot(toL,toL)+.0001;
     if(r2>362.)continue;
     vec3 dir=toL*inversesqrt(r2);
     float nl=dot(n,dir);
     if(nl<-.07)continue;
     // Soft local bounce below the lamp rim is separate from the
     // projected key. Give nearby support walls some coloured spill.
     light+=tint[i]*.062*max(0.,1.-r2*.023)*(.24+.76*max(nl,0.));
     float facing=projected(i,p,n,dir);
     if(facing<=0.)continue;
     // Keep the near field finite. Focus the long throws over the
     // open deck without washing out metal directly below a fixture.
     vec3 falloff=tint[i]*facing*min(2.18,max(0.,52./(r2+10.)-.14));
     light+=falloff*(.042+.94*max(0.,nl));
     float h=max(0.,dot(refl,dir));
     float broad=pow(h,26.);
     spec+=falloff*broad*(.34+1.38*pow(h,86.))*smoothstep(-.07,.23,nl);
   }
   vec3 fire=vec3(1.,.405,.098)*bang*8.6*shadow/(1.+dist*dist);
   #ifdef GIRL
    // The palms and face sit behind the forward-facing torch frustum.
    // Only the nearby, muzzle-facing side catches the flash.
    fire+=vec3(1.,.405,.098)*bang*max(0.,dot(n,f))*1.6/(1.+6.*dist*dist);
   #endif
   light+=fire;spec+=fire*.25;
   return base*light*detail+spec*gloss;
 }
`
