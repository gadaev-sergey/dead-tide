import {Matrix4,Quaternion,Euler} from 'three'
import {V,smooth,mix,clamp} from './render.js'

// A look at the glove can be cancelled by any combat action. Never defer
// a shot or magazine change on account of a cosmetic animation.
export function inspection(p,input,dt,firing){
 const busy=firing||p.wind||p.cool>0||p.reload||p.feedTime||p.down||p.switching||p.ads>.1||input.aim||p.run>.08
 if(input.inspect&&!busy&&!p.inspect){
  p.inspect=.001;p.releaseHand=1
 }
 input.inspect=false
 if(!p.inspect)return
 if(busy||p.releaseHand<1)p.releaseHand=Math.max(0,p.releaseHand-dt*9)
 p.inspect+=dt
 if(!p.releaseHand||p.inspect>=2.62)p.inspect=0
}

// Express each digit in its own metacarpal frame, using the same joint
// lengths and spread for a rifle, a pistol or the revolver.
export function flexion(pose,back){
 const {digits,size}=pose
 const across=V(...digits[0][0]).sub(V(...digits[3][0])).normalize()
 const forward=V().crossVectors(back,across).normalize()
 const toRow=V(...digits[0][0]).lerp(V(...digits[3][0]),.5).sub(V(...pose.wrist))
 const skew=toRow.dot(across),length=toRow.dot(forward)
 const basis=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(across,forward,back)).invert()
 const thumb=back.clone().addScaledVector(across,.68).normalize()
 const lengths=[[49,31,26],[54,34,27],[51,32,25],[40,24,22]]
 function shape(flex){
  const paths=lengths.map((bones,i)=>{
   const start=digits[i][0],path=[start],pos=V(...start)
   const spread=[.178,.033,-.079,-.219][i]*(1-flex)
   // The smaller fingers fold first, and rest a little closer to the palm.
   const q=clamp(flex+(i-1)*.067*4*flex*(1-flex),0,1)
   let a=0
   for(let j=0;j<3;j++){
    const length=bones[j]*size
    a+=mix([-.055+.054*i,.12,.08][j],[1.14+.069*i,1.58,.85][j],q)
    pos.addScaledVector(forward,Math.cos(a)*length*Math.cos(spread))
     .addScaledVector(across,Math.cos(a)*length*Math.sin(spread)).addScaledVector(back,-Math.sin(a)*length)
    path.push(pos.toArray())
   }
   return path
  })
  const start=V(...pose.wrist)
  const pt=(x,y,z)=>start.clone().addScaledVector(across,x*size+clamp(y/93)*skew)
   .addScaledVector(forward,y*length/93).addScaledVector(back,z*size).toArray()
  paths.push([pt(24,22,0),pt(59-6*flex,42,-8-9*flex),pt(87-25*flex,65,-10-35*flex),pt(108-77*flex,96,-22-53*flex)])
  return {paths,thumb}
 }
 const q=new Quaternion(),rotation=new Quaternion(),angles=new Euler(),target=V(),wrist=V()
 function animate(hand,p,pivot,weights,base){
  const t=p.inspect||0
  if(!t){
   hand.position.setScalar(0);hand.quaternion.identity()
   weights.fill(0,base)
   return
  }
  const f=smooth(t/.48)*(1-smooth((t-2.14)/.48))*p.releaseHand
  const turn=smooth((t-.52)/.67)*(1-smooth((t-1.6)/.62))
  const close=smooth((t-.92)/.44)*(1-smooth((t-1.57)/.44))
  const flex=clamp(close+.55*(1-f))
  for(let i=0;i<base;i++)weights[i]*=1-f
  weights[base]=f*Math.max(0,1-2*flex)
  weights[base+1]=f*(1-Math.abs(2*flex-1))
  weights[base+2]=f*Math.max(0,2*flex-1)
  const par=hand.parent
  par.getWorldQuaternion(rotation).invert()
  q.setFromEuler(angles.set(-.16+.11*turn,-.38+1.12*turn,-.12-.29*turn+.078*Math.sin(t*5),'ZXY'))
  q.multiply(basis).premultiply(rotation)
  hand.quaternion.identity().slerp(q,f)
  const scale=pose.size
  target.set(-.124+.013*turn,-.104+.016*Math.sin(t*4),-.387*scale-.024*turn)
  par.localToWorld(wrist.copy(pivot)).lerp(target,f)
  wrist.x-=.068*Math.sin(Math.PI*f)
  wrist.y-=.034*Math.sin(Math.PI*f)
  par.worldToLocal(wrist)
  hand.position.copy(wrist).sub(target.copy(pivot).applyQuaternion(hand.quaternion))
 }
 return {shapes:[shape(0),shape(.5),shape(1)],animate}
}
