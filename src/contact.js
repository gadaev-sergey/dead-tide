import {V,clamp} from './render.js'

// World-space capsule. Retain the last accepted segment so a fast swipe
// that crosses the centre line still resolves towards its starting side.
export function capsule(radius){
 return {a:V(),b:V(),oldA:V(),oldB:V(),r:radius,ready:false}
}
export function remember(c){
 c.oldA.copy(c.a);c.oldB.copy(c.b);c.ready=true
}
export function bounds(c){
 const {a,b,r}=c
 c.left=Math.min(a.x,b.x)-r;c.right=Math.max(a.x,b.x)+r
 c.bottom=Math.min(a.y,b.y)-r;c.top=Math.max(a.y,b.y)+r
 c.back=Math.min(a.z,b.z)-r;c.front=Math.max(a.z,b.z)+r
 return c
}
export function nearby(a,b,pad=0){
 return a.left<=b.right+pad&&a.right+pad>=b.left&&a.bottom<=b.top+pad&&
  a.top+pad>=b.bottom&&a.back<=b.front+pad&&a.front+pad>=b.back
}

const u=V(),v=V(),w=V(),old=V(),last=V()
export const hit={p:V(),q:V(),n:V(),s:0,t:0}
// Closest pair on two finite segments, including parallel and zero-length
// segments. hit.n points from B towards A. Reuse scratch space in hot loops.
export function overlap(a,b,sweep=false){
 u.subVectors(a.b,a.a);v.subVectors(b.b,b.a);w.subVectors(a.a,b.a)
 const uu=u.lengthSq(),vv=v.lengthSq(),uv=u.dot(v),uw=u.dot(w),vw=v.dot(w)
 const denom=uu*vv-uv*uv
 let s=denom>1e-14?clamp((uv*vw-vv*uw)/denom):0
 let t=vv>1e-12?(uv*s+vw)/vv:0
 if(t<=0||t>=1||vv<=1e-12){
  t=clamp(t)
  s=uu>1e-12?clamp((uv*t-uw)/uu):0
 }
 const {n,p,q}=hit
 hit.s=s;hit.t=t
 p.copy(a.a).addScaledVector(u,s);q.copy(b.a).addScaledVector(v,t)
 n.subVectors(p,q)
 const d2=n.lengthSq(),r=a.r+b.r
 if(d2>=r*r)return 0
 if(sweep&&a.ready&&b.ready){
  old.lerpVectors(a.oldA,a.oldB,s).sub(last.lerpVectors(b.oldA,b.oldB,t))
  if(old.lengthSq()>.25*r*r&&old.dot(n)<0){
   old.normalize()
   const depth=r-old.dot(n)
   n.copy(old)
   return depth
  }
 }
 const d=Math.sqrt(d2)
 if(d>1e-8)n.divideScalar(d)
 else{
  n.crossVectors(u,v).normalize()
  if(!n.lengthSq())n.set(1,0,0)
 }
 return r-d
}

// A falling body carries its own Verlet nodes. Interpolate the contact
// force between the endpoints instead of kicking both joints equally.
// Move the previous positions too so deep initial contacts cannot launch
// the corpse. Other actors use the last published pose for this substep.
export function fallContacts(e,chains){
 const links=[]
 for(const {leg,A,B,C,D} of chains){
  function add(a,b,r){
   const c=capsule(r*e.dna.size)
   c.a=a.x;c.b=b.x
   links.push({c,a,b})
  }
  add(A,B,leg?.102:.08);add(B,C,leg?.083:.063);add(C,D,leg?.078:.045)
 }
 return function constrain(){
  if(!e.contacts?.neighbours.length)return
  for(const {c,a,b} of links){
   bounds(c)
   for(const set of e.contacts.neighbours){
    if(set[0].player||set[0].pivot)continue
    for(const other of set){
     if(!nearby(c,other))continue
     const depth=overlap(c,other)
     if(depth<.0005)continue
     const {n,s}=hit
     const wa=a.w*(1-s),wb=b.w*s
     const f=Math.min(.019,.63*depth)/(wa*(1-s)+wb*s)
     a.x.addScaledVector(n,wa*f);b.x.addScaledVector(n,wb*f)
     a.prev.addScaledVector(n,.89*wa*f);b.prev.addScaledVector(n,.89*wb*f)
     bounds(c)
    }
   }
  }
 }
}
