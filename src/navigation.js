import {clamp} from './math.js'
import {MAIN,WEST,EAST} from './layout.js'

// Keep a capsule away from the exposed rim, not the seams between decks.
// Beyond the main deck's north/south edges there is water between the wings.
const rim=.47
const left=WEST.x-WEST.w+rim,right=EAST.x+EAST.w-rim
const north=WEST.z-WEST.d+rim,south=WEST.z+WEST.d-rim
const mainNorth=MAIN.z-MAIN.d+rim,mainSouth=MAIN.z+MAIN.d-rim
const westEnd=WEST.x+WEST.w-rim,eastStart=EAST.x-EAST.w+rim
const betweenWings=x=>x>westEnd&&x<eastStart
const beyondMain=z=>z<mainNorth||z>mainSouth
const onDeck=(x,z)=>x>=left&&x<=right&&z>=north&&z<=south&&(!betweenWings(x)||!beyondMain(z))
function onDeckSegment(x,z,a,b){
 if(!onDeck(x,z)||!onDeck(a,b))return false
 if(!beyondMain(z)&&!beyondMain(b))return true
 // Clip to the central span. Testing the ends suffices for a straight line
 // and catches even a short diagonal that would cut across an inside corner.
 const lo=Math.max(westEnd,Math.min(x,a)),hi=Math.min(eastStart,Math.max(x,a))
 if(lo>=hi)return true
 const slope=(b-z)/(a-x)
 return !beyondMain(z+(lo-x)*slope)&&!beyondMain(z+(hi-x)*slope)
}

