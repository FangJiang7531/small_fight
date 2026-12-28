import {newSeal,pulseSeal} from './war-art.js'
import {riftSpec,showCore,touchCore,expireCore} from './rifts.js'
import {FOES,DRAGONS} from './content.js'
import {clamp,stageInfo,fighters,sum,arr} from './world.js'

// 统一的 30 Hz 逻辑时钟。渲染和服务端都只调用 step，画面帧率与战斗随机序列无关。
export const DT=1/30
export const FIELD={w:420,h:800,top:113,bottom:663}
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const dist=(a,b)=>Math.sqrt(sq(a,b))
const living=x=>x.hp>0
const near=(u,units,r)=>units.filter(x=>living(x)&&sq(u,x)<=r*r)
export function randomStream(seed){
  let a=seed>>>0
  return ()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296}
}
export function difficulty(n){
  const x=Math.max(0,n-1)
  return 1+x*.35+Math.min(x,24)*.11+Math.max(0,x-240)*.06
}
export function enemyConfig(mode,n){
  const tower=mode==='tower',rush=mode==='rush',raid=mode==='raid',trip=mode==='travel'
  const st=stageInfo(n), chapter=st.chapter
  const tier=tower?Math.floor(n*1.18)+3:n
  const area=tower?stageInfo(n*10).chapter:chapter
  const factor=difficulty(tier)*(tower?1.45:rush?.72:raid?.82:trip?.84:1)
  const boss=raid||tower||st.boss||trip
  const waves=raid?1:tower?5:rush?8:trip?2:3
  const size=Math.min(27,9+Math.floor(Math.sqrt(tier)*1.65)+(tier%5))
  const total=arr(waves,i=>(raid?0:rush?size+3:Math.min(36,size+i*2))+(boss&&i===waves-1?1:0))
  return {factor,area,boss,waves,total,foes:area.foes,leader:raid?15:area.boss,field:raid?'ember':rush?'meadow':area.field,
    hp:Math.round((34+Math.min(22,tier))*factor),atk:Math.max(5,Math.round(6.3*factor)),
    time:raid?45:rush?70:tower?120:80}
}
export const bossMoves=['碎地重击','寒霜震荡','岩浆喷涌','末日龙息']
export const WEATHER=[
  ['晴空','视野开阔，部队正常作战。'],
  ['狂风','远程命中额外造成 20% 伤害。'],
  ['炎潮','魔物普攻附带灼烧，治疗可清除。'],
  ['坚岩','魔物护甲提升 12%，弩手可以穿透。'],
  ['急行','魔物的移动速度加快 25%。']
]
export const weatherId=(mode,n)=>mode==='arena'||n<=3?0:Math.floor((n+1)/3)%5

