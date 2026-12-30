import * as T from 'three'
import {Batch,PI,group,glow,shadow,surface,smooth} from './render.js'
import {BOAT,HELICOPTER} from './rescue-deck.js'

const tyre=0x141d23,navy=0x183248,glass=0x154253,steel=0x637681,rim=0xb3c6c7
const red=0xe53319,gold=0xffb519,orange=0xff5311,white=0xf5edd5,green=0x47ffb1

// Join successive cross-sections, keeping a continuous highlight along the hull.
function skin(b,paint,sections){
 const geo=new T.BufferGeometry(),positions=[],index=[]
 const size=sections[0].length
 for(const section of sections){
  for(let i=0;i<size;i++){
   const j=positions.length/3
   if(j>=size&&i>0)index.push(j-size-1,j-size,j,j-size-1,j,j-1)
   positions.push(...section[i])
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setIndex(index);geo.computeVertexNormals()
 b.add(geo,paint,0,0,0)
}

function helicopter(root,material,casters){
 const b=new Batch(true)
 // Sections run from the tail boom to the nose. The canopy and belly
 // meet along the lower edge of the cockpit windows.
 const cabin=[
  [-1.57,.14,1.43,1.63,1.83],[-1.12,.54,1.07,1.53,2.01],
  [-.52,.83,.62,1.27,2.21],[-.12,.9,.52,1.23,2.26],[2.28,.9,.52,1.23,2.26]
 ]
 const nose=[cabin.at(-1),[2.98,.87,.57,1.21,2.18],[3.57,.73,.68,1.16,1.94],
  [3.99,.48,.86,1.1,1.57],[4.16,.23,.99,1.1,1.32],[4.22,.004,1.09,1.1,1.11]]
 function section([z,w,bottom,y,roof],top){
  const power=a=>Math.sign(a)*Math.abs(a)**.59
  return Array.from({length:17},(_,i)=>{
   const a=PI*(i/16+(top?0:1))
   return [w*power(Math.cos(a)),y+(top?roof-y:y-bottom)*power(Math.sin(a)),z]
  })
 }
 skin(b,red,[...cabin,...nose.slice(1)].map(s=>section(s,false)))
 skin(b,gold,cabin.map(s=>section(s,true)))
 const canopy=nose.map(s=>section(s,true))
 skin(b,glass,canopy)
 b.curve(tyre,canopy[0],.042)
 for(const i of [0,4,8,12,16])b.curve(i%8?tyre:gold,canopy.map(s=>s[i]),i%8?.022:.032)
 // Sliding cabin doors, recessed handles, emergency bands, skids and turbines.
 for(const s of [-1,1]){
  for(const z of [.43,1.67]){
   b.box(tyre,s*.852,1.38,z,.126,1.42,1.16,0,0,0,.06)
   b.box(gold,s*.863,1.38,z,.12,1.38,1.12,0,0,0,.058)
   b.box(tyre,s*.925,1.69,z,.044,.703,.994,0,0,0,.022)
   b.box(glass,s*.945,1.69,z,.026,.64,.925)
   b.box(red,s*.926,.92,z,.016,.43,1.044)
   b.box(white,s*.938,1.096,z,.01,.054,1.045)
   b.box(tyre,s*.931,1.24,z-.35,.032,.068,.201)
   b.box(rim,s*.963,1.24,z-.35,.042,.034,.169)
   for(const y of [.824,1.24])b.box(steel,s*.943,y,z+.545,.043,.12,.064)
  }
  for(const [h,d] of [[.25,.075],[.075,.25]])b.box(white,s*.943,.902,.43,.01,h,d)
  b.beam(steel,[s*.869,2.12,-.25],[s*.869,2.12,2.22],.026)
  b.curve(navy,[[s*1.04,.12,-.59],[s*1.04,.075,-.29],[s*1.04,.075,2.89],[s*1.04,.15,3.22],[s*1.04,.32,3.46]],.073)
  for(const z of [.085,2.49]){
   b.beam(steel,[s*1.04,.08,z],[s*.51,.69,z],.063)
   b.cyl(tyre,s*1.04,.079,z,.084,.173,PI/2)
   b.beam(navy,[s*1.04,.31,z],[s*.71,.31,z],.038)
  }
  b.box(steel,s*1.037,.31,1.27,.23,.046,2.5)
  b.ball(gold,s*.36,2.229,.73,.376,.386,1.392)
  b.cyl(steel,s*.42,2.359,.012,.19,1.14,PI/2)
  b.cyl(tyre,s*.42,2.359,-.56,.158,.018,PI/2)
  for(let j=0;j<7;j++)b.box(tyre,s*.714,2.283,.355+j*.083,.066,.247,.038,-.32)
  b.ball(tyre,s*.38,1.05,3.93,.123,.119,.153)
  b.cyl(-0xffdf9a,s*.38,1.05,4.063,.075,.05,PI/2)
  b.box(-0xffac20,s*.962,2.035,1.657,.019,.017,.813)
  b.ball(s>0?-0x5fffa2:-0xff3717,s*1.107,1.886,-3.05,.043,.039,.096)
 }
 // Raised tail boom and fin with contrasting visibility bands.
 b.beam(gold,[0,1.45,-.58],[0,2.05,-3.85],.405,.137,14)
 for(const z of [-2.4,-2.81]){
  const y=1.45+(-z-.58)*.6/3.27,r=.42+(z+.58)*.268/3.27
  b.beam(red,[0,y,z],[0,y+.04,z-.22],r,r-.017,14)
 }
 b.box(red,0,2.23,-3.75,.156,1.69,.55,-.33,0,0,.06)
 b.box(white,0,2.757,-3.935,.165,.161,.56,-.33)
 b.box(navy,0,1.883,-3.05,2.23,.077,.42)
 b.ball(-0xff2712,0,3.072,-4.04,.074,.065,.074)
 b.cyl(steel,.132,2.04,-3.735,.095,.46,0,PI/2)
 b.cyl(tyre,0,2.632,1.18,.398,.46,0,0,16,.22)
 b.cyl(steel,0,2.97,1.18,.085,.52)
 b.cyl(navy,0,2.923,1.18,.256,.1)
 casters.push({root:b.finish(root,material)})
 const rotor=group(root,0,3.149,1.18),tail=group(root,.358,2.04,-3.735)
 for(const s of [-1,1]){
  b.box(tyre,0,s*.276,0,.046,.592,.105)
  b.box(white,0,s*.527,0,.048,.083,.11)
 }
 b.cyl(steel,0,0,0,.084,.12,0,PI/2)
 casters.push({root:b.finish(tail,material)})
 for(let i=0;i<4;i++){
  const a=i*PI/2,x=Math.sin(a),z=Math.cos(a)
  b.beam(steel,[0,0,0],[x*.75,0,z*.75],.074,.042)
  b.beam(steel,[.18*x,-.23,.18*z],[.54*x,0,.54*z],.018)
 }
 b.cyl(steel,0,0,0,.173,.166)
 function blades(a){
  for(const s of [-1,1]){
   const x=s*Math.sin(a),z=s*Math.cos(a)
   b.box(tyre,2.53*x,0,2.53*z,.246,.052,3.92,0,a,.052)
   b.box(gold,4.28*x,0,4.28*z,.251,.055,.26,0,a,.052)
  }
  const obj=b.finish(rotor,material)
  casters.push({root:obj})
  return obj
 }
 blades(0)
 const replacement=blades(PI/2)
 const beacon=glow(root,0,3.1,-4.04,0xff3616,1.54)
 shadow(root,0,1.21,3.45,7.4)
 let last=0,start=null
 return (time,progress)=>{
  replacement.visible=progress>=.5
  if(time<last||progress<1){start=null;rotor.rotation.y=.48;tail.rotation.x=.83}
  else{
   start??=time
   const turn=Math.min(time-last,.1)*14*smooth((time-start)/1.9)
   rotor.rotation.y+=turn;tail.rotation.x-=turn*3.84
  }
  last=time
  beacon.material.opacity=.13+.87*Math.pow(Math.max(0,Math.sin(time*5)),9)
 }
}

function lifeboat(root,material,casters){
 const b=new Batch(true)
 // A V-shaped keel with a continuous buoyancy collar rising at the bow.
 const frames=[[-2.29,.94,1.11],[-1.86,.99,1.11],[.62,.99,1.11],
  [1.32,.93,1.18],[2.06,.737,1.343],[2.58,.382,1.484],[2.81,.008,1.53]]
 skin(b,orange,frames.map(([z,w,y])=>[
  [-w,y,z],[-.96*w,y-.34*w,z],[0,y-.82*w,z],[.96*w,y-.34*w,z],[w,y,z]
 ]))
 skin(b,navy,frames.map(([z,w,y])=>[[w,y-.082,z],[-w,y-.082,z]]))
 skin(b,orange,[
  [[-.94,1.11,-2.29],[0,1.11,-2.29],[.94,1.11,-2.29]],
  [[-.9,.79,-2.29],[0,.339,-2.29],[.9,.79,-2.29]]
 ])
 b.ball(orange,0,1.53,2.81,.259,.26,.267)
 for(const s of [-1,1]){
  const tube=frames.map(([z,w,y])=>[w*s,y,z])
  b.curve(orange,tube,.262,12)
  b.ball(orange,.94*s,1.11,-2.29,.264,.264,.236)
  const strip=frames.map(([z,w,y],i)=>{
   const a=[0,0,0,.19,.41,.83,1.12][i]
   return [s*(w+.254*Math.cos(a)),y,z+.254*Math.sin(a)]
  })
  b.curve(tyre,[...strip,[0,1.53,3.071]],.043)
  for(const z of [-1.86,-.82,.245,1.1]){
   b.cyl(white,s*.99,1.11,z,.27,.12,PI/2)
   b.ball(tyre,s*1.1,1.316,z,.073,.047,.085)
   if(z<1)b.curve(tyre,[[1.1*s,1.32,z],[1.235*s,1.212,z+.48],[1.1*s,1.32,z+.96]],.022)
  }
  // Marine propellers and grab rail.
  b.box(steel,.446*s,.839,-2.478,.194,.15,.46)
  b.box(steel,.446*s,.636,-2.688,.15,.68,.319,-.12)
  b.cyl(tyre,.446*s,.334,-2.786,.119,.439,PI/2)
  for(const a of [-.54,1.03])b.box(steel,.446*s,.334,-3.027,.371,.097,.043,0,0,a)
  b.box(tyre,.45*s,1.156,-.748,.507,.212,.719,0,0,0,.076)
  b.box(navy,.45*s,1.32,-1.05,.49,.468,.157,-.145,0,0,.06)
  b.curve(rim,[[.558*s,1.133,.49],[.558*s,1.94,.621],[.558*s,1.94,1.028],[.558*s,1.19,1.263]],.023)
 }
 b.box(white,0,1.315,.916,1.075,.62,.739,0,0,0,.073)
 b.box(glass,0,1.798,1.096,1.028,.432,.062,-.345)
 b.box(steel,0,2.008,1.021,1.077,.036,.063)
 b.box(tyre,0,1.574,.548,.92,.19,.084)
 b.box(-0x47b7d4,-.23,1.58,.497,.287,.104,.024)
 b.add(new T.TorusGeometry(.164,.019,6,16),tyre,.218,1.491,.377,-.34)
 b.cyl(tyre,.218,1.457,.476,.046,.207,PI/2+.34)
 b.box(steel,.218,1.488,.378,.327,.025,.032)
 // Pair of pivoting davits with lifting eyes and wire slings.
 for(const z of [-1.712,1.42]){
  b.box(steel,-1.207,.13,z,.44,.26,.542)
  b.beam(gold,[-1.207,.16,z],[-1.207,2.796,z],.118)
  b.cyl(-0xffc566,-1.207,2.896,z,.061,.184)
  b.beam(gold,[-1.207,2.75,z],[.056,3.46,z],.126,.077)
  b.beam(steel,[-1.207,2.06,z],[-.371,3.215,z],.047)
  b.cyl(tyre,-1.207,.426,z,.171,.29,PI/2)
  b.cyl(steel,.014,3.436,z,.11,.14,PI/2)
  b.cyl(tyre,.014,2.972,z,.016,.894)
  for(const s of [-1,1]){
   b.beam(rim,[.014,2.561,z],[s*1.17,.933,z],.022)
   b.beam(gold,[s*1.17,.958,z],[0,.24,z],.045)
  }
  b.cyl(gold,.014,2.557,z,.071,.149)
 }
 casters.push({root:b.finish(root,material)})
 b.box(tyre,1.195,1.225,.667,.027,.093,.376,.12,0,-.52)
 const tear=b.finish(root,material)
 for(const s of [-1,1]){
  b.box(navy,.446*s,1.11,-2.68,.521,.627,.727,-.12,0,0,.128)
  b.box(red,.446*s,1.144,-2.68,.536,.083,.738,-.12)
 }
 const engines=b.finish(root,material)
 casters.push({root:engines})
 shadow(root,0,0,4.24,8)
 return progress=>{tear.visible=progress<.5;engines.visible=progress>=1}
}

// A bank of lamps by each boarding point shows repair progress from the deck.
function indicators(root,x,y,z,material){
 const b=new Batch(true)
 b.box(tyre,x,y,z,.076,.148,.48)
 const vertices=b.pieces[0].attributes.position.count
 for(const j of [1,-1])b.box(-0xffffff,x+.044,y,z+.11*j,.034,.084,.178)
 const paint=b.finish(root,material).geometry.attributes.paint
 const light=glow(root,x+.112,y,z,0xff4614,1.12)
 let previous=-1
 return (time,fraction)=>{
  const state=Math.floor(fraction*2)
  if(previous!==state){
   previous=state
   light.material.color.set(state===2?green:0xff4614)
   for(let k=vertices;k<paint.count;k++){
    if(k<vertices*(state+1))paint.setXYZ(k,.17,1,.62)
    else paint.setXYZ(k,1,.17,.036)
   }
   paint.needsUpdate=true
  }
  light.material.opacity=state===2?.8:.38+.28*Math.sin(time*4)
 }
}

export function vehicles(scene,U){
 const create=site=>group(scene,site.x,site.y,site.z)
 const boat=create(BOAT),heli=create(HELICOPTER),casters=[],material=surface(U)
 boat.rotation.y=Math.PI // Present the boarding lights to the west approach.
 const spin=helicopter(heli,material,casters)
 const outboards=lifeboat(boat,material,casters)
 const aircraft=indicators(heli,.959,.919,1.66,material)
 const launch=indicators(boat,1.271,1.112,-.304,material)
 return {sites:{boat:BOAT.access,heli:HELICOPTER.access},casters,update(time,repairs){
  aircraft(time,repairs.heli);launch(time,repairs.boat)
  spin(time,repairs.heli);outboards(repairs.boat)
 }}
}
