// All poses are sampled from a clock. No integrated physics state is needed
// to scrub backwards, especially through the fast movement of the slide.
export const durations={shot:1.04,pair:1.35,slide:2.08,reload:1.95}
export const emissions={shot:[.15],pair:[.15,.37],slide:[.16],reload:[]}
export const slowRate=.077,seatTime=1.41,stroke=1.72,capacity=12,angle=.245
export const clamp=x=>Math.max(0,Math.min(x,1))
export function ramp(x,a,b){
 const t=clamp((x-a)/(b-a))
 return t*t*(3-2*t)
}
export const arc=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
export const slideAt=a=>arc(a,.001,.042,.054,.115)+.024*arc(a,.115,.121,.121,.132)
export const recoil=a=>arc(a,0,.051,.056,.198)-.121*arc(a,.166,.23,.23,.356)
export const unlock=x=>ramp(x,.035,.317)

export function sample(clip,time){
 const t=Math.max(0,Math.min(time,durations[clip]))
 const slow=clip==='slide',reload=clip==='reload'
 const ages=emissions[clip].map(at=>(t-at)*(slow?slowRate:1)+
  (slow?2.45*Math.max(0,t-1.42)**3:0))
 const count=ages.filter(a=>a>=-1e-8).length,age=ages[count-1]??-1
 const loaded=reload?(t<seatTime?0:capacity):capacity-count
 const slide=reload?1-ramp(t,1.565,1.68)+.026*arc(t,1.68,1.692,1.692,1.72):Math.max(0,...ages.map(slideAt))
 const kick=ages.reduce((s,a)=>s+recoil(a),0)
 const trigger=reload?0:Math.max(...ages.map(a=>arc(a,slow?-.012:-.112,0,.048,.118)))
 const tilt=reload?arc(t,0,.41,1.368,1.95):0
 const tap=reload?arc(t,1.326,1.43,1.43,1.53)-.4*arc(t,1.601,1.685,1.685,1.801):0
 const release=reload?arc(t,.052,.174,.275,.381)+.44*arc(t,1.322,1.38,1.38,1.43):0
 const catchDown=reload?arc(t,1.44,1.56,1.712,1.807):0
 const feed=reload?ramp(t,1.574,1.662):ramp(age,.055,.107)
 const label=reload?(t<.17?'Затвор открыт':t<.79?'Снятие магазина':t<1.32?'Новый магазин':
  t<1.49?'Фиксация магазина':t<1.685?'Возврат затвора':'Готово'):
  age<0?'Спуск':age<.011?'Выстрел':age<.032?'Откат затвора':age<.055?'Выброс гильзы':
  age<.103?'Подача патрона':age<.133?'Затвор закрыт':t<durations[clip]-.21?'Возврат после отдачи':'Готово'
 return {t,clip,ages,age,loaded,slide,trigger,kick,tilt,tap,release,catchDown,feed,label}
}

// Until the rim clears the window it follows the moving slide. The prop
// freezes the world transform at separation, including when seeking in reverse.
export const split=.034
export function ejection(age,index){
 const u=Math.max(0,age-split),f=ramp(age,.027,split),spin=Math.max(0,u-.006)
 const dx=index?1.2:0
 return {x:.456+stroke*slideAt(Math.min(age,split))+u*(9.6+dx),
  y:-.21*unlock(slideAt(Math.min(age,split)))+.441*f+u*(19.8-dx-32*u),
  z:-.638*f-u*(27.2+dx),rx:spin*(18.1+dx),ry:spin*(-17.3-2*dx),rz:.13*f+spin*(19.7+dx)}
}

// Magazines travel on the same axis inside the handle. Only after the
// feed lips have cleared the flare may the prop tip or turn.
export function exchange(t,fresh){
 const d=fresh?1-ramp(t,.795,seatTime):ramp(t,.17,.821)
 const out=ramp(d,.816,1),k=fresh?1:-1
 return {x:k*out*.79,y:-6.67*d,z:out*k*1.52,rx:.385*k*out,ry:-.491*k*out,
  rz:.253*k*out,opacity:1-ramp(d,.918,1)}
}
