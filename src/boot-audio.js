// Bake the study's steel deck and scuff into short mono buffers once.
// Playback uses a source per contact, with listener-relative stereo pan.
export function bootAudio(ctx,drag,seed){
 const hz=48000,buffer=ctx.createBuffer(1,Math.ceil(hz*(drag?.32:1)),hz)
 const mix=buffer.getChannelData(0)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {PI,sin,exp}=Math
 const rate=.94+random()*.12
 let a=0,b=0,c=0
 const weighted=.85+.22*random()
 const phases=Array.from({length:5},()=>random()*6.28)
 const modes=[[78,.173,14],[136,.102,11],[213,.069,8],[372,.033,6.6],[683,.019,7.8]]
 for(let k=0;k<hz*(drag?.196:.88);k++){
  const t=k/hz
  const n=2*random()-1
  a+=.68*(n-a);b+=.27*(a-b);c+=.074*(b-c)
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
  mix[k]+=direct
  mix[k+1441]+=.114*direct
  mix[k+2917]+=.062*direct
  mix[k+5071]+=.044*direct
 }
 return buffer
}
