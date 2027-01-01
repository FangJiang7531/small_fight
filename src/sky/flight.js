// 独立于绘制的 60 Hz 飞行模拟。坐标按 420 × 800 的竖屏设计。
// 旋翼、风痕和命中闪光由显示层消费事件，帧率和画质不参与碰撞计算。
import {randomStream} from '../battle.js'
import {clamp} from '../world.js'
import {FLIGHT_TYPES} from './chart.js'

export const STEP=1/60
export const CORE=6
const TAU=2*Math.PI
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const foeHp=[14,21,16,45,32,76]
const foeRadius=[17,18,18,22,20,26]
const patterns=[[0,0,1,2,0,3],[1,0,1,2,1,3],[2,0,1,2,3,2],[3,1,3,2,0,3]]
export const waveKind=(route,index)=>patterns[route.group][index%6]
const moveToward=(u,x,y,max)=>{
  const dx=x-u.x,dy=y-u.y,f=Math.min(1,max/Math.max(.00001,Math.hypot(dx,dy)))
  u.x+=dx*f;u.y+=dy*f
}

export class Flight{
  constructor(route,dragon,power=1,emit=()=>{}){
    this.route=route;this.dragon=dragon;this.power=power;this.emit=emit
    this.rng=randomStream(route.seed);this.tick=0;this.time=0;this.id=0
    this.p={x:210,y:589,dx:210,dy:589,hp:6,max:6,shield:false,guard:0,bank:0}
    this.foes=[];this.orbs=[];this.shots=[];this.drops=[];this.lines=[]
    this.ice=0;this.fire=0;this.heat=0;this.boost=0;this.delay=0;this.charge=40
    this.kills=0;this.score=0;this.hits=0;this.combo=0;this.longest=0;this.comboUntil=0
    this.wave=0;this.next=.95;this.boss=null;this.enter=.95+3*route.waves
    this.limit=this.enter+34;this.won=null;this.casts=0;this.settled=false
    this.assist=false
  }
  move(x,y){
    if(this.won!==null||!Number.isFinite(x)||!Number.isFinite(y))return
    this.p.dx=clamp(x,24,396);this.p.dy=clamp(y,220,657)
  }
  spawn(type,x,y,extra={}){
    const t=this.route.tier,boss=type>5
    const hp=boss?490+t*45:foeHp[type]*(1+t*.046)
    const f={uid:++this.id,type,x,y,origin:x,r:boss?51:foeRadius[type],hp,max:hp,boss,
      pulse:0,age:0,angle:this.rng()*TAU,shot:.98+this.rng()*.4,volley:0,...extra}
    this.foes.push(f)
    return f
  }
  squad(){
    const {tier,zone}=this.route,w=this.wave++
    const kind=waveKind(this.route,w),mirror=w%2===0
    const type=(id)=>id===1&&zone===1?4:id
    const n=tier>=12?7:6
    this.emit('wave',this.wave)
    if(kind===0){
      for(let i=0;i<n;i++)this.spawn(i%2?type(1):0,48+324*i/(n-1),-26-Math.abs(i-(n-1)/2)*34)
    }else if(kind===1){
      for(let i=0;i<n;i++)this.spawn(i%2?0:2,mirror?42+i*48:378-i*48,-25-i*48,{drift:mirror?1:-1})
    }else if(kind===2){
      for(let i=0;i<5;i++)this.spawn(i%2===1?3:zone===2?4:type(1),58+i*76,-29-i%2*64)
    }else{
      this.spawn(5,mirror?132:288,-50)
      for(const side of [-1,1])for(let i=0;i<2;i++)this.spawn(i?type(1):0,210+side*(60+86*i),-125-55*i)
    }
    for(let j=0;j<2+Math.floor(tier/8);j++){
      this.spawn(0,mirror?77+j*77:343-j*77,-238-30*(j%2),{scout:true})
    }
    this.next+=3
  }
  callBoss(){
    this.boss=this.spawn(6+this.route.zone,210,-80,{shot:2.15})
    this.emit('boss',this.boss)
  }
  line(x,width){
    this.lines.push({x:clamp(x,width,420-width),width,warn:1.15,time:1.51})
    this.emit('alert')
  }
  shoot(f){
    const p=this.p,t=this.route.tier,angle=Math.atan2(p.y-f.y,p.x-f.x)
    const speed=149+t*3.5
    const fire=(a,rate=1,r=7)=>{
      this.orbs.push({x:f.x,y:f.y+f.r*.45,vx:Math.cos(a)*speed*rate,vy:Math.sin(a)*speed*rate,r,age:0})
    }
    const fan=(k,a,dist,rate)=>{for(let i=0;i<k;i++)fire(a+dist*(i-(k-1)/2),rate)}
    const v=f.volley++
    if(f.boss){
      f.shot=1.56-t*.026
      if(f.type===6){
        // 逐日凰交替打出瞄准扇与横向火幕。
        if(v%3===2){
          this.line(p.x,32)
          fan(5,TAU/4,.33,.86)
        }else fan(5+2*(v%2),angle,.24,.91)
      }else if(f.type===7){
        // 冰峡以留有缺口的两圈同心弹为主。
        if(v%3===1){this.line(p.x-53,28);this.line(p.x+53,28)}
        else for(let i=0;i<16;i++)fire(i*TAU/16+v*.27,i%2?.6:.91,8)
        if(v%3!==1)fire(angle,1.13,10)
      }else{
        // 龙王在半血以下会在预警带两侧补射。
        if(v%4===2||v%4===3){
          this.line(p.x,28)
          if(f.hp<f.max/2)this.line(p.x<210?p.x+136:p.x-136,26)
        }
        for(let i=0;i<9;i++)fire(i*TAU/9+v*.85,.77)
        fan(f.hp<f.max/2?5:3,angle,.21,1.02)
      }
    }else{
      f.shot=f.type===5?2.3:3.4
      if(f.type===5&&v===0)this.line(p.x,27)
      else if(f.type===3||f.type===5)fan(3,angle,.31,.78)
      else if(f.type===4)fan(2,angle,.27,.90)
      else if(f.type!==2)fire(angle,f.type===1?1:.85)
    }
  }
  fireShots(){
    const p=this.p,k=this.dragon
    const release=(x,a,damage,pass=1)=>{
      this.shots.push({x:p.x+x,y:p.y-22,vx:Math.sin(a)*650,vy:-Math.cos(a)*650,
        hit:[],power:this.power*damage,pass,age:0,r:k===1?8:6})
    }
    const strong=this.boost>0
    if(k===0){
      this.delay=.16
      release(0,0,10)
      for(const dir of [-1,1]){
        release(11*dir,.144*dir,6.1)
        if(strong)release(18*dir,.32*dir,5.2)
      }
    }else if(k===1){
      this.delay=.18
      for(const dir of [-1,1])release(13*dir,0,11,3)
      if(strong)release(0,0,8.5,4)
    }else{
      this.delay=.17
      for(const dir of [-1,1])release(15*dir,.21*dir,6.1)
      if(strong)release(0,0,4.65)
    }
  }
  harm(f,n){
    if(f.hp<=0||f.y<103)return
    f.hp=Math.max(0,f.hp-n)
    f.pulse=.083
    this.emit('hit',f)
    if(f.hp>0)return
    this.kills++
    this.combo++;this.longest=Math.max(this.combo,this.longest);this.comboUntil=this.time+2.45
    this.score+=(f.boss?3000:f.type===5?320:100)+Math.min(this.combo,25)*8
    this.charge=Math.min(100,this.charge+(f.boss?0:5))
    this.emit('kill',f)
    if(!f.boss&&this.kills%4===0){
      const type=this.kills%12===0?'heart':this.kills%8===0?'charge':'power'
      this.drops.push({x:f.x,y:f.y,type})
    }
  }
  hurt(){
    const p=this.p
    if(p.guard>0||p.hp<=0)return
    if(p.shield)p.shield=false
    else{
      this.hits++;p.hp--;this.combo=0
      this.charge=Math.min(100,this.charge+12)
    }
    p.guard=1.25
    this.emit('ouch',p)
  }
  burst(){
    if(this.won!==null||this.charge<100||!this.foes.some(f=>f.hp>0&&f.y>=103))return false
    this.casts++;this.charge=0
    this.emit('burst',FLIGHT_TYPES[this.dragon].skill)
    this.orbs.length=0;this.lines.length=0
    if(this.dragon===0){this.fire=3;this.heat=0}
    if(this.dragon===1)this.ice=4
    if(this.dragon===2){this.p.hp=Math.min(this.p.max,this.p.hp+2);this.p.shield=true}
    for(const f of this.foes)this.harm(f,[91,61,43][this.dragon]*this.power)
    return true
  }
  advanceFoe(f,dt){
    const t=this.route.tier
    f.age+=dt;f.pulse=Math.max(0,f.pulse-STEP)
    if(f.boss){
      f.y=Math.min(185,f.y+dt*163)
      f.x=210+Math.sin(Math.max(0,f.age-1.3)*(.98+t*.025))*119
    }else if(f.type===2){
      f.y+=dt*(181+t*2)
      f.x=clamp(f.origin+(f.drift||1)*Math.min(108,f.age*42),24,396)
    }else{
      f.y+=dt*([126,106,185,88,112,70][f.type]+t*1.82)
      f.x=f.origin+Math.sin(f.age*1.72+f.angle)*(f.type===5?65:26)
    }
    f.shot-=dt
    if(!f.scout&&f.shot<=0&&f.y>=145&&f.y<470&&dt>0)this.shoot(f)
    if(f.hp>0&&sq(f,this.p)<(f.r*.74+CORE)**2)this.hurt()
  }
  advanceShot(q){
    if(this.dragon===2){
      let d=Infinity,target
      for(const f of this.foes){
        const k=sq(q,f)
        if(k<d&&f.hp>0&&f.y>=103&&f.y<=q.y+8){d=k;target=f}
      }
      if(target){
        const v=650/Math.max(1,Math.sqrt(d)),w=Math.min(.5,q.age*2+.18)
        q.vx+=(v*(target.x-q.x)-q.vx)*w
        q.vy+=(v*(target.y-q.y)-q.vy)*w
      }
    }
    q.x+=q.vx*STEP;q.y+=q.vy*STEP;q.age+=STEP
    for(const f of this.foes){
      if(f.hp<=0||f.y<103||sq(q,f)>(q.r+f.r)**2||q.hit.includes(f.uid))continue
      this.harm(f,q.power)
      q.hit.push(f.uid)
      if(q.hit.length>=q.pass)return false
    }
    return q.y>=-32&&q.x>=-32&&q.x<452&&q.age<1.7
  }
  catchDrop(o){
    const p=this.p
    if(sq(o,p)<120**2)moveToward(o,p.x,p.y,STEP*520)
    else o.y+=STEP*148
    if(sq(o,p)>26**2||p.hp<=0)return o.y<765
    if(o.type==='power')this.boost=7
    if(o.type==='heart')p.hp=Math.min(p.max,p.hp+1)
    if(o.type==='charge')this.charge=Math.min(100,this.charge+28)
    this.score+=110
    this.emit('pickup',o)
    return false
  }
  step(){
    if(this.won!==null)return
    this.time=++this.tick*STEP
    if(this.wave<this.route.waves&&this.time>=this.next)this.squad()
    if(!this.boss&&this.time>=this.enter)this.callBoss()
    const p=this.p
    if(this.assist&&this.tick%8===1)this.guide()
    p.guard=Math.max(0,p.guard-STEP)
    p.bank+=(clamp((p.dx-p.x)/126,-.34,.34)-p.bank)*.14
    moveToward(p,p.dx,p.dy,STEP*1040)
    if(this.comboUntil<this.time)this.combo=0
    this.charge=Math.min(100,this.charge+STEP*4.4)
    this.delay-=STEP
    if(this.delay<=0)this.fireShots()
    this.heat-=STEP
    const burn=this.fire>0&&this.heat<=0
    if(burn)this.heat=.46
    const dt=this.ice>0?0:STEP
    for(const f of this.foes)if(f.hp>0){
      this.advanceFoe(f,dt)
      if(burn)this.harm(f,13*this.power)
    }
    this.shots=this.shots.filter(q=>this.advanceShot(q))
    this.foes=this.foes.filter(f=>f.hp>0&&f.y<770)
    this.orbs=this.orbs.filter(o=>{
      o.x+=dt*o.vx;o.y+=dt*o.vy;o.age+=dt
      if(sq(o,p)<(CORE+o.r)**2){this.hurt();return false}
      return o.x>-20&&o.x<440&&o.y>5&&o.y<745&&o.age<6
    })
    this.lines=this.lines.filter(l=>{
      l.time-=dt;l.warn-=dt
      if(l.warn<=0&&Math.abs(l.x-p.x)<l.width+CORE)this.hurt()
      return l.time>0
    })
    this.drops=this.drops.filter(o=>this.catchDrop(o))
    for(const k of ['ice','fire','boost'])this[k]=Math.max(0,this[k]-STEP)
    if(this.boss?.hp===0&&p.hp>0)this.won=true
    else if(!p.hp||this.time>=this.limit)this.won=false
    if(this.won!==null){
      if(this.won)this.score+=Math.max(0,Math.floor((this.limit-this.time)*70))+p.hp*180
      this.emit('finish',this.won)
    }
  }
  // 辅助操纵仅改变目标位置，所有碰撞与手动飞行遵循同一套判定。
  guide(){
    const p=this.p
    const lead=this.foes.filter(f=>f.y>50&&f.y<p.y-58&&f.hp>0).sort((a,b)=>Number(b.boss)-Number(a.boss)||sq(a,p)-sq(b,p))[0]
    let best=Infinity,target=p.x
    for(let x=32;x<403;x+=22){
      let cost=Math.abs(p.x-x)*.22+Math.abs((lead?.x??210)-x)*.38
      for(const o of this.drops)if(o.y>420&&o.y<640&&Math.abs(o.x-x)<95)cost-=21
      for(const l of this.lines)if(l.warn<.55&&Math.abs(l.x-x)<l.width+16)cost+=230
      for(const f of this.foes)if(Math.abs(x-f.x)<f.r+9&&f.y>508&&f.y<609)cost+=135
      for(const o of this.orbs)for(const dt of [.1,.24,.38]){
        if(Math.abs(584-(o.y+dt*o.vy))<28&&Math.abs(x-(o.x+dt*o.vx))<23)cost+=53
      }
      if(cost<best){best=cost;target=x}
    }
    this.move(target,584)
    if(this.charge===100&&(this.boss?.y>92||this.foes.filter(f=>f.y>64).length>=4))this.burst()
  }
}
