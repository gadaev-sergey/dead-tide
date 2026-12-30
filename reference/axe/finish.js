import * as T from 'three'
import {seed,map,sheet,noiseField} from '../melee/surface.js'
import {mix,smooth,clamp} from '../../src/math.js'

const {sin,cos,abs,PI}=Math

// Cut the inventory stencil into the same mask on both cheeks. Its baseline
// follows the cutting edge. The breaks hold the counter of the zero in place.
function stencil(ctx,w,h){
 ctx.translate(w*.5,h*(3+1.84)/6.7)
 ctx.scale(w/2.42,h/6.7)
 ctx.strokeStyle=ctx.fillStyle='#fff'
 function line(d,...points){
  ctx.lineWidth=d;ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(x,y)
  ctx.stroke()
 }
 line(.066,[-.573,-.16],[-.293,-.16])
 line(.074,[-.433,-.16],[-.433,.197])
 line(.059,[-.251,.009],[-.103,.009])
 for(const s of [-1,1]){
  line(.066,[.094+.019*s,-.158],[.094+.06*s,-.158],[.094+.102*s,-.113],
   [.094+.102*s,.115],[.094+.06*s,.16],[.094+.019*s,.16])
  for(let i=0;i<2;i++){
   const x=s*(.729+.112*i)
   line(.056,[x-.043,-.114],[x+.043,.117])
  }
 }
 line(.066,[.298,-.121],[.298,-.159],[.513,-.159],[.513,-.098],[.391,.182])
}

export function enamel(fps){
 const w=fps?512:1024,h=w*2
 const paint=sheet(w,h),finish=sheet(w,h)
 stencil(paint,w,h)
 paint.resetTransform()
 const ink=paint.getImageData(0,0,w,h),surface=finish.createImageData(w,h)
 const rgb=ink.data,packed=surface.data
 const rand=seed(778),noise=noiseField(rand)
 for(let j=0;j<h;j++){
  const v=(j+.5)/h,y=3-v*6.7
  const brush=rand()-.5
  for(let i=0;i<w;i++){
   const u=(i+.5)/w,k=4*(i+w*j)
   const grit=rand()-.5
   const stain=noise(u*10,v*26,255)-.5
   const scar=noise(u*52,v*145,255)-.5
   const pit=noise(u*239,v*518,255)-.5
   const n=.47*stain+.56*scar+.6*pit+.27*grit
   const rim=abs(u-.5)*2
   const edge=smooth((rim-.856)*7.5)
   const end=Math.min(y+2.69,1.98-y+.098*sin(PI*u))
   const mask=Math.min(.59-edge*.71-.08*rim-.31*smooth((rim-.92)*12.5),end*2.83)+n
   const scratch=11*scar+11*pit+16*grit
   let r,g,b,rough,metal,depth
   if(mask>.045){
    const white=rgb[k+3]>90&&n>-.41
    const shading=1-.12*rim+.12*stain-.19*smooth((y-.7)*2)
    r=white?245:(206+22*n)*shading
    g=white?219:28+14*n+10*stain
    b=white?163:17+9*n+9*stain
    rough=91+55*n+27*stain;metal=28;depth=161+18*n
   }else if(mask>0||end>-.16&&n<-.46){
    r=82;g=44;b=21;rough=181;metal=94;depth=86
   }else{
    // Temper band, coarse first grind, then a narrow polished secondary bevel.
    const bevel=smooth((-y-2.927+n*.019)*39)
    const hone=smooth((-y-3.45+n*.01)*76)
    const pick=smooth((y-2.17+.12*rim)*13)
    const steel=Math.max(bevel*.82+hone*.18,pick*.47,end>-.16?.26+.22*edge:0)
    const streak=noise(u*475,v*4,7)-.5
    const shade=70+steel*132+14*n+(15+14*steel)*brush+streak*31*steel+edge*11
    r=shade-9;g=shade+1;b=shade+9
    metal=213+22*steel;rough=121-55*steel+38*n+brush*24;depth=111+11*n+8*brush
   }
   rgb[k]=r+scratch;rgb[k+1]=g+scratch;rgb[k+2]=b+scratch;rgb[k+3]=255
   packed[k]=depth;packed[k+1]=rough;packed[k+2]=metal;packed[k+3]=255
  }
 }
 paint.putImageData(ink,0,0);finish.putImageData(surface,0,0)
 for(let i=0;i<2250;i++){
  const x=rand()*w,y=rand()*h,a=(rand()-.5)*5.8,len=w*(.002+.076*rand()**5)
  const l=w*(.00023+.0008*rand()**3)
  for(const ctx of [paint,finish]){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len*cos(a),y+len*sin(a))
   ctx.lineWidth=l
   ctx.strokeStyle=ctx===paint?(rand()<.49?'#efd7b55c':'#270e0a7f'):'#583ae7b5'
   ctx.stroke()
  }
 }
 const response=map(finish.canvas)
 return new T.MeshStandardMaterial({name:'Красная эмаль и закалённая сталь',map:map(paint.canvas,true),
  metalness:1,roughness:1,metalnessMap:response,roughnessMap:response,bumpMap:response,bumpScale:.0054})
}

export function hickory(fps){
 const w=fps?1024:2048,h=w/4,ctx=sheet(w,h),wood=ctx.createImageData(w,h)
 const rand=seed(812),noise=noiseField(rand)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/w,v=j/h,k=4*(i+j*w)
  const waviness=.016*noise(u*8,v*4,3)+.007*noise(u*20,v*8,7)+.012*sin(u*16+v*PI*2)
  const t=v+.047+waviness
  const figure=noise(u*5,t*32,31)
  const grain=noise(u*17,t*128,127)
  const pores=noise(u*90,t*256,255)
  const ring=.5+.5*sin(2*PI*(t*29+figure*.75))
  const value=clamp(.24*grain+.36*figure+.26*pores+.21*ring-.13*ring**9*(1-grain)+(rand()-.5)*.11)
  const patina=.74+.26*smooth((u-.24)*8)+.035*sin(u*52)
  wood.data[k]=mix(104,238,value)*patina
  wood.data[k+1]=mix(38,150,value)*patina
  wood.data[k+2]=mix(14,72,value)*patina
  wood.data[k+3]=255
 }
 ctx.putImageData(wood,0,0)
 const stain=map(ctx.canvas,true)
 return new T.MeshStandardMaterial({name:'Промасленное дерево',map:stain,roughness:.43,
  metalness:.02,bumpMap:stain,bumpScale:.003})
}
