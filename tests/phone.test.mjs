import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createGameServer} from '../server.mjs'
import {phones,phonePage,privateIP,qrFor} from '../server/phone.mjs'

const nic=address=>({family:'IPv4',internal:false,address})
test('手机地址优先无线接口，排除虚拟网卡、环回、公网和重复地址',()=>{
  const table={Ethernet:[nic('172.18.60.13')],WLAN:[nic('10.0.0.2')],Loopback:[nic('127.0.0.1')],
    'vEthernet (WSL)':[nic('192.168.66.8')],Alt:[nic('172.18.60.13')],Public:[nic('203.0.113.9')],Tunnel:[nic('169.254.1.1')]}
  const filtered=phones(4168,table)
  assert.deepEqual(filtered.map(x=>x.url),['http://10.0.0.2:4168/','http://172.18.60.13:4168/'])
  for(const ip of ['172.32.2.50','localhost','192.168.265.3','1.2.3.4','172.15.1.1'])assert.ok(!privateIP(ip))
  assert.match(qrFor(filtered[0].url),/shape-rendering="crispEdges"/)
  assert.ok(!phonePage(4173,table).includes('192.168.66.8'))
  assert.match(phonePage(4173,{}),/暂未找到/)
})
test('扫码页仅在显式局域网模式对本机开放，普通服务及其他主机没有此入口',async t=>{
  for(const lan of [false,true]){
    const server=createGameServer({dbPath:':memory:',lan})
    server.listen(0,'127.0.0.1');await once(server,'listening')
    t.after(()=>{server.closeAllConnections();server.close()})
    const url='http://127.0.0.1:'+server.address().port+'/phone'
    const response=await fetch(url)
    assert.equal(response.status,lan?200:404)
    if(lan){
      assert.equal(response.headers.get('cache-control'),'no-store')
      assert.match(await response.text(),/手机入港/)
      assert.equal((await fetch(url,{method:'HEAD'})).status,200)
      assert.equal((await fetch(url,{method:'POST'})).status,405)
    }
    assert.equal((await fetch(url+'/../server/phone.mjs')).status,404)
  }
})

test('Windows 只请求本目录的游戏服务自行结束，已结束时重复请求不会命中其他窗口',{skip:process.platform!=='win32'},async t=>{
  const {listenForClose,closeGame}=await import('../server/lan-control.mjs')
  const {setTimeout:defer}=await import('node:timers/promises')
  const h=createGameServer({dbPath:':memory:',lan:true})
  t.after(()=>{if(h.listening)h.close()})
  h.listen(0,'127.0.0.1');await once(h,'listening')
  const port=h.address().port
  listenForClose(h,port)
  let stopped=false
  for(let i=0;i<10&&!stopped;i++){
    await defer(60)
    stopped=await closeGame(port)
  }
  assert.equal(stopped,true)
  assert.equal(h.listening,false)
  assert.equal(await closeGame(port),false)
})
