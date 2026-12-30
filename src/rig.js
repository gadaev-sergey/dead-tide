import {fixtures} from './fixtures.js'
import {levels} from './levels.js'
import {rescueDeck} from './rescue-deck.js'
import * as T from 'three'
import {V,PI,uniform,mesh,group,glow,shadow,canvas,Batch,surface,common,lighting} from './render.js'
import {count} from './light-shader.js'

const iron=0x465059,edge=0x222a30,steel=0x939fa1,rust=0x874125,gold=0xf49b1c,red=0xc82c12
export function rig(scene,U){
 const b=new Batch(),obstacles=[],beacons=[],packs=[]
 const projectors=fixtures(scene,b)
 const {lamps,tint,cones,flood,strip}=projectors
 Object.assign(U,{lamps:uniform(lamps),tint:uniform(tint),cones:uniform(cones)})
 const metal=surface(U)
 const solid=(x,z,w,d,h)=>{
  obstacles.push({x,z,w:w*.5,d:d*.5,h})
  shadow(scene,x,z,w+2.9,d+2.9)
 }
 function beacon(x,y,z,blink=false,c=0xff210a){
  b.cyl(edge,x,y-.16,z,.13,.14)
  b.cyl(-c,x,y,z,.092,.2)
  const s=glow(scene,x,y,z,c,2.7,.95)
  if(blink)beacons.push(s)
 }
 function label(txt,x,y,z,w,h,ang=0,color='#f4ecd8',bg=null,emission=.24){
  const t=canvas(512,256,(c,W,H)=>{
   if(bg){c.fillStyle=bg;c.fillRect(0,0,W,H)}
   c.fillStyle=color;c.textAlign='center';c.font='900 184px Arial'
   c.fillText(txt,W/2,195,495)
  })
  // Share the rig's light uniforms, including depth targets created after the rig.
  const m=new T.ShaderMaterial({uniforms:Object.assign(Object.create(U),{mark:uniform(t),emission:uniform(emission)}),
   transparent:true,depthWrite:false,defines:{PROJECTORS:1},
   vertexShader:`
    varying vec2 st;
    varying vec3 p,n;
    void main(){
     st=uv;p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,fragmentShader:common+lighting+`
    uniform sampler2D mark;
    uniform float emission;
    varying vec2 st;
    varying vec3 p,n;
    void main(){
     vec4 ink=texture2D(mark,st);
     if(ink.a<.01)discard;
     float wear=texture2D(noiseMap,vec2(p.x+p.z,p.y)*.31).r;
     vec3 col=shade(p,n,ink.rgb,.16,.71+.18*wear);
     gl_FragColor=vec4(air(emission*ink.rgb+.78*col,distance(p,cameraPosition)),ink.a*(.74+.18*wear));
    }`})
  mesh(scene,new T.PlaneGeometry(w,h),m,x,y,z).rotation.y=ang
 }
 // Toe plates, tubular railings, cable runs and warning lights.
 for(const s of [-1,1]){
  b.box(edge,s*16.94,-.46,0,.24,.92,34)
  b.box(edge,0,-.46,s*16.94,34,.92,.24)
  for(const y of [.09,.57,1.07]){
   if(s<0)b.box(y===.57?rust:gold,s*16.92,y,0,.066,y<.2?.18:.067,34)
   else for(const [z,len] of [[-7.7,18.6],[15.48,3.04]])b.box(y===.57?rust:gold,16.92,y,z,.066,y<.2?.18:.067,len)
   b.box(y===.57?rust:gold,0,y,s*16.92,34,y<.2?.18:.067,.066)
  }
  for(let i=-16;i<=16;i+=2){
   for(const [x,z] of [[16.92*s,i],[i,16.92*s]]){
    if(x===16.92&&z>1.55&&z<14)continue
    b.cyl(gold,x,.56,z,.045,1.11,0,0,6)
    b.box(edge,x,.16,z,.105,.32,.11)
    if(i%8===0)beacon(x,1.25,z,false,i?0xff2e0c:0xff9d22)
   }
  }
  for(const x of [-13,-9,9,13]){
   b.cyl(iron,x,-4,16*s,.64,7.85)
   b.cyl(gold,x,-1.7,16*s,.68,.78)
  }
 }
 function container(x,z,len,depth,c,id){
  solid(x,z,len,depth,2.65)
  b.box(c,x,1.34,z,len,2.6,depth,0,0,0,.035)
  for(let q of [-1,1]){
   for(let i=-len*.5+.2;i<len*.5;i+=.28)b.box(c,x+i,1.34,z+q*depth*.5,.13,2.36,.1)
   for(let y of [.14,2.55])b.box(c,x,y,z+q*depth*.5,len,.19,.16)
   for(const r of [-1,1])b.box(edge,x+q*(len*.5-.09),1.33,z+r*depth*.5,.17,2.64,.18)
   const end=x+q*len/2
   for(let k of [-.35,-.11,.11,.35]){
    b.cyl(steel,end+q*.067,1.3,z+depth*k,.042,2.43)
    for(let y of [.34,.78,2.1])b.box(iron,end+q*.077,y,z+depth*k,.068,.07,.27)
   }
   label('DT  '+id,x-.9*q,1.8,z+q*(depth*.5+.067),2.3,.57,q<0?PI:0)
  }
 }
 const {steps,stairs,rail}=levels(scene,b,obstacles,beacon,label)
 container(6.6,12.7,5.7,2.8,0x8e301b,'245')
 function crate(x,z,n=1){
  solid(x,z,1.45,1.4,n*1.35)
  if(n===1)obstacles.at(-1).vault=true
  for(let i=0;i<n;i++){
   let y=.66+1.35*i
   b.box(0x5a5a46,x,y,z,1.39,1.29,1.38,0,0,0,.04)
   for(let q of [-1,1]){
    b.box(edge,x,y+.55*q,z,1.46,.13,1.45)
    b.box(iron,x+.49*q,y,z,.11,1.4,1.45)
    b.box(edge,x,y,z+.46*q,1.44,1.31,.08)
    b.box(0xd5be7f,x+.14,y+.19,z+q*.697,.31,.16,.022)
    for(let id=0;id<8;id++)b.box(edge,x+.019+id*.033,y+.19,z+q*.71,id%3===0?.025:.009,.11,.008)
    for(let level of [-.38,.38]){
     b.box(iron,x,y+level,z+q*.699,1.33,.038,.051)
     b.box(iron,x+q*.693,y+level,z,.049,.038,1.33)
    }
    for(let k=0;k<2;k++)b.box(iron,x+(k-.5)*.436,y,z+q*.695,.049,.76,.032)
    b.box(gold,x-.4,y+.6,z+.732*q,.32,.07,.021)
   }
  }
 }
 crate(-4.9,-4.9);crate(5,-3.3);crate(13.45,4.1,2);crate(11.9,4.16)
 crate(-12.2,14.4,2);crate(4.3,5.8);crate(5.83,5.75)
 crate(-14,-10.9);crate(-12.47,-10.9,2)
 // Processing module with lighted windows, sealed hatches and pipework.
 solid(-11.25,-2.7,6,6.8,4.32)
 b.box(0x646e6d,-11.25,2.13,-2.7,6,4.2,6.8)
 for(let y of [.21,3.98,4.27]){
  b.box(y===3.98?red:edge,-11.25,y,-2.7,6.24,.23,7)
 }
 for(let q of [-1,1]){
  const z=-2.7+q*3.4
  b.box(edge,-12.3,1.39,z,1.74,2.8,.22)
  b.box(iron,-12.3,1.38,z+.13*q,1.47,2.62,.08)
  b.box(-0xff9432,-12.3,3.05,z+.19*q,1.33,.16,.15)
  glow(scene,-12.3,3.05,z+.3*q,0xff6821,2,.75)
  b.cyl(red,-12.3,1.31,z+.19*q,.23,.09,PI/2)
  for(let j=0;j<4;j++){
   b.box(edge,-10.65+j*.61,3.04,z,.53,1.03,.15)
   b.box(-0xffad59,-10.65+j*.61,3.04,z+.08*q,.47,.86,.06)
  }
 }
 label('07',-9.78,1.4,.74,2.83,2.26)
 label('07',-8.225,2.1,-2.52,3.3,3.43,PI/2)
 for(let z of [-5.8,-5.3,.05,.54]){
  b.cyl(rust,-8.13,2,z,.135,4.08)
  for(let y of [.6,2.96,3.62])b.cyl(steel,-8.13,y,z,.166,.11)
 }
 for(let i=0;i<3;i++){
  const z=-3.63+i*.83
  b.cyl(iron,-13.1,5.66,z,.3,3.01)
  b.cyl(edge,-13.1,7.08,z,.4,.21)
 }
 beacon(-13.1,7.4,-3.63,true)
 flood(-8.04,3.78,.74,[-5,0,5.25],0xff7936,1.09,43,.86)
 // Caged service lights on the refinery wall and behind the pumps.
 b.box(edge,-8.07,2.82,-2.12,.24,.31,1.21)
 b.box(-0xff7c31,-7.93,2.81,-2.12,.066,.16,1.06)
 for(let j=-2;j<=2;j++)b.box(steel,-7.88,2.81,-2.12+j*.208,.056,.23,.023)
 glow(scene,-7.79,2.8,-2.12,0xff5016,1.6,.68)
 strip(-7.82,2.74,-2.12,[-5.1,0,-2.12],0xff4216,.68,58)
 // Lattice drilling tower beyond the walkable portion of the deck.
 function derrick(x,z,scale=1){
  const point=(sx,sz,y)=>[x+sx*(4.88-y*.137)*scale,y*scale,z+sz*(4.88-y*.137)*scale]
  for(let sx of [-1,1])for(let sz of [-1,1]){
   b.beam(iron,point(sx,sz,-6),point(sx,sz,29),.39*scale,.18*scale)
   for(let k=0;k<8;k++){
    const y=k*3.6
    for(const [a,d] of [[-sx,sz],[sx,-sz]]){
     b.beam(k%2===0?rust:iron,point(sx,sz,y),point(a,d,y+3.6),.105*scale)
     if(sx+sz===0)b.beam(iron,point(sx,sz,y),point(a,d,y),.16*scale)
    }
    if(y===0||k===2||k===5||k===7){
     const [a,h,d]=point(sx,sz,y)
     if(scale===1)beacon(a,h+.22,d,k>3)
    }
   }
  }
  for(let y of [0,7.2,18,28.8]){
   let w=(11.1-y*.26)*scale
   b.box(iron,x,y*scale,z,w,.49*scale,w)
   for(let a of [-1,1]){
    b.box(gold,x,(y+.9)*scale,z+a*w/2,w,.08*scale,.09*scale)
    b.box(gold,x+a*w/2,(y+.9)*scale,z,.08*scale,.09*scale,w)
    b.box(-0xff5414,x,(y-.33)*scale,z+a*w/2,w*.81,.095*scale,.14*scale)
    glow(scene,x,(y-.34)*scale,z+a*w*.53,0xff3609,4*scale,.54,2.1)
    for(let j=-4;j<=4;j++)b.cyl(iron,x+j*w/8,(y+.45)*scale,z+a*w/2,.045*scale,.91*scale)
   }
  }
  b.cyl(rust,x,13*scale,z,.48*scale,29*scale)
  for(let j=-4;j<=4;j++)b.cyl(edge,x+j*.26*scale,14*scale,z+.37*scale,.051*scale,29*scale,0,0,5)
  b.cyl(iron,x,31*scale,z,.077*scale,5*scale)
  beacon(x,33.6*scale,z,true)
 }
 derrick(-7,-22)
 derrick(32,42,.86)
 // Service deck and pumps below the tower.
 solid(-6.3,-13.82,7.4,4.2,2.96)
 b.box(iron,-6.3,1.41,-13.82,7.4,2.82,4.2)
 b.box(edge,-6.3,2.89,-13.82,7.68,.22,4.39)
 for(let i=0;i<21;i++)b.box(edge,-9.68+i*.331,1.43,-11.68,.062,2.55,.14)
 for(let x of [-9.64,-2.8]){
  b.cyl(gold,x,3.83,-11.7,.097,2)
  b.cyl(rust,x,2.33,-12.1,.19,4.68)
 }
 for(let h of [3.51,3.99])b.box(gold,-6.2,h,-11.7,6.8,.063,.071)
 for(let x of [-8,-6,-4])b.cyl(iron,x,4.87,-14.5,.72,4.1)
 b.box(edge,-5.39,2.56,-11.53,1.41,.18,.48)
 b.box(-0xff8a30,-5.39,2.457,-11.42,1.07,.043,.19)
 glow(scene,-5.39,2.42,-11.29,0xff5d1a,1.25,.78,1.6)
 strip(-5.39,2.38,-11.37,[-5.4,0,-10.5],0xff6523,.92,57)
 label('DANGER',-5.3,1.66,-11.51,1.53,.61,0,'#ffffff','#b63810')
 flood(-2.87,4.78,-11.67,[.62,0,-2.17],0xa9dfff,2.16,32)
 // Offshore crane with truss boom, pulley block and hook.
 function crane(x,z,s){
  b.cyl(0x9e5916,x,1.2,z,1.52,12)
  b.cyl(iron,x,7,z,1.8,1.2)
  b.box(gold,x,8.35,z,3.65,1.95,3.7)
  b.box(edge,x,8.46,z+1.87,2.9,1.11,.14)
  for(let j=-2;j<3;j++)b.box(-0xffac55,x+j*.51,8.4,z+1.96,.4,.73,.11)
  const p=(j,h,q)=>[x+s*j,9.52+j*.57+h,z+q*.76]
  for(const q of [-1,1]){
   b.beam(gold,p(0,0,q),p(14,0,q),.14)
   b.beam(gold,p(0,1.48,q),p(14,1.48,q),.14)
   for(let j=0;j<14;j++)b.beam(rust,p(j,(j%2)*1.48,q),p(j+1,(1-j%2)*1.48,q),.085)
   b.beam(iron,p(0,0,q),[x-s*2.7,15.2,z+q*.75],.182)
   b.beam(edge,[x-s*2.7,15.2,z+q*.75],p(14,1.55,q),.044)
   b.beam(edge,[x-s*2.7,15.2,z+q*.75],p(8,1.55,q),.036)
   b.beam(edge,p(13,0,q),[x+s*13,8,z+q*.18],.04)
  }
  b.box(gold,x+s*13,7.74,z,.58,.82,.6)
  b.curve(edge,[[x+s*13,7.4,z],[x+s*13,6.8,z],[x+s*13+.36,6.62,z],[x+s*13+.58,6.93,z]],.085)
  beacon(x+14*s,19.2,z,true)
 }
 crane(17.9,-19.2,-1)
 crane(-20.2,19.8,1)
 // Vertical separator tanks.
 for(const [x,z] of [[12.2,-12.1],[12.35,-8.78],[-14,12.3]]){
  solid(x,z,3,3,5.1)
  b.cyl(steel,x,2.38,z,1.52,4.7,0,0,26)
  b.ball(steel,x,4.57,z,1.53,.77,1.53)
  for(let y of [.26,1.04,3.41,4.48])b.cyl(y===3.41?red:iron,x,y,z,1.555,y===3.41?.62:.14,0,0,26)
  b.cyl(iron,x,5.45,z,.34,.54)
  b.curve(rust,[[x,5.65,z],[x+1.7,5.6,z],[x+1.82,4.7,z],[x+1.81,.1,z]],.143)
  beacon(x,5.93,z,true)
 }
 // Suspended power lines and freestanding floodlight masts.
 const warm=0xff7936,cold=0x96dfff
 for(const [x,z,h,colour,target,watt,half] of [
  [-14.9,8.86,5,cold,[-10.6,0,11.3],1.52,45],
  [10.05,-5.65,5.36,warm,[6.1,1.6,-2.3],1.3,46],
  [14.5,8,5.6,cold,[8.6,0,5],1.96,41],
  [-4.7,14.6,4.95,warm,[-2.35,0,7.88],1.23,35],
  [4.32,-15.86,5.3,warm,[6.66,0,-9.41],1.55,42]
 ]){
  b.cyl(iron,x,h/2,z,.108,h)
  b.cyl(gold,x,.64,z,.17,1.28)
  flood(x,h,z,target,colour,watt,half);beacon(x,h+.5,z,true)
 }
 for(const [a,e] of [[[10.05,5.31,-5.65],[17.9,9,-19.2]],[[-13.1,6,-3.6],[-9,12,-21]],[[-14.9,4.9,8.86],[-4.7,4.9,14.6]],[[14.5,5.6,8],[17.9,9,-19.2]]]){
  for(let i=0;i<3;i++)b.curve(edge,[a,[(a[0]+e[0])/2,(a[1]+e[1])/2-1.6-i*.32,(a[2]+e[2])/2+i*.23],e],.028)
 }
 // The west feed passes over the new gate, clear of the B–D walkway.
 for(let i=0;i<3;i++)b.curve(edge,[[-13.1,6,-3.6],[-15,5.21-i*.22,1.3],
  [-17.2,6.52-i*.08,6.15],[-14.9,4.9,8.86]],.028)
 // Cross-light the approach to the helipad from A and B. The last
 // unit points out over the steps from the roof of the freight container.
 for(const [x,z,base,height,target,colour,watt,half] of [
  [6.12,.14,2.88,5.67,[-.62,0,5.04],cold,2.63,32],
  [-5.91,4.66,2.15,4.98,[.15,0,1.35],warm,1.85,36],
  [4.12,11.59,2.65,4.35,[5.45,0,5.84],warm,1.21,40]
 ]){
  b.box(edge,x,base+.075,z,.41,.15,.41)
  b.cyl(iron,x,(base+height)/2,z,.082,height-base)
  for(const dy of [.31,.87])b.cyl(gold,x,base+dy,z,.094,.135)
  b.beam(edge,[x-.15,base+.14,z],[x,base+.59,z],.034)
  flood(x,height,z,target,colour,watt,half)
 }
 // Ceiling strips actually illuminate the desks, beds and railings below.
 strip(20.39,9.03,-3.18,[20.11,5.7,-3.94],0x8ddcec,.94,62)
 strip(24.35,9.03,-3.18,[23.4,5.7,-1.7],0xb0f2ff,.68,58)
 strip(19.66,3.36,3.62,[19.87,0,3.67],0x83eeee,.92,58)
 strip(19.66,3.36,7.28,[19.4,0,8.89],0xff4117,1.05,62)
 glow(scene,19.66,3.36,7.28,0xff3621,2.59,.48)
 glow(scene,19.66,3.36,3.62,0x98fcff,2.39,.41)
 // Shielded, downward-facing work lights above the printed bay numbers.
 function bulkhead(x,y,z,dx,dz,colour,power,reach){
  const width=Math.abs(dz),depth=Math.abs(dx)
  const box=(c,d,h,w,thick,deep)=>{
   b.box(c,x+d*dx,y+h,z+d*dz,width*w+depth*deep,thick,depth*w+width*deep)
  }
  box(iron,.21,0,1.48,.15,.6)
  box(edge,.34,-.096,1.43,.068,.36)
  box(-colour,.34,-.147,1.34,.056,.29)
  for(let k=-3;k<=3;k++)b.box(edge,x+.34*dx+.194*k*dz,y-.154,z+.34*dz+.194*k*dx,.017*width+.32*depth,.072,.017*depth+.32*width)
  const a=x+.39*dx,c=z+.39*dz
  strip(a,y-.228,c,[x+dx*reach,0,z+dz*reach],colour,power,63)
  glow(scene,a,y-.24,c,colour,1.21,.52)
 }
 bulkhead(5.96,2.69,-1.84,-1,0,0xff8840,1.22,.93)
 bulkhead(15.96,4.59,-.84,-1,0,0x88deff,1.53,1.84)
 bulkhead(-9.57,2.53,.71,0,1,0xff9a50,.86,1.53)
 bulkhead(8.13,2.57,11.27,0,-1,0xff6327,.84,1.58)
 const bulbs=new Batch(),reinforcement=new Batch()
 const power=rescueDeck(b,obstacles,{stairs,rail,beacon,label,reinforcement,
  flood:(...args)=>flood(...args,1,bulbs)})
 const emitters=bulbs.finish(scene,metal),planks=reinforcement.finish(scene,metal)
 power(false);emitters.visible=planks.visible=false
 if(lamps.length!==count)throw new Error('Light count '+lamps.length)
 const structure=b.finish(scene,metal)
 structure.name='platform-structure'
 for(const [x,z] of [[19.53,2.9],[24.21,-.19],[-12.65,3.05],[8,-4.71],[11.52,10.28],[-4,12.51]]){
  const obj=group(scene,x,.65,z)
  b.box(0x27443e,0,0,0,.72,.53,.27,0,0,0,.043)
  for(const q of [-1,1]){
   b.box(-0x61ffb9,0,0,.141*q,.33,.09,.024)
   b.box(-0x61ffb9,0,0,.141*q,.09,.33,.024)
   b.box(steel,.29*q,0,0,.055,.55,.281)
  }
  b.finish(obj,metal);glow(obj,0,0,0,0x35ff9d,1.8,.45)
  packs.push({x,z,y:x===8?2.88:x===24.21?5.7:0,obj,timer:0})
 }
 return {obstacles,steps,packs,structure,update(time,repair=0){
  planks.visible=repair>=.5
  const powered=repair>=1
  if(powered!==emitters.visible){power(powered);emitters.visible=powered}
  projectors.update(U.eye.value)
  for(const s of beacons)s.material.opacity=.32+.68*Math.pow(Math.max(0,Math.sin(time*3.6)),4)
  for(const p of packs){
   p.obj.position.y=p.y+.67+.09*Math.sin(time*2.5)
   p.obj.rotation.y=time*1.28;p.obj.visible=p.timer<=0
  }
 }}
}
