import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
const folder=process.argv[2]
const beats=JSON.parse(readFileSync(join(folder,'contacts.json'),'utf8'))
const hz=48000,seconds=19.2,mix=new Float32Array(hz*seconds)
let seed=191651
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const {PI,sin,exp}=Math
// Ring of the deck beneath the heel, a quieter second impact under the
// ball of the foot and short reflections from the rail and bulkhead.
function strike(start,gain,stretch,drag){
 const i0=Math.round(hz*start),rate=.94+random()*.12
 let a=0,b=0,c=0
 const weighted=gain*(.85+.22*random())
 const phases=Array.from({length:5},()=>random()*6.28)
 const modes=[[78,.173,14],[136,.102,11],[213,.069,8],[372,.033,6.6],[683,.019,7.8]]
 for(let i=0;i<.88*stretch*hz;i++){
  const t=i/hz/stretch,k=i+i0
  if(k>=mix.length)break
  const n=2*random()-1
  a+=.68/stretch*(n-a);b+=.27/stretch*(a-b);c+=.074/stretch*(b-c)
  const tap=exp(-t*51)+.43*exp(-Math.abs(t-.063)*67)
  const water=.146*exp(-Math.abs(t-.052)*25)
  let v=0
  if(drag){
   const env=sin(PI*Math.min(1,t/.196))**1.55
   v=(.15*(a-b)+.34*(b-c))*env*(.76+.18*sin(215*t)+.18*sin(532*t))
  }else{
   for(let j=0;j<modes.length;j++){
    const [freq,amount,decay]=modes[j]
    v+=amount*exp(-t*decay)*sin(2*PI*freq*t+phases[j])
   }
   v+=.174*exp(-t*28)*sin(2*PI*rate*(t*65+.54*(1-exp(-t*118))))
   v+=((b-c)*.76+c*.69)*tap+(a-b)*(.167*tap+water)+c*.59*exp(-t*23)
  }
  const direct=v*weighted*(1-exp(-t*618))
  if(k>=0)mix[k]+=direct
  for(const [offset,power] of [[1441,.114],[2917,.062],[5071,.044]]){
   if(k+offset>=0&&k+offset<mix.length)mix[k+offset]+=direct*power
  }
 }
}
for(let shot=0;shot<4;shot++){
 const stretch=shot===3?1.52:1
 for(const beat of beats)beat.forEach((v,kind)=>{
  const t=shot===3?(v-.15)*2:v
  if(t<0||t>=4.8)return
  strike(shot*4.8+t,[1,.68,.71][kind]*(shot===3?.79:1),stretch,kind===1)
 })
}
const out=Buffer.alloc(2*mix.length)
for(let i=0;i<mix.length;i++)out.writeInt16LE(Math.round(27200*Math.tanh(mix[i]*1.3)),i*2)
const steps=join(folder,'footsteps.raw')
writeFileSync(steps,out)
const audio='[1:a]volume=0.93,pan=stereo|c0=c0|c1=c0[feet];[2:a]atrim=duration=19.2,volume=1.42[storm];[3:a]adelay=11225:all=1,volume=.72[voice];[feet][storm][voice]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.90:latency=1,afade=t=in:st=0:d=0.012,afade=t=out:st=18.65:d=0.55[a]'
execFileSync('ffmpeg',['-hide_banner','-v','error','-y','-framerate','60','-i',join(folder,'%04d.jpg'),'-f','s16le','-ar','48000','-ac','1','-i',steps,'-stream_loop','-1','-i','assets/storm.mp3','-i','assets/infected.mp3','-filter_complex',audio,'-map','0:v','-map','[a]','-c:a','aac','-b:a','160k','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-t','19.2','reference/Dead-Tide-Walk.mp4'],{stdio:'inherit'})
