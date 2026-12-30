import {edges,columns,runup,upcoming} from './swell.js'
import {clamp,smooth} from './math.js'

// Invert the advancing part of the same quadratic used for the foam.
// Sample each station separately: two neighbours may be on different waves.
// The wispy, noisy fringe of the shader carries no impulse.
export function waveAt(samples,actor,time){
 const {x,z}=actor
 if(time<.01)return null
 let hit=null
 for(let row=0;row<edges.length;row++){
  const [ox,oz,tx,tz,nx,nz,span]=edges[row]
  const inland=(x-ox)*nx+(z-oz)*nz
  if(inland<0||inland>6.1)continue
  const along=(x-ox)*tx+(z-oz)*tz
  if(along<0||along>span)continue
  const cell=Math.min(span-1,Math.floor(along)),blend=along-cell
  let weight=0,pressure=0,arrival=0
  for(let i=0;i<2;i++){
   const j=4*(columns*row+cell+i)
   if(inland>samples[j+2])continue
   let start=samples[j],k=samples[j+1],rise=samples[j+3]
   if(!actor.dna&&inland<3.6&&time-start>2){
    const next=upcoming(ox+tx*(cell+i)-nx*.42,oz+tz*(cell+i)-nz*.42,time,start)
    if(next){start=next.at;k=next.power;rise=next.rise}
   }
   if(start<0||time-start>2.42||k<.32)continue
   const reach=Math.min(samples[j+2]+runup.margin,runup.base+runup.range*k*k)
   if(inland>=reach)continue
   const speed=Math.sqrt(1-inland/reach)
   const when=start+runup.lag+(1+runup.duration*k)*(1-speed)
   const eta=when-time
   if(eta<-.19||eta>.75)continue
   const w=i?blend:1-blend
   weight+=w
   arrival+=eta*w
   pressure+=w*k*(.19+.81*speed)*(.84+.16*clamp(rise/8))
  }
  if(weight<.42||pressure<.24)continue
  const eta=arrival/weight
  // At a corner, take the strongest arriving crest, never sum duplicate jets.
  if(!hit||(eta<=0&&hit.eta>0)||((eta<=0)===(hit.eta<=0)&&pressure>hit.force))
   hit={nx,nz,eta,force:pressure}
 }
 return hit
}

// High pressure sweeps the feet out. A weaker front causes a short slip.
// The lockout follows the actor as it slides across adjacent probe cells.
export function strike(actor,front,time){
 if(!front||front.eta>0||actor.down||time<actor.dryAt)return null
 actor.dryAt=time+2.42
 const player=!actor.dna
 const mass=player?1:actor.dna.size**2
 const force=front.force/mass*(1-smooth((actor.y-.06)/.5))
 if(force<.23)return null
 const {nx,nz}=front
 const down=force>.585
 const speed=down?3.7+4.25*force:force*5.7
 const flow={vx:speed*nx,vz:speed*nz,nx,nz,force,age:0,down,yaw:actor.yaw,
  duration:down?(player?1.44+.38*force:2.08+.31*mass+.18*force):.53,
  damage:player?Math.round(30*force*force):force>.9?2:force>.43?1:0}
 actor.flow=flow
 actor.down=down
 return flow
}
export function braceWeapon(body,pose){
 if(!pose)return
 body.position.x+=pose.armX;body.position.y+=pose.armY
 body.rotation.x+=pose.armPitch;body.rotation.y+=pose.armYaw;body.rotation.z+=pose.armRoll
}

// Integrate a short projected slide with exponential drag. If a normal
// component is blocked, the remaining tangent continues along the wall.
export function slide(actor,nav,dt){
 const f=actor.flow
 if(!f)return
 const drag=f.down?2.16:4.7
 const step=(1-Math.exp(-drag*dt))/drag
 const dx=f.vx*step,dz=f.vz*step
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.064))
 for(let i=0;i<n;i++){
  const {x,z}=actor
  nav.move(actor,dx/n,dz/n,actor.dna?.32:.38,true)
  if(Math.abs(actor.x-x-dx/n)>.0001)f.vx=0
  if(Math.abs(actor.z-z-dz/n)>.0001)f.vz=0
 }
 const damping=Math.exp(-drag*dt)
 f.vx*=damping;f.vz*=damping
 f.age+=dt
 if(f.age>=f.duration){
  actor.down=false;actor.flow=null
 }
}

// Camera and arms have separate timing. The shoulder catches the deck
// before the head settles. During recovery the weapon lags the torso.
export function fallView(p,shake){
 const f=p.flow
 if(!f)return null
 const t=f.age/f.duration
 const lean=f.nx*Math.cos(f.yaw)-f.nz*Math.sin(f.yaw)
 const facing=-f.nx*Math.sin(f.yaw)-f.nz*Math.cos(f.yaw)
 const side=lean*.76+(lean>=0?.24:-.24)
 const pulse=(a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)))
 const kick=pulse(0,.1,.115,.29)*f.force
 const drop=f.down?pulse(.04,.285,.44,.933):0
 const impact=f.down?pulse(.22,.283,.285,.36):0
 const brace=f.down?pulse(.35,.56,.62,.86):0
 const settle=f.down?pulse(.81,.928,.93,1):0
 const twist=f.down?pulse(.025,.27,.39,.7):0
 const tilt=f.down?pulse(.068,.27,.62,.98):0
 return {
  height:1.67-1.28*drop-.104*impact-.064*kick+.126*brace+.028*settle,
  pitch:shake*(-.104*kick-.235*facing*twist-.133*impact-.25*brace+.043*settle),
  roll:shake*side*(.54*twist+.162*impact-.065*brace+.073*kick),
  armX:-.065*lean*kick+.03*tilt,armY:.047*kick-.057*tilt-.04*brace-.054*impact,
  armPitch:.32*kick-.19*tilt+.17*twist-.09*impact,
  armRoll:side*.41*twist-.74*tilt+.13*settle,armYaw:.39*tilt+.14*lean*kick
 }
}
