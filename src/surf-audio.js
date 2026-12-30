// One dry mono buffer per event. The hull transmits a low, short impulse,
// followed by the slower broad-band rush and a fine retreating hiss.
export const surfRate=48000
export function surfSamples(seed=86195){
 const out=new Float32Array(surfRate*4)
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 const {exp,abs,sin}=Math
 let spray=0,foam=0,body=0,bass=0,dc=0
 for(let i=0;i<out.length;i++){
  const t=i/surfRate
  const n=rand()
  spray+=.62*(n-spray);foam+=.18*(spray-foam);body+=.051*(foam-body)
  bass+=.012*(body-bass);dc+=.003*(bass-dc)
  const slam=exp(-abs(t-.074)*16)+.44*exp(-abs(t-.239)*12)
  const roll=(1-exp(-t*4.65))*exp(-t*1.48)
  const sprayTime=Math.max(t-.137,0)
  const wind=(1-exp(-sprayTime*2.7))*exp(-sprayTime*1.17)
  const hiss=wind*(.74+.13*sin(t*16.1)+.09*sin(t*6.7))+.13*exp(-abs(t-2.03)*2.56)
  const hull=(bass-dc)*(4.9*slam+2.32*roll)+(body-bass)*(.97*slam+1.94*roll)
  const wash=(foam-body)*(.28*slam+.44*roll+.29*hiss)+(spray-foam)*.24*hiss
  const v=(hull+wash)*(1-exp(-t*60))*Math.min(1,(4-t)*2)
  out[i]=.87*Math.tanh(v+.094*sin(t*305)*exp(-t*9)*Math.min(t*80,1))
 }
 return out
}
export function surfVoice(pan,gain){
 return {pan:.83*pan,gain:.14+1.14*gain,rate:1.04-.138*gain+.04*pan}
}

// Shoulder on hollow steel, then the splash and the scrape of wet cloth.
export function deckImpact(){
 const out=new Float32Array(surfRate)
 let seed=38172,bass=0,mid=0
 for(let i=0;i<out.length;i++){
  const t=i/surfRate
  const n=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
  bass+=.043*(n-bass);mid+=.46*(n-mid)
  const thud=.51*Math.sin(396*t+4.4*(1-Math.exp(-116*t)))*Math.exp(-14*t)
  const plate=.12*Math.sin(926*t)*Math.exp(-8*t)+.06*Math.sin(1590*t)*Math.exp(-13*t)
  const foam=Math.exp(-17*Math.abs(t-.052))+.44*Math.exp(-12*Math.abs(t-.149))
  const skid=.19*Math.exp(-3.9*t)*(.67+.33*Math.sin(37*t))
  const v=thud+plate+2.67*bass*Math.exp(-23*t)+(.33*foam+skid)*(mid-bass)+.084*foam*(n-mid)
  out[i]=Math.tanh(v)*Math.min(1,t*470,(1-t)*9)
 }
 return out
}
