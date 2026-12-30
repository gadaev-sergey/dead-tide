import * as T from 'three'

// Reconstruct only the runtime skin. Streams are 4-byte aligned so animation
// samples and interleaved geometry can share one buffer without copying.
export async function characterModel(asset){
 const packed=Uint8Array.fromBase64?Uint8Array.fromBase64(asset.data):Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0))
 const decoded=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
 const buffer=await new Response(decoded).arrayBuffer()
 function data(id,Type=Float32Array){
  const [offset,size]=asset.streams[id]
  return new Type(buffer,offset,size/Type.BYTES_PER_ELEMENT)
 }
 const textures=new Map()
 async function texture(id,color=false){
  if(id==null)return null
  if(!textures.has(id))textures.set(id,(async()=>{
   const blob=new Blob([data(id,Uint8Array)],{type:'image/webp'})
   const bitmap=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   const t=new T.Texture(bitmap)
   t.flipY=false
   t.wrapS=t.wrapT=T.RepeatWrapping
   if(color)t.colorSpace=T.SRGBColorSpace
   t.needsUpdate=true
   return t
  })())
  return textures.get(id)
 }
 const materials=await Promise.all(asset.materials.map(async m=>{
  const [map,normalMap,orm]=await Promise.all([texture(m.map,true),texture(m.normal),texture(m.orm)])
  return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(m.normalScale,m.normalScale),
   aoMap:orm,aoMapIntensity:m.ao,roughnessMap:orm,metalnessMap:orm,metalness:m.metalness,roughness:m.roughness,
   alphaTest:m.cutoff,side:m.doubleSided?T.DoubleSide:T.FrontSide})
 }))
 const avatar=new T.Group()
 const bones=asset.bones.map(([name,,position,rotation,scale])=>{
  const bone=new T.Bone()
  bone.name=name
  if(position)bone.position.fromArray(position)
  if(rotation)bone.quaternion.fromArray(rotation)
  if(scale)bone.scale.fromArray(scale)
  return bone
 })
 asset.bones.forEach(([,parent],i)=>(bones[parent]||avatar).add(bones[i]))
 const bind=data(asset.bind)
 const skeleton=new T.Skeleton(bones,bones.map((_,i)=>new T.Matrix4().fromArray(bind,i*16)))
 for(const [material,v,s,index] of asset.surfaces){
  const geometry=new T.BufferGeometry()
  const vertices=new T.InterleavedBuffer(data(v),12),skin=new T.InterleavedBuffer(data(s,Uint8Array),8)
  for(const [name,size,offset] of [['position',3,0],['normal',3,3],['tangent',4,6],['uv',2,10]]){
   geometry.setAttribute(name,new T.InterleavedBufferAttribute(vertices,size,offset))
  }
  geometry.setAttribute('skinIndex',new T.InterleavedBufferAttribute(skin,4,0))
  geometry.setAttribute('skinWeight',new T.InterleavedBufferAttribute(skin,4,4,true))
  geometry.setIndex(new T.BufferAttribute(data(index,Uint16Array),1))
  const mesh=new T.SkinnedMesh(geometry,materials[material])
  mesh.bind(skeleton,new T.Matrix4())
  avatar.add(mesh)
 }
 const clips=asset.clips.map(([name,duration,tracks])=>new T.AnimationClip(name,duration,
  tracks.map(([joint,property,times,values])=>{
   const Track=property==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
   return new Track(bones[joint].name+'.'+property,data(times),data(values))
  })))
 return {avatar,clips}
}
