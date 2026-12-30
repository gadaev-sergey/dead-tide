import {Euler,Quaternion} from 'three'
import {V,PI,group,clamp,smooth} from './render.js'
import {glove} from './glove.js'

const ramp=(t,a,b)=>smooth((t-a)/(b-a))
const arc=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
const turn=(x,y,z)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))

// Wrist and phalanges in the same forward-facing glove frame as the pistol.
// The trigger finger can straighten independently of the three gripping fingers.
export function burunHands(hands,model,U,scale){
 const digits=[
  [[46,-82,71],[44,-81,35],[22,-79,14],[-12,-81,10]],
  [[44,-118,107],[34,-121,63],[2,-121,53],[-34,-119,72]],
  [[45,-144,119],[34,-147,73],[2,-147,61],[-35,-144,79]],
  [[43,-169,124],[33,-171,87],[2,-172,69],[-32,-169,84]],
  [[17,-106,147],[-24,-83,128],[-39,-61,95],[-43,-52,59]]
 ]
 const pull=[digits[0][0],[45,-82,46],[19,-83,26],[-12,-82,20]]
 const safe=[digits[0][0],[51,-54,25],[51,-46,-6],[49,-42,-37]]
 const release=[digits[0][0],[49,-51,24],[48,-44,-6],[41,-41,-23]]
 const squeeze=digits.map(([k,a,b,c],i)=>i===0?pull:[k,a,[b[0],b[1]+1,b[2]+2],[c[0]+2,c[1]+2,c[2]+4]])
 const right=glove(hands,U,{digits,side:1,size:.93,wrist:[27,-134,181],bow:[17,2,6],thumb:[-.5,.93,.52]},
  [[pull],[safe],[release],squeeze])
 const palm=group(hands)
 const joints=[-43,-16,10,34]
 const grip=joints.map((a,i)=>[[-12,-59,a],[27,-50,a-2],[43,-17,a-5],[38,17-i*4,a-3]])
 grip.push([[-58,-31,9],[-52,6,-21],[-43,23,-54],[-34,28,-89]])
 const open=joints.map((a,i)=>[grip[i][0],[32,-64,a-3],[64,-50,a-7],[83-i*4,-21,a-13]])
 open.push([grip[4][0],[-76,-12,-23],[-81,16,-53],[-76,24,-86]])
 const carry=joints.map((a,i)=>[grip[i][0],[24,-51,a],[36,-19,a-4],[34,13-i*4,a-4]])
 carry.push([grip[4][0],[-48,1,-9],[-34,36,-26],[-9,53,-38]])
 const catchMag=joints.map((a,i)=>[grip[i][0],[25,-58,a],[39,-27,a],[39,1-i*3,a]])
 catchMag.push([grip[4][0],[-49,-5,-23],[-37,9,-59],[-21,18,-88]])
 const compress=grip.map(([k,a,b,c],i)=>i<4?[k,[a[0]-2,a[1]+2,a[2]-2],[b[0]-2,b[1]+2,b[2]-2],[c[0]-3,c[1]+3,c[2]-3]]:
  [k,[-51,5,-25],[-41,22,-58],[-32,24,-93]])
 const left=glove(palm,U,{digits:grip,wrist:[-83,-67,53],side:-1,size:.94,
  bow:[-5,-9,-1],thumb:[-.96,.37,-.24]},[open,carry,catchMag,compress])
 const fore=V(-.001,0,-5.496*scale)
 const toHands=turn(0,-PI/2,0),toModel=turn(0,PI/2,0),upright=turn(PI/2+.189,0,0)
 const reachQ=turn(PI/2,-.25,-.145),start=turn(0,0,0)
 const axis=new Quaternion(),offset=V(),latch=V(),contact=V(),knuckle=V(...catchMag[4][3]).multiplyScalar(.001)
 function place(v){return v.applyQuaternion(toHands).multiplyScalar(scale)}

 return (s,t,p)=>{
  const change=t>=0,grasp=arc(t,.157,.277,1.628,1.764)
  // Blend magazine -> catch directly. Hide the change of base pose while
  // the thumb is planted, then return from the catch to the fore-end.
  const reach=arc(t,.011,.255,1.85,2.025)
  const push=arc(t,1.686,1.833,2.035,2.315)
  const away=arc(t,0,.112,2.268,2.39)
  const strain=clamp(s.kick*.68+s.rise*.58)
  const rest=arc(t,0,.167,2.151,2.39)
  const press=rest*arc(t,.119,.23,.327,.479)
  right.weights[0]=s.wind*(1-rest)*(1-strain)
  right.weights[1]=rest-press
  right.weights[2]=press
  right.weights[3]=s.wind*strain*(1-rest)
  left.weights[0]=away*(1-grasp)*(1-push)
  left.weights[1]=grasp
  left.weights[2]=push*(1-grasp)
  left.weights[3]=strain*(1-away)

  // Both magazines pass the same pocket off-screen. Maintain the actual
  // socket transform until the straight part has cleared the opening.
  const mag=t<.907?model.empty:model.fresh
  if(change){
   const below=t<.907?ramp(t,.51,.804):1-ramp(t,1.022,1.363)
   if(below){
    mag.position.lerp(offset.set(-2.39,-7.03,1.63),below)
    mag.quaternion.slerp(start,below)
   }
  }
  axis.copy(toHands).multiply(mag.quaternion).multiply(toModel).multiply(upright)
  place(contact.set(-.159,-3.22,0).applyQuaternion(mag.quaternion).add(mag.position))
  palm.position.copy(fore).lerp(contact,reach)
  palm.quaternion.identity().slerp(axis,reach)
  // At the end of the swap, pivot the hand about the pad of the thumb.
  // Read the moving lever in weapon space, not in camera space.
  const lever=model.latch
  place(latch.set(-.026,.321,.396).applyQuaternion(lever.quaternion).add(lever.position))
  latch.sub(offset.copy(knuckle).applyQuaternion(reachQ))
  palm.position.lerp(latch,push)
  palm.quaternion.slerp(reachQ,push)
  const peel=Math.sin(PI*Math.max(reach,push))+.39*Math.sin(PI*push)*reach
  palm.position.x-=.081*peel+.026*(away-grasp)*(1-push)
  palm.position.y-=.107*peel+.013*left.weights[0]
  palm.position.z-=.003*strain*(1-away)
  return [left.wrist(p),right.wrist()]
 }
}
