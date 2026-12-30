import {crowbar as buildBar,GRIP,METRES} from '../reference/crowbar/prop.js'
import {BAR} from './crowbar-cycle.js'
import {PI} from './render.js'
import {meleeView} from './melee-view.js'

function pose(body,mount,{step,dx,wind,reach,miss,stop,rebound,ads,side,bob,free,drag,run,jitter}){
  body.position.set((.227+.012*step+.125*dx+.036*wind-.089*reach-.165*miss-.028*stop+.024*rebound-.049*ads)*side,
   -.149+bob*free+.054*wind+.049*reach-.076*miss-.022*stop-.058*drag-.053*run,
   -.438+.047*wind-.173*reach+.098*miss+.069*rebound+.041*drag-.047*ads-.065*(1-side))
  body.rotation.set(-.791+.135*wind-.437*reach-.314*miss-.055*stop+.174*rebound
   -.195*drag-.245*run+.028*jitter+.014*step,
   -.134*side-.207*wind+.164*reach+.395*miss+.055*stop+.064*rebound+.16*run+.093*drag,
   -.047-.107*wind+.103*reach+.385*miss+.082*stop+.042*rebound+.018*step+.15*run,'YXZ')
  mount.rotation.set(0,-.685-.055*reach-.21*miss+.12*wind+.08*run,-PI/2,'YXZ')
}

export function crowbar(U,environment){
 return meleeView(U,environment,BAR,buildBar({fps:true}),GRIP,METRES,pose)
}
