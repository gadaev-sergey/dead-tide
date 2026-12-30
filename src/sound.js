import {surfRate,surfSamples,surfVoice,deckImpact} from './surf-audio.js'
import {bootAudio} from './boot-audio.js'
import {AXE} from './melee.js'
import rain from '../assets/storm.mp3'
import roar from '../assets/infected.mp3'
import p6Report from '../assets/audio/p6-report.mp3'
import p6Back from '../assets/audio/p6-back.mp3'
import p6Eject from '../assets/audio/p6-eject.mp3'
import p6Forward from '../assets/audio/p6-forward.mp3'
import p6Lift from '../assets/audio/p6-lift.mp3'
import p6Insert from '../assets/audio/p6-insert.mp3'
import a30Shot1 from '../assets/audio/a30-shot1.mp3'
import a30Shot2 from '../assets/audio/a30-shot2.mp3'
import a30Case from '../assets/audio/a30-case.mp3'
import a30Cloth from '../assets/audio/a30-cloth.mp3'
import a30Release from '../assets/audio/a30-release.mp3'
import a30Out from '../assets/audio/a30-out.mp3'
import a30In from '../assets/audio/a30-in.mp3'
import a30Seat from '../assets/audio/a30-seat.mp3'
import a30Bolt from '../assets/audio/a30-bolt.mp3'
import a30Close from '../assets/audio/a30-close.mp3'
import pump from '../assets/pump.mp3'
import rifShot1 from '../assets/audio/rif-shot1.mp3'
import rifShot2 from '../assets/audio/rif-shot2.mp3'
import rifGrip from '../assets/audio/rif-grip.mp3'
import rifRelease from '../assets/audio/rif-release.mp3'
import rifOut from '../assets/audio/rif-out.mp3'
import rifIn from '../assets/audio/rif-in.mp3'
import rifSeat from '../assets/audio/rif-seat.mp3'
import rifSlide from '../assets/audio/rif-slide.mp3'
import rifClose from '../assets/audio/rif-close.mp3'
import rifCase from '../assets/audio/rif-case.mp3'
import report from '../assets/r6-report.mp3'
import wind from '../assets/r6-wind.mp3'
import open from '../assets/r6-open.mp3'
import eject from '../assets/r6-eject.mp3'
import seat from '../assets/r6-seat.mp3'
import turn from '../assets/r6-turn.mp3'
import close from '../assets/r6-close.mp3'

