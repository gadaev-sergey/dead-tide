import {build} from 'esbuild'
import {existsSync,readFileSync as file,writeFileSync as save} from 'node:fs'
const bundle = await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false,loader:{'.png':'dataurl','.mp3':'dataurl'}})
const css = file('src/style.css','utf8').replace(/url\(font:([^)]+)\)/g,(_,name)=>{
 const path = name.split(/-(latin|cyrillic)-/)[0]
 return 'url(data:font/woff2;base64,'+file('node_modules/@fontsource/'+path+'/files/'+name+'-normal.woff2','base64')+')'
}).replace('artwork','data:image/png;base64,'+file('assets/infection.png','base64'))
// Keep a local Fab asset optional. Embed before boot so the file also runs offline.
const girlPath='assets/characters/Girl.glb'
const girl=existsSync(girlPath)?'<script id="girl-data" type="application/octet-stream">'+file(girlPath,'base64')+'</script>':''
const source = file('src/shell.html','utf8').replace('<body>',()=>'<body>'+girl).replace('/*styles*/',()=>css).replace('/*script*/',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script'))
const notices=['three','@fontsource/anton','@fontsource/ibm-plex-mono','@fontsource/oswald'].map(dep=>file('node_modules/'+dep+'/LICENSE','utf8')).join('\n\n')
save('index.html',source.replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>'))
console.log('index.html', (source.length/1048576).toFixed(2), 'MiB')
