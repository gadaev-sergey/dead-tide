import {group,V,PI,smooth,clamp} from './render.js'
import {glove} from './glove.js'

// Convert from the prop's X-axis bore to the same metric hand space as
// the other weapons. Keep this transform below the recoil pivot.
export function gloves(model,U,scale){
 const {root,carrier,drum,rounds}=model
 const mount=group(root)
 mount.rotation.y=PI/2
 mount.scale.setScalar(1/scale)
 const digits=[
  [[46,-89,125],[48,-77,56],[26,-76,4],[-14,-80,-2]],
  [[48,-118,128],[42,-121,82],[1,-124,69],[-47,-125,109]],
  [[49,-142,141],[44,-144,98],[2,-146,84],[-46,-146,124]],
  [[47,-164,155],[44,-167,116],[7,-169,97],[-43,-170,130]],
  [[7,-143,206],[-35,-116,179],[-49,-88,143],[-45,-69,98]]
 ]
 const trigger=[digits[0][0],[50,-83,67],[30,-83,18],[-13,-81,11]]
 const extend=[digits[0][0],[49,-66,66],[39,-57,16],[34,-56,-29]]
 const latch=[[-2,-122,189],[-40,-80,156],[-46,-32,109],[-44,11,65]]
 const right=glove(mount,U,{side:1,size:.89,wrist:[14,-163,218],bow:[18,6,9],thumb:[-.62,.76,.62],digits},
   [[trigger],[extend],{4:latch}])

 const hold=[
  [[-67,-120,84],[-41,-119,60],[1,-122,45],[43,-120,59]],
  [[-68,-145,95],[-42,-144,74],[3,-146,60],[46,-144,76]],
  [[-68,-168,107],[-42,-167,86],[7,-169,74],[43,-168,91]],
  [[-65,-189,121],[-38,-188,103],[4,-190,88],[34,-189,105]],
  [[-72,-134,146],[-72,-106,108],[-62,-90,75],[-44,-80,36]]
 ]
 // Curl the last three fingers out of the way. Pinch first on the
 // circumference, then roll onto the rear face before the brass seats.
 const pinch=[
  [hold[0][0],[-46,-114,49],[-21,-109,34],[-8,-99,48]],
  [hold[1][0],[-50,-149,57],[-19,-143,62],[-22,-137,91]],
  [hold[2][0],[-48,-171,73],[-20,-165,84],[-25,-159,115]],
  [hold[3][0],[-48,-193,94],[-26,-187,107],[-33,-181,131]],
  [hold[4][0],[-71,-85,105],[-52,-56,66],[-10,-66,46]]
 ]
 const seat=[
  [hold[0][0],[-44,-115,65],[-25,-111,55],[-11,-94,60]],
  ...pinch.slice(1,4),
  [hold[4][0],[-68,-87,102],[-48,-60,69],[-13,-73,59]]
 ]
 const fan=hold.map(([k],i)=>i===4?[k,[-79,-93,113],[-84,-62,74],[-76,-41,30]]:
  [k,[-70,k[1]-3,k[2]-40],[-50,k[1],k[2]-66],[-16,k[1]+4,k[2]-71]])
 const supportMount=group(mount)
 const left=glove(supportMount,U,{side:-1,size:.89,wrist:[-76,-158,177],bow:[-11,4,0],thumb:[-.78,.65,.3],digits:hold},[pinch,seat,fan])
 const anchor=V(),rest=V(),exit=V(-.073,-.296,.235),guide=V()
 const graspPoint=V(-.014,-.082,.05),offset=V(),pos=supportMount.position
 return (load,p,pull,kick)=>{
  const {count,u,tilt,open}=load
  const t=p.reload?p.duration-p.reload:0
  const closing=p.reload?clamp((.66-p.reload)/.66):0
  const latch=smooth(t/.17)*(1-smooth((t-.203)/.34))
  right.weights[0]=pull*(1-tilt)
  right.weights[1]=tilt
  right.weights[2]=latch
  const draw=smooth((t-.43)/.404)*(1-smooth(closing/.53))
  const support=smooth(t/.292)*(1-smooth((closing-.48)/.52))
  const roll=smooth((u-.41)/.29)
  const release=smooth((u-.716)/.19)
  const loose=.72*Math.sin(PI*support)+.44*support*(1-draw)
  const pinch=draw*(1-release)
  left.weights[0]=pinch*(1-roll)
  left.weights[1]=pinch*roll
  left.weights[2]=loose*(1-draw)+draw*release*(1-smooth((u-.89)/.11))
  anchor.copy(exit)
  if(u>0&&count<rounds.length){
   const round=rounds[count]
   anchor.copy(round.position).applyQuaternion(drum.quaternion).add(drum.position).add(carrier.position)
   anchor.set(-anchor.z,anchor.y,anchor.x).multiplyScalar(scale)
   anchor.lerp(exit,smooth((u-.74)/.26))
   anchor.x-=.049*Math.sin(PI*release)
  }
  supportMount.rotation.set(.43*draw,.404*draw+.09*support,.072*support-.183*draw-.035*kick,'YXZ')
  guide.set(-.053-open*.038,-.036-open*.011,-.038)
  rest.set(0,-.004*kick,0)
  offset.copy(graspPoint).applyQuaternion(supportMount.quaternion)
  pos.copy(rest).lerp(guide,support).lerp(anchor.sub(offset),draw)
  pos.x-=.048*Math.sin(PI*support)+.072*Math.sin(PI*draw)
  pos.y-=.036*Math.sin(PI*draw)
  return [left.wrist(p),right.wrist()]
 }
}
