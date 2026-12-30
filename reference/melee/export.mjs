import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

export async function exportModel(url,name,make){
 const bundle=await build({bundle:true,format:'iife',write:false,stdin:{
  resolveDir:fileURLToPath(new URL('.',url)),contents:`
  import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
  import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
  import {Box3,Vector3,Group,Mesh} from 'three'
  import {${make},GRIP,METRES} from './prop.js'

  // Bake each world transform into its own mesh. In the exported model,
  // the origin is the centre of the grip and all coordinates are in metres.
  window.pack=async()=>{
   const {root}=${make}()
   const model=new Group()
   const textured=new Set()
   model.name=root.name
   root.updateMatrixWorld(true)
   root.traverseVisible(o=>{
    if(!o.isMesh)return
    for(const mat of [o.material].flat())if(mat.map)textured.add(mat.name)
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
    g.translate(-GRIP,0,0).scale(METRES,METRES,METRES)
    const mesh=new Mesh(g,o.material)
    mesh.name=o.name
    model.add(mesh)
   })
   const data=await new GLTFExporter().parseAsync(model,{binary:true})
   const {scene}=await new GLTFLoader().parseAsync(data,'')
   const box=new Box3().setFromObject(scene).getSize(new Vector3())
   const expected=new Box3().setFromObject(model).getSize(new Vector3())
   let count=0
   scene.traverse(o=>{
    if(!o.isMesh)return
    if(o.material.map?.image.width>0)textured.delete(o.material.name)
    count+=(o.geometry.index||o.geometry.attributes.position).count/3
   })
   if(textured.size)throw Error('Missing GLB textures: '+[...textured].join(', '))
   if(!(count>0&&box.x>.65&&box.x<.9&&box.y>.12&&box.z>.035&&box.distanceTo(expected)<.001))
    throw Error('GLB verification failed')
   console.log(count+' triangles, dimensions (m)',box.toArray().join(', '))
   const reader=new FileReader()
   return new Promise((resolve,reject)=>{
    reader.onload=()=>resolve(reader.result.split(',')[1])
    reader.onerror=reject;reader.readAsDataURL(new Blob([data]))
   })
  }`
 }})
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({offline:true})
  page.on('console',m=>console.log(m.text()))
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const data=await page.evaluate(()=>window.pack())
  await writeFile(new URL(name+'.glb',url),Buffer.from(data,'base64'))
 }finally{await browser.close()}
}
