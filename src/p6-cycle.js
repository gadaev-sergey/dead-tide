import {seatAt} from '../reference/shotgun/motion.js'
import {clamp,smooth} from './math.js'

export const P6=1,P6_CAP=6,P6_INTERVAL=.86,P6_RATE=1.72
const TURN=.34,BEAT=.72
export const p6Duration=count=>2*TURN+count*BEAT
const rounds=duration=>Math.round((duration-2*TURN)/BEAT)

// The firing clip starts at the instant of discharge in the reference.
// The action, sound and the gloved support hand all share this clock.
const stroke=[[.45,'back'],[.7,'eject'],[.95,'forward']].map(([time,cue])=>[(time-.2)/P6_RATE,cue])

export function p6Pose(p){
 if(p.p6Lowering&&p.switching>.21)return p.p6Lowering
 if(!p.reload)return {age:p.p6Age??10,tilt:0,u:0,i:0,feeding:false}
 const t=p.duration-p.reload,n=rounds(p.duration)
 const phase=clamp((t-TURN)/BEAT,0,n),i=Math.floor(phase)
 const feeding=t>=TURN&&i<n
 return {age:10,tilt:smooth(t/TURN)*smooth(p.reload/TURN),
  i:feeding?i:Math.max(0,i-1),u:feeding?phase-i:0,feeding}
}

export function updateP6(p,dt,input,firing,sound){
 if(p.p6Age<P6_INTERVAL){
  const age=p.p6Age+dt
  for(const [t,cue] of stroke)if(p.p6Age<t&&age>=t)sound.shkval(cue)
  p.p6Age=age>=P6_INTERVAL?10:age
 }
 if(!p.reload){
  if(!p.reserve[P6]||p.ammo>=P6_CAP)return
  if(input.reload)p.startLoad=true
  if(p.p6Age<P6_INTERVAL||p.cool>0||(!p.startLoad&&(p.ammo||p.cool>=-.087)))return
  p.startLoad=p.interrupt=false
  p.run=0
  p.duration=p.reload=p6Duration(Math.min(P6_CAP-p.ammo,p.reserve[P6]))
 }

 // Mirror an unfinished turn if the player already has a shell. Once a
 // shell is in hand, finish its beat before bringing the hand back.
 if(firing&&!p.interrupt){
  p.interrupt=true
  const t=p.duration-p.reload
  if(t<TURN&&p.ammo){
   p.duration=p6Duration(0)
   p.reload=t
  }else{
   const finish=Math.max(1,Math.ceil((t-TURN)/BEAT))
   p.duration=Math.min(p.duration,p6Duration(finish))
   p.reload=p.duration-t
  }
 }
 const before=p.duration-p.reload
 p.reload=Math.max(0,p.reload-dt)
 const after=p.duration-p.reload,count=rounds(p.duration)
 for(let i=0;i<count;i++){
  const start=TURN+i*BEAT,lift=start+.065,seat=start+BEAT*seatAt
  if(before<lift&&after>=lift)sound.shkval('lift')
  if(before<seat&&after>=seat){
   p.ammo++;p.reserve[P6]--
   sound.shkval('insert')
  }
 }
 if(!p.reload&&p.interrupt){p.queued=.28;p.interrupt=false}
}
