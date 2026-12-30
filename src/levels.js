import {clamp,shadow} from './render.js'

const iron=0x35414a,edge=0x1d272d,gold=0xf5a220,steel=0x7f9193,rust=0xa04724
export function levels(scene,b,obstacles,beacon,label){
 const steps=[]
 function landing(x,z,w,d,h,colour,name){
  obstacles.push({x,z,w:w/2,d:d/2,h,walk:true})
  shadow(scene,x,z,w+2.35,d+2.45)
  b.box(colour,x,h/2,z,w-.08,h-.09,d-.08)
  for(const s of [-1,1]){
   const side=x+s*w/2,end=z+s*d/2
   for(let j=.1;j<d;j+=.32)b.box(colour,side,h*.5,z-d/2+j,.105,h-.31,.096)
   for(let j=.1;j<w;j+=.32)b.box(colour,x-w/2+j,h*.5,end,.1,h-.31,.112)
   for(const y of [.13,h-.22]){
    b.box(edge,side,y,z,.17,.22,d)
    b.box(edge,x,y,end,w,.22,.17)
   }
   for(const q of [-1,1]){
    b.box(iron,side,h/2,z+q*(d/2-.055),.24,h,.23)
    b.box(gold,side,h-.52,z+q*(d/2-.055),.256,.46,.24)
    beacon(side,h+.26,z+q*(d/2-.055))
   }
  }
  b.box(iron,x,h-.072,z,w+.14,.14,d+.14)
  for(let i=-w/2+.12;i<w/2;i+=.14)b.box(0x485962,x+i,h+.006,z,.075,.013,d-.052)
  for(const s of [-1,1]){
   b.box(gold,x+s*(w/2-.07),h+.019,z,.093,.017,d)
   b.box(gold,x,h+.019,z+s*(d/2-.066),w,.017,.089)
  }
  // The stairs to C meet the middle of this wall. Keep its stencil
  // beside the stairs, under the lamp on the south end of the landing.
  if(x===21)label(name,x-w/2-.08,3.37,-.73,3.54,1.04,-Math.PI/2)
  else label(name,x-w/2-.08,h*.57,z,d*.67,1.14,-Math.PI/2)
  label(name,x+w/2+.08,h*.57,z,d*.67,1.14,Math.PI/2)
 }
 // Each stair flight has a continuous collision ramp and individual bullet stops.
 function stairs(x,z,dx,dz,w,h,base=0){
  const length=Math.hypot(dx,dz),ax=dx/length,az=dz/length
  const n=Math.ceil(h/.173),run=length/n,rise=h/n
  const coord=(d,y,lateral)=>[x+ax*d-az*lateral,y,z+az*d+ax*lateral]
  function plank(c,d,y,offset,along,high,across){
   b.box(c,...coord(d,y,offset),ax?along:across,high,ax?across:along)
  }
  obstacles.push({x:x+dx/2,z:z+dz/2,w:(ax?length:w)/2,d:(ax?w:length)/2,h:h+base,walk:true,
   tread(u,v,plant){
    const along=(u-x)*ax+(v-z)*az
    const step=clamp(Math.floor(along/run),0,n-1)
    if(plant){
     const shift=run*(step+.5)-along
     plant.x+=ax*shift;plant.z+=az*shift
    }
    return base+rise*(step+1)
   },
   slope:(u,v)=>base+clamp(((u-x)*ax+(v-z)*az)/length)*h})
  for(let i=0;i<n;i++){
   const height=base+rise*(i+1),mid=(i+.5)*run
   const [cx,,cz]=coord(mid,0,0)
   steps.push({x:cx,z:cz,w:(ax?run:w)/2,d:(ax?w:run)/2,h:height})
   plank(iron,mid,height/2,0,run+.003,height,w)
   plank(steel,mid,height-.016,0,run+.01,.035,w+.03)
   plank(gold,i*run+.01,height-.023,0,.044,.055,w+.04)
   for(let k=1;k<=3;k++)plank(edge,i*run+.07*k,height+.003,0,.018,.009,w-.06)
   if(i%3===0)plank(-0xffae56,i*run-.008,height-.098,0,.015,.022,w*.67)
  }
  for(const s of [-1,1]){
   const lateral=s*(w/2+.018)
   for(let j=0;j<=4;j++){
    const t=j/4
    b.beam(gold,coord(length*t,base+h*t,lateral),coord(length*t,base+h*t+.91,lateral),.032)
   }
   for(let dy of [.039,.48,.92])b.beam(dy<.1?edge:gold,coord(0,base+dy,lateral),coord(length,base+h+dy,lateral),dy<.1?.071:.038)
  }
  shadow(scene,x+dx/2,z+dz/2,(ax?length:w)+1,(ax?w:length)+1)
 }
 function rail(x1,z1,x2,z2,h){
  obstacles.push({x:(x1+x2)/2,z:(z1+z2)/2,w:Math.abs(x1-x2)/2+.026,d:Math.abs(z1-z2)/2+.026,h:h+.97,rail:true})
  const n=Math.ceil(Math.hypot(x1-x2,z1-z2)/1.44)
  for(let i=0;i<=n;i++)b.cyl(gold,x1+(x2-x1)*i/n,h+.48,z1+(z2-z1)*i/n,.036,.96)
  for(let y of [.1,.51,.97])b.beam(y===.51?rust:gold,[x1,h+y,z1],[x2,h+y,z2],.039)
 }
 landing(8,-3.7,4,8,2.88,0x972d19,'A  /  01')
 stairs(8,5.55,0,-5.25,2.3,2.88)
 stairs(8,-12.95,0,5.25,2.3,2.88)
 rail(9.92,-7.7,9.92,-3.9,2.88)
 rail(9.92,-1.4,9.92,.3,2.88)
 rail(6.06,-7.7,6.06,-4.41,2.88)
 rail(6.06,-1.62,6.06,.3,2.88)
 landing(-8.8,6.15,6.2,3.3,2.15,0x26546a,'B  /  02')
 stairs(-1.6,6.15,-4.1,0,2.05,2.15)
 stairs(-9.45,11.9,0,-4.1,2.16,2.15)
 rail(-11.82,4.52,-11.82,4.9,2.15)
 rail(-11.82,7.4,-11.82,7.77,2.15)
 rail(-11.82,4.52,-8.13,4.52,2.15)
 rail(-8.16,7.75,-5.75,7.75,2.15)
 // The control deck connects the intermediate catwalk to the isolation ward.
 landing(21,-3.2,10,9.6,5.7,0x345059,'C  /  03')
 stairs(10,-2.65,6,0,2.38,2.82,2.88)
 stairs(23.6,12.25,0,-10.65,2.52,5.7)
 rail(16.05,-8,16.05,-3.9,5.7);rail(16.05,-1.4,16.05,1.52,5.7)
 rail(16,-7.95,26,-7.95,5.7);rail(25.95,-8,25.95,1.58,5.7)
 rail(16,1.52,22.28,1.52,5.7);rail(24.93,1.52,26,1.52,5.7)
 b.box(iron,21.5,-.51,3,9.1,.95,22)
 for(const x of [18.3,25.1])for(const z of [-6.9,12.8]){
  b.cyl(iron,x,-4,z,.78,7.53)
  b.cyl(gold,x,-1.28,z,.82,.39)
  for(const s of [-1,1])b.beam(rust,[x,-3.3,z],[x+s*1.6,-.55,z],.19)
 }
 function obstacle(x,z,w,d,base,h){
  obstacles.push({x,z,w:w*.5,d:d*.5,base,h:h+base})
 }
 function wall(c,x,z,w,d,base,h){
  obstacle(x,z,w,d,base,h)
  b.box(c,x,base+h/2,z,w,h,d)
 }
 // Radio room with swept radar displays and field of view over the main deck.
 const roof=9.38
 b.box(iron,21.6,roof,-3.18,8.9,.27,9.3)
 b.box(edge,21.6,roof+.21,-3.18,8.98,.16,9.38)
 for(const x of [17.36,25.58]){
  for(const z of [-7.55,-4.47,-.79,1.12]){
   wall(iron,x,z,.26,.26,5.7,3.65)
   b.box(gold,x,6.11,z,.28,.66,.28)
   b.beam(steel,[x,8.38,z],[x+(x<21?.81:-.81),9.24,z],.068)
  }
  b.box(edge,x,8.89,-3.18,.16,.68,8.83)
  b.box(-0x92e4ee,x,8.52,-3.18,.17,.061,8.7)
  for(const z of [-7.45,1.08])beacon(x,9.85,z,true)
 }
 label('C   /   CONTROL',17.249,8.89,-2.66,3.24,.62,-Math.PI/2,'#d7faff')
 label('C  →',7.87,5.19,-4.47,2.28,.6,0,'#ffb457','#152c36')
 for(const x of [6.13,9.87])b.cyl(iron,x,4.15,-4.53,.034,2.56)
 b.box(iron,8,5.41,-4.53,3.8,.083,.086)
 for(let j=0;j<4;j++){
  const x=18.41+1.98*j
  b.box(steel,x,9.22,-3.18,.23,.15,9.11)
  b.box(-0x8dd7ec,x,9.125,-3.18,.12,.04,2.53)
  b.cyl(iron,25.6,7.62,-6.56+2*j,.051,3.2)
 }
 for(let z of [-7.5,1.09]){
  const w=z<0?8.21:4.71,x=z<0?21.47:19.72
  wall(0x677778,x,z,w,.16,5.7,1.23)
  b.box(edge,x,8.75,z,w,.86,.21)
  b.box(gold,x,6.91,z,w,.093,.231)
  for(let i=1;i<w;i+=1.3)b.box(steel,x-w*.5+i,7.62,z,.073,1.48,.168)
 }
 // Bank of powered consoles and a freestanding navigation table.
 function consoleDesk(x,z,w){
  wall(0x354347,x,z,w,1.01,5.7,1.05)
  b.box(edge,x,6.79,z,w+.09,.15,1.17)
  for(let i=-1;i<=1;i++){
   const mx=x+i*w*.33
   b.box(iron,mx,7.18,z-.27,.93,.712,.15,-.21)
   b.box(-0x123137,mx,7.18,z-.183,.827,.577,.025,-.21)
   for(let j=0;j<8;j++){
    const dy=.19-j*.054
    b.box(j%5?-0x5abac3:-0xef5127,mx-.08,7.18+dy,z-.141-dy*.21,.19+.42*Math.abs(Math.sin(i+j*3)),.018,.012,-.21)
    b.box(j%4?steel:-0x71dcdb,mx-.35+j*.094,6.879,z+.27,.061,.055,.07)
    b.cyl(j%4?edge:-0xff2e0c,mx-.35+j*.094,6.89,z+.05,.028,.095)
   }
  }
 }
 consoleDesk(21.33,-6.61,4.27)
 consoleDesk(22.13,-2.51,3.11)
 label('RADIO  07',21.33,8.73,-7.37,3.1,.58)
 wall(0x24343f,25.04,-5.31,.84,3.14,5.7,2.5)
 for(let j=0;j<11;j++){
  b.box(steel,24.592,5.94+j*.19,-5.3,.061,.147,2.93)
  b.box(edge,24.552,5.94+j*.19,-5.3,.017,.103,2.77)
  for(let k=0;k<8;k++)b.box(k%3?-0x46b296:-0xff5414,24.533,5.95+j*.19,-4.21-k*.33,.017,.04,.055)
 }
 for(const x of [19.9,23.41]){
  b.cyl(iron,x,11.63,-6.1,.095,4.21)
  for(let j=0;j<5;j++)b.box(steel,x,11.21+j*.54,-6.1,2.48-.32*j,.063,.071)
  beacon(x,13.86,-6.1,true)
 }
 // Lower deck. Two exits lead from the emergency isolation ward to open air.
 const top=3.78
 b.box(iron,19.65,top,6.67,5.45,.21,9.98)
 for(const z of [1.84,11.46]){
  b.box(edge,19.65,3.51,z,5.41,.63,.24)
  label('QUARANTINE',19.66,3.5,z+.141,4.35,.61,0,'#ffdc97','#762914')
 }
 for(const x of [17.13,22]){
  b.box(edge,x,3.42,6.67,.24,.68,9.83)
  b.box(-0xe9451b,x,3.09,6.67,.26,.048,9.7)
  for(const z of [2.05,6.1,11.3])wall(iron,x,z,.24,.29,0,3.71)
 }
 label('ISOLATION   +',16.99,3.45,8.24,3.61,.62,-Math.PI/2,'#ffdd9c')
 wall(0x5e7779,21.99,6.51,.17,9.13,0,3.49)
 wall(0x446366,17.13,3.99,.18,4,0,3.49)
 for(const x of [17.13,21.99]){
  const z=x<19?4:6.51,d=x<19?4:9.11
  b.box(0x8f2f25,x,1.52,z,.201,.48,d)
  for(let s of [-1,1])b.box(steel,x,1.52+s*.29,z,.217,.037,d)
  for(let j=0;j<5;j++)b.box(iron,x,.23+j*.058,z,.218,.025,d)
 }
 for(const z of [3.62,7.28,10.36]){
  b.box(edge,19.66,3.58,z,4.97,.23,.28)
  b.box(z===7.28?-0xf44822:-0x9fe0dd,19.66,3.441,z,2.12,.071,.18)
 }
 // Wheeled stretchers, discarded oxygen bottles and medical cabinets.
 for(const z of [3.47,6.64]){
  const x=20.96
  obstacle(x,z,1.23,2.22,0,1.04)
  b.box(iron,x,.68,z,1.09,.12,2.13)
  b.box(0x9ba69b,x,.813,z,1.025,.173,2.03,0,0,0,.063)
  b.box(0xaaa593,x,.986,z-.689,.71,.18,.47,.12,0,0,.066)
  for(let s of [-1,1])for(let q of [-1,1]){
   b.cyl(iron,x+.512*s,.55,z+q*.919,.041,.88)
   b.cyl(edge,x+.512*s,.126,z+q*.919,.116,.067,0,Math.PI*.5)
   b.box(steel,x,.969,z+q*.919,1.048,.053,.064)
  }
  for(let j=0;j<10;j++)b.ball(0x551b14,x+Math.sin(j)*.235,.908,z+Math.sin(j*8)*.312,.102,.008,.18+j*.01)
  b.cyl(steel,x-.65,1.16,z-.65,.023,2.21)
  b.box(steel,x-.65,2.24,z-.65,.41,.026,.03)
  b.box(0x81201c,x-.78,1.97,z-.65,.187,.3,.103,0,0,0,.03)
 }
 wall(0x385159,17.71,3.72,.92,3.44,0,2.55)
 for(let j=0;j<4;j++){
  b.box(steel,18.212,1.29,2.5+j*.815,.095,2.35,.774)
  for(let k=0;k<4;k++)b.box(edge,18.27,2.03+k*.069,2.5+j*.815,.043,.033,.52)
  b.box(edge,18.29,1.19,2.75+j*.815,.064,.28,.052)
 }
 for(const z of [8.44,8.94,9.47]){
  b.cyl(0x366257,21.45,.73,z,.21,1.39)
  b.cyl(0xc8bd98,21.45,1.22,z,.215,.183)
  b.cyl(iron,21.45,1.51,z,.077,.226)
 }
 obstacle(21.45,8.94,.5,1.48,0,1.61)
 for(let j=0;j<29;j++)b.ball(j%3?0x4c1712:0x682115,19.67+.46*Math.cos(j*2.7),.009,3.21+j*.216,.05+.1*Math.sin(j)**2,.007,.21)
 label('07',19.37,1.85,1.71,3.31,2.21)
 beacon(19.45,3.83,11.59,true)
 // Braced cable rack above the rear of the rig.
 for(const x of [-14.45,12.6]){
  // Cantilever the rack over the stern route, clear of the shoulder camera.
  const z=14.25
  obstacle(x,z,.34,.34,0,5.7)
  b.box(iron,x,2.85,z,.31,5.7,.31)
  b.box(gold,x,.54,z,.34,1.08,.34)
  b.box(iron,x,5.63,15.28,.29,.26,2.41)
  b.beam(iron,[x,3.8,z],[x,5.56,16.3],.125)
  for(const s of [-1,1])b.beam(iron,[x,4,z],[x+s*1.89,5.56,14.9],.085)
  beacon(x,7.31,15.64,true)
 }
 for(const z of [14.9,16.3]){
  for(const h of [5.65,6.97])b.box(iron,-.925,h,z,27.34,.16,.18)
  for(let j=0;j<20;j++)b.beam(steel,[-14.45+1.35*j,j%2?5.67:6.96,z],[-14.45+1.35*(j+1),j%2?6.96:5.67,z],.059)
 }
 for(let j=0;j<3;j++){
  const z=15.15+.45*j
  b.beam(j===1?rust:iron,[-14.42,6.13,z],[12.68,6.13,z],.193)
  for(let x=-13;x<13;x+=2.6)b.beam(steel,[x,6.13,z],[x+.09,6.13,z],.231)
 }
 for(let i=0;i<4;i++)b.curve(edge,[[-14.25,5.5,15.3],[-8,4.85-i*.25,15.38+i*.26],[.18,5.61,15.4],[6,4.4+i*.19,15.56],[12.52,5.5,15.12]],.037)
 return {steps,stairs,rail}
}
