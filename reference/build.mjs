import {build} from 'esbuild'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
const js=await build({entryPoints:['reference/viewer.js'],target:'es2020',bundle:true,format:'iife',loader:{'.png':'dataurl'},minify:true,write:false})
const css=file('src/style.css','utf8').split('\n').filter(l=>l.startsWith('@font-face')&&!l.includes('Os;')).join('\n').replace(/url\(font:([^)]+)\)/g,(_,name)=>{
 const path=name.split(/-(latin|cyrillic)-/)[0]
 return 'url(data:font/woff2;base64,'+file('node_modules/@fontsource/'+path+'/files/'+name+'-normal.woff2','base64')+')'
})
const notices=['three','@fontsource/anton','@fontsource/ibm-plex-mono'].map(dep=>file('node_modules/'+dep+'/LICENSE','utf8')).join('\n\n')
const page=file('reference/viewer.html','utf8').replace('/*fonts*/',()=>css)
 .replace('/*app*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
 .replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>')
save('reference/Walk.html',page)
console.log('Walk.html', (page.length/1048576).toFixed(2),'MiB')
