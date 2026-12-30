import {Ray} from 'three'
import {V,clamp,mix} from './render.js'

// Focus on solid geometry and live targets. This avoids depth readbacks
// and keeps muzzle flashes, precipitation and debris from pulling focus.
export function autofocus(boxes){
 const ray=new Ray(),point=V()
 let distance=0,grace=0
 return {
  reset(){distance=grace=0},
  update(dt,camera,aim,actors,ads){
   ray.set(camera.position,aim)
   let limit=aim.y<-.01?-camera.position.y/aim.y:Infinity
   for(const box of boxes){
    if(ray.intersectBox(box,point))limit=Math.min(limit,point.distanceTo(camera.position))
   }
   let nearest=Infinity
   for(const actor of actors){
    if(actor.hp<=0||actor.age<.33)continue
    // Include a narrow cone around the sight so a nod or a recoil frame
    // won't send focus through the gap between the jaw and shoulder.
    for(const head of [true,false]){
     const joint=head?actor.parts.head:actor.parts.chest
     point.set(0,head?.04:.337,.021).applyMatrix4(joint.matrixWorld).sub(camera.position)
     const depth=point.dot(aim)
     if(depth<=0||depth>limit+.12||depth>=nearest)continue
     const radius=(head?.223:.36)*actor.dna.size+depth*(.038-.017*ads)
     if(point.lengthSq()-depth*depth<radius*radius)nearest=depth
    }
   }
   const locked=Number.isFinite(nearest)
   grace=locked?.125:Math.max(0,grace-dt)
   const target=clamp(locked?nearest:limit,1.35,locked?30:8+4*ads)
   if(!distance)distance=target
   else if(locked||grace<=0||target<distance){
    // Smooth in optical power so near and far pulls feel comparable.
    const response=target<distance?13:6.5
    distance=1/mix(1/distance,1/target,1-Math.exp(-response*dt))
   }
   return distance
  }
 }
}
