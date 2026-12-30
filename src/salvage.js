import {columns,edges} from './swell.js'
import {clamp} from './math.js'
import {resources} from './expedition.js'

// A few clear stretches along both rails. Each launch reads the very same
// probe (crossing time, pressure and available run-up) as the spray shader.
const lanes=[
 [0,-12,'bandage'],[0,-1,'metal'],[0,2,'wood'],[0,5,'cloth'],[0,15,'food'],
 [1,-7,'cloth'],[1,-2,'wood'],[1,1,'metal'],[1,3,'food'],[1,11,'bandage'],
 [2,-52,'wood'],[2,-39,'metal'],[2,-27,'food'],
 [3,-50,'bandage'],[3,-41,'cloth'],[3,-31,'wood'],
 [4,28,'metal'],[4,42,'cloth'],[4,54,'bandage'],
 [5,29,'wood'],[5,39,'food'],[5,53,'metal']
]
export function salvage(samples,nav,make){
 const tracks=lanes.map(([row,x,kind])=>{
  const [ox,z,,,,nz]=edges[row]
  return {x,z,nz,kind,j:4*(row*columns+x-ox),last:-1,count:0}
 })
 // A lane holds at most two parcels. A new wave replaces the oldest.
 const cargo=tracks.flatMap(track=>[0,1].map(()=>{
  const root=make(track.kind)
  return {track,kind:track.kind,root}
 }))
 function reset(){
  for(const t of tracks){t.last=-1;t.count=0}
  for(const item of cargo)item.active=item.root.visible=false
 }
 function launch(track,at,k,reach){
  const {x,z,nz,count}=track
  const item=cargo[tracks.indexOf(track)*2+count%2]
  let length=Math.min(reach-.64,2.4+2.9*k)-(count%2?1.54:0)
  while(length>1.1&&(!nav.free(x,z+nz*length,.57)||nav.level(x,z+nz*length,.53)>.03))length-=.18
  if(length<=1.1)return
  track.count++
  item.active=item.root.visible=true
  Object.assign(item,{at,x,z:z+nz*length,length,flight:.79+.28*k,angle:x*2.7+count*1.71,landed:false,splashed:false})
 }
 function update(time,p,waves,pickup){
  for(const t of tracks){
   const at=samples[t.j],pressure=samples[t.j+1]
   if(at<=t.last||at<0||time<at||time-at>1||pressure<.33)continue
   t.last=at
   launch(t,at,pressure,samples[t.j+2])
  }
  for(const item of cargo){
   if(!item.active)continue
   const {track,root,kind,x,z,at,angle,length,flight}=item
   const age=time-at
   if(age>35){root.visible=item.active=false;continue}
   if(!item.landed){
    const t=clamp(age/flight),fall=1-t,slide=clamp((age-flight)*3)
    const y=4.905*age*Math.max(0,flight-age)+.12*Math.sin(slide*Math.PI)
    // Clear the rail before moving inland, then skid to a stop on the deck.
    root.position.set(x,.035+y,z-track.nz*((length+.95)*fall+.52*(1-slide)**2))
    root.rotation.set(fall*5.2,angle+fall*2,fall*2.7)
    if(t===1&&!item.splashed){item.splashed=true;waves.disturb(x,z,1.14)}
    if(slide===1){item.landed=true;item.splashed=false}
    if(t<1)continue
   }
   if(!p.down&&p.life>0&&p.y<.85&&Math.hypot(p.x-x,p.z-z)<1.53){
    item.active=root.visible=false
    const {amount}=resources[kind]
    p.stock[kind]+=amount;p.collected+=amount
    pickup(kind,amount)
   }
  }
 }
 reset()
 return {reset,update,cargo}
}
