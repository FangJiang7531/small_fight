import {build} from 'esbuild'
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises'
const read=p=>readFile(p,'utf8')
// 联机服务和客户端各自打包。运行已构建的仓库只需要 Node.js。
await build({entryPoints:['node_modules/qrcode-generator/dist/qrcode.mjs'],outfile:'server/qr-encoder.mjs',bundle:true,platform:'node',format:'esm',minify:true,
  banner:{js:'/*! '+(await read('server/QR-LICENSE.txt')).trim()+' */'}})
await build({entryPoints:['src/app.js'],bundle:true,format:'iife',outfile:'game.js',minify:true,target:['chrome100','safari15.4'],legalComments:'none',charset:'utf8'})
if(!process.argv.includes('--quick')){
  await mkdir('dist',{recursive:true})
  const entries={},licenses=[]
  for(const dir of ['art','music','fonts']){
    for(const f of (await readdir('assets/'+dir)).sort()){
      const path='assets/'+dir+'/'+f
      if(f.endsWith('-OFL.txt'))licenses.push(await read(path))
      if(!/\.(webp|mp3|woff2|woff)$/.test(f))continue
      const mime=dir==='art'?'image/webp':dir==='fonts'?'font/'+f.split('.').pop():'audio/mpeg'
      entries[path]='data:'+mime+';base64,'+(await readFile(path)).toString('base64')
    }
  }
  // 同一份素材仅嵌入一次，样式表与 JS 共享 Blob 地址。离线文件不访问外部网络。
  const html=await read('index.html')
  const sheet=/<link rel="stylesheet" href="([\w-]+\.css)">/g
  const css=(await Promise.all([...html.matchAll(sheet)].map(m=>read(m[1])))).join('\n')
  function install(files,rules){
    globalThis.BUNDLED=files
    for(const [path,url] of Object.entries(files)){
      const [meta,data]=url.split(',')
      const decoded=atob(data),bytes=new Uint8Array(decoded.length)
      for(let i=0;i<bytes.length;i++)bytes[i]=decoded.charCodeAt(i)
      files[path]=URL.createObjectURL(new Blob([bytes],{type:meta.slice(5,-7)}))
    }
    const style=document.createElement('style')
    style.textContent=rules.replace(/assets\/(?:art|fonts)\/[\w-]+\.(?:webp|woff2?)/g,p=>files[p]||p)
    document.head.appendChild(style)
  }
  const js=('('+install.toString()+')('+JSON.stringify(entries)+','+JSON.stringify(css)+');\n'+
    await read('liveops.js')+'\n;'+await read('game.js')).replace(/<\/script/gi,'<\\/script')
  const offline=html.replace(/assets\/art\/[\w-]+\.webp/g,p=>entries[p]||p)
    .replace(sheet,'').replace('<script src="liveops.js"></script>','')
    .replace('<script src="game.js"></script>',()=>'<script type="text/plain" id="font-licenses">'+licenses.join('\n\n')+'</script><script>'+js+'</script>')
  await writeFile('dist/小小战争.html',offline)
  console.log('单文件版',Math.round(Buffer.byteLength(offline)/1024),'KiB，资源',Object.keys(entries).length)
}
