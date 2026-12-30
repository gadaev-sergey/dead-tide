import {Ray,Sphere,Vector3} from 'three'

// One set of hit volumes for the reticle, the actual shot and melee.
// The sight query never applies damage. A muzzle query can hit closer cover.
const parts=[
 ['head',.032,.025,.157],['chest',.443,.019,.251],['chest',.136,.01,.217],['hips',0,0,.18]
]
for(const side of [-1,1])parts.push(
 ['leg'+side,-.229,0,.144],['calf'+side,-.19,-.012,.12],
 ['arm'+side,-.151,0,.136],['elbow'+side,-.134,0,.134],
 ['hand'+side,-.082,.014,.089],['foot'+side,-.009,.055,.119]
)

export function ballistics(boxes,enemies){
 const ray=new Ray(),point=new Vector3(),sphere=new Sphere()
 const origin=new Vector3(),path=new Vector3(),sight=new Vector3()
 function cast(from,dir,reach=96){
  ray.set(from,dir)
  let min=reach,target=null,partHit
  for(const box of boxes){
   if(ray.intersectBox(box,point))min=Math.min(min,from.distanceTo(point))
  }
  if(dir.y<0)min=Math.min(min,-from.y/dir.y)
  for(const e of enemies){
   if(e.hp<=0||e.age<.33||Math.hypot(e.x-from.x,e.z-from.z)>min+2)continue
   for(const [part,y,z,r] of parts){
    sphere.center.set(0,y,z).applyMatrix4(e.parts[part].matrixWorld)
    sphere.radius=r*e.dna.size
    if(!ray.intersectSphere(sphere,point))continue
    const d=point.distanceTo(from)
    if(d>=min)continue
    min=d;target=e;partHit=part
   }
  }
  if(min>=reach)return null
  return {distance:min,target,partHit,crit:partHit==='head',impact:ray.at(min,new Vector3())}
 }
 function aim(camera,dir,eye){
  // Start at the player's depth. An attacker between the follow camera
  // and the player must not intercept a forward shot.
  const behind=origin.subVectors(eye,camera.position).dot(dir)
  origin.copy(camera.position).addScaledVector(dir,Math.max(0,behind))
  const hit=cast(origin,dir)
  return hit?sight.copy(hit.impact):sight.copy(origin).addScaledVector(dir,96)
 }
 function shot(shoulder,muzzle,dir){
  // Stop a long barrel from firing through cover (or past a close enemy)
  // even when its tip has already reached the far side.
  path.subVectors(muzzle,shoulder)
  const length=path.length()
  const obstacle=length>.001&&cast(shoulder,path.normalize(),length)
  return obstacle||cast(muzzle,dir)
 }
 return {cast,aim,shot}
}
