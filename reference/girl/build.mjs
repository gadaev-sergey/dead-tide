import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
const js=(await build({entryPoints:['reference/girl/viewer.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,loader:{'.glb':'binary'}})).outputFiles[0].text
const font=read('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2','base64')
const license=read('node_modules/three/LICENSE','utf8')+'\n'+read('node_modules/@fontsource/anton/LICENSE','utf8')
write('Girl.html',read('reference/girl/viewer.html','utf8').replace('/*viewer*/',()=>js.replaceAll('</script','<\\/script')).replace('/*font*/',font).replace('/*notices*/',()=>license))
