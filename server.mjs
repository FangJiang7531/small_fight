import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {realpath,stat} from 'node:fs/promises'
import {dirname,extname,resolve,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {listenForClose,closeGame} from './server/lan-control.mjs'
import {local,phones,phonePage,privateIP} from './server/phone.mjs'
import {Realm} from './server/realm.mjs'
import {ApiError,expect} from './server/rules.mjs'

const ROOT=dirname(fileURLToPath(import.meta.url))
const ASSETS=resolve(ROOT,'assets')
const ENTRY=new Set(['index.html','game.js','game.css','liveops.js','battle.css','social.css','frontier.css','harbor.css','ceremony.css','sky.css','voyage.css','museum.css','campaign.css','workshop.css','scenes.css','muster.css','heroes.css','rampart.css','port.css','court.css','nest.css','watch.css','motion.css','manifest.webmanifest','sw.js'])
const MIME={
  '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json; charset=utf-8','.webp':'image/webp','.png':'image/png',
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.avif':'image/avif',
  '.mp3':'audio/mpeg','.m4a':'audio/mp4','.ogg':'audio/ogg','.wav':'audio/wav',
  '.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'
}
const EXTENSIONS=/\.(?:webp|png|jpe?g|svg|ico|avif|mp3|m4a|ogg|wav|woff2?|ttf)$/i
const POLICY=[
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'self'",
  "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "media-src 'self' data: blob:", "worker-src 'self' blob:", "connect-src 'self'"
].join('; ')

function json(res,body,status=200){
  const payload=JSON.stringify(body)
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(payload)})
  res.end(payload)
}

async function readBody(req){
  const sizeLimit=16384
  const type=req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  expect(type==='application/json','只接受 JSON 数据。','TYPE',415)
  expect(!(Number(req.headers['content-length'])>sizeLimit),'请求数据过大。','SIZE',413)
  const chunks=[]
  let bytes=0
  for await(const chunk of req){
    bytes+=chunk.length
    expect(bytes<=sizeLimit,'请求数据过大。','SIZE',413)
    chunks.push(chunk)
  }
  let body
  try{body=JSON.parse(Buffer.concat(chunks,bytes).toString('utf8'))}
  catch{throw new ApiError(400,'JSON','请求不是有效的 JSON。')}
  expect(body&&typeof body==='object'&&!Array.isArray(body),'请求内容需要是对象。')
  return body
}

function makeLimit(){
  const counters=new Map()
  let minute=0
  return (key,cap)=>{
    const next=Math.floor(Date.now()/60000)
    if(next!==minute){counters.clear();minute=next}
    const hits=(counters.get(key)||0)+1
    expect(hits<=cap,'请求太频繁，请稍后再试。','RATE',429)
    counters.set(key,hits)
  }
}
async function api(req,res,path,realm,limit){
  const ip=req.socket.remoteAddress
  limit('all:'+ip,900)
  const origin=req.headers.origin
  expect(!origin||origin==='http://'+req.headers.host||origin==='https://'+req.headers.host,'请从同一游戏地址访问。','ORIGIN',403)
  expect(req.headers['sec-fetch-site']!=='cross-site','不支持跨站请求。','ORIGIN',403)
  const get=req.method==='GET',post=req.method==='POST'
  if(path==='/api/health'&&get)return json(res,{ok:true,protocol:1})
  if(path==='/api/session'&&post){
    limit('join:'+ip,30)
    const body=await readBody(req)
    return json(res,realm.session(body))
  }
  if(path==='/api/state'&&get||path==='/api/action'&&post){
    const token=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1]
    expect(token,'请重新连接联机身份。','SESSION',401)
    limit('me:'+token,post?240:360)
    return json(res,realm.authenticated(token,post?await readBody(req):null))
  }
  const known=['/api/session','/api/action','/api/health','/api/state'].includes(path)
  throw new ApiError(known?405:404,known?'METHOD':'MISSING',known?'请求方式不正确。':'接口不存在。')
}
function selectRange(header,size){
  if(!header)return null
  const m=/^bytes=(\d*)-(\d*)$/.exec(header)
  if(!m||(!m[1]&&!m[2]))return false
  const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1
  if(start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end))return false
  return {start,end}
}
async function serve(req,res,path){
  expect(['HEAD','GET'].includes(req.method),'请求方式不正确。','METHOD',405)
  const file=path==='/'?'index.html':path.slice(1)
  const entry=ENTRY.has(file)
  const asset=/^assets\/(?:[\w.-]+\/)*[\w.-]+$/u.test(file)&&EXTENSIONS.test(file)
  expect(entry||asset,'资源不存在。','MISSING',404)
  const full=resolve(ROOT,file)
  const real=await realpath(full)
  const rel=relative(ASSETS,real)
  expect(real===full&&(entry||(!rel.startsWith('..'+sep)&&rel!=='..'&&full.startsWith(ASSETS+sep))),'资源不存在。','MISSING',404)
  const info=await stat(real)
  expect(info.isFile(),'资源不存在。','MISSING',404)
  const etag='"'+info.size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"'
  res.setHeader('Cache-Control','no-cache')
  res.setHeader('ETag',etag)
  res.setHeader('Accept-Ranges','bytes')
  if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return}
  res.setHeader('Content-Type',MIME[extname(file).toLowerCase()])
  const range=selectRange(req.headers.range,info.size)
  if(range===false){
    res.writeHead(416,{'Content-Range':'bytes */'+info.size})
    res.end();return
  }
  if(range){
    res.setHeader('Content-Range','bytes '+range.start+'-'+range.end+'/'+info.size)
    res.setHeader('Content-Length',range.end-range.start+1)
  }else res.setHeader('Content-Length',info.size)
  res.writeHead(range?206:200)
  if(req.method==='HEAD'){res.end();return}
  const stream=createReadStream(real,range||{})
  stream.on('error',()=>res.destroy())
  res.on('close',()=>stream.destroy())
  stream.pipe(res)
}

