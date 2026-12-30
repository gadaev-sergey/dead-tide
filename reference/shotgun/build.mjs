import {build} from 'esbuild'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const {fonts}=await import('../revolver/fonts.mjs')
const js=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.js'],target:'es2020',bundle:true,format:'iife',minify:true,write:false})
const notices=['three','@fontsource/anton','@fontsource/oswald','@fontsource/ibm-plex-mono'].map(dep=>file('../../node_modules/'+dep+'/LICENSE','utf8')).join('\n\n')
const page=file('shotgun.html','utf8').replace('/*fonts*/',()=>fonts)
 .replace('/*app*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
 .replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>')
save('Shkval-P6.html',page)
console.log('Shkval-P6.html', (page.length/1048576).toFixed(2),'MiB')
