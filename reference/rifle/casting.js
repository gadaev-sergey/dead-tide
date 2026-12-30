import * as T from 'three'
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function roundEdges(mesh){
 mesh.geometry=toCreasedNormals(mesh.geometry,.232)
 return mesh
}

// Slice a perforated extrusion across its height before curving it in depth.
// That way the long triangles between the openings follow the same rolled
// surface as their bevels. Transform the normals with the local slope.
export function bow(mesh,offset,pitch=.073){
 // Smooth the segments of the arcs, keeping the inlaid borders crisp.
 const g=roundEdges(mesh).geometry,{position:p,normal:n}=g.attributes
 const pos=[],norm=[],uv=[]
 function write(vertex){
  const [x,y,z,nx,ny,nz]=vertex
  const slope=(offset(y+.0001)-offset(y-.0001))*5000
  const b=ny-slope*nz,r=Math.hypot(nx,b,nz)||1
  pos.push(x,y,z+offset(y));norm.push(nx/r,b/r,nz/r);uv.push(x,y)
 }
 function triangles(poly){
  for(let i=2;i<poly.length;i++){
   write(poly[0]);write(poly[i-1]);write(poly[i])
  }
 }
 for(let i=0;i<p.count;i+=3){
  let face=[],lo=Infinity,hi=-Infinity
  for(let k=i;k<i+3;k++){
   const y=p.getY(k)
   face.push([p.getX(k),y,p.getZ(k),n.getX(k),n.getY(k),n.getZ(k)])
   lo=Math.min(lo,y);hi=Math.max(hi,y)
  }
  for(let row=Math.floor(lo/pitch)+1;row*pitch<hi;row++){
   const y=row*pitch,low=[],high=[]
   let a=face.at(-1)
   for(const b of face){
    if((a[1]-y)*(b[1]-y)<0){
     const u=(y-a[1])/(b[1]-a[1])
     const point=a.map((e,j)=>e+(b[j]-e)*u)
     point[1]=y
     low.push(point);high.push(point)
    }
    if(b[1]<=y)low.push(b)
    if(b[1]>=y)high.push(b)
    a=b
   }
   triangles(low);face=high
  }
  triangles(face)
 }
 const out=new T.BufferGeometry()
 out.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 out.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 out.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 mesh.geometry=out;g.dispose()
 return mesh
}
