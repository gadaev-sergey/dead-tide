import * as T from 'three'
import {mesh,canvasTape} from '../melee/surface.js'
import {forge} from './finish.js'
import {mix,smooth,clamp} from '../../src/math.js'

const {sin,cos,PI}=Math,tau=2*PI
export const METRES=.05,GRIP=4.5

// The two working ends, shoulder and octagonal shank are one continuous
// forging. Use distance along its centreline for both the die and the paint.
function centre(s){
 if(s<-6.97){
  const r=1.16,a=Math.max(-2.93,(s+6.97)/r),rest=s+6.97-a*r
  return [-6.97+r*sin(a)+rest*cos(a),r*(cos(a)-1)-rest*sin(a),sin(a),cos(a)]
 }
 const a=clamp((s-6.64)/.85),t=.5*a
 return [s-.85*(t-sin(t))*2-(1-cos(t))*Math.max(0,s-7.49),
  -1.7*(1-cos(t))-sin(t)*Math.max(0,s-7.49),sin(t),cos(t)]
}

function forging(root,fps){
 const {pt,bridge,finish}=mesh(root,'Кованый стержень',forge(fps))
 const stations=[-11.3,-11.278,-11.24,-11.16,-11.02,-10.88,-10.72,-10.6,-10.52,-10.48,-10.46,-10.45]
 const count=fps?52:92
 for(let i=1;i<=count;i++)stations.push(mix(-10.45,-6.97,i/count))
 stations.push(-6.9,-6.77,-6.46,-6.1,-5.7,-5.2,-4,-1,1,2.4,6.6)
 for(let i=0;i<24;i++)stations.push(6.64+i*.056)
 stations.push(7.97,8.05,8.088,8.11)
 for(const side of [-1,1]){
  let prev,wall
  for(const s of stations){
   const [x,y,nx,ny]=centre(s)
   const tip=clamp((-s-10.45)/.85),blade=smooth((s-6.71)/1.46)
   const heel=smooth((-s-6.08)/2),fork=smooth((-s-8.57)/2.64)
   const crown=Math.min(11.3+s,8.11-s)
   const end=smooth(1-crown/.056)
   // Work the jaws outwards while flattening them. A rounded throat
   // leads into the two separate, slightly crowned ground faces.
   const gap=.046*Math.sqrt(tip)+.068*tip**2+.017*end*tip
   const w=.26+.055*heel+.189*fork+.216*blade-.021*end
   const h=.26+.021*heel-.129*fork-.112*tip**2-.153*blade-.073*clamp((s-7.65)/.46)**2-.013*end
   const cut=mix(.414,.887,Math.max(fork,blade))
   // Round the corners of the polygon, preserving the broad flats.
   const curve=[[cut-.057,1,.054],[cut-.017,1,.059],[cut+.012,.988,.065],
    [cut+.049,.951,.072],[.951,cut+.049,.178],[.988,cut+.012,.185],[1,cut-.017,.191],
    [1,cut-.057,.196],[1,0,.25]]
   const face=[]
   for(const sign of [1,-1]){
    const corner=smooth(tip*18)
    const row=[]
    function point(z,thick,v){
     const n=sign*h*thick
     row.push(pt(x+n*nx,y+n*ny,z*side,(s+11.5)/20,side*(sign>0?v:.5-v)))
    }
    point(gap,1-.34*corner,0)
    point(gap+.017,1-.035*corner,.007)
    for(const [u,t,v] of curve){
     if(t===0&&sign<0){row.push(face[0].at(-1));continue}
     const z=mix(gap,w,u)
     point(z,t*(1-.055*u*u*fork),v)
    }
    face.push(row)
   }
   const ring=[...face[0],...face[1].slice(0,-1).reverse()]
   if(prev)bridge(prev,ring,side<0)
   if(!prev||s===8.11)bridge(face[0],face[1],(side<0)!==!prev)
   if(s<=-10.45){
    const inner=[ring.at(-1),ring[0]]
    if(wall)bridge(wall,inner,side<0)
    wall=inner
   }
   prev=ring
  }
 }
 finish()
}

// A continuous lap joint climbs the handle. The first and last turns tuck
// below ferrules, so the ends of the tape aren't left floating on the shaft.
function grip(root,fps){
 const rubber=0x1e282d,braid=0x364146,thread=0xc58a4c
 const tape=mesh(root,'Обмотка рукояти',canvasTape())
 const pitch=.314,turns=12,steps=turns*(fps?36:72)
 const profile=[[-.032,.319,rubber,.34],[.005,.35,rubber,.55],[.051,.367,braid,.8],
  [.19,.374,braid,1],[.64,.373,braid,.91],[.78,.372,braid,.86],[.805,.374,thread,.78],
  [.834,.374,thread,.83],[.852,.37,rubber,.87],[.895,.374,braid,1],[.958,.368,rubber,1],
  [.997,.352,rubber,.56],[1.025,.336,rubber,.3]]
 let last
 for(let i=0;i<=steps;i++){
  const t=i/steps*turns,a=t*tau
  const row=profile.map(([u,r,c,light])=>{
   const x=2.66+pitch*(t+u)
   const rise=smooth((x-2.85)/.32)*smooth((6.49-x)/.32)
   r=mix(.244,r,rise)*(1+.007*sin(a*4+.41*t)+.0023*cos(18*a))
   return tape.pt(x,r*cos(a),r*sin(a),u*.52,t*4,c,light)
  })
  if(last)tape.bridge(last,row,true)
  last=row
 }
 tape.finish()
 const ferrule=mesh(root,'Обоймы рукояти',new T.MeshStandardMaterial({
  name:'Сталь и латунь',vertexColors:true,metalness:.8,roughness:.36}))
 const steel=0x475159,black=0x20272d,brass=0xe6a24e
 const rings=[[0,.259,black],[0,.31,black],[.017,.328,steel],[.045,.339,steel],
  [.06,.342,brass],[.091,.342,brass],[.097,.337,black],[.122,.336,black],
  [.136,.36,steel],[.157,.371,steel],[.171,.377,black],[.235,.377,black],
  [.255,.374,steel],[.262,.372,brass],[.28,.372,brass],[.286,.37,steel],[.31,.362,black],[.325,.317,black]]
 for(const side of [-1,1]){
  let prev
  for(const [d,r,c] of rings){
   const row=[]
   for(let j=0;j<=96;j++){
    const a=tau*j/96
    const radius=r+(d>=.171&&d<=.235?(j%2)*.009:0)
    row.push(ferrule.pt((side>0?2.736:6.62)+side*d,radius*cos(a),radius*sin(a),d,j/96,c))
   }
   if(prev)ferrule.bridge(prev,row,side<0)
   prev=row
  }
 }
 ferrule.finish()
}

export function crowbar({fps=false}={}){
 const root=new T.Group()
 root.name='Палубный лом Л-07'
 forging(root,fps)
 grip(root,fps)
 return {root}
}
