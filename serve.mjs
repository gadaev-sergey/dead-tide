import http from 'node:http'
import {readFileSync} from 'node:fs'

const port=Number(process.env.PORT||4173)
const file=new URL('./index.html',import.meta.url)
const server=http.createServer((request,response)=>{
 if(!['/','/index.html'].includes(request.url.split('?')[0])){
  response.writeHead(404).end()
  return
 }
 const game=readFileSync(file)
 response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':game.length,'Cache-Control':'no-store'})
 response.end(game)
})
server.listen(port,'127.0.0.1',()=>console.log('DEAD TIDE  http://127.0.0.1:'+port+'/'))
