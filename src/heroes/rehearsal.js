import {HEROES} from '../content.js'
import {img,svg} from '../ui.js'

// 只读演示。和实战共用角色、怪物与技能名称，不生成战斗结算或更改存档。
const casts=[
  ['回旋横扫 · 自身护盾','rush',  '<path d="M97 91Q154 143 311 75Q356 50 268 43Q315 50 274 71Q151 112 97 91Z"/><path d="M92 79Q62 41 215 32Q96 52 92 79Z"/>'],
  ['箭雨 · 优先对空','volley',  [177,212,247,282,317].map((x,i)=>'<path transform="translate('+x+' '+(i%2?6:21)+')" d="M-63 -2L0 50L-6 51L16 61L4 39L3 46Z"/>').join('')],
  ['陨星 · 持续灼烧','meteor', '<path d="M139 -15Q213 49 223 83L248 88L249 63L172 -9L195 28Z"/><circle cx="244" cy="74" r="22"/>'],
  ['震地 · 眩晕击退','quake',  '<path d="M204 92L135 52L198 79L177 35L223 75L246 16L244 78L298 42L265 81L324 69L264 97L302 108L224 101L158 109Z"/>'],
  ['治疗 · 净化灼烧','heal',  [83,198,292].map((x,i)=>'<path transform="translate('+x+' '+(i%2?52:37)+')" d="M-6 -18H6V-6H18V6H6V18H-6V6H-18V-6H-6Z"/>').join('')],
  ['突袭 · 收割残血','shadow','<path d="M149 19L245 59L327 6L267 68L334 103L249 81L183 115L231 73Z"/>'],
  ['贯穿 · 全队增攻','lance', '<path d="M40 89L249 60L205 55L339 51L260 79L276 68Z"/><path d="M164 99L317 76L256 92Z"/>'],
  ['寒潮 · 全场冻结','frost', [158,202,242,277,306].map((x,i)=>'<path transform="translate('+x+' 100)" d="M-14 -3L-17 -39L-5 -28L7 -'+(i%2?72:86)+'L14 -25L25 -43L19 -8Z"/>').join('')],
  ['狮吼 · 全军护盾','roar',  '<path d="M204 2Q302 57 204 118Q254 58 204 2ZM229 5Q353 58 229 115Q322 59 229 5ZM272 7Q398 58 272 113Q363 58 272 7Z"/>']
]

function demo(id){
  const h=HEROES[id],[effect,kind,shape]=casts[id]
  const targets=id===4?['h0','h1']:[id===1?'m3':'m1','m4']
  return '<button class="hs-rehearsal hs-'+kind+'" type="button" aria-label="收起演练，'+h.skill+'，'+effect+'">'+
    '<span class="hs-floor" aria-hidden="true"></span>'+img(h.pic,'hs-actor')+
    targets.map((pic,j)=>img(pic,'hs-target t'+j+(pic==='m3'?' flying':''))).join('')+
    '<svg class="hs-cast" aria-hidden="true" viewBox="0 0 360 116" preserveAspectRatio="none">'+shape+'</svg>'+
    '<span class="hs-caption">'+effect+'</span>'+svg('close',16)+'</button>'
}

export function bindRehearsal(layer){
  function close(btn){
    const page=btn.closest('.hs-detail')
    btn.remove()
    page?.querySelector('.hs-emblem')?.setAttribute('aria-expanded','false')
    page?.querySelector('.hs-stage')?.classList.remove('rehearsing')
  }
  layer.addEventListener('click',e=>{
    const playing=e.target.closest('.hs-rehearsal')
    if(playing){close(playing);return}
    const button=e.target.closest('[data-hs-cast]')
    if(!button)return
    const stage=button.closest('.hs-detail').querySelector('.hs-stage')
    const prev=stage.querySelector('.hs-rehearsal')
    if(prev){close(prev);return}
    stage.insertAdjacentHTML('beforeend',demo(Number(button.dataset.hsCast)))
    stage.classList.add('rehearsing')
    button.setAttribute('aria-expanded','true')
  })
  layer.addEventListener('animationend',e=>{
    if(e.animationName==='hs-demo'&&e.target.matches('.hs-rehearsal'))close(e.target)
  })
}
