import {WEST,EAST} from './layout.js'
import {edges} from './swell.js'

const iron=0x465059,edge=0x222a30,steel=0x939fa1,rust=0x94452c,gold=0xf49b1c

export function wings(b,{solid,container,crate,beacon,label,flood}){
 for(const {x,z,w,d} of [WEST,EAST]){
  b.box(edge,x,-.53,z,2*w,.96,2*d)
  for(const u of [x-w+2,x+w-2])for(const v of [z-d+2,z,z+d-2]){
   b.cyl(iron,u,-4,v,.9,7.88)
   b.cyl(gold,u,-1.55,v,.95,.62)
   for(const s of [-1,1])b.beam(rust,[u,-4,v],[u+s*2,-.44,v],.19)
  }
 }
 // The central rails belong to the original rig. Follow the wave probes
 // around every other exposed edge, including the two recessed bays.
 for(const [x,z,dx,dz,nx,nz,len] of edges.slice(2)){
  const u=x+nx*.1,v=z+nz*.1
  for(const h of [.09,.57,1.07]){
   b.box(h===.57?rust:gold,u+dx*len/2,h,v+dz*len/2,dx*len+dz*.07,h<.2?.18:.067,dz*len+dx*.07)
  }
  const n=Math.ceil(len/2)
  for(let i=0;i<=n;i++){
   const a=u+dx*i*len/n,c=v+dz*i*len/n
   b.box(gold,a,.55,c,.077,1.1,.077)
   b.box(edge,a,.14,c,.13,.28,.13)
   if(i%5===2)beacon(a,1.24,c,false,0xff4718)
  }
 }
 // Western tank farm. Leave a cross aisle to the third helipad staircase.
 for(const z of [-11,14])for(const x of [-51,-41]){
  solid(x,z,5.6,5.6,6.45)
  b.box(edge,x,.18,z,5.64,.36,5.64)
  b.cyl(steel,x,3,z,2.7,5.7,0,0,28)
  for(const h of [.47,1.2,3.98,5.7])b.cyl(h===3.98?rust:iron,x,h,z,2.74,h===3.98?.87:.17,0,0,28)
  b.cyl(iron,x,6.1,z,.66,.55)
  b.cyl(gold,x,6.42,z,.74,.1)
  beacon(x,6.64,z,true)
  const side=-Math.sign(z)
  label('T  '+(x===-51?'08':'09'),x,3.94,z+side*2.76,1.69,.61,side>0?0:Math.PI)
  // Access ladder on the outside of each vessel.
  for(const s of [-1,1])b.cyl(iron,x+s*.35,3.21,z-side*2.76,.054,6.42,0,0,6)
  for(let i=0;i<17;i++)b.box(gold,x,.32+i*.36,z-side*2.76,.74,.042,.08)
 }
 for(const x of [-51,-41])for(const s of [-1,1]){
  const u=x+s*1.14
  b.beam(s<0?rust:gold,[u,4.82,-11],[u,4.82,14],.19)
  for(let i=-8;i<12;i+=2)b.cyl(iron,u,4.82,i,.232,.13,Math.PI/2)
 }
 container(-48,-1,6.4,2.7,0x235762,'408')
 crate(-37,-6,2);crate(-37,-4.47);crate(-53,7)
 crate(-29,18);crate(-27.46,18,2);crate(-36,-17)

 // Stagger the cargo stacks to leave flanking routes north of the dock.
 container(30,4,6.2,2.7,0x375d68,'501')
 container(37,-12,8,2.8,0x873828,'502')
 container(48,-6,6.1,2.7,0x315662,'503')
 container(39,10,6.5,2.7,0x9b4421,'504')
 container(28.5,-17,6.2,2.7,0x375d68,'505')
 container(45,19,7,2.7,0x375d68,'506')
 crate(34,4);crate(34,2.47,2);crate(42,-12);crate(48,-15,2);crate(49.55,-15)
 crate(31,11);crate(35,19,2);crate(46,-1);crate(53,-5,2)
 // Twin portal legs and a trolley carrying an empty spreader over the yard.
 for(const x of [30,53]){
  for(const s of [-1,1]){
   const z=-9+s*6
   solid(x,z,1.18,1.18,7.84)
   b.box(edge,x,.26,z,1.18,.52,1.18)
   b.box(gold,x,4.25,z,.52,7.62,.52)
   for(let i=0;i<4;i++)b.box(edge,x,.66+.35*i,z,.54,.16,.54)
   b.beam(gold,[x,5.74,z],[x,7.94,z-s*2.2],.18)
   b.beam(gold,[x,5.74,z],[x+(x===30?2:-2),7.94,z],.18)
   beacon(x,8.46,z,true)
  }
  b.box(gold,x,7.81,-9,.76,.53,12.75)
 }
 for(const s of [-1,1]){
  const z=-9+s*6
  b.box(gold,41.5,8.31,z,25,.75,.49)
  b.box(iron,41.5,8.72,z,25,.12,.6)
  b.box(iron,42,9.09,-9+s*.7,2.83,.41,14.2)
  for(const q of [-1,1])b.cyl(edge,42+q,7,-9+s*.7,.033,4)
  b.box(gold,42,4.97,-9+s*.7,5.61,.31,.23)
 }
 label('E  /  05',41.5,8.33,-2.74,2.6,.64)
 for(const [x,z,c,target] of [[-43,3,0x96dfff,[-37,0,6]],[34,12,0xff7936,[40,0,15]]]){
  solid(x,z,.44,.44,6.6)
  b.cyl(iron,x,3.24,z,.135,6.48)
  b.cyl(gold,x,.79,z,.22,1.58)
  flood(x,6.52,z,target,c,2.65,48)
  beacon(x,7,z,true)
 }
 // Amber route from the stern of container 245 to the boarding end of E.
 for(let x=2;x<48;x+=2){
  b.box(gold,x,.012,14.49,1.28,.018,.095)
  if(x%4===2)for(const s of [-1,1])b.box(gold,x,.014,15.56+s*.29,.16,.021,.82,0,-s*.72)
 }
 for(const z of [14.5,13,11.5,10])for(const s of [-1,1])b.box(gold,48.66+s*.29,.014,z,.82,.021,.16,0,-s*.72)
 label('E  /  ЛОДКА  →',7.9,1.01,14.2,2.46,.57,0,'#ffecbb','#943813',.67)
 label('E  /  ЛОДКА  →',39,1,11.46,3.1,.7,0,'#ffecbb','#943813',.67)
}
