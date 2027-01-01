// 巡夜以 30 次 / 秒的固定步长推进。绘制只消费表现事件，不参与碰撞或存档。
import {FOES} from '../content.js'
import {RUNS,W,H,FPS,ARTS,INITIAL,evolved,levelMarks} from './book.js'
export const clip=(n,min,max)=>Math.max(min,Math.min(max,n))
const square=(a,b)=>(b.x-a.x)**2+(b.y-a.y)**2
const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
const unit=(a,s)=>({dx:Math.cos(a)*s,dy:Math.sin(a)*s})
const sum=(x,y,r,a)=>({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r})
const center={x:W/2,y:H/2}
const anchored=(e,r=13)=>{e.x=clip(e.x,r,W-r);e.y=clip(e.y,r,H-r)}
export const slashTime=8
export const seconds=b=>Math.ceil((b.m.limit*FPS-b.tick)/FPS)
export const DODGE=1,NOVA=2,PICK=3,MOVE=0
export const maxTick=Math.max(...RUNS.map(r=>r.limit))*FPS
export function hintArts(b){
  return ARTS.map((skill,i)=>{
    const test=b.arts.slice()
    test[i]++
    return {skill,i,lv:b.arts[i],next:ARTS.filter((_,k)=>!evolved(b.arts,k)&&evolved(test,k))}
  }).filter(e=>e.lv<3)
}
export class WatchRun{
  constructor(params){
    this.dragon=params.dragon??-1
    this.params={id:params.id,pilot:params.pilot,dragon:this.dragon,max:params.max,pct:params.pct}
    const {id,pilot,max,pct}=params
    this.m=RUNS[id];this.pilot=pilot;this.tick=0
    this.p={...center,hp:max,max,face:1,inv:0,dx:0,dy:0,aim:-Math.PI/2,ward:pilot===8?3:0}
    this.stage='active';this.reason='';this.finished=false
    this.kills=0;this.hits=0;this.level=0;this.xp=0;this.combo=0;this.until=0;this.record=0
    this.damage=Array(8).fill(0);this.factor=pct/100
    this.arts=Array(6).fill(0);this.arts[INITIAL[pilot]]=1
    this.dash=0;this.dashes=0;this.casts=0;this.energy=30
    this.skills=[0,18,33,24,0,150];this.volley=0
    this.mobs=[];this.arrows=[];this.shots=[];this.risks=[];this.motes=[];this.fire=[]
    this.index=0;this.next=13;this.captain=null;this.slots=[];this.log=[];this.emit=null
    this.revolve()
  }
  get ready(){return this.stage==='active'&&this.p.hp>0}
  get stars(){
    if(this.stage!=='won')return 0
    return 1+(this.hits<=this.m.cap?2:0)+(this.kills>=this.m.quota?4:0)
  }
  get dashWait(){return this.pilot===5?60:104}
  command(key,a=0,b=0){
    const p=this.p,t=this.tick
    if(key===PICK){
      if(this.stage!=='choose'||!Number.isInteger(a)||!ARTS[a]||this.arts[a]>=3)return false
      const old=this.arts.slice()
      this.arts[a]++;this.level++;this.stage='active'
      this.skills[a]=Math.min(this.skills[a],this.tick+4)
      const bloom=ARTS.findIndex((_,i)=>evolved(this.arts,i)&&!evolved(old,i))
      this.emit?.('learn',{id:a,bloom})
      this.revolve()
    }else if(!this.ready)return false
    else if(key===MOVE){
      if(!Number.isFinite(a)||!Number.isFinite(b))return false
      a=Math.round(clip(a,-100,100));b=Math.round(clip(b,-100,100))
      if(a===p.dx&&b===p.dy)return false
      // 为同一帧的停步、冲刺、大招、升阶保留指令空间。连续触屏抖动不应使可用存档失效。
      if((a||b)&&(this.log.at(-11)?.[0]===t||this.log.length>=maxTick*2-96))return false
      p.dx=a;p.dy=b
      if(a||b){p.aim=Math.atan2(b,a);if(a)p.face=a>0?1:-1}
      // 指令在固定步长的边界采样，保留停步时的朝向，用于下一次冲刺。
    }else if(key===DODGE){
      if(this.dash>0)return false
      this.dash=this.dashWait;this.dashes++
      this.p.inv=Math.max(this.p.inv,15)
      this.sliding={...unit(p.aim,10.3),left:slashTime}
      this.emit?.('dash',{...p})
      if(this.pilot===0)this.blast(p,75,48,0)
    }else if(key===NOVA){
      if(this.energy<100)return false
      this.energy=0;this.casts++
      this.emit?.('nova',{...p,dragon:this.dragon})
      this.p.inv=Math.max(this.p.inv,33);this.shots=[]
      this.blast(p,680,(85+this.level*5)*(this.dragon===0?1.32:1),6)
      if(this.dragon===2)this.heal(Math.round(p.max*.2))
      for(const e of this.mobs){
        e.slow=Math.max(24,e.slow)
        if(this.dragon===1)e.freeze=Math.max(e.freeze,e.boss?12:45)
      }
    }else return false
    this.log.push([t,key,a,b])
    return true
  }
  spawn(boss=false){
    const m=this.m,i=this.index++,t=this.tick/FPS
    const pool=m.ward.foes
    let id=boss?m.chief:pool[(i*5+Math.floor(i/6)*3+m.id)%pool.length]
    if(!boss){
      if(t<4&&!m.id)id=0
      if(m.id===1&&i%4===2)id=3
      if(m.id===2&&i%6===4)id=5
      if(m.id===5&&i%3===1)id=2
      if(m.id===6&&i%5===4)id=7
      if(m.id===9&&i%8===5)id=11
    }
    const def=FOES[id],hard=1+.061*m.id,elite=!boss&&i>=10&&(i+2)%16===0
    const radius=boss?23:elite?16:id===7||id===8?13:9.5
    const theta=i*2.399963+m.id+Math.sin(t*.41)
    const pos=boss?{x:180,y:-18}:sum(180,H/2,Math.min((W/2+18)/Math.max(.01,Math.abs(Math.cos(theta))),(H/2+18)/Math.max(.01,Math.abs(Math.sin(theta)))),theta)
    const hp=Math.round(boss?(630+m.id*88)*(m.id%4===3?1.32:1):(16+Math.min(9,t*.21))*def.hp*hard*(elite?2.7:1))
    const speed=(boss?29:def.speed*(elite?.72:.68))*(1+.026*m.id)
    const mob={id,...pos,uid:i,max:hp,hp,speed,boss,elite,r:radius,slow:0,freeze:0,
      flash:0,cd:boss?49:30+i%49,blade:0,face:1}
    if(boss){this.captain=mob;this.emit?.('chief',mob)}
    this.mobs.push(mob)
  }
  hit(e,n,k){
    if(e.hp<=0)return
    const value=Math.round(n*this.factor)
    this.damage[k]+=Math.min(value,e.hp);e.hp-=value;e.flash=3
    this.emit?.('hit',{x:e.x,y:e.y,n:value,k,dead:e.hp<=0,big:e.elite||e.boss})
    if(e.hp>0)return
    this.kills++;this.combo=this.tick>this.until?1:this.combo+1
    this.until=this.tick+47
    this.record=Math.max(this.record,this.combo)
    this.energy=Math.min(100,this.energy+(e.elite?15:3))
    this.motes.push({x:e.x,y:e.y,v:e.elite?3:1,t:this.tick})
    if(e.elite)this.heal(9)
  }
  hurt(danger){
    const p=this.p
    if(p.inv||p.hp<=0)return
    if(p.ward>0){p.ward--;p.inv=16;this.emit?.('shield',p);return}
    const harm=Math.round((danger+this.m.id*.47)*(this.pilot===3?.8:1))
    this.hits++;p.inv=22;p.hp=Math.max(0,p.hp-harm)
    this.emit?.('hurt',{...p,n:harm})
  }
  heal(n){
    const p=this.p,add=Math.min(p.max-p.hp,Math.round(n*(this.pilot===4?1.5:1)))
    if(add<=0||p.hp<=0)return
    p.hp+=add;this.emit?.('heal',{...p,n:add})
  }
  blast(o,r,n,k){
    if(k!==6)this.emit?.('ring',{x:o.x,y:o.y,r,k})
    for(const e of this.mobs)if(e.hp>0&&square(e,o)<(r+e.r)**2)this.hit(e,n,k)
  }
  nearest(from,excluded=null){
    let mark=null,dist=Infinity
    for(const e of this.mobs){
      if(e.hp<=0||excluded?.includes(e))continue
      const d=square(e,from)
      if(d<dist){dist=d;mark=e}
    }
    return mark
  }
  revolve(){
    this.slots=[]
    const a=this.arts,l=a[0],glow=evolved(a,0)
    if(!l)return
    const n=1+l+(glow?3:0),spin=this.tick*(glow?.112:.084)
    for(let i=0;i<n;i++){
      const theta=i*Math.PI*2/n+spin
      this.slots.push({...sum(this.p.x,this.p.y,glow&&i%2?77:44+l*3,theta),theta})
    }
  }
  fireSkills(){
    const t=this.tick,p=this.p,a=this.arts,l=this.skills
    if(a[5]&&t>=l[5]){l[5]=t+150;this.heal(a[5]*5+1)}
    this.revolve()
    for(const e of this.mobs)if(e.hp>0&&e.blade<=t&&this.slots.some(o=>square(e,o)<(e.r+11)**2)){
      this.hit(e,16+7*a[0],0);e.blade=t+7
      if(!e.boss&&a[0]===3){const v=unit(angle(p,e),9);e.x+=v.dx;e.y+=v.dy}
    }
    const mark=this.nearest(p)
    if(!mark)return
    if(t>=l[4]&&square(p,mark)<(165+(this.pilot===1?40:0)+a[4]*12)**2){
      l[4]=t+(this.pilot===1?8:10);this.volley++
      const facing=angle(p,mark)
      const extra=a[4]===3?2:a[4]?1:0
      if(!p.dx)p.face=mark.x>=p.x?1:-1
      for(let j=-extra;j<=extra;j++){
        this.arrows.push({x:p.x,y:p.y,...unit(facing+j*.22,10.8),theta:facing+j*.22,life:48,
          left:1+(this.pilot===1?1:0)+(a[4]>=2?1:0),struck:[],damage:(!j?26:15)+(a[4]===3?9:0)+this.level})
      }
    }
    if(a[1]&&t>=l[1]){
      l[1]=t+Math.round((39-a[1]*3)*(this.pilot===2?.75:1))
      const path=[],max=1+2*a[1],light=evolved(a,1)
      let target=a[1]===3&&this.captain?.hp>0?this.captain:mark
      while(target&&path.length<max){
        path.push(target)
        this.hit(target,(19+6*a[1])*(light&&target.slow?2:1),1)
        const next=this.nearest(target,path)
        if(!next||square(next,target)>(107+23*a[1])**2)break
        target=next
      }
      this.emit?.('bolt',{path:[p,...path].map(({x,y})=>({x,y})),light})
    }
    if(a[2]&&t>=l[2]){
      l[2]=t+72-10*a[2]
      const light=evolved(a,2),r=71+a[2]*19+(this.pilot===7?30:0)+(light?38:0)
      let touched=0
      for(const e of this.mobs)if(e.hp>0&&square(p,e)<(r+e.r)**2){
        e.slow=49;e.freeze=e.boss?0:a[2]===3?26:a[2]===2?14:0;touched++
      }
      if(light&&touched)this.heal(4)
      this.blast(p,r,9+9*a[2],2)
    }
    if(a[3]&&t>=l[3]){
      l[3]=t+52-a[3]*4
      const path=[]
      for(let j=0;j<a[3]+(this.pilot===6?1:0);j++){
        const e=this.nearest(p,path)||path[0]
        if(!e)break
        path.push(e)
        this.fire.push({x:e.x,y:e.y,r:36+5*a[3],at:t+8+3*j,glow:evolved(a,3)})
      }
    }
  }
  advance(){
    const p=this.p,s=this.sliding
    if(p.inv)p.inv--
    if(this.dash)this.dash--
    if(s?.left){
      s.left--;p.x+=s.dx;p.y+=s.dy
    }else{
      const speed=(112+(this.arts[5]>1?16:0))/Math.max(100,Math.hypot(p.dx,p.dy))/FPS
      p.x+=p.dx*speed;p.y+=p.dy*speed
    }
    anchored(p,17)
    if(this.tick%4===0)this.energy=Math.min(100,this.energy+.54)
    if(this.tick>=this.next){
      const difficulty=this.m.id
      const count=Math.min(7,2+Math.floor(this.tick/258)+Math.floor(difficulty/5))
      for(let i=0;i<count&&this.mobs.length<86;i++)this.spawn()
      this.next+=Math.max(15,23-Math.floor(difficulty/2))
    }
    if(!this.captain&&this.tick>=this.m.arrival*FPS)this.spawn(true)
  }
  missiles(){
    const t=this.tick,p=this.p
    for(const shot of this.arrows){
      shot.x+=shot.dx;shot.y+=shot.dy;shot.life--
      for(const e of this.mobs){
        if(e.hp<=0||shot.struck.includes(e.uid)||square(e,shot)>(7+e.r)**2)continue
        this.hit(e,shot.damage,4);shot.struck.push(e.uid)
        if(--shot.left===0)break
      }
    }
    this.arrows=this.arrows.filter(v=>v.left>0&&v.life>0&&v.x>-12&&v.x<W+12&&v.y>-12&&v.y<H+12)
    for(const fire of this.fire){
      if(t===fire.at)this.blast(fire,fire.r,35+8*this.arts[3],3)
      if(fire.glow&&t>fire.at&&(t-fire.at)%9===0)this.blast(fire,fire.r*.84,16,3)
    }
    this.fire=this.fire.filter(o=>t<o.at+(o.glow?46:1))
    for(const s of this.shots){
      s.x+=s.dx;s.y+=s.dy;s.life--
      if(square(s,p)<(9+s.r)**2){s.life=0;this.hurt(s.boss?13:8)}
    }
    this.shots=this.shots.filter(v=>v.life>0&&v.x>-8&&v.x<W+8&&v.y>-8&&v.y<H+8)
  }
  danger(){
    const p=this.p,t=this.tick,m=this.m
    if(m.zone>0&&t>110&&t%(m.zone===1?147:m.id===10?74:105)===0){
      this.risks.push({x:p.x,y:p.y,r:m.zone===1?52:41,at:t+35,frost:m.zone===1})
    }
    for(const v of this.risks)if(v.at===t){
      const impact=v.line?Math.abs((p.x-v.x)*v.dy-(p.y-v.y)*v.dx)<v.r+7&&
        (p.x-v.x)*v.dx+(p.y-v.y)*v.dy>=-8:square(v,p)<(v.r+6)**2
      if(impact)this.hurt(v.line?19:14)
      this.emit?.('strike',v)
    }
    this.risks=this.risks.filter(v=>v.at>t)
    for(const e of this.mobs){
      if(e.hp<=0)continue
      if(e.flash)e.flash--
      if(e.slow)e.slow--
      if(e.freeze){e.freeze--;continue}
      const r=Math.hypot(p.x-e.x,p.y-e.y),theta=angle(e,p)
      e.face=p.x>=e.x?1:-1
      const archer=[5,9,11].includes(e.id)
      if((e.id===2||e.id===3)&&e.uid%3===1&&r<155&&r>60&&!e.rush){
        e.rush=angle(e,p);e.charge=25
        this.emit?.('pounce',{...e})
      }
      if(e.charge>0){
        if(--e.charge>11)continue
        const j=unit(e.rush,6)
        e.x+=j.dx;e.y+=j.dy
      }
      if(archer&&r<213&&--e.cd<=0){
        e.cd=78
        if(e.id===11){
          for(const ally of this.mobs)if(ally.hp>0&&!ally.boss&&square(e,ally)<88**2)ally.hp=Math.min(ally.max,ally.hp+9)
          this.emit?.('ring',{...e,r:88,k:5})
        }else this.shots.push({x:e.x,y:e.y,...unit(theta,3.5),life:113,r:4})
      }
      if(e.boss&&--e.cd<=0){
        e.cd=m.id%4===3?67:84
        if(e.id===12||e.id===15)this.risks.push({x:e.x,y:e.y,r:17,...unit(theta,1),line:true,at:t+32})
        else this.risks.push({x:p.x,y:p.y,r:64,frost:e.id===13,at:t+34})
        const count=e.id===15?12:e.id===13?9:6
        for(let j=0;j<count;j++)this.shots.push({x:e.x,y:e.y,...unit(theta+j*Math.PI*2/count,2.5),r:5,life:165,boss:true})
      }
      const pace=e.speed/FPS*(e.slow?(e.boss?.79:.43):1)*(archer&&r<135?.14:1)
      e.x+=Math.cos(theta)*pace;e.y+=Math.sin(theta)*pace
      if(e.boss&&e.y<26)e.y+=1.4
      if(r<e.r+9){this.hurt(e.boss?17:e.elite?13:9);if(!e.boss){e.x-=Math.cos(theta)*5;e.y-=Math.sin(theta)*5}}
    }
    this.mobs=this.mobs.filter(e=>e.hp>0)
  }
  gems(){
    const t=this.tick,p=this.p,range=52+this.arts[5]*35
    for(const v of this.motes){
      const d=Math.hypot(p.x-v.x,p.y-v.y)
      if(d<14||t-v.t>94){this.xp+=v.v;v.v=0}
      else if(d<=range||t-v.t>58){v.x+=14*(p.x-v.x)/d;v.y+=14*(p.y-v.y)/d}
    }
    this.motes=this.motes.filter(v=>v.v)
  }
  step(){
    if(!this.ready)return
    this.tick++
    this.advance();this.fireSkills();this.missiles()
    if(this.captain?.hp<=0){this.stage='won';return}
    this.danger();this.gems()
    if(!this.p.hp){this.stage='lost';this.reason='生命用尽'}
    else if(this.tick>=this.m.limit*FPS){this.stage='lost';this.reason='信标熄灭'}
    else if(this.xp>=levelMarks[this.level])this.stage='choose'
  }
  save(){return {...this.params,tick:this.tick,log:this.log.map(r=>r.slice())}}
}

// 存档只留输入与初始数值。恢复时复演，不接受外部提供的击杀、奖励或敌人状态。
export function rewind(data){
  const b=new WatchRun(data)
  let k=0
  while(b.tick<=data.tick){
    while(data.log[k]?.[0]===b.tick){
      const [,op,x,y]=data.log[k++]
      if(!b.command(op,x,y))return null
    }
    if(b.tick===data.tick)break
    if(!b.ready)return null
    b.step()
  }
  if(k!==data.log.length||!['choose','active'].includes(b.stage))return null
  return b
}
