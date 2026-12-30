// Source time in seconds. Every channel is analytic so reverse scrubbing
// returns to the very same pose, even for an airborne hull.
export const durations={shot:1.65,pump:1.35,reload:5.6}
export const cl=x=>Math.min(1,Math.max(0,x))
const smooth=x=>cl(x)**2*(3-2*cl(x))
const ramp=(t,a,b)=>smooth((t-a)/(b-a))
export const feedStart=.44,beat=.78,seatAt=.84

export function sample(clip,time){
 const t=Math.max(0,Math.min(time,durations[clip]))
 const reload=clip==='reload',shot=clip==='shot'
 const s=clip==='pump'?t+.3:t
 const wind=shot?ramp(s,.035,.20)*(1-ramp(s,.38,.66)):0
 const kick=shot?ramp(s,.2,.314)*(1-ramp(s,.314,.626))-.047*ramp(s,.526,.652)*(1-ramp(s,.652,.78)):0
 const flash=shot&&s>=.20?1-ramp(s,.20,.30):0
 // A small settling motion at either stop avoids a perfectly rigid reversal.
 const rebound=.017*ramp(s,.82,.862)*(1-ramp(s,.862,.936))
 const latch=.012*ramp(s,1.324,1.365)*(1-ramp(s,1.365,1.43))
 const pump=reload?0:ramp(s,.45,.82)*(1-ramp(s,.95,1.324))-rebound+latch
 const slide=reload?0:ramp(s,.464,.716)*(1-ramp(s,.971,1.324))+latch
 const eject=reload?-1:s-.64
 const feed=reload?6*cl((t-feedStart)/(beat*6)):0
 const i=Math.floor(feed),u=feed-i
 const loaded=reload?i+Number(u>=seatAt):shot&&t<.2?6:5
 const tilt=reload?ramp(t,0,.465)*(1-ramp(t,5.115,5.6))*(1-.113*Math.sin(Math.PI*u)**4):0
 const label=reload?(t<feedStart?'Разворот':i===6?'Заряжено':'Патрон 0'+(i+1)):
    shot&&s<.2?'Спуск':shot&&s<.45?(s<.29?'Выстрел':'Отдача'):
    s<.45?'Готово':s<.698?'Ход назад':s<.964?'Выброс гильзы':s<1.36?'Возврат цевья':'Готово'
 return {clip,t,loaded,label,wind,kick,flash,pump,slide,eject,i,u,tilt,
  smoke:shot&&s>.20?cl((s-.20)/.72):0}
}

export function ejection(age){
 // The case stays parallel to the visible port until the rim clears it.
 const exit=ramp(age,.06,.17),air=Math.max(0,age-.17)
 return {x:-1.22+.26*exit+4.08*air,
  y:.205+.013*exit+9.84*air-19.31*air*air,
  z:-.024-1.22*exit-8.1*air,
  rx:air*11.4,ry:air*4.18,rz:air*8.74}
}

export function insertion(u,i=0){
 // Approach from below; finish aligning outside the bottom of the receiver.
 const free=1-ramp(u,0,.315),lift=ramp(u,.32,.55),push=ramp(u,.55,seatAt)
 const offset=Math.sin(i*2.39)
 return {x:-1.215+free*(1.03+.29*offset)-2.067*push,y:-1.477-2.61*free+.884*lift,
  z:(-.57+.28*offset)*free,rz:(-.363+.054*offset)*free,ry:(-.264-.12*offset)*free,push,
  gate:cl((lift-.166)/.834)*(1-ramp(u,.845,.96))+.035*ramp(u,.96,.976)*(1-ramp(u,.976,1))}
}
