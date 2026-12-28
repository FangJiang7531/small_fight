import {networkInterfaces} from 'node:os'
import {isIPv4} from 'node:net'
import qr from './qr-encoder.mjs'

export const local=a=>a==='127.0.0.1'||a==='::1'||a==='::ffff:127.0.0.1'
export function privateIP(ip){
  if(!isIPv4(ip))return false
  const [a,b]=ip.split('.').map(Number)
  return a===10||a===172&&b>=16&&b<=31||a===192&&b===168
}
// 仅向本机操作者展示局域网入口。二维码内容仅含 IP 和端口，永不插入玩家身份。
export function phones(port,nets=networkInterfaces()){
  const results=[]
  for(const [name,entries] of Object.entries(nets)){
    if(/vEthernet|virtual|hyper-v|wireguard|tailscale|utun|^tun|docker|vpn|vmware|vbox|wsl|zerotier/i.test(name))continue
    const wireless=/wlan|wi-?fi|wireless|无线/i.test(name)
    for(const {family,address,internal} of entries||[]){
      if(internal||family!=='IPv4'||!privateIP(address)||results.some(x=>x.address===address))continue
      results.push({address,url:'http://'+address+':'+port+'/',wireless})
    }
  }
  return results.sort((a,b)=>Number(b.wireless)-Number(a.wireless))
}

export function qrFor(url){
  const q=qr(0,'Q')
  q.addData(url,'Byte')
  q.make()
  const side=q.getModuleCount()
  let modules=''
  for(let i=0;i<side;i++)for(let j=0;j<side;j++){
    if(!q.isDark(i,j))continue
    let end=j
    while(end<side&&q.isDark(i,end))end++
    const w=end-j
    modules+='M'+(j+4)+' '+(i+4)+'h'+w+'v1h-'+w+'z'
    j=end-1
  }
  return '<svg class="code" role="img" aria-label="手机入港二维码" viewBox="0 0 '+(side+8)+' '+(side+8)+'" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#fff"/><path d="'+modules+'" fill="#092b35"/></svg>'
}
export function phonePage(port,nets){
  const addresses=phones(port,nets)
  const card=({url,wireless})=>'<figure>'+qrFor(url)+'<figcaption><small>'+(wireless?'无线网络':'局域网')+'</small><a href="'+url+'">'+url+'</a></figcaption></figure>'
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>手机入港 · 小小战争</title>
<link rel="icon" href="/assets/art/finch.webp">
<style>
@font-face{font-family:Port;src:url(/assets/fonts/port-ink.woff2) format('woff2');font-display:swap}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:23px 14px;background:linear-gradient(#0c324e33,#04233499),url(/assets/art/sky.webp) center/cover fixed;color:#62442e;font:500 15px/1.6 "Microsoft YaHei","PingFang SC",sans-serif}
main{width:min(100%,420px);min-width:0;text-align:center;overflow:hidden;border:2px solid #edbc72;border-radius:20px;box-shadow:0 25px 64px #081b30a8;background:linear-gradient(#fff4ddec,#fff0d5e6),url(/assets/art/logpaper.webp) center/cover}
header{position:relative;height:124px;display:flex;align-items:center;justify-content:space-between;padding:12px 24px;background:linear-gradient(90deg,#073343e8,transparent),url(/assets/art/air0.webp) center 45%/cover;border-bottom:2px solid #cf9341;text-align:left;color:#fff6db}
header img{width:35%;height:110%;object-fit:contain;filter:drop-shadow(0 4px 3px #13212666)}
header span{font-size:14px;font-weight:700;letter-spacing:.15em}
h1{font:400 clamp(32px,9vw,43px)/1.3 Port,serif;margin:4px 0 0;text-shadow:0 2px 3px #052436}
section{padding:19px 22px 21px}
p,figure{margin:0}
p strong{display:block;font-size:17px;color:#144d51;margin-bottom:3px}
.code{display:block;width:min(241px,100%);margin:13px auto 10px;border:1px solid #ba8d53;border-radius:10px}
figcaption a{font-size:.94em;word-break:break-all}
figcaption small{padding:2px 6px;background:#246261;color:white;border-radius:5px;margin-right:7px}
a{color:#145052;text-underline-offset:3px}
.play{display:block;background:linear-gradient(#ffe3a3,#ffb335);border-radius:10px;box-shadow:inset 0 0 0 1px #fff1b0,0 3px #bf772b;margin:16px auto;color:#58330e;border:1px solid #b87823;font-size:17px;font-weight:bold;text-decoration:none;padding:8px}
details{margin-top:9px}
summary{cursor:pointer;color:#235455}
footer{font-size:13px;line-height:1.65;border-top:1px dashed #9b764c66;margin-top:20px;padding-top:12px}
@media(max-height:680px){header{height:85px}body{padding-block:12px}.code{width:min(195px,100%)}section{padding:14px}}
</style>
</head>
<body>
<main>
<header><div><span>小小战争 · 龙翼浮岛</span><h1>手机入港</h1></div><img src="/assets/art/u6.webp" alt=""></header>
<section>
${addresses.length?'<p><strong>手机和电脑连到同一局域网</strong>扫码后在浏览器中打开游戏。</p>'+card(addresses[0])+
  (addresses.length>1?'<details><summary>查看其他网络地址</summary>'+addresses.slice(1).map(card).join('')+'</details>':''):
  '<p><strong>暂未找到可用的局域网地址</strong>连接可信的家庭网络后刷新此页。</p>'}
<a class="play" href="/">在电脑上玩</a>
<p>换网络后请<a href="/phone">刷新地址</a>。<br>游玩期间请保持电脑和服务运行。</p>
<footer>每台设备单独保存进度和联机身份。<br>换设备前，可在「设置与存档」导出进度。</footer>
</section></main></body></html>`
}
