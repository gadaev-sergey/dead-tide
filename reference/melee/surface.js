import * as T from 'three'
import {mix} from '../../src/math.js'

const {cos,sin,PI}=Math
export {seed,map,sheet,mesh}
function seed(n){
 return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
function map(canvas,srgb=false){
 const t=new T.CanvasTexture(canvas)
 t.flipY=false;t.anisotropy=8
 if(srgb)t.colorSpace=T.SRGBColorSpace
 t.wrapT=t.wrapS=T.RepeatWrapping
 return t
}
function sheet(w,h){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 return canvas.getContext('2d',{willReadFrequently:true})
}

export function noiseField(rand){
 const field=Float32Array.from({length:65536},rand)
 function noise(x,y,mask){
  const i=x|0,j=y|0,a=(j&mask)<<8,b=((j+1)&mask)<<8
  const u=x-i,v=y-j
  return mix(mix(field[a+(i&255)],field[a+((i+1)&255)],u),
   mix(field[b+(i&255)],field[b+((i+1)&255)],u),v)
 }
 return noise
}

function mesh(root,name,mat){
 const pos=[],uv=[],rgb=[],index=[],colour=new T.Color()
 function pt(x,y,z,u,v,c,shade=1){
  pos.push(x,y,z);uv.push(u,v)
  if(c!==undefined){
   colour.setHex(c).multiplyScalar(shade)
   rgb.push(colour.r,colour.g,colour.b)
  }
  return pos.length/3-1
 }
 function bridge(a,b,flip=false){
  if(flip)[a,b]=[b,a]
  for(let i=1;i<a.length;i++){
   if(a[i-1]!==a[i]&&a[i-1]!==b[i-1])index.push(a[i-1],a[i],b[i-1])
   if(a[i]!==b[i]&&b[i-1]!==b[i])index.push(b[i-1],a[i],b[i])
  }
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(rgb.length)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(index);g.computeVertexNormals()
  const o=new T.Mesh(g,mat)
  o.name=name;o.castShadow=o.receiveShadow=true
  root.add(o)
 }
 return {pt,bridge,finish}
}

export function canvasTape(){
 const w=256,c=sheet(w,w),rand=seed(7632),tile=c.createImageData(w,w)
 for(let j=0;j<w;j++)for(let i=0;i<w;i++){
  const k=4*(i+w*j),a=(i+j)*PI/4,b=(i-j)*PI/4
  const thread=cos(a)*cos(b)
  const level=157+47*thread+22*sin((thread>0?a:b)*2)+rand()*46
  tile.data[k]=tile.data[k+1]=tile.data[k+2]=level;tile.data[k+3]=255
 }
 c.putImageData(tile,0,0)
 const swatch=map(c.canvas)
 return new T.MeshStandardMaterial({name:'Прорезиненная лента',map:swatch,bumpMap:swatch,
  roughness:.74,metalness:.06,bumpScale:.0036,vertexColors:true})
}
