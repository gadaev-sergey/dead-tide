import {Quaternion} from 'three'
import {glove} from './glove.js'
import {group,V,PI,clamp} from './render.js'
import {arc,ramp} from '../reference/pistol/motion.js'

// Finger paths in the metric, forward-facing glove frame. The right hand
// stays on the grip throughout the exchange. Its thumb alternates between
// the two controls while the index finger lies along the frame.
export function pistolHands(axis,model,U,scale){
 const digits=[
  [[46,-82,85],[47,-76,31],[19,-77,-11],[-17,-78,-17]],
  [[48,-118,96],[34,-119,56],[1,-116,41],[-39,-115,69]],
  [[48,-142,106],[33,-143,65],[2,-141,49],[-38,-139,79]],
  [[46,-165,111],[32,-165,75],[4,-165,59],[-36,-164,86]],
  [[5,-98,172],[-29,-85,144],[-44,-71,114],[-45,-63,78]]
 ]
 const pull=[digits[0][0],[47,-79,38],[19,-81,-1],[-17,-82,-6]]
 const safe=[digits[0][0],[48,-58,33],[46,-48,-8],[43,-47,-48]]
 const button=[digits[4][0],[-34,-91,136],[-46,-75,92],[-39,-68,51]]
 const latch=[digits[4][0],[-30,-87,148],[-41,-51,120],[-45,-45,79]]
 const squeeze=digits.map(([k,a,b,c],i)=>i===0?pull:i===4?digits[i]:
  [k,[a[0]-1,a[1]+1,a[2]+2],[b[0],b[1]+2,b[2]+3],[c[0]+2,c[1]+2,c[2]+4]])
 const right=glove(axis,U,{digits,side:1,size:.914,wrist:[15,-126,187],bow:[15,3,7],thumb:[-.53,.96,.63]},
  [[pull],[safe],{4:button},{4:latch},squeeze])

 const hold=[
  [[-62,-118,77],[-42,-118,39],[3,-116,22],[46,-116,44]],
  [[-64,-142,84],[-43,-142,47],[4,-141,29],[46,-140,50]],
  [[-63,-165,91],[-40,-165,57],[4,-164,39],[43,-164,57]],
  [[-59,-187,99],[-37,-186,65],[1,-186,52],[37,-186,65]],
  [[-68,-123,133],[-65,-86,93],[-61,-68,48],[-45,-56,4]]
 ]
 const spread=hold.map(([k],i)=>i===4?[k,[-81,-89,108],[-84,-62,78],[-83,-49,39]]:
  [k,[-63,k[1]-1,k[2]-44],[-52,k[1]+i*2,k[2]-77],[-31,k[1]+i*4,k[2]-103]])
 // The index sweeps around the front of the base pad. The lower three
 // fingers curl underneath to push the pad home without entering the well.
 const carry=[
  [hold[0][0],[-42,-115,39],[-5,-114,39],[27,-115,61]],
  [hold[1][0],[-42,-141,48],[-2,-140,53],[22,-139,86]],
  [hold[2][0],[-39,-163,60],[-4,-161,73],[16,-160,99]],
  [hold[3][0],[-36,-180,73],[-6,-178,85],[6,-177,109]],
  [hold[4][0],[-67,-96,110],[-59,-97,82],[-52,-108,61]]
 ]
 const brace=hold.map(([k,a,b,c])=>[k,a,[b[0],b[1]+1,b[2]+2],[c[0]-1,c[1]+2,c[2]+3]])
 const palm=group(axis)
 palm.name='Хват магазина'
 const left=glove(palm,U,{side:-1,size:.913,digits:hold,wrist:[-73,-156,164],bow:[-11,1,2],thumb:[-1,.46,.12]},
  [spread,carry,brace])
 const toHand=new Quaternion().setFromAxisAngle(V(0,1,0),-PI/2),toModel=toHand.clone().invert()
 const turn=new Quaternion(),offset=V(),contact=V(),pocket=V(-2.51,-10.07,2.1)
 const pad=V(-.013,-.106,.102)
 return (s,t,p)=>{
  const strain=clamp(s.kick*.76)
  const raised=arc(t,0,.127,1.671,1.93)
  right.weights[0]=s.trigger*(1-strain)
  right.weights[1]=raised
  right.weights[2]=arc(t,.021,.171,.255,.42)
  right.weights[3]=s.chambered?0:arc(t,1.31,1.535,1.658,1.827)
  right.weights[4]=s.trigger*strain
  const reach=arc(t,0,.205,1.457,1.856)
  const curl=arc(t,.106,.227,1.433,1.56)
  const peel=Math.sin(PI*reach)
  left.weights[0]=peel*(1-curl)
  left.weights[1]=curl
  left.weights[2]=strain*(1-reach)
  palm.quaternion.identity()
  palm.position.set(0,-.002*strain,.0027*strain)
  if(reach>0){
   const mag=t<.805?model.empty:model.fresh
   // Continue down to the belt only after the mouth has cleared the grip.
   const below=t<.805?ramp(t,.646,.787):1-ramp(t,.846,.958)
   if(below){
    mag.position.lerp(pocket,below)
    mag.quaternion.slerp(palm.quaternion,below)
   }
   const socket=model.socket
   turn.copy(toHand).multiply(socket.quaternion).multiply(mag.quaternion).multiply(toModel)
   contact.set(0,-4.47,0).applyQuaternion(mag.quaternion).add(mag.position)
    .applyQuaternion(socket.quaternion).add(socket.position).applyQuaternion(toHand).multiplyScalar(scale)
   palm.quaternion.slerp(turn,reach)
   offset.copy(pad).applyQuaternion(turn)
   palm.position.lerp(contact.sub(offset),reach)
   palm.position.x-=.073*peel
   palm.position.y-=.036*peel
   palm.position.z-=.026*peel
  }
  return [left.wrist(p),right.wrist()]
 }
}
