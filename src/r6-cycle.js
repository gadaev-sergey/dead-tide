import {clamp,smooth} from './math.js'
import {seatedAt} from '../reference/revolver/prop.js'

export const R6=3,CAPACITY=6,WIND=.105
const OPEN=.85,ROUND=.58,CLOSE=.66
export const reloadDuration=missing=>OPEN+missing*ROUND+CLOSE

// Display and gameplay both sample the same cylinder timeline. A round
// counts at seating, while the drum only moves in the rest of the beat.
export function reloadPose(p){
 if(!p.reload)return {open:0,count:p.ammo,u:0,tilt:0,eject:0}
 const t=p.duration-p.reload,closing=CLOSE-p.reload
 const rounds=Math.round((p.duration-OPEN-CLOSE)/ROUND)
 const phase=clamp((t-OPEN)/ROUND,0,rounds)
 const whole=Math.floor(phase)
 return {
  open:smooth((t-.17)/.33)*(1-smooth((closing-.10)/.34)),
  count:p.loadStart+whole,u:phase-whole,
  tilt:smooth(t/.45)*(1-smooth((closing-.16)/.5)),
  eject:clamp((t-.50)/.32)
 }
}

export function updateCylinder(p,dt,input,sound){
 if(!p.reload){
  if(!p.reserve[R6])return
  if(input.reload&&(p.ammo<CAPACITY||p.wind))p.startLoad=true
  if(p.wind||p.cool>.1||(!p.startLoad&&(p.ammo||p.cool>=-.087)))return
  p.startLoad=false;p.run=0;p.loadStart=p.ammo;p.interrupt=false
  p.reload=p.duration=reloadDuration(Math.min(p.reserve[R6],CAPACITY-p.ammo))
 }
 const t=p.duration-p.reload
 // A fresh tap can cut the sequence short. Finish any round in hand and
 // close the cylinder before taking the shot, even if the tap is released.
 if(input.tap&&!p.interrupt){
  p.interrupt=true
  const finish=Math.max(0,1-p.loadStart,Math.ceil((t-OPEN)/ROUND))
  p.duration=Math.min(p.duration,reloadDuration(finish))
  p.reload=p.duration-t
 }
 p.reload=Math.max(0,p.reload-dt)
 const crossed=cue=>t<cue&&p.duration-p.reload>=cue
 if(crossed(.17))sound.revolver('open')
 if(crossed(.50))sound.revolver('eject')
 for(let i=0;i<CAPACITY-p.loadStart;i++){
  const begin=OPEN+i*ROUND
  if(begin>=p.duration-CLOSE-1e-8)break
  if(crossed(begin+ROUND*seatedAt)){p.ammo++;p.reserve[R6]--;sound.revolver('seat')}
  if(crossed(begin+ROUND*.77))sound.revolver('turn')
 }
 if(crossed(p.duration-CLOSE+.397))sound.revolver('close')
 if(!p.reload&&p.interrupt){p.queued=.28;p.interrupt=false}
}

// Return true only on the impact frame, when the ray, recoil, muzzle
// flash and gunshot sound can all be committed together.
export function pullTrigger(p,dt,pressed,sound){
 if(p.wind>0){
  p.wind=Math.max(0,p.wind-dt)
  return p.wind===0
 }
 if(pressed&&!p.switching&&!p.reload&&p.cool<=0&&p.ammo>0){
  p.queued=0;p.wind=WIND
  sound.revolver('wind')
 }
 return false
}
