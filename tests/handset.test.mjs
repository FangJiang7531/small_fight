import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeHost,handsetLink,decodeBytes} from '../src/handset.js'
test('手机只接受同一网络的私网地址及有效端口，留空回到单机',()=>{
  assert.equal(normalizeHost('  '),'')
  assert.equal(normalizeHost('http://192.168.1.4:5478/'),'192.168.1.4:5478')
  assert.equal(normalizeHost('10.0.0.2'),'10.0.0.2:4173')
  assert.equal(normalizeHost('172.31.255.10'),'172.31.255.10:4173')
  for(const invalid of ['127.0.0.1','http://','https://10.2.3.4','192.168.256.9','10.0.0.1:99999','172.32.0.1','172.15.0.1','192.168.2.1:80','123.1.2.3','example.net','192.168.1.2/path','::1'])assert.equal(normalizeHost(invalid),null)
})
test('手机桥接保留中文，按同服地址隔离凭证，取消后丢弃迟到响应',async()=>{
  const items=new Map()
  const storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)}
  const calls=[]
  const bridge={query:(...args)=>calls.push(args)}
  const a=handsetLink(bridge,'192.168.0.9:4173',storage)
  a.storage.setItem('a','甲')
  const b=handsetLink(bridge,'10.1.1.1:4173',storage)
  assert.equal(b.storage.getItem('a'),undefined)
  const data=Buffer.from('{"title":"风铃港"}').toString('base64')
  const c=new AbortController()
  const result=b.fetcher('/api/state',{headers:{},signal:c.signal})
  assert.deepEqual(calls[0].slice(1),['10.1.1.1:4173','/api/state','',''])
  globalThis.portReply(calls[0][0],200,data)
  assert.equal((await (await result).json()).title,'风铃港')
  const stale=b.fetcher('/api/action',{headers:{},signal:c.signal})
  c.abort()
  await assert.rejects(stale,/请求已停止/)
  globalThis.portReply(calls[1][0],200,data)
  delete globalThis.portReply
  assert.throws(()=>decodeBytes('/w=='))
})
