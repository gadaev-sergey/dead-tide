import {V,PI,group,smooth,clamp} from './render.js'
import {glove} from './glove.js'

// Positions on the stock, guard, fore-end and shell in the metric hand frame.
// Both hands stay below the same kick pivot, including the wrist attachments.
export function grips(hands,model,U,scale){
 const grip=[
  [[46,-49,144],[51,-62,88],[34,-78,42],[-12,-81,29]],
  [[49,-69,169],[34,-82,137],[1,-79,130],[-40,-61,138]],
  [[49,-89,187],[36,-103,161],[-1,-102,155],[-40,-83,162]],
  [[47,-111,203],[29,-128,179],[-4,-123,173],[-37,-104,176]],
  [[43,-62,201],[31,-4,197],[-8,14,177],[-44,0,148]]
 ]
 const pull=[grip[0][0],[50,-71,96],[27,-81,51],[-12,-81,40]]
 const rest=[grip[0][0],[52,-55,97],[51,-41,57],[49,-34,19]]
 const tighten=[grip[4][0],[32,-7,198],[-7,12,178],[-44,-7,148]]
 const right=glove(hands,U,{digits:grip,wrist:[39,-83,247],side:1,size:.95,
  bow:[12,1,7],thumb:[-.56,.92,.6]},[[pull],[rest],{4:tighten}])
 const palm=group(hands)
 const joints=[-45,-16,11,36]
 const hold=joints.map((a,i)=>[
  [-9,-53,a],[31,-46,a-3],[51,-16,a-4],[47,23-i*4,a-1]
 ])
 hold.push([[-62,-32,7],[-59,7,-24],[-48,27,-57],[-34,34,-91]])
 const open=joints.map((a,i)=>[hold[i][0],[34,-56,a-4],[65,-41,a-7],[84,-10-i*7,a-14]])
 open.push([hold[4][0],[-78,-4,-27],[-82,18,-59],[-76,25,-94]])
 // The index and middle fingers cradle the plastic hull. The thumb
 // touches the brass from behind, then rolls onto its centre.
 const carry=joints.map((a,i)=>[hold[i][0],[21,-36,a-1],[31,-7,a-1],[22,14-i*4,a-2]])
 carry.push([hold[4][0],[-50,-12,33],[-29,-3,51],[0,-3,53]])
 const press=joints.map((a,i)=>[hold[i][0],[17,-58,a-3],[26,-37,a-10],[15,-21-i*4,a-19]])
 press.push([hold[4][0],[-16,-23,0],[21,-8,-14],[55,1,-29]])
 const recoil=joints.map((a,i)=>[hold[i][0],[30,-46,a-6],[50,-12,a-7],[44,23-i*4,a-7]])
 recoil.push([hold[4][0],[-58,9,-26],[-47,25,-61],[-36,30,-93]])
 const left=glove(palm,U,{digits:hold,wrist:[-83,-65,56],side:-1,size:.95,
  bow:[-5,-10,-1],thumb:[-1,.32,-.24]},[open,carry,press,recoil])
 const start=V(),end=V(),pocket=V(.199,-.41,.006),brass=V(),pad=V()
 const tipA=V(...carry[4][3]),tipB=V(...press[4][3])
 return (load,s,p)=>{
  const {age,tilt,u,feeding}=load
  const tension=clamp(s.kick*.72+s.pump*.6)
  right.weights[0]=s.wind*(1-tilt)
  right.weights[1]=tilt
  right.weights[2]=tension*(1-tilt)*.36
  // The left palm is keyed to the moving wood. Its fingers loosen before
  // leaving the grip, and curl again only when it has reached the wood.
  const release=smooth(tilt/.42)
  const reach=smooth((tilt-.085)/.915)
  const arc=Math.sin(PI*reach)
  const pickup=feeding?smooth(u/.15):0
  const seat=feeding?smooth((u-.353)/.318):0
  const out=feeding?smooth((u-.84)/.16):1
  const grasp=pickup*(1-out)
  const push=seat*grasp
  left.weights[0]=release*(1-grasp)
  left.weights[1]=grasp-push
  left.weights[2]=push
  left.weights[3]=tension*(1-release)
  const away=1-smooth(u/.31)
  palm.rotation.set(.16*arc-.27*away*reach-.08*push,-.23*arc-.14*reach*away,
    .05*clamp((age-.12)/.12)*s.pump-.14*arc+1.57*reach,'YXZ')
  start.set(-.001,-.593*scale,(model.fore.position.x+.18)*scale)
  if(feeding){
   // Follow the moving brass face, including the angled approach from
   // the belt. Solve the wrist from the flexed thumb pad on every frame.
   const shell=model.round
   shell.position.y-=.193*away*away/scale
   shell.position.z-=.167*away*away/scale
   brass.set(.049/scale,0,0).applyQuaternion(shell.quaternion).add(shell.position)
   pad.lerpVectors(tipA,tipB,seat).multiplyScalar(.001).applyQuaternion(palm.quaternion)
   end.set(-brass.z*scale,brass.y*scale-.008,brass.x*scale).sub(pad).lerp(pocket,out)
  }else{
   end.copy(pocket)
  }
  palm.position.copy(start).lerp(end,reach)
  palm.position.x-=.101*arc
  palm.position.y-=.11*arc+.016*release*(1-reach)
  return [left.wrist(p),right.wrist()]
 }
}
