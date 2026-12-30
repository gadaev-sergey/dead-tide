// The pistol and rifle both transfer rounds on the locking click. Dropping
// or switching before that point keeps the outgoing magazine accounted for.
export function magazineCycle(slot,capacity,duration,events,start,cue){
 return (p,dt,input,sound)=>{
  if(!p.reload){
   if(p.ammo>=capacity||!p.reserve[slot])return
   if(input.reload)p.startLoad=true
   if(p.cool>0||(!p.startLoad&&(p.ammo||p.cool>=-.087)))return
   p.startLoad=false
   p.run=0
   p.reload=p.duration=duration
   p.magStart=p.ammo
   start(sound)
  }
  const from=duration-p.reload
  p.reload=Math.max(0,p.reload-dt)
  const to=duration-p.reload
  for(const [at,key] of events){
   if(from>=at||to<at)continue
   if(key==='seat'){
    const n=Math.min(capacity-p.ammo,p.reserve[slot])
    p.ammo+=n;p.reserve[slot]-=n
   }
   cue(sound,key,p.magStart)
  }
 }
}
export function magazineTime(p){
 return p.switching>.21?p.magLowering:p.reload?p.duration-p.reload:null
}
