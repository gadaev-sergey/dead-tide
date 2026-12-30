import assert from 'node:assert/strict'
import {Box3,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {shoulderCamera} from './src/shoulder-camera.js'
import {ballistics} from './src/ballistics.js'

const V=(...xyz)=>new Vector3(...xyz)
const eye=V(0,1.67,0),shoulder=V(.13,1.45,0),muzzle=V(.18,1.45,-.65)
const rear=new Box3(V(-3,0,.38),V(3,3,2))
const side=new Box3(V(.38,0,-1),V(1,3,3))
const camera=new PerspectiveCamera(65,1.67,.045,245)
function frame(view,ads,x=0,pitch=0){
 camera.rotation.set(pitch,0,0,'YXZ')
 camera.position.copy(eye)
 camera.position.x=x
 view.update(1/45,camera,{ads,run:0,reload:0,inspect:0})
 camera.updateMatrixWorld()
 camera.updateProjectionMatrix()
}
for(const walls of [[],[rear],[side],[rear,side]]){
 const view=shoulderCamera(walls)
 for(const ads of [0,1,0]){
  for(let n=0;n<28;n++){
   frame(view,ads)
   const head=eye.clone().project(camera)
   assert.ok(Math.abs(head.x)<.99&&Math.abs(head.y)<.99&&head.z<1,'Player left the shot')
   for(const box of walls)assert.ok(box.distanceToPoint(camera.position)>.12)
   assert.ok(camera.position.distanceTo(eye)>.2)
   assert.ok(Math.abs(V(0,1.67,-12).project(camera).x)<1e-6)
  }
 }
 if(walls.includes(rear)){
  const compressed=camera.position.z
  frame(view,0,-6)
  assert.ok(camera.position.z>compressed&&camera.position.z<2)
  for(let n=0;n<60;n++)frame(view,0,-6)
  assert.ok(camera.position.z>2.45)
 }
}
const view=shoulderCamera([])
frame(view,0,0,1.34)
assert.ok(camera.position.y>=.2-1e-6,'Camera clipped into the deck')

// Leave all other hit volumes out of the way of the head shot.
function enemy(x,z){
 const bone=(x,y,z)=>({matrixWorld:new Matrix4().makeTranslation(x,y,z)})
 const parts=new Proxy({head:bone(x,1.638,z-.025)},{get:(obj,key)=>obj[key]||bone(x,0,z)})
 return {hp:1,age:1,dna:{size:1},x,z,parts}
}
const target=enemy(0,-12),behind=enemy(.73,1.15)
const walls=[],actors=[behind,target]
const shots=ballistics(walls,actors)
for(const ads of [0,1]){
 for(let n=0;n<40;n++)frame(view,ads)
 const point=shots.aim(camera,camera.getWorldDirection(V()),eye)
 const dir=V().subVectors(point,muzzle).normalize()
 const hit=shots.shot(shoulder,muzzle,dir)
 assert.equal(hit.target,target)
 assert.equal(hit.crit,true)
 assert.ok(point.distanceTo(hit.impact)<1e-6)
 assert.equal(target.hp,1)
 // The camera can see around this edge, the weapon cannot.
 for(const z of [-.4,-1]){
  const cover=new Box3(V(-1,0,z-.1),V(.23,2,z))
  walls.push(cover)
  assert.ok(shots.aim(camera,camera.getWorldDirection(V()),eye).z<-11)
  const blocked=shots.shot(shoulder,muzzle,dir)
  assert.equal(blocked.target,null)
  assert.ok(Math.abs(blocked.impact.z-z)<1e-6)
  walls.pop()
 }
}
assert.equal(shots.cast(eye,V(0,0,-1),1.45),null)
actors.push(enemy(0,-1.2))
assert.equal(shots.cast(eye,V(0,0,-1),1.45).target,actors.at(-1))
console.log('Shoulder camera, sight convergence, cover, muzzle clearance and melee range OK')
