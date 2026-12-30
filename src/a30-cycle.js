import {durations,interval,seatTime} from '../reference/rifle/motion.js'
import {magazineCycle} from './magazine-cycle.js'

export const A30=2,A30_CAP=30,A30_INTERVAL=interval,A30_DURATION=durations.reload
const events=[[.22,'release'],[.42,'out'],[1.33,'in'],[seatTime,'seat'],[1.94,'bolt'],[2.038,'close']]
export const updateA30=magazineCycle(A30,A30_CAP,A30_DURATION,events,
 sound=>sound.rifleReload(),(sound,key)=>sound.rifleCue(key))
