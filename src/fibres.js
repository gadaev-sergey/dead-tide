import * as T from 'three'
import {V,clamp,smooth} from './render.js'

// Control points are in metres in the head frame. A row is one ribbon
// (a wet lock or a single flyaway), with its own four moving particles.
// The mesh, rest shape and neighbour indices are shared by all actors.
const nodes=5,row=nodes*4
export function makeStrands(){
 const rest=[],groups=[],props=[]
 function add(path,start,leader,stiffness,phase){
  const id=groups.length
  groups.push(leader)
  let length=0
  for(let i=0;i<nodes;i++){
   const k=start+(path.length-1-start)*i/(nodes-1),lo=Math.floor(k)
   const p=path[lo].clone().lerp(path[Math.ceil(k)],k-lo)
   const last=rest.length-4
   const d=i?Math.hypot(p.x-rest[last],p.y-rest[last+1],p.z-rest[last+2]):0
   rest.push(p.x,p.y,p.z,d)
   length+=d
  }
  // Stiff short ends settle sooner than long, heavy, soaked fibres.
  props.push(clamp(7.6+1.6/Math.max(.039,length),12,48)*stiffness,phase,
   clamp(length*11,.38,1),leader<0?0:clamp(.17+.5*stiffness,.42,.9))
  return id
 }
 return {add,pack:()=>({rest:new Float32Array(rest),groups:new Int16Array(groups),props:new Float32Array(props)})}
}

const down=V(),gust=V(),point=V(),prevPoint=V(),acc=V(),inverse=new T.Matrix4()
export function resetFibres(e){
 const u=e.material.uniforms
 u.closeHair.value=0
 if(e.fibres)e.fibres.ready=false
}

function buffers(e,head){
 const count=head.groups.length
 let state=e.fibres
 if(!state||state.capacity<count){
  state?.texture.dispose()
  const capacity=T.MathUtils.ceilPowerOfTwo(count)
  const data=new Float32Array(row*capacity)
  const texture=new T.DataTexture(data,nodes,capacity,T.RGBAFormat,T.FloatType)
  state=e.fibres={capacity,data,texture,velocity:new Float32Array(data.length),
   speed:new Float32Array(data.length),previous:new T.Matrix4()}
 }
 if(!state.ready||state.head!==head){
  state.data.fill(0);state.velocity.fill(0);state.speed.fill(0)
  state.previous.copy(e.parts.head.matrixWorld)
  state.ready=true;state.head=head;state.first=true
  e.material.uniforms.fibres.value=state.texture
 }
 return state
}

