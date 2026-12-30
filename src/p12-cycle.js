import {durations,capacity,seatTime} from '../reference/pistol/motion.js'
import {magazineCycle} from './magazine-cycle.js'

export const P12=0,P12_CAP=capacity,P12_DURATION=durations.reload
const events=[[.17,'release'],[.36,'out'],[1.08,'in'],[seatTime,'seat'],[1.565,'slide'],[1.68,'close']]
export const updateP12=magazineCycle(P12,P12_CAP,P12_DURATION,events,
 sound=>sound.pistolReload(),(sound,key,start)=>{
  if(!start||key!=='slide'&&key!=='close')sound.pistolCue(key)
 })
