export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n)),mix=(a,b,t)=>a+(b-a)*t
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
