import {build} from 'esbuild'
import {existsSync,readFileSync as file,writeFileSync as save} from 'node:fs'
import {cookCharacter} from './build-character.mjs'
const girlPath='assets/characters/Girl.glb'
const local=existsSync(girlPath)?file(girlPath):null
const character=local?await cookCharacter(local):null
const bundle = await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,
 define:{DEAD_TIDE_CHARACTER:JSON.stringify(character)},loader:{'.png':'dataurl','.mp3':'dataurl'}})
const css = file('src/style.css','utf8').replace(/url\(font:([^)]+)\)/g,(_,name)=>{
 const path = name.split(/-(latin|cyrillic)-/)[0]
 return 'url(data:font/woff2;base64,'+file('node_modules/@fontsource/'+path+'/files/'+name+'-normal.woff2','base64')+')'
}).replace('artwork','data:image/png;base64,'+file('assets/infection.png','base64'))
const source = file('src/shell.html','utf8').replace('/*styles*/',()=>css).replace('/*script*/',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))
if(local&&(source.includes(local.toString('base64',0,192))||source.includes('id="girl-data"')))throw new Error('Refusing to embed source GLB')
const notices=(character?'Girl by triangle (Fab) — for use within Dead Tide only.\n\n':'')+
 ['three','@fontsource/anton','@fontsource/ibm-plex-mono','@fontsource/oswald'].map(dep=>file('node_modules/'+dep+'/LICENSE','utf8')).join('\n\n')
save('index.html',source.replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>'))
console.log('index.html', (source.length/1048576).toFixed(2), 'MiB')