export function createGameServer({dbPath=resolve(ROOT,'.local/realm.sqlite'),now=Date.now,seed,lan=false}={}){
  const realm=new Realm({dbPath,now,seed})
  const limit=makeLimit()
  const server=createServer({requestTimeout:15000,headersTimeout:10000,keepAliveTimeout:5000},async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',POLICY)
    try{
      let path
      try{path=decodeURIComponent(req.url.split('?')[0])}catch{throw new ApiError(400,'URL','地址无效。')}
      expect(path.startsWith('/')&&!path.includes('\\')&&!path.includes('\0')&&!path.split('/').some(x=>x==='..'||x==='.'),'地址无效。','URL')
      if(lan&&!local(req.socket.remoteAddress)){
        expect(privateIP(req.socket.remoteAddress)&&privateIP(req.socket.localAddress),'请连接到同一局域网。','LAN',403)
      }
      if(path==='/phone'&&lan){
        expect(local(req.socket.remoteAddress)&&['127.0.0.1','localhost','[::1]'].some(h=>req.headers.host===h+':'+req.socket.localPort),'资源不存在。','MISSING',404)
        expect(['GET','HEAD'].includes(req.method),'请求方式不正确。','METHOD',405)
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Skyward-Lan':'1'})
        res.end(req.method==='HEAD'?undefined:phonePage(req.socket.localPort))
        return
      }
      if(path.startsWith('/api/'))await api(req,res,path,realm,limit)
      else await serve(req,res,path)
    }catch(err){
      if(res.headersSent||res.destroyed){res.destroy();return}
      if(err instanceof ApiError)return json(res,{code:err.code,error:err.message},err.status)
      if(['ENOENT','ENOTDIR'].includes(err.code))return json(res,{code:'MISSING',error:'资源不存在。'},404)
      console.error('联机服务遇到内部错误',err.code||err.name)
      json(res,{code:'INTERNAL',error:'服务暂时不可用，请稍后再试。'},500)
    }
  })
  server.on('close',()=>realm.close())
  return server
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2)
  const portIndex=args.indexOf('--port')
  const port=Number(portIndex>=0?args[portIndex+1]:process.env.PORT??4173)
  const host=args.includes('--lan')?'0.0.0.0':process.env.HOST||'127.0.0.1'
  if(!Number.isInteger(port)||port<0||port>65535)throw Error('端口必须是 0 到 65535 之间的整数。')
  if(args.includes('--stop')){
    const stopped=await closeGame(port)
    console.log(stopped?'联机版已保存并退出。':'没有找到当前目录的联机服务。如果是旧版本，请在启动窗口按 Ctrl+C 退出。')
    process.exitCode=stopped?0:1
  }else start()
  function start(){
    const server=createGameServer({dbPath:process.env.GAME_DB||undefined,lan:args.includes('--lan')})
    function showCode(page){
      if(!args.includes('--open')||process.platform!=='win32')return
      const app=spawn('explorer.exe',[page],{detached:true,stdio:'ignore',windowsHide:true})
      app.on('error',()=>console.log('请在浏览器中打开上面的二维码地址。'))
      app.unref()
    }
    server.on('error',async err=>{
      if(err.code==='EADDRINUSE'&&args.includes('--lan')&&args.includes('--open')){
        const page='http://127.0.0.1:'+port+'/phone'
        try{
          const res=await fetch(page,{method:'HEAD',signal:AbortSignal.timeout(1800),redirect:'error'})
          if(res.ok&&res.headers.get('X-Skyward-Lan')==='1'){
            console.log('联机版已在运行。打开电脑扫码页   '+page)
            showCode(page)
            return
          }
        }catch{/* 交给下面的端口提示 */}
      }
      console.error(err.code==='EADDRINUSE'?'端口已占用。请关闭旧服务或指定其他 --port。':'启动联机服务失败。'+err.code)
      server.close()
      process.exitCode=1
    })
    server.listen(port,host,()=>{
      const actual=server.address().port
      console.log('小小战争 · 风铃港   http://'+(host==='0.0.0.0'?'127.0.0.1':host)+':'+actual+'/')
      if(args.includes('--lan')){
        listenForClose(server,actual)
        const page='http://127.0.0.1:'+actual+'/phone'
        console.log('局域网模式已启用，请仅在可信网络使用。按 Ctrl+C 停止服务。')
        console.log('电脑查看手机入港二维码   '+page)
        for(const {url} of phones(actual))console.log('同一网络的手机可打开   '+url)
        showCode(page)
      }
    })
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close())
  }
}
