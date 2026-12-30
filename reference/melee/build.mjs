import {build} from 'esbuild'
import {readFileSync as file,writeFileSync as save} from 'node:fs'
import {fileURLToPath} from 'node:url'

export async function buildPage(url,name,title,description){
 process.chdir(fileURLToPath(new URL('.',url)))
 const {fonts}=await import('../revolver/fonts.mjs')
 const js=await build({absWorkingDir:process.cwd(),entryPoints:['viewer.js'],target:'es2020',bundle:true,format:'iife',minify:true,write:false})
 const notices=['three','@fontsource/anton','@fontsource/oswald','@fontsource/ibm-plex-mono'].map(dep=>file('../../node_modules/'+dep+'/LICENSE','utf8')).join('\n\n')
 const [,style]=file('../rifle/rifle.html','utf8').match(/<style>([\s\S]*?)<\/style>/)
 const page=file('../melee/viewer.html','utf8')
  .replace('{{title}}',title).replace('{{heading}}',title.toUpperCase())
  .replace('{{description}}',description).replace('{{layout}}',title.length>10?'long':'')
  .replace('/*studio*/',()=>style.replace('/*fonts*/',()=>fonts))
  .replace('/*app*/',()=>js.outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('</body>',()=>'<script type="text/plain" id="licenses">'+notices+'</script></body>')
 save(name+'.html',page)
 console.log(name+'.html',(page.length/1048576).toFixed(2),'MiB')
}
