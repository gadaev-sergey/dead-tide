import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {cookMaterials} from './build-character-materials.mjs'

// Compile this rig into the vertex layout, textures and action tracks used by
// the game. Never ship the source container, shape keys, masks or viewer.
export async function cookCharacter(source){
 assert.equal(source.toString('ascii',0,4),'glTF')
 assert.equal(source.readUInt32LE(8),source.length)
 const end=20+source.readUInt32LE(12)
 const g=JSON.parse(source.toString('utf8',20,end))
 const bin=source.subarray(end+8)
 const chunks=[],streams=[]
 let length=0
 function add(data){
  const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
  const pad=Buffer.alloc((-bytes.length)&3)
  streams.push([length,bytes.length])
  chunks.push(bytes,pad)
  length+=bytes.length+pad.length
  return streams.length-1
 }
 function view(id){
  const v=g.bufferViews[id],offset=v.byteOffset||0
  assert.ok(!v.byteStride&&!v.buffer)
  return bin.subarray(offset,offset+v.byteLength)
 }
 function read(id){
  const a=g.accessors[id],v=view(a.bufferView)
  const Type={5121:Uint8Array,5123:Uint16Array,5126:Float32Array}[a.componentType]
  assert.ok(Type&&!a.sparse&&!a.byteOffset,'Unexpected character attribute')
  return new Type(v.buffer,v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT)
 }
 const materials=await cookMaterials(g,view,add)
 const surfaces=g.meshes.map(mesh=>{
  assert.equal(mesh.primitives.length,1)
  const {attributes:a,indices,material}=mesh.primitives[0]
  const positions=read(a.POSITION),normals=read(a.NORMAL),tangents=read(a.TANGENT),uv=read(a.TEXCOORD_0)
  const joints=read(a.JOINTS_0),weights=read(a.WEIGHTS_0)
  const count=positions.length/3,vertices=new Float32Array(count*12),skin=new Uint8Array(count*8)
  assert.ok(joints instanceof Uint8Array&&weights instanceof Uint8Array&&g.accessors[a.WEIGHTS_0].normalized)
  for(let i=0;i<count;i++){
   vertices.set(positions.subarray(i*3,i*3+3),i*12)
   vertices.set(normals.subarray(i*3,i*3+3),i*12+3)
   vertices.set(tangents.subarray(i*4,i*4+4),i*12+6)
   vertices.set(uv.subarray(i*2,i*2+2),i*12+10)
   skin.set(joints.subarray(i*4,i*4+4),i*8)
   skin.set(weights.subarray(i*4,i*4+4),i*8+4)
  }
  return [material,add(vertices),add(skin),add(Uint16Array.from(read(indices)))]
 })
 const {joints,inverseBindMatrices}=g.skins[0]
 const bind=add(read(inverseBindMatrices))
 const bones=joints.map(id=>{
  const n=g.nodes[id],parent=g.nodes.findIndex(p=>p.children?.includes(id))
  return [n.name,joints.indexOf(parent),n.translation,n.rotation,n.scale]
 })
 const motion=new Map()
 function samples(id){
  if(!motion.has(id))motion.set(id,add(read(id)))
  return motion.get(id)
 }
 const clips=g.animations.map(({name,channels,samplers})=>{
  const tracks=[]
  let duration=0
  for(const {target,sampler} of channels){
   const {input,output,interpolation}=samplers[sampler]
   assert.ok(!interpolation||interpolation==='LINEAR')
   duration=Math.max(duration,g.accessors[input].max[0])
   const joint=joints.indexOf(target.node)
   if(joint<0)continue
   const bone=bones[joint][0],lower=/^(pelvis|thigh|calf|foot|ball)/.test(bone)
   if(lower?name==='Reload':(name!=='Aim'&&name!=='Reload')||target.path!=='rotation'||bone.startsWith('ik_'))continue
   const transform={translation:'position',rotation:'quaternion',scale:'scale'}[target.path]
   tracks.push([joint,transform,samples(input),samples(output)])
  }
  return [name,duration,tracks]
 })
 const data=gzipSync(Buffer.concat(chunks)).toString('base64')
 return {data,streams,surfaces,materials,bones,bind,clips}
}
