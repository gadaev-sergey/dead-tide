import {Ray,Vector3} from 'three'
import {clamp,mix} from './math.js'

// Sweep the shoulder sideways first, then extend the boom. A wall behind
// the player can shorten the boom without putting the lens inside her head.
export function shoulderCamera(boxes){
 const walls=boxes.map(box=>box.clone().expandByScalar(.12))
 const ray=new Ray(),hit=new Vector3(),offset=new Vector3(),back=new Vector3()
 const target=new Vector3(),direction=new Vector3(),pivot=new Vector3()
 let extension=1,zoom=0,loading=0
 function clearance(start,delta){
  const length=delta.length()
  if(length<.0001)return 1
  ray.origin.copy(start)
  ray.direction.copy(delta).divideScalar(length)
  let clear=length
  if(ray.direction.y<0)clear=Math.min(clear,(start.y-.2)/-ray.direction.y)
  for(const wall of walls){
   if(wall.containsPoint(start))continue
   if(ray.intersectBox(wall,hit))clear=Math.min(clear,hit.distanceTo(start)-.025)
  }
  return clamp(clear/length)
 }
 return {
  reset(){extension=1;zoom=loading=0},
  update(dt,camera,p){
   const portrait=clamp((1.45-camera.aspect)/.92)
   // Keep the loading port and support hand in view even as ADS releases.
   const load=p.reload||p.inspect
   loading=mix(loading,load?1:0,1-Math.exp(-dt*11))
   zoom=mix(zoom,load?.78:p.ads,1-Math.exp(-dt*(load?10:21)))
   const distance=mix(2.52,1.22,zoom)+.36*p.run+.52*portrait
   const side=(mix(1.03,.49,zoom)+.25*loading)*(1-portrait*.41)
   const up=mix(.127,.065,zoom)+.08*loading
   camera.fov=62-16*zoom+5*p.run+18*portrait
   // Keep the hip and shoulder views converging at the same point on the
   // player's sightline. Always use the actual lens for the reticle ray.
   camera.getWorldDirection(direction)
   target.copy(camera.position).addScaledVector(direction,12)
   back.copy(direction).multiplyScalar(-distance)
   offset.set(side,up,0).applyQuaternion(camera.quaternion)
   offset.multiplyScalar(clearance(camera.position,offset))
   pivot.copy(camera.position).add(offset)
   const available=clearance(pivot,back)
   extension=Math.min(available,mix(extension,1,1-Math.exp(-dt*7)))
   // When backed against a wall, keep a small shoulder offset and widen
   // the lens. A full lateral offset would push the player out of frame.
   const space=distance*extension
   offset.multiplyScalar(Math.min(1,(.11+.36*space)/side))
   offset.addScaledVector(back,extension)
   // Cover the diagonal too, so a corner between the two swept segments
   // cannot obscure the avatar.
   offset.multiplyScalar(clearance(camera.position,offset))
   camera.fov=mix(camera.fov,74+18*portrait,clamp(1-offset.length()/1.2))
   camera.position.add(offset)
   camera.lookAt(target)
  }
 }
}
