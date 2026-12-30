import {Vector3} from 'three'
import {showcase} from '../melee/studio.js'
import {axe,GRIP} from './prop.js'

const V=(...a)=>new Vector3(...a)
const mid=V(.055,-.3,0),grip=V(GRIP,0,0)
const views={
 beauty:[[-.41,.4,1],V(-.49,-.28,0)],
 swing:[[.32,-.87,1],V(-.51,-.39,0)],
 inspect:[[.31,-.27,1],V(.05,0,0)],
 left:[[0,0,1],mid,17.8,8.52],right:[[0,0,-1],mid,17.8,8.52],
 top:[[0,1,0],mid,17.8,2],bottom:[[0,-1,0],mid,17.8,2],
 front:[[-1,0,0],mid,2,8.43],rear:[[1,0,0],mid,2,8.43],
 head:[[-.56,-.56,1],V(-4.5,-.13,0),6.5,7.86],
 pick:[[.44,.28,1],V(-6.07,1.08,0),6.1,4.2],
 blade:[[-.31,-.34,1],V(-5.93,-2.38,0),4.61,3.54],
 neck:[[.36,.41,-1],V(-4.42,.09,0),5.18,2.95],
 handle:[[.44,.36,1],V(4.96,-.18,0),6.37,2.6]
}

function frame(mode,aspect,H){
 const swing=mode==='swing'
 const tilt=swing?Math.max(.02,1.56-.92*aspect):Math.max(Math.atan(.49/aspect),Math.min(1.44,1.94-aspect))
 if(mode==='beauty')return {tilt,fill:[.84,H<400?.67:.76]}
 const s=Math.sin(tilt),c=Math.cos(tilt)
 const cross=swing?11.9:8.6
 return {tilt,width:Math.max(17.65*c+cross*s,(17.65*s+cross*c)*aspect)}
}
export const studio=canvas=>showcase(canvas,axe,grip,views,frame)
