import {seed,map,sheet,noiseField} from '../melee/surface.js'
import * as T from 'three'
import {clamp,mix,smooth} from '../../src/math.js'

const {sin,cos,abs,PI}=Math
// A stencil cut for the flat on each side. Draw the characters as paths so
// the stamp survives export, regardless of which fonts a browser has loaded.
function stamp(c,w,h){
 c.strokeStyle=c.fillStyle='white'
 for(const side of [-1,1]){
  c.save()
  c.translate(.575*w,(side===1?.25:.75)*h)
  c.scale(side*w/20,side*h/1.64)
  const stroke=(width,...coordinates)=>{
   c.lineWidth=width;c.beginPath()
   for(const [x,y] of coordinates)c.lineTo(x,y)
   c.stroke()
  }
  // Mooring anchor and the inventory code Л-07.
  c.beginPath();c.arc(-.555,-.064,.025,0,2*PI);c.lineWidth=.016;c.stroke()
  stroke(.018,[-.555,-.043],[-.555,.079])
  stroke(.016,[-.621,-.019],[-.489,-.019])
  stroke(.02,[-.64,.022],[-.617,.061],[-.555,.086],[-.493,.061],[-.47,.022])
  stroke(.014,[-.651,.055],[-.644,.016],[-.605,.026])
  stroke(.014,[-.501,.026],[-.465,.016],[-.46,.055])
  c.fillRect(-.362,-.079,.012,.158)
  stroke(.032,[-.213,.081],[-.181,-.068],[-.115,-.068],[-.115,.081])
  c.fillRect(-.063,-.011,.086,.029)
  stroke(.031,[.136,-.066],[.108,-.066],[.088,-.046],[.088,.046],[.108,.066],[.136,.066])
  stroke(.031,[.152,-.066],[.181,-.066],[.197,-.046],[.197,.046],[.181,.066],[.152,.066])
  stroke(.033,[.255,-.067],[.356,-.067],[.302,.083])
  for(let i=0;i<3;i++)stroke(.021,[.491+.052*i,.072],[.543+.052*i,-.072])
  c.restore()
 }
}

export function forge(fps){
 const rand=seed(2507),w=fps?2048:4096,h=fps?192:384
 const paint=sheet(w,h),finish=sheet(w,h)
 stamp(paint,w,h)
 const marks=paint.getImageData(0,0,w,h),surface=finish.createImageData(w,h)
 const rgb=marks.data,packed=surface.data
 // Correlated pits, roughness and colour. Noise wraps around the shaft,
 // with longer streaks following the ground faces of the wedge and fork.
 const noise=noiseField(rand)
 for(let y=0;y<h;y++){
  const v=(y+.5)/h
  const ridge=1-smooth(abs((v*8)%1-.5)*7.4)
  const stripe=.31*sin(4*PI*v)+.013*sin(16*PI*v)
  const brush=rand()-.5
  for(let x=0;x<w;x++){
   const k=(y*w+x)*4,s=(x+.5)/w*20-11.5
   const grit=rand()-.5
   const bloom=noise(2*x/w*20,v*4,3)-.5
   const flake=noise(x/w*167,v*16,15)-.5
   const pit=noise(x/w*782,v*64,63)-.5
   const n=.53*bloom+.62*flake+.6*pit+.27*grit
   const d=Math.min(s+8.78-.07*sin(8*PI*v),7.04-s+.074*sin(4*PI*v))
   const mask=Math.min(.59+.14*bloom-ridge*.46,d*2.35)+n
   const edge=mask<0&&d>-.38
   const polish=smooth(Math.max((-s-9.78)/1.44,(s-7.26)/.73)+.21*n)
   const speckle=8*bloom+15*flake+13*pit+24*grit
   let r,g,b,rough,metal,depth
   if(mask>.046){
    const t=s+5.52+stripe
    const band=(abs(t)<.115||abs(t-.355)<.069)
    const ivory=band||rgb[k+3]>95
    const dark=abs(s-2.36)<.12||abs(s+5.91+stripe)<.082
    const fade=clamp(.65+n)*.24
    r=ivory?231:dark?30:178+fade*118
    g=ivory?206:dark?42:25+fade*67
    b=ivory?143:dark?46:17+fade*44
    rough=105+49*n;metal=35;depth=167+18*n
   }else if(mask>0||edge&&n<-.41){
    r=76;g=43;b=27;rough=181;metal=98;depth=103
   }else{
    const shine=edge?clamp(.19+ridge*.39+n):polish
    const value=68+shine*110+n*26+brush*(15+24*shine)
    r=value-6;g=value+4;b=value+13
    rough=116-56*shine+42*n;metal=231;depth=111+22*n
   }
   const shade=speckle-24*clamp((.14-mask)*8)*clamp((.12+mask)*8)
   rgb[k]=r+shade;rgb[k+1]=g+shade;rgb[k+2]=b+shade;rgb[k+3]=255
   packed[k]=depth+12*grit;packed[k+1]=rough+22*grit;packed[k+2]=metal;packed[k+3]=255
  }
 }
 paint.putImageData(marks,0,0);finish.putImageData(surface,0,0)
 for(let i=0;i<3400;i++){
  const x=rand()*w,y=rand()*h,a=(rand()-.5)*(i%4?.32:5.8),length=(.001+.032*rand()**4)*w
  const bright=rand()<.48
  for(const ctx of [paint,finish]){
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length*cos(a),y+length*sin(a))
   ctx.lineWidth=w*(.0001+rand()**3*.00039)
   ctx.strokeStyle=ctx===paint?(bright?'#ded5b968':'#140f0b68'):'#5234df8a'
   ctx.stroke()
  }
 }
 const response=map(finish.canvas)
 return new T.MeshStandardMaterial({name:'Эмаль и воронёная сталь',map:map(paint.canvas,true),
  metalness:1,roughness:1,metalnessMap:response,roughnessMap:response,bumpMap:response,bumpScale:.0054})
}