export class Battle{
  constructor({player,opponent=null,mode='story',n=1,seed=1,auto=true,bless=[],view=null,portal=null,bond=null,seal=0}){
    this.mode=mode;this.n=n;this.seed=seed;this.rng=randomStream(seed)
    this.view=view
    this.auto=opponent?true:auto
    this.pvp=!!opponent
    this.seal=opponent||mode==='arena'?null:newSeal(seal)
    this.bond=!opponent&&mode!=='arena'&&bond?.id===player.dragon?bond:null
    this.spec=enemyConfig(mode,n)
    this.portal=mode==='rift'?portal:null
    this.captures=0;this.core=null
    if(this.portal)this.spec=riftSpec(this.spec,this.portal)
    this.field=opponent?'arena':this.spec.field
    this.weather=this.portal?.weather??weatherId(mode,n)
    this.limit=opponent?65:this.spec.time
    this.clock=0;this.frame=0;this.wave=0;this.delay=.25
    this.nextId=1;this.units=[];this.fronts=[[],[]]
    this.warnings=[];this.commands=[];this.bless=[];this.choices=[]
    this.kills=0;this.damage=0;this.bossDamage=0;this.healed=0;this.counter={};this.slain=arr(16,()=>0)
    this.won=null;this.settled=false;this.focus=null;this.focusEnd=0
    this.streak=0;this.maxStreak=0;this.lastDeath=-5
    this.rage=40;this.strikeCD=0;this.banners=[0,0]
    this.intro=false;this.total=opponent?0:sum(this.spec.total)
    this.constellation=opponent?[0,0,0]:player.constellation||[0,0,0]
    this.rageCap=this.constellation[0]>=12?80:100
    if(this.constellation[0]>=5)this.rage+=20
    this.deploy(player,0)
    for(const u of this.fronts[0]){
      if(u.type==='d'&&this.bond){
        u.bond=this.bond
        u.skillMax=this.bond.cd
        u.spell*=this.bond.spell
      }
      if(this.constellation[1]>=5)this.shield(u,.14)
      if(this.constellation[2]>=5)u.skillCD*=.65
      if(this.constellation[2]>=12)u.skillMax*=.88
      if(this.portal?.mask&16)u.skillMax*=1.6
    }
    if(opponent){
      this.deploy(opponent,1);this.total=this.fronts[1].length
      this.wave=1;this.spec.waves=1
    }
    if(mode==='rush')this.cart=this.add({side:0,pic:'chest',name:'矿车',type:'c',hp:Math.round(this.spec.hp*16),atk:0,armor:.2,rate:1,speed:0,range:0,x:210,y:632,id:0})
    for(const k of bless)this.boost(k)
  }
  emit(kind,e){if(this.view)this.view(kind,e)}
  add(base){
    const {side,type,id}=base
    const u={...base,uid:this.nextId++,max:base.hp,crit:base.crit||0,spell:base.spell||1,face:side?-1:1,
      cooldown:this.rng()*.42,frozen:0,burn:0,burnTick:0,burnBy:null,barrier:0,
      stun:0,hit:0,attack:0,walk:false,charged:true,casts:0,spawn:this.clock,skillCD:9999,skillMax:0,
      fly:type==='d'||type==='u'&&id===5||type==='m'&&[3,9,15].includes(id),
      boss:type==='m'&&id>=12,knockX:0,knockY:0}
    if(type==='h'){u.skillMax=base.cd;u.skillCD=1.4+this.rng()*.9}
    if(type==='d'){u.skillMax=11;u.skillCD=3.2}
    if(u.boss){u.skillMax=5.6;u.skillCD=2.5}
    if(type==='m'&&id===11){u.skillMax=5;u.skillCD=2}
    if(type==='m'&&id===6){u.skillMax=5;u.skillCD=2.2}
    this.units.push(u);this.fronts[side].push(u)
    return u
  }
  deploy(p,side){
    const list=fighters(p)
    const front=list.filter(f=>f.range<100), back=list.filter(f=>f.range>=100)
    for(const [line,row] of [front,back].entries()){
      const cols=Math.min(row.length,8)
      row.forEach((f,i)=>{
        const lineNo=Math.floor(i/cols)
        const width=Math.min(330,Math.min(cols,row.length-lineNo*cols)*52)
        const x=210+((i%cols)+.5-Math.min(cols,row.length-lineNo*cols)/2)*width/Math.min(cols,row.length-lineNo*cols)
        const y=491+line*88+lineNo*25
        this.add({...f,side,x:side?420-x:x,y:side?775-y:y})
      })
    }
  }
  nextWave(){
    const i=this.wave++, c=this.spec,final=this.wave===c.waves
    const boss=final&&c.boss||!!(this.portal?.mask&32)
    if(this.portal)showCore(this)
    const num=c.total[i]-(boss?1:0)
    this.emit('wave',{wave:this.wave,boss})
    const count=Math.min(8,num)
    for(let j=0;j<num;j++){
      const id=c.foes[Math.floor(this.rng()*(this.n<3&&this.mode==='story'?Math.min(2+i,c.foes.length):c.foes.length))]
      const col=j%count
      this.monster(id,44+(col+.5)*332/count+(this.rng()-.5)*16,198-Math.floor(j/count)*26+this.rng()*12)
    }
    if(boss)this.boss=this.monster(c.leader,210,143,true)
    this.delay=0
  }
  monster(id,x,y,boss=false){
    const f=FOES[id], c=this.spec,raid=this.mode==='raid'&&boss
    const elite=this.n%20===0&&this.mode==='story'
    const weight=boss?(raid?100:elite?3.1:this.portal?.mask&32?3.96:1.8):1
    const hp=Math.ceil(f.hp*c.hp*weight*(1+.065*(this.wave-1)))
    const atk=Math.ceil(f.atk*c.atk*(boss?1.6:1))
    return this.add({...f,hp,atk,x,y,side:1,type:'m',armor:f.armor+(this.weather===3?.12:0),speed:f.speed*(this.weather===4?1.25:1)})
  }
  boost(k){
    this.bless.push(k)
    for(const u of this.fronts[0]){
      if(k===2)u.atk=Math.round(u.atk*1.28)
      if(k===4)u.rate/=1.32
      if(k===5){this.heal(u,u,u.max*.30);this.shield(u,.25)}
      if(k===7){u.max=Math.ceil(u.max*1.4);u.hp=Math.ceil(u.hp*1.4)}
      if(k===8){u.skillMax*=.72;u.skillCD*=.72}
    }
  }
  choose(k){
    if(!this.choices.includes(k))return false
    this.boost(k);this.choices=[];return true
  }
  offer(){
    const ids=arr(9,i=>i)
    this.choices=arr(3,()=>ids.splice(Math.floor(this.rng()*ids.length),1)[0])
  }
  heal(source,u,amount){
    if(!living(u))return
    if(!u.side&&this.portal?.mask&4)amount*=.25
    const q=Math.min(u.max-u.hp,Math.ceil(amount))
    if(q<=0)return
    u.hp+=q
    if(source.side===0)this.healed+=q
    this.emit('heal',{u,q})
  }
  shield(u,fraction){u.barrier=Math.min(u.max*.65,u.barrier+Math.ceil(u.max*fraction))}
  freeze(u,seconds){u.frozen=Math.max(u.frozen,seconds*(u.boss?.24:1))}
  ignite(a,u){u.burn=3.1;u.burnBy=a;u.burnTick=.82}
  hit(a,b,scale=1,spell=false,flags={}){
    if(!living(b))return
    const player=a.side===0
    const crit=!flags.dot&&!flags.seal&&this.rng()<(a.crit||0)
    const banner=this.banners[a.side]>this.clock?1.22:1
    const armor=a.type==='u'&&a.id===4?0:b.armor
    const cover=b.type!=='u'||b.id!==0?this.fronts[b.side].some(x=>x.type==='u'&&x.id===0&&living(x)&&sq(b,x)<72**2):false
    const base=a.atk*scale*banner*(crit?1.72:1)*(spell?a.spell:1)*(1-armor*(spell?.5:1))*(cover?.85:1)
    const points=Math.max(1,Math.round(base*(this.weather===1&&a.range>100?1.2:1)))
    const blocked=Math.min(b.barrier,points)
    b.barrier-=blocked
    const loss=Math.min(b.hp,points-blocked)
    b.hp-=loss;b.hit=.13
    if(player){
      this.damage+=Math.round(loss)
      if(b.boss)this.bossDamage+=Math.round(loss)
      this.counter[a.pic]=(this.counter[a.pic]||0)+Math.round(loss)
      if(this.bless.includes(1))this.heal(a,a,loss*.10)
    }
    this.emit('hit',{a,b,points,crit,spell,dot:flags.dot,blocked})
    if(!living(b)){
      if(player){
        this.kills++
        if(b.type==='m')this.slain[b.id]++
        this.rage=Math.min(this.rageCap,this.rage+3.1)
        this.streak=this.clock-this.lastDeath<1.55?this.streak+1:1
        this.lastDeath=this.clock;this.maxStreak=Math.max(this.streak,this.maxStreak)
        if(this.bless.includes(3))for(const e of near(b,this.fronts[1],70))this.freeze(e,.9)
      }
      this.emit('death',{u:b})
    }
  }
  target(a,enemies){
    if(!enemies.length)return null
    const rider=a.type==='u'&&a.id===2
    const assassin=a.type==='h'&&a.id===5
    const archer=a.type==='u'&&a.id===1||a.type==='h'&&a.id===1
    let best=1e20,t=null
    for(const b of enemies){
      if(!living(b))continue
      let score=sq(a,b)
      if(a.side===0&&this.focusEnd>this.clock&&this.focus===b.uid&&score<(a.range+185)**2)return b
      if((assassin||rider&&a.charged)&&b.range>100)score*=.15
      if(archer&&b.fly)score*=.12
      if(a.type==='u'&&a.id===4&&b.boss)score*=.18
      if(b.type==='c'&&a.id%3===0)score*=.05
      if(score<best){best=score;t=b}
    }
    return t
  }
  tap(x,y){
    if(this.pvp||this.won!==null||this.choices.length)return false
    if(this.core&&touchCore(this,x,y))return true
    let b=null,d=65**2
    for(const e of this.fronts[1]){
      const k=sq({x,y:y+18},e)
      if(living(e)&&k<d){b=e;d=k}
    }
    if(!b)return false
    this.focus=b.uid;this.focusEnd=this.clock+3.5
    const h=this.fronts[0].find(u=>u.type==='h')||this.fronts[0][0]
    if(h&&this.strikeCD<=0){
      this.hit(h,b,.64,true)
      this.rage=Math.min(this.rageCap,this.rage+6)
      this.strikeCD=.22
      this.emit('tap',{x:b.x,y:b.y})
    }
    return true
  }
  ultimate(){
    if(this.rage<this.rageCap||this.pvp||!this.fronts[1].some(living)||this.won!==null||this.choices.length)return false
    const a=this.fronts[0].filter(living).sort((a,b)=>b.atk-a.atk)[0]
    if(!a)return false
    this.rage=0
    this.emit('cast',{a,id:10,name:'天罚雷霆',x:210,y:300,all:true})
    for(const b of this.fronts[1]){this.hit(a,b,3.5,true);this.freeze(b,.55)}
    return true
  }
  request(uid){
    const a=this.fronts[0].find(u=>u.uid===uid)
    if(this.pvp||!a||this.won!==null||this.choices.length||a.skillCD>0||a.stun>0||a.frozen>0)return false
    const t=this.target(a,this.fronts[1])
    return t?this.special(a,t,true):false
  }
  special(a,b,manual=false){
    if(a.skillCD>0||!living(a)||!living(b))return false
    const enemies=this.fronts[1-a.side],friends=this.fronts[a.side]
    const id=a.id
    if(a.type==='h'){
      if([0,3].includes(id)&&dist(a,b)>108)return false
      if(!manual&&id===4&&!friends.some(u=>living(u)&&u.hp<u.max*.87))return false
      if(id===0){
        for(const e of near(a,enemies,115))this.hit(a,e,3.1,true)
        this.shield(a,.18)
      }else if(id===1){
        const targets=enemies.filter(living).sort((u,v)=>Number(v.fly)-Number(u.fly)||sq(u,b)-sq(v,b)).slice(0,8)
        for(const e of targets){this.emit('shot',{a,b:e,spell:true});this.hit(a,e,2.05,true)}
      }else if(id===2){
        for(const e of near(b,enemies,114)){this.hit(a,e,3.8,true);this.ignite(a,e)}
      }else if(id===3){
        for(const e of near(a,enemies,118)){
          this.hit(a,e,2.3,true);e.stun=e.boss?.4:1.6
          e.knockX=(e.x-a.x)*2;e.knockY=(e.y-a.y)*2
        }
      }else if(id===4){
        for(const u of friends){this.heal(a,u,a.atk*a.spell*1.85);u.burn=0}
      }else if(id===5){
        b=enemies.filter(living).sort((u,v)=>u.hp/u.max-v.hp/v.max||v.range-u.range)[0]
        this.hit(a,b,5.6,true)
        if(b.type==='m'&&!b.boss&&b.hp/b.max<.2)this.hit(a,b,100,true)
      }else if(id===6){
        for(const e of enemies)if(Math.abs(e.x-b.x)<70)this.hit(a,e,2.9,true)
        this.banners[a.side]=this.clock+4
      }else if(id===7){
        for(const e of enemies){this.hit(a,e,2.35,true);this.freeze(e,1.8)}
      }else if(id===8){
        for(const u of friends)this.shield(u,.2)
        for(const e of near(a,enemies,150))this.hit(a,e,3.2,true)
      }
      this.emit('cast',{a,id,manual,name:a.skill,x:[0,3,4,8].includes(id)?a.x:b.x,y:[0,3,4,8].includes(id)?a.y:b.y,all:id===7})
    }else if(a.type==='d'){
      const path=a.bond?.path||0,art=a.bond?.art||DRAGONS[id],before=this.kills
      let strikes=[]
      if(id===2){
        for(const u of friends)if(living(u)){
          this.heal(a,u,u.max*[.26,.34,.20][path]*(a.bond?.spell||1))
          this.shield(u,path===1?.18:.12)
          if(path===1)u.burn=u.frozen=u.stun=0
          if(path===2&&u.type==='h')u.skillCD=Math.max(0,u.skillCD-2)
        }
        if(path===2)this.banners[a.side]=Math.max(this.banners[a.side],this.clock+4)
      }else{
        for(const e of enemies){
          this.hit(a,e,id===0?[3.7,4.5,2.8][path]:2.35,true)
          if(id===0)this.ignite(a,e)
          else this.freeze(e,[2.2,3.4,1.6][path])
        }
        if(path===1){
          if(id===0)this.rage=Math.min(this.rageCap,this.rage+(this.kills-before)*2)
          else for(const u of friends)if(living(u))this.shield(u,.1)
        }
        if(path===2){
          strikes=enemies.filter(living).sort((u,v)=>(id===0?Number(v.boss)-Number(u.boss):0)||v.hp-u.hp).slice(0,id===0?1:3)
          for(const e of strikes)this.hit(a,e,id===0?9:4,true)
        }
      }
      this.emit('cast',{a,id:11+id,manual,name:art.skill,path,strikes,icon:art.icon,x:210,y:310,all:true})
    }else if(a.boss){
      const r=a.id===15?126:96
      this.warnings.push({x:b.x,y:b.y,r,a,t:.99,name:bossMoves[a.id-12]})
      this.emit('warning',{u:a,name:bossMoves[a.id-12]})
    }else if(a.type==='m'&&id===11){
      for(const u of near(a,friends,110))this.heal(a,u,a.atk*1.8)
    }else if(a.type==='m'&&id===6){
      if(dist(a,b)>68)return false
      for(const u of near(a,enemies,72))this.hit(a,u,1.22,true)
      this.emit('pulse',{x:a.x,y:a.y,r:72,ink:'#ff9f34'})
    }else return false
    a.attack=.26;a.casts++;a.skillCD=a.skillMax
    return true
  }
  basic(a,b){
    const soldier=a.type==='u',hero=a.type==='h'
    const charge=soldier&&a.id===2&&a.charged
    a.cooldown=a.rate;a.attack=.23;a.charged=false
    if(a.range>100)this.emit('shot',{a,b})
    this.hit(a,b,charge?3:1)
    if(soldier&&(a.id===3||a.id===5)||hero&&a.id===2||a.boss){
      const r=a.boss?58:54
      for(const u of near(b,this.fronts[b.side],r))if(u!==b)this.hit(a,u,.50)
      this.emit('pulse',{x:b.x,y:b.y,r,ink:a.boss?'#ff9466':'#8cdbff'})
    }
    if(a.type==='m'&&(a.id===9||this.weather===2)||!a.side&&this.bless.includes(6))this.ignite(a,b)
    if(a.type==='m'&&a.id===8&&this.rng()<.22)this.freeze(b,.52)
    if(a.side===0&&this.bless.includes(0)&&this.rng()<.25){
      for(const e of near(b,this.fronts[1],98).filter(e=>e!==b).slice(0,2)){
        this.hit(a,e,.8,true);this.emit('shot',{a:b,b:e,spell:true})
      }
    }
  }
  updateUnit(a){
    if(!living(a))return
    for(const k of ['hit','attack','frozen','stun','cooldown','skillCD'])if(a[k]>0)a[k]-=DT
    a.walk=false
    if(a.burn>0){
      a.burn-=DT;a.burnTick-=DT
      if(a.burnTick<=0){a.burnTick+=1;this.hit(a.burnBy,a,.28,true,{dot:true})}
    }
    if(a.stun>0||a.frozen>0||!living(a)||a.type==='c')return
    const t=this.target(a,this.fronts[1-a.side])
    if(!t){
      const mid=a.side?230:500
      if(Math.abs(a.y-mid)>50){a.y+=Math.sign(mid-a.y)*a.speed*DT;a.walk=true}
      return
    }
    const d=Math.max(.01,dist(a,t)),vel=a.speed*DT
    if(Math.abs(t.x-a.x)>7)a.face=Math.sign(t.x-a.x)
    if(a.skillCD<=0&&(this.auto||this.pvp||a.side===1)&&this.special(a,t))return
    if(d>a.range+(t.boss?20:6)){
      a.x+=(t.x-a.x)/d*vel;a.y+=(t.y-a.y)/d*vel;a.walk=true
    }else if(a.cooldown<=0)this.basic(a,t)
  }
  separate(){
    for(const line of this.fronts){
      for(let i=0;i<line.length;i++){
        const a=line[i]
        for(let j=i+1;j<line.length;j++){
          const b=line[j]
          const dx=a.x-b.x,dy=a.y-b.y,d2=dx*dx+dy*dy
          const r=a.boss||b.boss?42:(a.type==='h'||b.type==='h'?30:21)
          if(d2>=r*r||!d2)continue
          const d=Math.sqrt(d2),scale=(r-d)*.21/d
          if(a.type!=='c'){a.x+=dx*scale;a.y+=dy*scale}
          if(b.type!=='c'){b.x-=dx*scale;b.y-=dy*scale}
        }
        a.x=clamp(a.x+a.knockX*DT,23,397);a.y=clamp(a.y+a.knockY*DT,FIELD.top,FIELD.bottom)
        a.knockX*=.85;a.knockY*=.85
      }
    }
  }
  step(){
    if(this.won!==null||this.choices.length)return
    this.frame++;this.clock=this.frame*DT
    if(this.core)expireCore(this)
    // 高练度队伍有时在刷怪的同一帧就清空一波。达成双核前，保留原有的
    // 星核倒计时。清场期间不继续结算灼烧，也不让技能或怒气借机充能。
    if(this.portal&&!this.fronts[1].length){
      if(this.core&&this.clock<this.limit){
        this.delay=Math.max(0,this.delay-DT)
        return
      }
      if(this.wave===this.spec.waves){this.won=true;return}
    }
    this.strikeCD-=DT;this.rage=Math.min(this.rageCap,this.rage+DT*4)
    if(!this.pvp&&!this.fronts[1].length){
      this.delay-=DT
      if(this.delay<=0&&this.wave<this.spec.waves)this.nextWave()
    }
    if(this.seal)pulseSeal(this)
    if(!this.pvp&&this.auto&&this.rage>=this.rageCap&&this.fronts[1].some(living))this.ultimate()
    for(const w of this.warnings){
      w.t-=DT
      if(w.t<=0&&living(w.a)){
        for(const b of near(w,this.fronts[0],w.r)){
          this.hit(w.a,b,2.25,true)
          if(w.a.id===13)this.freeze(b,.95)
          if(w.a.id>=14)this.ignite(w.a,b)
        }
        this.emit('pulse',{...w,ink:'#ff684a'})
      }
    }
    this.warnings=this.warnings.filter(w=>w.t>0&&living(w.a))
    const old=this.fronts[1].length
    // 轮换先手，避免固定首帧先手差随着回合积累。
    const first=(this.frame+this.seed)&1
    for(const a of this.fronts[first])this.updateUnit(a)
    for(const a of this.fronts[1-first])this.updateUnit(a)
    if(this.units.some(u=>!living(u))){
      this.units=this.units.filter(living)
      this.fronts=this.fronts.map(side=>side.filter(living))
    }
    this.separate()
    if(!this.fronts[0].length||this.cart&&!living(this.cart))this.won=false
    else if(!this.fronts[1].length&&this.wave===this.spec.waves){
      if(!this.core||this.captures>=2||this.clock>=this.limit)this.won=true
    }
    else if(this.clock>=this.limit){
      this.won=this.pvp?sum(this.fronts[0].map(u=>u.hp))>sum(this.fronts[1].map(u=>u.hp)):false
    }else if(old&&!this.fronts[1].length&&!this.pvp){
      if(this.captures>=2)this.core=null
      this.delay=.7
      if(this.mode==='tower'&&[1,3].includes(this.wave))this.offer()
      for(const u of this.fronts[0]){
        this.heal(u,u,u.max*(this.constellation[1]>=12?.14:.06));u.charged=true
        if(u.y<295)u.y+=66
      }
    }
    if(this.won!==null)this.core=null
  }
  report(){
    return {win:this.won,kills:this.kills,frames:this.frame,damage:this.damage,healed:this.healed,streak:this.maxStreak,slain:this.slain.slice(),bossDamage:this.bossDamage}
  }
}
export function resolveBattle(options,choice=0){
  const b=new Battle(options)
  while(b.won===null){
    if(b.choices.length)b.choose(b.choices[choice])
    b.step()
  }
  return b
}
