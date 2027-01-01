import {img,svg,num} from '../ui.js'
import {FOES} from '../content.js'
import {GUNS,QUARTERS,hasAir} from './book.js'
import {rollup,METEOR} from './ledger.js'

const icon=e=>e.kind===METEOR?'meteor':GUNS[e.kind].pic
const tint=e=>e.kind===METEOR?'#ffae83':GUNS[e.kind].color
const name=e=>e.kind===METEOR?'陨火':(e.slot+1)+' 号'+GUNS[e.kind].short
const button=(key,label,cls='')=>'<button type="button" data-rp="'+key+'" class="'+cls+'">'+label+'</button>'
const share=(e,r)=>Math.round(e.damage/r.damage*100)
export function reviewButton(b){
  if(!b.ledger.some(Boolean))return ''
  const r=rollup(b.ledger),top=r.sources[0]
  return button('review','<span>'+img(top?icon(top):'rally')+'<b>守城战报</b></span><small>'+
    (top?name(top)+' 伤害占比 '+share(top,r)+'%':'查看各波与漏敌')+'</small>'+svg('right',16),'rp-read')
}

function pathMap(b,r){
  const positions=new Map()
  for(const src of r.sources)if(src.kind!==METEOR&&!positions.has(src.slot))positions.set(src.slot,src)
  const roads=b.lines.map((path,i)=>{
    const leaked=r.escaped.some(e=>e.lane===i)
    const coords=path.pts.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' ')
    return '<polyline fill="none" stroke-linejoin="round" stroke-width="19" stroke="'+(leaked?'#ff8e72':'#f5d9a3')+'" points="'+coords+'"/>'
  }).join('')
  return '<div class="rp-minimap" aria-hidden="true"><svg viewBox="0 0 360 450">'+roads+'</svg>'+
    b.pads.map(({x,y},i)=>{
      const src=positions.get(i)
      return '<span class="'+(src?'filled':'')+'" style="left:'+x/3.6+'%;top:'+y/4.5+'%;--ink:'+(src?tint(src):'#97a9ac')+'">'+(i+1)+'</span>'
    }).join('')+'</div>'
}
function tactics(r){
  const escaped=r.escaped,first=escaped[0]
  if(!first){
    if(r.casts>r.hits)return '陨火会延迟落地。瞄准敌群前方，等它们在弯道聚拢再出手。'
    if(!r.casts)return '还没有使用陨火。点底部技能，再在路面按住瞄准，松手投下。'
    return '没有敌人通过。看准射程重叠处投下陨火，能让眩晕期间的火力更集中。'
  }
  const tip=escaped.some(e=>e.id>=12)?'用鹰眼弩楼优先攻击重敌，陨火留到首领进入交叉火力区。':
    escaped.some(e=>hasAir(e.id))?'炮台不能对空。把弩楼放在转弯处，切换到自动目标优先打飞行单位。':
    escaped.some(e=>e.id===11)?'巫医会治疗队友。用雷塔穿透护甲，尽量在它施法之前击退它。':
    '试试在转弯处放冰塔，旁边布置雷塔。雷击能对减速敌人造成更多伤害。'
  return '最先漏过的敌人是'+(first.lane?'支路':'主路')+'的'+FOES[first.id].name+'。'+tip
}

export function review(b,selected=-1){
  const index=Number.isInteger(selected)&&b.ledger[selected]?selected:-1
  const partial=index<0&&b.ledger.includes(null)
  const r=rollup(index<0?b.ledger:[b.ledger[index]])
  const order=['全部',...b.ledger.map((_,i)=>String(i+1))]
  const choices=order.map((v,i)=>'<button type="button" data-rp="review:'+(i-1)+'" aria-label="'+(i?'第 '+i+' 波':'全部记录')+
    '" aria-pressed="'+(i-1===index)+'"'+(i&&!b.ledger[i-1]?' disabled':'')+'>'+v+'</button>').join('')
  const roads=b.lines.map((_,i)=>{
    const n=r.escaped.filter(e=>e.lane===i).length
    return '<span'+(n?' class="leaked"':'')+'>'+(i?'支路':'主路')+'漏过 <b>'+n+'</b> 名</span>'
  }).join('')
  const breakdown=r.sources.map((e,i)=>'<div class="rp-source" style="--bar:'+tint(e)+';--lag:'+Math.min(i,7)*45+'ms">'+img(icon(e))+
    '<div><em>'+name(e)+'</em><small>击退 '+e.kills+'</small><b>'+num(e.damage)+'</b></div>'+
    '<i><u style="width:'+Math.max(1,e.damage/r.damage*100).toFixed(2)+'%"></u></i><strong>'+share(e,r)+'%</strong></div>').join('')
  return '<h2>守城战报</h2><p>'+QUARTERS[b.m.zone].name+'　·　'+b.m.name+'</p>'+
    '<nav class="rp-tabs" aria-label="按波次查看">'+choices+'</nav><section class="rp-review-content">'+
    (partial?'<p>旧版未记录之前的波次。这里只统计续守后的表现。</p>':'')+
    '<div class="rp-situation">'+pathMap(b,r)+'<aside><h4>'+(index<0?'合计':'第 '+(index+1)+' 波')+'　'+r.time.toFixed(1)+' 秒</h4>'+
    '<span>击退 <b>'+r.kills+'</b> 名</span>'+roads+'<span>陨火命中 <b>'+r.hits+' / '+r.casts+'</b> 次</span></aside></div>'+
    '<div class="rp-score"><b>有效伤害</b><strong>'+num(r.damage)+'</strong></div>'+
    (breakdown||'<p>这一波还没有造成伤害。</p>')+
    '<div class="rp-advice">'+img('pico')+'<span>'+tactics(r)+'</span></div>'+
    '<small class="rp-explain">数字对应塔位。伤害扣除了超过敌人剩余生命的部分，一次陨火击中多个敌人记一次命中。</small></section>'+
    button('reviewBack',b.phase==='done'?'返回结算':'返回暂停','rp-main')
}
