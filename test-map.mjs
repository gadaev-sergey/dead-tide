import assert from 'node:assert/strict'
import {Scene} from 'three'
import {navigation} from './src/navigation.js'
import {MAIN,FOOTPRINT} from './src/layout.js'
import {BOAT,HELICOPTER} from './src/rescue-deck.js'

const area=({w,d})=>4*w*d
const size=FOOTPRINT.reduce((sum,o)=>sum+area(o),0)
assert.equal(size,5502)
assert.ok(BOAT.x>MAIN.w&&HELICOPTER.x< -MAIN.w)

const flat=navigation([])
for(const sign of [-1,1]){
 assert.ok(flat.free(57.5*sign,-25.5)&&flat.free(57.5*sign,26.5))
 assert.ok(!flat.free(58*sign,0)&&!flat.free(0,17*sign))
 assert.ok(!flat.clear(-52,22*sign,52,22*sign))
 assert.ok(flat.clear(-52,16.5*sign,52,16.5*sign))
 for(const side of [-1,1]){
  const actor={x:22*side,z:21*sign,y:0,vy:0,grounded:true}
  flat.move(actor,-100*side,0,.38)
  assert.equal(actor.x,17.47*side)
  flat.move(actor,0,-6*sign,.38)
  flat.move(actor,-5*side,0,.38)
  flat.move(actor,0,9*sign,.38)
  assert.equal(actor.z,16.53*sign)
  assert.ok(!flat.clear(17.5*side,16.6*sign,17.4*side,16.5*sign))
 }
}

// Build the game's real collision shapes in Node. Only the texture drawing
// needs a canvas, so the geometry and all stair and landing heights are real.
const noop=()=>{}
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop:noop}),fillRect:noop,fillText:noop})})}
const {rig}=await import('./src/rig.js')
const {obstacles,packs}=rig(new Scene(),{})
delete globalThis.document
const nav=navigation(obstacles)
for(const {x,y,z} of [...packs,BOAT.access,HELICOPTER.access]){
 assert.ok(nav.free(x,z,.38),`Blocked at ${x},${z}`)
 assert.equal(nav.level(x,z),y)
}
assert.ok(!nav.free(BOAT.x,BOAT.z))
assert.ok(nav.clear(-38,6.15,-32,6.15))
assert.ok(nav.clear(23.6,12.5,23.6,1.3))
assert.ok(!nav.clear(-35,-3,-30,-3))

const stops=[[-57,-25],[-57,26],[57,-25],[57,26],[-38,6.15],[-1.5,7],[18.55,-2.65],
 [HELICOPTER.access.x,HELICOPTER.access.z],[BOAT.access.x,BOAT.access.z]]
for(const [x,z] of stops){
 const target={x,z}
 assert.ok(nav.free(x,z))
 nav.update(target)
 for(const [a,b] of stops){
  if(a===x&&b===z)continue
  const actor={x:a,z:b}
  for(let n=0;;n++){
   if(Math.hypot(actor.x-x,actor.z-z)<=1.4&&nav.clear(actor.x,actor.z,x,z,.06))break
   assert.ok(n<3600,`Route ${a},${b} to ${x},${z} stuck at ${actor.x},${actor.z}`)
   const dir=nav.direction(actor,target)
   nav.move(actor,Math.sin(dir)*.055,Math.cos(dir)*.055,.32)
   assert.ok(nav.free(actor.x,actor.z,.32))
  }
 }
}
console.log('Map perimeter, landings and pursuit routes passed')
