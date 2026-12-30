import {Vector3} from 'three'
import {seatedAt} from './prop.js'
import {focus,views} from './studio.js'
// All poses use the original timebase, including single-frame inspection.
export const duration=12,start=2.3,span=1.16,playbackRate=2
export function caption(t,n){
 if(t<.88)return 'Барабан закрыт'
 if(t<1.87)return 'Откидывание'
 if(t<start)return 'Барабан открыт'
 if(n<6)return 'Патрон 0'+(n+1)
 if(t<9.85)return 'Барабан заполнен'
 return t<10.73?'Закрытие':'Готово'
}
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
const V=(...a)=>new Vector3(...a)
const first=V(...views.beauty).normalize()
const last=V(-.19,.137,1).normalize()
const close=V(.07,-.29,1.21)
export function sequence(t){
 const zoom=ease((t-.18)/2.07)
 const out=ease((t-9.57)/2.21)
 const motion=ease((t-1.6)/8.64)
 const edge=V(1,.21,1.32-.38*motion).normalize()
 const open=ease((t-.88)/.99)*(1-ease((t-9.85)/.88))
 const amount=Math.max(0,Math.min(6,(t-start)/span))
 const n=Math.floor(amount),u=amount-n
 const direction=first.clone().lerp(edge,zoom).normalize().lerp(last,out).normalize()
 const target=focus.clone().lerp(close,zoom*(1-out))
 return {open,n,u,direction,target,close:zoom*(1-out),loaded:n+Number(u>=seatedAt)}
}
export function cameraFrame(state,aspect){
 const width=Math.max(12.45,7.77*aspect)*(1-state.close)+Math.max(6.41,4.17*aspect)*state.close
 return {width,center:state.target}
}

// A self-contained, scrubbable double-action shot. The downstroke and the
// impact share an exact keyframe in the viewer and in the 60 Hz render.
export const shotDuration=2.4,impact=1.1
export function discharge(t,index=0){
 const ramp=(a,b)=>ease((t-a)/(b-a))
 const pull=(.19*ramp(.09,.37)+.73*ramp(.29,.98)+.08*ramp(.96,1.12))*(1-ramp(1.59,2.18))
 const cock=ramp(.18,.977)*(1-clamp((t-.983)/(impact-.983))**2)
            +.052*ramp(impact,1.155)*(1-ramp(1.155,1.248))
 const turn=ramp(.21,.917)
 const kick=ramp(impact,1.247)*(1-ramp(1.247,1.863))-.043*ramp(1.76,1.943)*(1-ramp(1.943,2.25))
 const flash=t<impact?0:1-ramp(impact,1.25)
 const label=t<.09?'Готово':t<.983?'Самовзвод':t<impact?'Спуск курка':
             t<1.25?'Выстрел':t<1.6?'Отдача':t<2.18?'Возврат спуска':'Готово'
 return {open:0,n:6,u:0,pull,cock,kick,flash,spin:-(index+turn)*Math.PI/3,
         loaded:6-index-Number(t>=impact),label,
         direction:V(-.14,.042,1).normalize(),target:V(-1.41,-.92,0)}
}
export function shotFrame(p,aspect){
 return {width:Math.max(13.45,8.35*aspect),center:p.target}
}
export const closeUps={
 muzzle:{dir:[-1,.105,.345],width:2.48,height:2.31,center:V(-5.71,.535,0)},
 action:{dir:[.085,.024,1],width:5.82,height:4.89,center:V(.76,-.28,0)}
}
