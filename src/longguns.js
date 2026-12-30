import {Batch,group,glow,surface} from './render.js'

const black=0x14191c,steel=0x535e65
export function stashes(scene,U,shotgun,rifle){
 const mat=surface(U)
 return [[1,-7.65,2.15,6.15],[2,18.55,5.7,-2.65]].map(([slot,x,y,z])=>{
  const root=group(scene,x,y,z),spin=group(root)
  spin.add(slot===1?shotgun:rifle)
  const b=new Batch()
  b.cyl(black,0,.055,0,.75,.11,0,0,32)
  b.cyl(-0xffb345,0,.118,0,.71,.022,0,0,32)
  b.cyl(steel,0,.141,0,.676,.038,0,0,32)
  b.finish(root,mat)
  glow(root,0,.3,0,0xff871a,2.1,.68)
  return {x,y,z,slot,root,spin}
 })
}
