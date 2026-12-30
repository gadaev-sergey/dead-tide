import {clamp} from './math.js'

// Project the foot of a capsule onto the highest supporting surface. Stairs
// use their inclined walking plane, but individual treads still stop bullets.
export function navigation(obstacles){
 const west=obstacles.find(o=>o.walk&&o.x< -17)
 const left=west?west.x-west.w+.47:-16.53
 const origin=Math.floor(-left*2),side=origin+52
 const dist=new Int16Array(side*67),walls=new Uint8Array(dist.length),queue=new Int16Array(dist.length)
 const cell=(x,z)=>clamp(Math.round(x*2+origin),0,side-1)+clamp(Math.round(z*2+33),0,66)*side
 const col=i=>(i%side-origin)/2,row=i=>((i/side|0)-33)/2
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
  if(x>16.53&&(x>25.53||z< -7.53||z>13.53))return false
  if(x< -16.53&&(!west||x<left||Math.abs(z-west.z)>west.d-.47))return false
  return !solid.some(o=>inside(o,x,z,r))
 }
 function clear(x,z,a,b,r=.36){
  const dx=(a-x)||1e-8,dz=(b-z)||1e-8
  for(const o of solid){
   const tx=(o.x-x)/dx,tz=(o.z-z)/dz,w=(o.w+r)/Math.abs(dx),h=(o.d+r)/Math.abs(dz)
   if(Math.max(0,tx-w,tz-h)<Math.min(1,tx+w,tz+h))return false
  }
  const n=Math.ceil(Math.hypot(dx,dz)*4)
  let last=level(x,z)
  for(let i=1;i<=n;i++){
   const h=level(x+dx*i/n,z+dz*i/n)
   if(Math.abs(h-last)>(Math.min(h,last)===0?.14:.43)&&Math.max(h,last)!==1.35)return false
   last=h
  }
  return true
 }
 const links=Array.from(dist,()=>[])
 for(let i=0;i<dist.length;i++)walls[i]=free(col(i),row(i))?0:1
 for(let i=0;i<dist.length;i++)if(!walls[i]){
  for(const n of dirs){
   const k=i+n
   if(walls[k]!==0||Math.abs(i%side-k%side)>1)continue
   if(clear(col(i),row(i),col(k),row(k)))links[i].push(k)
  }
 }
 let prev=-1
 function update(p){
  let start=cell(p.x,p.z)
  if(walls[start]||!clear(p.x,p.z,col(start),row(start),.27)){
   const near=dirs.map(n=>start+n).filter(k=>walls[k]===0&&clear(p.x,p.z,col(k),row(k),.27))
   start=near[0]??start
  }
  if(start===prev)return
  prev=start;dist.fill(30000);dist[start]=0;queue[0]=start
  let end=1
  for(let j=0;j<end;j++){
   const i=queue[j]
   for(const k of links[i])if(dist[k]===30000){
    dist[k]=dist[i]+1;queue[end++]=k
   }
  }
 }
 function direction(e,p){
  let x=p.x,z=p.z
  // Finish rounding a corner before switching back to direct pursuit.
  if(e.waypoint&&e.waypoint.life-- > 0&&Math.hypot(e.x-e.waypoint.x,e.z-e.waypoint.z)>.078){
   return Math.atan2(e.waypoint.x-e.x,e.waypoint.z-e.z)
  }
  if(!clear(e.x,e.z,x,z)){
   const index=cell(e.x,e.z)
   let best=Infinity
   for(const n of dirs){
    const k=index+n
    if(walls[k]!==0||Math.abs(index%side-k%side)>1)continue
    const a=col(k),b=row(k)
    if(Math.hypot(a-e.x,b-e.z)<.078)continue
    const score=dist[k]+Math.hypot(p.x-a,p.z-b)*.19
    if(score<best&&clear(e.x,e.z,a,b,.31)){best=score;x=a;z=b}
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
  const x=clamp(actor.x+dx,left,25.53)
  if(allowed(x,actor.z))actor.x=x
  const z=clamp(actor.z+dz,-16.53,16.53)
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
