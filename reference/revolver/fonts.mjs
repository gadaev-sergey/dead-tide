import {readFileSync as file} from 'node:fs'
export const fonts=file('../../src/style.css','utf8').split('\n').filter(l=>l.startsWith('@font-face')).join('\n').replace(/url\(font:([^)]+)\)/g,(_,name)=>{
 const path=name.split(/-(latin|cyrillic)-/)[0]
 return 'url(data:font/woff2;base64,'+file('../../node_modules/@fontsource/'+path+'/files/'+name+'-normal.woff2','base64')+')'
})
