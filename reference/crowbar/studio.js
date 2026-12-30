import {Vector3} from 'three'
import {showcase} from '../melee/studio.js'
import {crowbar,GRIP} from './prop.js'

const V=(...a)=>new Vector3(...a)
const mid=V(-.18,-1.12,0),grip=V(GRIP,0,0)
// Direction, local point of interest, horizontal and vertical clearance.
const views={
 beauty:[[.48,-.65,1],V(-.48,-.33,0)],
 swing:[[.35,-.84,1],V(-.52,-.96,0)],
 inspect:[[.31,-.27,1],V(-.18,0,0)],
 left:[[0,0,1],mid,19,3.8],right:[[0,0,-1],mid,19,3.8],
 top:[[0,1,0],mid,19,1.8],bottom:[[0,-1,0],mid,19,1.8],
 front:[[-1,0,0],mid,1.9,3.8],rear:[[1,0,0],mid,1.9,3.8],
 hook:[[.66,-.81,1],V(-7.12,-1.22,0),3.95,3.93],
 mark:[[.13,.052,1],V(0,0,.26),2.79,1.56],
 handle:[[.44,.36,1],V(4.72,0,0),5.87,1.97],
 blade:[[.57,-1,.76],V(7.23,-.27,0),2.96,2.1]
}

function frame(mode,aspect,H){
 const swing=mode==='swing',inspect=mode==='inspect'
 const tilt=swing?Math.max(.017,1.49-aspect*.93):Math.max(Math.atan((H<300?.53:.72)/aspect),Math.min(1.25,1.76-aspect))
 const s=Math.sin(tilt),c=Math.cos(tilt),extra=swing?Math.min(10.3,5.6+aspect*3):inspect?6.1:2.1
 return {tilt,width:Math.max(18.45*c+extra*s,(19.4*s+extra*c)*aspect)}
}
export const studio=canvas=>showcase(canvas,crowbar,grip,views,frame)
