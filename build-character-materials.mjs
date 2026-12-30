// Match the original cutout area after filtering fine hair into fewer pixels.
async function cutout(sharp,image,resized,cutoff){
 const {data,info:raw}=await resized.ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const alpha=await image.extractChannel('alpha').raw().toBuffer()
 if(alpha.length===data.length/4)return sharp(data,{raw})
 const threshold=Math.ceil(255*cutoff),histogram=new Uint32Array(256)
 let coverage=0
 for(const a of alpha)if(a>=threshold)coverage++
 coverage*=data.length/4/alpha.length
 for(let i=3;i<data.length;i+=4)histogram[data[i]]++
 let limit=255
 while(limit>1&&coverage>histogram[limit]/2)coverage-=histogram[limit--]
 const divisor=limit+1
 for(let i=3;i<data.length;i+=4)data[i]=Math.min(255,Math.floor(data[i]*threshold/divisor))
 return sharp(data,{raw})
}

export async function cookMaterials(gltf,view,add){
 const {default:sharp}=await import('sharp')
 const streams=new Map(),materials=[]
 async function texture(ref,cutoff=0){
  if(!ref)return null
  const {bufferView}=gltf.images[gltf.textures[ref.index].source]
  if(streams.has(bufferView))return streams.get(bufferView)
  const image=sharp(view(bufferView))
  const resized=image.clone().resize(1024,1024,{fit:'inside',withoutEnlargement:true})
  const output=cutoff?await cutout(sharp,image,resized,cutoff):resized
  const webp=await output.webp({quality:90,alphaQuality:100,smartSubsample:true}).toBuffer()
  streams.set(bufferView,add(webp))
  return streams.get(bufferView)
 }
 // Only include runtime textures. AO shares the red channel of the ORM map.
 for(const m of gltf.materials){
  const pbr=m.pbrMetallicRoughness,cutoff=m.alphaMode==='MASK'?m.alphaCutoff??.5:0
  materials.push({
   map:await texture(pbr.baseColorTexture,cutoff),normal:await texture(m.normalTexture),
   orm:await texture(pbr.metallicRoughnessTexture),
   normalScale:m.normalTexture?.scale??1,ao:m.occlusionTexture?.strength??1,
   metalness:pbr.metallicFactor??1,roughness:pbr.roughnessFactor??1,
   cutoff,doubleSided:!!m.doubleSided
  })
 }
 return materials
}
