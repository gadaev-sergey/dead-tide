import {RingGeometry} from 'three'

// Coordinates in metres, with the same half extents as the rig obstacles.
export const RESCUE_DECK={x:-25,z:-1,w:8,d:15,h:2.15,walk:true}
const y=RESCUE_DECK.h
export const HELICOPTER={x:-25,y,z:-8,w:1.2,d:4.4,h:y+2.4,access:{x:-22.9,y,z:-6.75}}
export const BOAT={x:52,y:0,z:8,w:1.4,d:3.2,h:1.36,access:{x:49.6,y:0,z:8}}

export function rescueDeck(b,obstacles,{stairs,rail,beacon,label,flood,reinforcement}){
 const iron=0x465059,edge=0x222a30,steel=0x939fa1,rust=0x874125,gold=0xf49b1c,white=0xe6e1c8
 const {x,z,w,d}=RESCUE_DECK
 obstacles.push(RESCUE_DECK,{...HELICOPTER,base:y},{...BOAT,base:BOAT.y})
 // Deck B and the rescue deck share a level. The second stair flight
 // connects the north pumps to the helicopter without crossing B.
 const bridge={x:-14.45,z:6.15,w:2.55,d:1.25,h:y,walk:true}
 obstacles.push(bridge)
 b.box(iron,bridge.x,y-.13,bridge.z,5.1,.24,2.51)
 for(let i=0;i<34;i++)b.box(i%4?iron:rust,-16.925+.15*i,y-.006,6.15,.078,.044,2.48)
 // The first repair covers the corroded grating with a bolted timber
 // walkway. Keep the surface flush with B and the rescue deck.
 for(let i=0;i<17;i++){
  const u=-16.85+.3*i
  reinforcement.box(i%3?0xa16435:0x805031,u,y+.018,bridge.z,.285,.027,2.32)
  for(const s of [-1,1]){
   reinforcement.cyl(steel,u,y+.048,bridge.z+s*.92,.038,.018,0,0,6)
   reinforcement.box(gold,u,y+.033,bridge.z+s*1.092,.23,.008,.062)
  }
 }
 for(const side of [4.9,7.4]){
  rail(-17,side,-11.9,side,y)
  b.box(edge,bridge.x,y-.4,side,5.1,.68,.12)
  reinforcement.box(iron,bridge.x,y+.038,side<bridge.z?5.23:7.07,5.1,.014,.134)
  reinforcement.box(-0x58ecc6,bridge.x,y+.035,side,4.91,.039,.037)
 }
 stairs(-12,-8.5,-5,0,2.5,y)
 stairs(-37.5,6.15,4.5,0,2.5,y)
 // Clad all four sides now that the lower deck surrounds the pad.
 b.box(edge,x,y-.41,z,2*w,.74,2*d)
 for(const s of [-1,1]){
  b.box(iron,x+s*(w-.07),.69,z,.15,1.41,2*d)
  b.box(iron,x,.69,z+s*(d-.07),2*w,1.41,.15)
 }
 for(let k=-15;k<14;k++)b.box(edge,-16.97,.69,k,.16,1.43,.094)
 for(let i=-32;i<-17;i+=2)for(let k=-15;k<14;k+=2)
  b.box(k<0?0x35535b:0x49565b,i,y-.035,k,1.98,.07,1.98)
 for(const i of [-32,-18]){
  for(const k of [-15,-1,13]){
   b.cyl(iron,i,-3,k,.69,9.4)
   b.cyl(gold,i,-.6,k,.73,.47)
   for(const s of [-1,1])b.beam(rust,[i,-2.5,k],[i+s*2.15,1.41,k],.19)
  }
 }
 for(const s of [-1,1]){
  const end=z+s*(d-.11)
  rail(-32.89,end,-17.11,end,y)
  b.box(gold,x,y+.012,end-s*.46,14.95,.023,.097)
  for(const i of [-32.89,-17.11])beacon(i,y+1.21,end,true)
 }
 rail(-32.89,-15.89,-32.89,4.9,y)
 rail(-32.89,7.4,-32.89,13.89,y)
 for(const [a,c] of [[-15.89,-9.75],[-7.25,4.9],[7.4,13.89]])rail(-17.11,a,-17.11,c,y)
 for(let k=-15;k<14;k++)if(k<5||k>7)b.box(gold,-32.41,y+.014,k,.33,.025,.42,0,.49)

 // Inner paint ring, perimeter guide lights and touchdown bars.
 const hx=HELICOPTER.x,hz=HELICOPTER.z
 for(const r of [6.26,6.63])b.add(new RingGeometry(r,r+.105,72),gold,hx,y+.016,hz,-Math.PI/2)
 for(const s of [-1,1]){
  b.box(white,hx+2.1*s,y+.012,hz,.65,.023,6.36)
  b.box(white,hx,y+.012,hz+5.33*s,2.42,.023,.21)
 }
 b.box(white,hx,y+.012,hz,3.55,.023,.65)
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8,u=hx+6.46*Math.cos(a),v=hz+6.46*Math.sin(a)
  b.cyl(edge,u,y+.036,v,.136,.07,0,0,8)
  b.cyl(-0x5efbc0,u,y+.083,v,.084,.036,0,0,8)
 }
 // Follow the cool chevrons from the bridge towards the helipad.
 for(const s of [-1,1]){
  for(let i=0;i<3;i++)b.box(white,-18.95-i*1.41,y+.018,6.15+s*.27,.17,.028,.74,0,s*.71)
  for(let i=0;i<4;i++)b.box(white,-22.9+s*.27,y+.018,5.25-i*1.4,.74,.028,.17,0,-s*.71)
 }
 // Keep the side of the launch cradle open at both boarding approaches.
 const {x:bx,z:bz}=BOAT
 for(const s of [-1,1]){
  b.box(gold,bx,.015,bz+s*4.06,5.14,.026,.13)
  b.box(gold,bx+2.51,.015,bz+s*2.03,.12,.026,4.07)
  b.box(gold,bx-2.51,.015,bz+s*2.84,.12,.026,2.44)
  for(let i=0;i<5;i++)b.box(white,bx-3.64-i*1.41,.018,bz+s*.27,.17,.028,.74,0,-s*.71)
 }

 // Each exit has its own repair-powered projector and an always legible gate.
 const switches=[]
 for(const [u,k,h,face,name,target,c,power] of [
  [-17.2,-8.5,y,1,'D  /  ВЕРТОЛЁТ',HELICOPTER,0x93dfff,1.66],
  [-17.2,6.15,y,1,'D  /  ВЕРТОЛЁТ',null],
  [bx-5.4,bz,BOAT.y,-1,'E  /  ЛОДКА',BOAT,0xff7936,3.2]
 ]){
  for(const s of [-1,1]){
   const side=k+s*1.31
   b.box(iron,u,h+1.91,side,.21,3.82,.15)
   b.box(gold,u,h+.46,side,.23,.92,.17)
   b.beam(steel,[u,h+2.66,side],[u,h+3.46,k+s*.69],.048)
   obstacles.push({x:u,z:side,w:.105,d:.075,base:h,h:h+3.82})
  }
  b.box(edge,u,h+3.69,k,.26,.61,2.96)
  b.box(face>0?-0x60efca:-0xffa13d,u+face*.14,h+3.43,k,.036,.048,2.89)
  label(name,u+face*.14,h+3.72,k,2.73,.54,face*Math.PI/2,'#fff6dc',face>0?'#125041':'#963e14',.84)
  if(target){
   b.cyl(iron,u,h+4.33,k,.071,.71)
   switches.push(flood(u,h+4.82,k,[target.x,h+.68,target.z],c,power,45))
  }
 }
 return on=>{for(const toggle of switches)toggle(on)}
}
