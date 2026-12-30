// Reversible animation tracks, in seconds of the viewer timeline.
// All moving parts and independent cases share one clock, including on seek.
export const durations={shot:1.15,burst:1.55,bolt:1.85,reload:2.39}
export const cl=x=>Math.min(1,Math.max(0,x))
const ramp=(t,a,b)=>{const u=cl((t-a)/(b-a));return u*u*(3-2*u)}
const arc=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d))
export const interval=.096,seatTime=1.63
export const emissions={shot:[.15],burst:Array.from({length:5},(_,i)=>.15+i*interval),bolt:[.2],reload:[]}
export const slowRate=.113,stroke=1.556
const {sin,cos}=Math

export function recoil(age){
 if(age<0)return 0
 return arc(age,0,.032,.032,.149)-.094*arc(age,.121,.182,.182,.27)
}
export function slide(age){
 return arc(age,.004,.042,.053,.092)+.021*arc(age,.092,.096,.096,.103)
}
export function sample(clip,time){
 const t=Math.max(0,Math.min(time,durations[clip]))
 const reload=clip==='reload',slow=clip==='bolt'
 // Return to normal speed smoothly as the last wisps of smoke disperse.
 const ages=emissions[clip].map(x=>slow?(t-x)*slowRate+3.1*Math.max(0,t-1.28)**3:t-x)
 const fired=ages.filter(a=>a>=-1e-8).length
 const age=ages[fired-1]??-1
 const loaded=reload?(t<seatTime?0:30):30-fired
 const wind=reload?0:arc(t,.027,emissions[clip][0],emissions[clip].at(-1)+.047,.33+(slow?.48:clip==='burst'?.384:0))
 const kick=ages.reduce((s,a)=>s+recoil(a),0)
 const yaw=ages.reduce((s,a,i)=>s+sin(5.3*i+1.3)*recoil(a),0)
 const rise=ages.reduce((s,a)=>s+.117*arc(a,0,.08,.105,.43),0)
 const bolt=reload?1-ramp(t,1.94,2.038)+.025*arc(t,2.038,2.053,2.053,2.09):Math.max(0,...ages.map(slide))
 const tilt=reload?arc(t,0,.387,1.817,2.39):0
 const release=reload?arc(t,.127,.241,.413,.48)+.42*arc(t,1.535,1.596,1.596,1.652):0
 const tap=reload?arc(t,1.56,1.63,1.63,1.748)-.24*arc(t,1.70,1.775,1.775,1.881):0
 const latch=reload?arc(t,1.81,1.94,2.034,2.165):0
 const label=reload?(t<.26?'Фиксатор магазина':t<.91?'Снятие магазина':t<1.63?'Новый магазин':t<1.84?'Фиксация':
   t<2.08?'Возврат затвора':'Готово'):
   age<0?'Спуск':age<.014?'Выстрел':age<.034?'Откат затвора':age<.059?'Выброс гильзы':
   age<.096?'Возврат затвора':age<.152?'Отдача':t<durations[clip]-.24?'Затвор закрыт':'Готово'
 return {clip,t,loaded,label,ages,wind,kick,rise,yaw,bolt,tilt,release,tap,latch}
}

// Travel axially inside the opening first, then let the case tip and tumble.
// Pose in model space at separation is transformed once into world space.
export function ejection(age,i){
 const e=age-.034
 const x=-2.209+stroke*slide(Math.min(.034,age))-.456
 if(e<0)return {x,y:0,z:-.12-.53*ramp(age,.026,.034),rx:0,ry:0,rz:0}
 const k=sin(i*4.32),j=cos(1+i*3.9),spin=Math.max(0,e-.006)
 return {x:x+e*(11.2+1.8*k),y:e*(14.3+1.75*j-24*e),
  z:-.65-e*(27.6+1.9*k),rx:spin*(14.4+k*3),ry:spin*(-18.6+j*5),rz:spin*(22.7+k*5)}
}

// The straight neck clears the bevel before either magazine can rotate.
export function exchange(t,fresh){
 const d=fresh?1-ramp(t,.97,seatTime):ramp(t,.26,.841)
 const loose=ramp(d,.35,1)
 const phi=fresh?-.71:.49
 const r=fresh?-.33:.57
 return {x:loose*(fresh?-1.42:1.41),y:-3.86*d+loose*.33,z:loose*(fresh?2.45:-1.92),
  rx:phi*loose,ry:r*loose,rz:(fresh?-.425:.668)*loose,opacity:1-ramp(d,.855,1)}
}
