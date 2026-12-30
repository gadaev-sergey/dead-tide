import {axe as buildAxe,GRIP,METRES} from '../reference/axe/prop.js'
import {AXE} from './melee.js'
import {PI} from './render.js'
import {meleeView} from './melee-view.js'

// Lift the elbow and roll the blade forward. The midpoint of the cutting
// edge crosses the reticle at contact, before the wrist gives under load.
function pose(body,mount,{step,dx,wind,reach,miss,stop,rebound,ads,side,bob,free,drag,run,jitter}){
 const narrow=1-side
 body.position.set((.262+.011*step+.117*dx+.013*wind-.048*ads)*side-.127*reach-.099*miss-.018*stop+.032*rebound,
  -.18+bob*free+.113*wind+.121*reach-.137*miss-.027*stop-.073*drag-.054*run,
  -.431+.074*wind-.214*reach+.108*miss+.074*rebound+.037*drag-.039*ads-.102*narrow)
 body.rotation.set(-.662+.151*wind-.483*reach-.607*miss-.067*stop+.119*rebound
   -.273*drag-.241*run+.037*jitter+.015*step,
   -.308*side-.037*wind+.355*reach+.256*miss+.042*stop+.041*rebound+.207*run+.074*drag-.544*narrow*reach,
   .225-.367*wind-.18*reach+.313*miss+.053*stop+.046*rebound+.016*step+.116*run+.083*narrow*free,'YXZ')
 mount.rotation.set(0,-.427-.628*reach-.125*miss-.33*wind+.105*run-.33*narrow*free,-PI/2,'YXZ')
}

export function axe(U,environment){
 return meleeView(U,environment,AXE,buildAxe({fps:true}),GRIP,METRES,pose)
}