export function sound(settings){
 let ctx,bus,buffer,reloading,foley,lastShot=-1,alternate=false
 let lastPistol=-1,pistolTake=false
 const samples={}
 // Pan follows the support hand away from the gun, then back to the receiver.
 const rifle={
  cloth:['a30Cloth',.48,-.29],release:['a30Release',.77,.09],
  out:['a30Out',.64,-.26],in:['a30In',.69,-.32],seat:['a30Seat',.94,-.09],
  bolt:['a30Bolt',.76,-.07],close:['a30Close',.97,.11]
 }
 const pistol={
  grip:['rifGrip',.39,-.24],release:['rifRelease',.62,.08],
  out:['rifOut',.64,-.25],in:['rifIn',.88,-.29],seat:['rifSeat',1.04,-.11],
  slide:['rifSlide',.72,.07],close:['rifClose',1.06,.08]
 }
 function gesture(bank,key){
  if(foley?.bank!==bank)return
  const [name,gain,pan]=bank[key]
  hit(name,gain,.966+Math.random()*.058,pan,0,foley.output)
 }
 function beginReload(bank,first){
  if(!ctx)return
  const output=ctx.createGain();output.connect(bus)
  foley={bank,output}
  gesture(bank,first)
 }
 function hit(name,gain,rate=1,pan=0,delay=0,output=bus){
  if(!samples[name])return
  const p=ctx.createStereoPanner(),a=ctx.createGain(),src=ctx.createBufferSource()
  src.buffer=samples[name];src.playbackRate.value=rate;p.pan.value=pan;a.gain.value=gain
  src.connect(a).connect(p).connect(output);src.start(ctx.currentTime+delay);return src
 }
 function noise(duration,freq,vol,delay=0,mode='lowpass'){
  if(!ctx)return
  const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),t=ctx.currentTime+delay
  src.buffer=buffer;f.type=mode;f.frequency.value=freq;v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  src.connect(f).connect(v).connect(bus);src.start(t,Math.random());src.stop(t+duration)
 }
 function tone(freq,end,duration,vol,delay=0){
  if(!ctx)return
  const s=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+delay
  s.frequency.setValueAtTime(freq,t);s.frequency.exponentialRampToValueAtTime(end,t+duration)
  v.gain.setValueAtTime(vol,t);v.gain.exponentialRampToValueAtTime(.0001,t+duration)
  s.connect(v).connect(bus);s.start(t);s.stop(t+duration)
 }
 async function start(){
  if(!window.AudioContext)return
  if(ctx){ctx.resume();return}
  ctx=new AudioContext()
  bus=ctx.createGain();bus.gain.value=settings.audio/100
  bus.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
  const data=buffer.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  await Promise.all(Object.entries({rain,roar,pump,report,wind,open,eject,seat,turn,close,
   rifShot1,rifShot2,rifGrip,rifRelease,rifOut,rifIn,rifSeat,rifSlide,rifClose,rifCase,
   a30Shot1,a30Shot2,a30Case,a30Cloth,a30Release,a30Out,a30In,a30Seat,a30Bolt,a30Close,
   p6Report,p6Back,p6Eject,p6Forward,p6Lift,p6Insert}).map(async ([name,url])=>{
   const bytes=Uint8Array.from(atob(url.split(',')[1]),x=>x.charCodeAt(0))
   samples[name]=await ctx.decodeAudioData(bytes.buffer)
  }))
  const crash=surfSamples()
  samples.surf=ctx.createBuffer(1,crash.length,surfRate)
  samples.surf.copyToChannel(crash,0)
  samples.slam=ctx.createBuffer(1,surfRate,surfRate)
  samples.slam.copyToChannel(deckImpact(),0)
  samples.heel=bootAudio(ctx,false,191651)
  samples.sole=bootAudio(ctx,false,196729)
  samples.scuff=bootAudio(ctx,true,34882)
  const storm=ctx.createBufferSource()
  storm.buffer=samples.rain;storm.loop=true
  // Crossfade the wind into the next gust.
  const length=storm.buffer.length,n=Math.floor(storm.buffer.sampleRate*.5)
  for(let j=0;j<storm.buffer.numberOfChannels;j++){
   const a=storm.buffer.getChannelData(j)
   for(let i=0;i<n;i++)a[length-n+i]=a[length-n+i]*(1-i/n)+a[i]*i/n
  }
  storm.loopStart=.5
  const air=ctx.createGain();air.gain.value=1.38
  storm.connect(air).connect(bus);storm.start()
 }
 return {start,volume(){if(ctx)bus.gain.setTargetAtTime(settings.audio/100,ctx.currentTime,.025)},
  pause(){if(ctx)ctx.suspend()},
  shkval(event){
   // The game clock triggers each gesture. Only the falling hull persists
   // independently when the player switches weapons.
   const rate=.975+Math.random()*.05
   if(event==='eject'){hit('p6Eject',.67,rate,.58);return}
   if(event==='back')reloading=hit('p6Back',1.08,rate,-.14)
   if(event==='forward')reloading=hit('p6Forward',.98,rate,-.085)
   if(event==='lift')reloading=hit('p6Lift',.52,.88+Math.random()*.13,-.29)
   if(event==='insert'){
    reloading=hit('p6Insert',.88,.92+Math.random()*.14,-.095)
    tone(387,114,.072,.077)
   }
  },
  rifleReload(){beginReload(rifle,'cloth')},
  rifleCue(key){gesture(rifle,key)},
  pistolReload(){beginReload(pistol,'grip')},
  pistolCue(key){gesture(pistol,key)},
  cancel(){
   reloading?.stop();reloading=null
   // Cancel overlapping magazine sounds together without cutting off cases.
   if(foley){
    foley.output.gain.setTargetAtTime(0,ctx.currentTime,.003)
    foley=null
   }
  },
  equip(){noise(.32,800,.46);noise(.09,2510,.52,.15);tone(720,236,.08,.15,.15)},
  melee(slot,event){
   if(!ctx)return
   const axe=slot===AXE
   if(event==='swing'){
    // The whoosh accelerates into the strike, moving across the listener.
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain(),pan=ctx.createStereoPanner()
    const t=ctx.currentTime
    src.buffer=buffer;f.type='bandpass';f.Q.value=axe?.56:1
    f.frequency.setValueAtTime(axe?188:340,t)
    f.frequency.exponentialRampToValueAtTime(axe?915:1500,t+.119)
    f.frequency.exponentialRampToValueAtTime(axe?227:410,t+.245)
    v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(axe?.83:.61,t+.11)
    v.gain.exponentialRampToValueAtTime(.0001,t+.25)
    pan.pan.setValueAtTime(axe?.41:.59,t);pan.pan.linearRampToValueAtTime(axe?-.24:-.47,t+.225)
    src.connect(f).connect(v).connect(pan).connect(bus)
    src.start(t,Math.random());src.stop(t+.25)
    reloading=src
   }else if(axe){
    // A short edge transient, then the weight of the head. On steel the
    // blade rings out, while a soft target damps it almost immediately.
    const soft=event==='flesh'
    noise(.049,5360,.84)
    tone(137,35,.29,.51,.008)
    tone(389,182,.077,.21,.019)
    if(soft){
     noise(.153,1860,.79,.011);noise(.22,730,.77,.033)
     tone(917,890,.066,.059)
    }else{
     tone(910,896,.55,.18);tone(2191,2187,.31,.095);tone(3674,3660,.19,.068)
     noise(.145,3100,.41,.026,'bandpass')
    }
   }else if(event==='flesh'){
    noise(.072,3250,.61);noise(.215,690,.91)
    tone(191,35,.212,.46);tone(637,624,.115,.049)
   }else{
    noise(.061,4830,.77);tone(250,63,.137,.29)
    tone(634,627,.43,.134);tone(1754,1749,.29,.097);tone(3451,3441,.16,.051)
   }
  },
  revolver(event){
   const gain={wind:.54,open:.79,eject:.62,seat:.72,turn:.48,close:.86}
   const pan=event==='wind'?.09:event==='close'?0:-.18
   reloading=hit(event,gain[event],.945+Math.random()*.106,pan)
   if(event==='seat')tone(1380,540,.042,.076)
   if(event==='close'||event==='open')tone(268,71,.124,.145)
  },
  shot(slot,last=false){
   if(slot===0){
    if(!ctx)return
    const level=ctx.currentTime-lastPistol<.25?.94:1.07
    lastPistol=ctx.currentTime;pistolTake=!pistolTake
    hit(pistolTake?'rifShot1':'rifShot2',level,.979+Math.random()*.047,.031)
    tone(121,47,.242,.31*level)
    // The final round catches the slide open. Keep the much later
    // casing impact on the deck independent of the magazine sounds.
    hit('rifSlide',last?.49:.27,1.128,.09,.019)
    if(!last)hit('rifClose',.47,.997+Math.random()*.05,.094,.1)
    hit('rifCase',.102+Math.random()*.046,.865+Math.random()*.195,.46+Math.random()*.36,.405+Math.random()*.167)
    return
   }
   if(slot===3){
    const rate=.92+Math.random()*.065
    hit('report',1.14,rate)
    // Two short, quieter reflections from opposite sides of the deck.
    hit('report',.169,rate*.89,-.64,.106)
    hit('report',.092,rate*.77,.73,.208)
    tone(121,32,.31,.52);noise(.087,4670,.76);noise(.28,1210,.38)
    return
   }
   if(slot===1){
    const rate=.936+Math.random()*.06
    hit('p6Report',1.14,rate)
    hit('p6Report',.142,rate*.87,-.72,.079)
    hit('p6Report',.076,rate*.74,.66,.168)
    // Low pressure thump and short high crack, leaving the slide audible.
    tone(108,29,.345,.57);noise(.053,5240,.48);noise(.18,1170,.37)
    return
   }
   if(slot===2){
    if(!ctx)return
    // Alternate two takes. Leave extra headroom when their tails overlap.
    const level=ctx.currentTime-lastShot<.164?.79:.985
    lastShot=ctx.currentTime;alternate=!alternate
    hit(alternate?'a30Shot1':'a30Shot2',level,.976+Math.random()*.056,.033)
    tone(153,45,.172,.31*level)
    noise(.038,5010,.295*level)
    hit('a30Case',.29+Math.random()*.11,.93+Math.random()*.21,.48+Math.random()*.35,.41+Math.random()*.149)
    return
   }
  },
  boot(s,drag,pan,gain,rate){
   hit(drag?'scuff':s<0?'heel':'sole',gain*(drag?.68:s<0?1:.71),rate,pan)
  },
  surf(pan,gain){
   const voice=surfVoice(pan,gain)
   hit('surf',voice.gain,voice.rate,voice.pan)
  },
  slam(pan,gain,rate){hit('slam',gain,rate,pan)},
  monster(pan,gain,rate){hit('roar',gain,rate,pan)},
  hurt(){tone(144,29,.46,.51);noise(.26,900,.74)},
  metal(){tone(3680,1124,.132,.093,.05);noise(.21,3500,.26,.061,'bandpass')},
  fall(g){noise(.49,355,.84*g);tone(132,31,.27,.39*g);noise(.2,1750,.33*g,.031)},
  foot(){noise(.23,450,.37);noise(.11,3400,.075,.05);tone(102,45,.142,.08)},
  impact(){noise(.21,1470,.41,.035);tone(220,57,.15,.25,.041)},
  heal(){tone(440,440,.17,.1);tone(660,660,.24,.14,.12)},
  thunder(){noise(3.9,184,1.27,.47);noise(1.05,720,.44,.47);tone(84,26,2.4,.15,.6);noise(2.4,109,1.3,1.1)},
  pickup(){hit('seat',.45,1.24);tone(630,840,.13,.075)},
  build(){hit('pump',.48,.8);tone(311,123,.14,.12);tone(731,533,.21,.08,.23)},
  escape(){for(const [i,n] of [220,330,440,554,660].entries())tone(n,n,1.7,.11,i*.16)},
  end(){tone(153,26,2.4,.44);noise(1.5,367,.69)}
 }
}
