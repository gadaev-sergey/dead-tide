import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {weaponBeads} from './render.js'

// Merge the artist's individual pieces by material within each moving part.
// Keep the original UVs, PBR maps and contours, including the bore and sockets.
export function batch(parent,skip=[]){
 const buckets=new Map(),inverse=parent.matrixWorld.clone().invert()
 function collect(o){
  if(skip.includes(o))return
  if(o.isMesh){
   const list=buckets.get(o.material)||[]
   list.push(o);buckets.set(o.material,list)
  }
  o.children.forEach(collect)
 }
 collect(parent)
 for(const [material,objects] of buckets){
  if(objects.length<2)continue
  const parts=objects.map(obj=>{
   const g=obj.geometry
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
   obj.removeFromParent()
   return g
  })
  const merged=mergeGeometries(parts)
  parent.add(new T.Mesh(merged,material))
  parts.forEach(g=>g.dispose())
 }
}


// The rest of the FPS weapon pass writes display-referred colours into
// the film target. Compress the PBR highlights before its common grade.
export function expose(shader,U,scale=.052){
 for(const k of ['noiseMap','time','flash'])shader.uniforms[k]=U[k]
 shader.vertexShader='varying vec3 modelPosition;\n'+shader.vertexShader.replace(
  '#include <begin_vertex>','#include <begin_vertex>\nmodelPosition=position;')
 shader.fragmentShader=`varying vec3 modelPosition;
 uniform float time,flash;
 uniform sampler2D noiseMap;
 ${weaponBeads}
`+shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 c=max(vec3(0.),outgoingLight*.89);
  outgoingLight=pow(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),vec3(.4545));
  vec2 wetUV=${scale}*vec2(modelPosition.x-.64*modelPosition.z,modelPosition.y+.61*modelPosition.z);
  outgoingLight=mix(outgoingLight,beads(wetUV,outgoingLight,vec3(0.),normal.y),.77);
  #include <opaque_fragment>`)
}