// Integrate motion relative to the moving skull. Sample the acceleration
// at *each* rest point so opposite sides react differently to a head turn.
// The order is intentional: solve a clump before the hairs adhering to it.
export function stepFibres(e,dt){
 const u=e.material.uniforms,m=e.parts.head.matrixWorld,head=e.headMesh.geometry.userData.strands
 const range=point.setFromMatrixPosition(m).distanceTo(u.eye.value)
 if(!head?.groups.length||range>=4.8||dt<=0||dt>.1){
  resetFibres(e)
  return
 }
 if(dt<.0001)return
 const state=buffers(e,head),{previous,data,velocity,speed,texture}=state
 const {rest,groups,props}=head
 const steps=Math.ceil(dt*120-1e-6),h=dt/steps
 inverse.copy(m).invert()
 const inv=inverse.elements,world=m.elements
 const floor=u.hairFloor.value
 const alive=1-u.mimic.value.w,time=u.time.value
 const wind=(4.3+2*Math.sin(time*2.9)+1.2*Math.sin(time*7.3))*alive
 gust.set(wind,.56*wind*Math.sin(time*4),-wind*.37)
 down.set(0,-9.81,0)
 const lift=world[1]*world[1]+world[5]*world[5]+world[9]*world[9]
 for(let j=0;j<groups.length;j++){
  const start=j*row,leader=groups[j]*row,idx=j*4
  const omega=props[idx],phase=props[idx+1],mobility=props[idx+2]
  const flutter=Math.sin(time*(4.4+.12*omega)+phase+u.salt.value)
  const air=(1+.49*flutter)*mobility
  const friction=Math.exp(-1.04*omega*h)
  for(let k=4;k<row;k+=4){
   const a=start+k,t=k/(row-4)
   const x0=rest[a],y0=rest[a+1],z0=rest[a+2],len=rest[a+3]
   point.set(x0,y0,z0).applyMatrix4(m)
   prevPoint.set(x0,y0,z0).applyMatrix4(previous)
   point.sub(prevPoint).multiplyScalar(1/dt).clampLength(0,8)
   acc.fromArray(speed,a).sub(point).multiplyScalar(state.first?0:2/(dt+state.last))
   point.toArray(speed,a)
   acc.clampLength(0,128).multiplyScalar(.69*mobility*(1-.5*props[idx+3]))
   acc.addScaledVector(gust,air).add(down)
   const ax=acc.x,ay=acc.y,az=acc.z
   // Bend stiffness and capillary attraction both taper towards the end.
   const pull=omega*omega*(1.9-t)
   const cling=props[idx+3]*(1.095-.35*t)
   const bx=leader<0?0:data[leader+k]*cling
   const by=leader<0?0:data[leader+k+1]*cling
   const bz=leader<0?0:data[leader+k+2]*cling
   const fx=inv[0]*ax+inv[4]*ay+inv[8]*az
   const fy=inv[1]*ax+inv[5]*ay+inv[9]*az
   const fz=inv[2]*ax+inv[6]*ay+inv[10]*az
   const load=.23+.77*t
   let x=data[a],y=data[a+1],z=data[a+2]
   let vx=velocity[a],vy=velocity[a+1],vz=velocity[a+2]
   for(let sub=1;sub<=steps;sub++){
    vx=(vx+h*(fx*load+pull*(bx-x)))*friction
    vy=(vy+h*(fy*load+pull*(by-y)))*friction
    vz=(vz+h*(fz*load+pull*(bz-z)))*friction
    // Follow the preceding segment through the substep. Keep its length
    // and push the free point outside the cheek, temple or nape.
    const blend=sub/steps
    const px=rest[a-4]+data[a-4]-(1-blend)*velocity[a-4]*dt
    const py=rest[a-3]+data[a-3]-(1-blend)*velocity[a-3]*dt
    const pz=rest[a-2]+data[a-2]-(1-blend)*velocity[a-2]*dt
    let X=x0+x+h*vx,Y=y0+y+h*vy,Z=z0+z+h*vz
    for(let pass=0;pass<2;pass++){
     const dx=X-px,dy=Y-py,dz=Z-pz
     const scale=len/Math.sqrt(dx*dx+dy*dy+dz*dz+1e-14)
     X=px+scale*dx;Y=py+scale*dy;Z=pz+scale*dz
     const jaw=clamp((-Y-.017)*11),crown=clamp((Y-.079)*9.2)
     const width=.095-.021*jaw
     const depth=Z<0?.123-.036*clamp((.084-Y)*12)+.01*jaw:.121-.046*jaw
     const lateral=X/width,front=Z/depth
     const radius=lateral*lateral+front*front
     const target=1-crown*crown
     if(radius<target&&radius>.001){
      const push=Math.sqrt(target/radius)
      X*=push;Z*=push
     }
     if(floor>-90){
      const penetration=(floor-world[13]-world[1]*X-world[5]*Y-world[9]*Z)/lift
      if(penetration>0){
       X+=world[1]*penetration;Y+=world[5]*penetration;Z+=world[9]*penetration
      }
     }
    }
    vx=clamp((X-x0-x)/h,-3.4,3.4)
    vy=clamp((Y-y0-y)/h,-3.4,3.4)
    vz=clamp((Z-z0-z)/h,-3.4,3.4)
    x=X-x0;y=Y-y0;z=Z-z0
   }
   data[a]=x;data[a+1]=y;data[a+2]=z
   velocity[a]=vx;velocity[a+1]=vy;velocity[a+2]=vz
  }
 }
 state.last=dt;state.first=false
 previous.copy(m);texture.needsUpdate=true
 u.closeHair.value=smooth((4.8-range)/1.8)
}
