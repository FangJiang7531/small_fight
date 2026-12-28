import {armorArt,rankOf} from './chronicle.js'

// 战甲只读取个人冒险配置，竞技快照和公会回放不携带这一层。
// 一次只能佩戴一枚军印。选择 0 表示自动追随六件齐全的最高阶。
export const WAR_ART=[null,
  {name:'青林回春',cd:10,tip:'全军恢复 6% 生命并获得 5% 护盾，包括矿车。'},
  {name:'潮燕双飞',cd:8,tip:'两道潮刃从左右合击，各对附近最多 6 个目标造成 95% 伤害。'},
  {name:'月蚀结界',cd:11,tip:'双月围住目标与周围敌人，造成 130% 伤害并冰冻 1.6 秒。首领抗性生效。'},
  {name:'曙光裁决',cd:9,tip:'光枪贯穿纵列，造成 235% 伤害。全军英雄和巨龙的技能冷却缩短 1 秒。'},
  {name:'龙牙三裂',cd:9,tip:'连续追击三次，每击造成 185% 伤害。原目标阵亡时自动追击下一个。'},
  {name:'天穹星阵',cd:12,tip:'召唤七星，最多命中 7 个敌人，各造成 265% 伤害。全军获得 8% 护盾。'}
]
export const maxSeal=c=>rankOf(Math.min(...c.armor))
export const activeSeal=c=>c.seal&&c.seal<=maxSeal(c)?c.seal:maxSeal(c)
export function equipSeal(c,rank){
  if(!Number.isInteger(rank)||rank<0||rank>maxSeal(c))return false
  c.seal=rank
  return true
}
export function newSeal(rank){
  if(!Number.isInteger(rank)||!WAR_ART[rank])return null
  return {rank,...WAR_ART[rank],pic:armorArt(rank,7),ready:42,repeat:null,casts:0,damage:0,heals:0,shields:0,haste:0,frozen:0}
}
const alive=u=>u.hp>0
const priority=(b,enemies)=>enemies.find(u=>u.uid===b.focus&&b.focusEnd>b.clock)||
  enemies.find(u=>u.boss)||enemies.reduce((a,u)=>u.hp>a.hp?u:a)
const distance=(a,b)=>(b.x-a.x)**2+(b.y-a.y)**2
const position=u=>({x:u.x,y:u.y})
export function pulseSeal(b){
  const w=b.seal
  if(!w||b.pvp||b.mode==='arena'||b.replayOnly||b.won!==null||b.choices.length)return
  if(w.repeat&&w.repeat.wave!==b.wave)w.repeat=null
  const part=w.repeat
  if(b.frame<(part?.frame??w.ready))return
  const foes=b.fronts[1].filter(alive)
  const allies=b.fronts[0].filter(alive)
  const source=allies.filter(u=>u.atk>0).sort((a,d)=>d.atk-a.atk)[0]
  if(!source||!foes.length){w.repeat=null;return}
  const rank=w.rank,beat=part?.beat??0
  const target=part&&foes.find(u=>u.uid===part.target)||priority(b,foes)
  // 独立记账，不给某位英雄重复计算输出。使用军中最高攻击，不继承单位的暴击、穿甲或技能倍率。
  const art={side:0,type:'seal',pic:w.pic,range:0,atk:source.atk,spell:1,crit:0,hp:0}
  const dmg=b.damage,heal=b.healed
  if(!part){
    w.casts++
    w.ready=b.frame+30*w.cd
  }
  w.repeat=null
  const repeat=delay=>{w.repeat={wave:b.wave,target:target.uid,frame:b.frame+delay,beat:beat+1}}
  const protect=(u,n)=>{
    const before=u.barrier
    b.shield(u,n)
    w.shields+=Math.round(u.barrier-before)
  }
  const marks=[]
  const strike=(u,scale)=>{
    marks.push(position(u))
    b.hit(art,u,scale,true,{seal:true})
  }
  let origin=target
  if(rank===1){
    origin=allies.reduce((a,u)=>u.hp/u.max<a.hp/a.max?u:a)
    for(const u of allies){
      marks.push(position(u))
      b.heal(art,u,u.max*.06)
      protect(u,.05)
    }
  }else if(rank===2){
    const direction=beat?-1:1
    const group=foes.filter(u=>direction*(u.x-target.x)>=-35&&Math.abs(u.y-target.y)<=87)
    group.sort((a,d)=>distance(target,a)-distance(target,d))
    for(const u of group.slice(0,6))strike(u,.95)
    if(!beat)repeat(7)
  }else if(rank===3){
    for(const u of foes)if(distance(target,u)<=116**2){
      strike(u,1.3)
      if(alive(u)){b.freeze(u,1.6);w.frozen++}
    }
  }else if(rank===4){
    for(const u of foes)if(Math.abs(target.x-u.x)<=49)strike(u,2.35)
    for(const u of allies)if((u.type==='h'||u.type==='d')&&u.skillCD>0){
      w.haste+=Math.min(1,u.skillCD);u.skillCD=Math.max(0,u.skillCD-1)
    }
  }else if(rank===5){
    strike(target,1.85)
    if(beat<2)repeat(6)
  }else{
    const group=[target,...foes.filter(u=>u!==target).sort((a,d)=>d.hp-a.hp)]
    for(const u of group.slice(0,7))strike(u,2.65)
    for(const u of allies)protect(u,.08)
  }
  w.damage+=b.damage-dmg
  w.heals+=b.healed-heal
  b.emit('seal',{rank,beat,...position(origin),marks,pic:w.pic,name:w.name})
}
export function sealReport(w){
  if(!w?.casts)return ''
  const extras=[[w.heals,'治疗'],[w.shields,'护盾'],[w.frozen,'冻结人次'],[Number(w.haste.toFixed(1)),'减冷却']]
  return [w.name+' ×'+w.casts,...extras.filter(([n])=>n>0).map(([n,title])=>title+' '+n+(title==='减冷却'?' 秒':''))].join('　')
}