// Project the foot of a capsule onto the highest supporting surface. Stairs
// use their inclined walking plane, but individual treads still stop bullets.
export function navigation(obstacles){
 const minX=Math.ceil(left*2),minZ=Math.ceil(north*2)
 const side=Math.floor(right*2)-minX+1,rows=Math.floor(south*2)-minZ+1
 const dist=new Uint16Array(side*rows),walls=new Uint8Array(dist.length),queue=new Uint32Array(dist.length)
 const cell=(x,z)=>clamp(Math.round(x*2)-minX,0,side-1)+clamp(Math.round(z*2)-minZ,0,rows-1)*side
 const col=i=>(i%side+minX)/2,row=i=>((i/side|0)+minZ)/2
 const dirs=[-1,1,-side,side,-side-1,1-side,side-1,side+1]
 const rails=obstacles.filter(o=>o.rail)
 const solid=obstacles.filter(o=>!o.walk&&!o.vault&&!o.rail),ground=obstacles.filter(o=>o.walk||o.vault)
 const inside=(o,x,z,r)=>Math.abs(o.x-x)<o.w+r-1e-6&&Math.abs(o.z-z)<o.d+r-1e-6
 function level(x,z,r=.32){
  let y=0
  for(const o of ground){
   if(!inside(o,x,z,o.walk && !o.slope ? .13 : r))continue
   const h=o.slope?o.slope(x,z):o.h
   if(h>y)y=h
  }
  return y
 }
 // Feet and fallen bodies land on the rendered treads. Navigation
 // and player movement still use the continuous stair ramp.
 const flights=ground.filter(o=>o.tread)
 function support(x,z,plant){
  for(const flight of flights)if(inside(flight,x,z,0))return flight.tread(x,z,plant)+.008
  return level(x,z,0)
 }
 function free(x,z,r=.42){
  return onDeck(x,z)&&!solid.some(o=>inside(o,x,z,r))
 }
 function clear(x,z,a,b,r=.36){
  if(!onDeckSegment(x,z,a,b))return false
  const dx=(a-x)||1e-8,dz=(b-z)||1e-8
  const u=Math.min(x,a)-r,v=Math.max(x,a)+r,t=Math.min(z,b)-r,s=Math.max(z,b)+r
  for(const o of solid){
   if(o.x+o.w<=u||o.x-o.w>=v||o.z+o.d<=t||o.z-o.d>=s)continue
   const tx=(o.x-x)/dx,tz=(o.z-z)/dz,w=(o.w+r)/Math.abs(dx),h=(o.d+r)/Math.abs(dz)
   if(Math.max(0,tx-w,tz-h)<Math.min(1,tx+w,tz+h))return false
  }
  // Flat runs outside the landings need no quarter-metre height samples.
  const pad=.32-r
  if(!ground.some(o=>o.x+o.w+pad>u&&o.x-o.w-pad<v&&o.z+o.d+pad>t&&o.z-o.d-pad<s))return true
  const n=Math.ceil(Math.hypot(dx,dz)*4)
  let last=level(x,z)
  for(let i=1;i<=n;i++){
   const h=level(x+dx*i/n,z+dz*i/n)
   if(Math.abs(h-last)>(Math.min(h,last)===0?.14:.43)&&Math.max(h,last)!==1.35)return false
   last=h
  }
  return true
 }
 // One byte of adjacency per cell. Build each direction pair only once.
 const links=new Uint8Array(dist.length)
 for(let i=0;i<dist.length;i++)walls[i]=free(col(i),row(i))?0:1
 const pairs=[[1,0],[3,2],[6,5],[7,4]]
 for(let i=0;i<dist.length;i++)if(!walls[i]){
  for(const [forward,reverse] of pairs){
   const k=i+dirs[forward]
   if(walls[k]!==0||Math.abs(i%side-k%side)>1)continue
   if(!clear(col(i),row(i),col(k),row(k)))continue
   links[i]|=1<<forward
   links[k]|=1<<reverse
  }
 }
 let prev=-1
 function update(p){
  let start=cell(p.x,p.z)
  if(walls[start]||!clear(p.x,p.z,col(start),row(start),.27)){
   const near=dirs.map(n=>start+n).filter(k=>walls[k]===0&&Math.abs(start%side-k%side)<=1&&clear(p.x,p.z,col(k),row(k),.27))
   start=near[0]??start
  }
  if(start===prev)return
  prev=start;dist.fill(30000);dist[start]=0;queue[0]=start
  let end=1
  for(let head=0;head<end;head++){
   const i=queue[head]
   for(let j=0;j<dirs.length;j++)if(links[i]&(1<<j)){
    const k=i+dirs[j]
    if(dist[k]!==30000)continue
    dist[k]=dist[i]+1;queue[end++]=k
   }
  }
 }
 function direction(e,p){
  let x=p.x,z=p.z
  // A capsule close to a waypoint can still be on the wrong side of a step.
  const next=e.waypoint
  if(next&&next.life-- > 0&&(Math.hypot(e.x-next.x,e.z-next.z)>.078||Math.abs(level(e.x,e.z)-level(next.x,next.z))>.14)){
   return Math.atan2(next.x-e.x,next.z-e.z)
  }
  if(!clear(e.x,e.z,x,z)){
   const index=cell(e.x,e.z)
   // At a corner the capsule may stop a few centimetres short of the
   // waypoint. Follow its tested exits instead of turning back repeatedly.
   const centered=links[index]&&Math.hypot(e.x-col(index),e.z-row(index))<=.078
   let best=Infinity
   for(let j=0;j<dirs.length;j++){
    const k=index+dirs[j]
    if(walls[k]!==0||Math.abs(index%side-k%side)>1)continue
    const a=col(k),b=row(k)
    const score=dist[k]+Math.hypot(p.x-a,p.z-b)*.19
    if(score>=best)continue
    const shortStep=centered&&(links[index]&(1<<j))&&Math.abs(level(e.x,e.z)-level(a,b))<.3
    if(shortStep||clear(e.x,e.z,a,b,.31)){best=score;x=a;z=b}
   }
   e.waypoint=Number.isFinite(best)?{x,z,life:66}:null
  }else e.waypoint=null
  return Math.atan2(x-e.x,z-e.z)
 }
 function move(actor,dx,dz,r,sliding=actor.down){
  const user=actor.vy!==undefined
  const allowed=(x,z)=>{
   if(!free(x,z,r))return false
   const a=level(actor.x,actor.z,r),h=level(x,z,r)
   // A sliding body cannot vault a crate or climb a flight of stairs.
   if(sliding&&h>Math.max(a,.09))return false
   if(sliding&&!user&&rails.some(o=>o.h<1.5&&inside(o,x,z,.18)&&!inside(o,actor.x,actor.z,.18)))return false
   if(actor.down&&!user){
    // Leave room for the shoulders and head ahead of a sliding pelvis.
    const {nx,nz}=actor.flow
    if((x-actor.x)*nx+(z-actor.z)*nz>0){
     const px=x+.69*nx*actor.dna.size,pz=z+.69*nz*actor.dna.size
     if(!free(px,pz,.19)||level(px,pz,.19)>.12)return false
    }
   }
   if(user){
    const limit=actor.y+(actor.grounded ? .19 : 0)
    if(rails.some(o=>o.h>limit&&inside(o,x,z,.18)&&!inside(o,actor.x,actor.z,.18)))return false
    return h<=limit
   }
   return Math.abs(a-h)<.3||Math.max(a,h)===1.35
  }
  const wing=beyondMain(actor.z)
  const x=clamp(actor.x+dx,wing&&actor.x>=eastStart?eastStart:left,wing&&actor.x<=westEnd?westEnd:right)
  if(allowed(x,actor.z))actor.x=x
  const center=betweenWings(actor.x)
  const z=clamp(actor.z+dz,center?mainNorth:north,center?mainSouth:south)
  if(allowed(actor.x,z))actor.z=z
 }
 return {move,direction,update,free,clear,level,support}
}

// A buffered press just before landing and a small grace window at ledges.
export function vertical(p,height,dt,jump,sound){
 if(jump)p.buffer=.125
 else p.buffer=Math.max(0,p.buffer-dt)
 p.grace=p.grounded?.085:Math.max(0,p.grace-dt)
 if(p.grace>0&&p.buffer>0){
  p.vy=7.6;p.grace=0;p.buffer=0;p.grounded=false;sound.foot()
 }
 p.vy-=18.25*dt
 p.y+=p.vy*dt
 if((p.vy<=0&&p.y<=height)||(p.grounded&&height>p.y-.18)){
  if(p.vy<-3.5){p.landing=Math.min(.13,-p.vy*.012);sound.foot()}
  p.y=height;p.vy=0;p.grounded=true
 }else p.grounded=false
 p.landing*=Math.exp(-dt*13)
}
