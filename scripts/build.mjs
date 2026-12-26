import {build} from 'esbuild'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
const read=p=>readFile(p,'utf8')
await build({entryPoints:['src/app.js'],bundle:true,format:'iife',outfile:'game.js',minify:true,target:['chrome100','safari15.4'],legalComments:'none',charset:'utf8'})
if (!process.argv.includes('--quick')){
  await mkdir('dist',{recursive:true})
  const entries={}
  for(const dir of ['art','music']){
    for(const f of await readdir('assets/'+dir)){
      if(!/\.(webp|mp3)$/.test(f))continue
      const path='assets/'+dir+'/'+f
      entries[path]='data:'+(dir==='art'?'image/webp':'audio/mpeg')+';base64,'+(await readFile(path)).toString('base64')
    }
  }
  const header='globalThis.BUNDLED='+JSON.stringify(entries)+';for(const [path,url] of Object.entries(BUNDLED)){const [meta,data]=url.split(",");const bytes=Uint8Array.from(atob(data),a=>a.charCodeAt(0));BUNDLED[path]=URL.createObjectURL(new Blob([bytes],{type:meta.slice(5,-7)}))};'
  const js=(header+await read('liveops.js')+'\n;'+await read('game.js')).replace(/<\/script/gi,'<\\/script')
  const css=(await Promise.all(['game.css','battle.css','social.css','frontier.css'].map(read))).join('\n').replace(/assets\/art\/[\w-]+\.webp/g,p=>entries[p]||p)
  const offline=(await read('index.html')).replace(/assets\/art\/[\w-]+\.webp/g,p=>entries[p]||p)
    .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+css+'</style>')
    .replace(/<link rel="stylesheet" href="(battle|social|frontier)\.css">/g,'')
    .replace('<script src="liveops.js"></script>','')
    .replace('<script src="game.js"></script>',()=>'<script>'+js+'</script>')
  await writeFile('dist/小小战争.html',offline)
  console.log('单文件版',Math.round(Buffer.byteLength(offline)/1024),'KiB')
}
