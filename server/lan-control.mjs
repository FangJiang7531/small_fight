// 在 Windows 本地命名管道接收结束请求。网页、手机和游戏 API 均没有关服入口。
import {createServer,createConnection} from 'node:net'
import {randomUUID} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'

const directory=new URL('../.local/',import.meta.url)
const marker=port=>new URL('play-'+port+'.pipe',directory)
const endpoint=id=>'\\\\.\\pipe\\skyward-local-'+id

export function listenForClose(server,port){
  if(process.platform!=='win32')return
  const id=randomUUID()
  const pipe=createServer(socket=>{
    socket.setTimeout(2700,()=>socket.destroy())
    socket.on('error',()=>socket.destroy())
    socket.once('data',data=>{
      if(data.toString()!=='return-to-harbor\n'||!server.listening){socket.end('ignored');return}
      server.close(()=>socket.end('closed'))
    })
  })
  const warn=()=>console.log('本机快捷退出不可用，请在服务窗口按 Ctrl+C 结束。')
  pipe.on('error',warn)
  server.once('close',()=>pipe.close())
  pipe.listen(endpoint(id),()=>{
    if(!server.listening){pipe.close();return}
    try{
      mkdirSync(directory,{recursive:true})
      writeFileSync(marker(port),id,{mode:0o600})
    }catch{warn();pipe.close()}
  })
}
export async function closeGame(port){
  let id
  try{id=readFileSync(marker(port),'utf8')}catch{return false}
  if(process.platform!=='win32'||!/^[0-9a-f-]{36}$/.test(id))return false
  return new Promise(resolve=>{
    const socket=createConnection(endpoint(id))
    let response=''
    socket.setTimeout(5000,()=>socket.destroy())
    socket.on('error',()=>socket.destroy())
    socket.on('connect',()=>socket.write('return-to-harbor\n'))
    socket.on('data',chunk=>response+=chunk)
    socket.on('close',()=>resolve(response==='closed'))
  })
}
