// 公平竞速。纵深单位是 1/60 米，横向单位是 1/10 格，速度单位是米/秒。
// 固定整数运算让服务端、录影回放和玩家飞行共用同一条时间线。
export const HZ=60,SAMPLE=6,EDGE=62,MAX_TICKS=4500
export const COURSES=[
  {title:'风车湾',gate:20,subtitle:'初航 · 固定风环',rings:18},
  {title:'极夜冰原',gate:45,subtitle:'进阶 · 漂移风环',rings:21},
  {title:'晚樱长廊',gate:80,subtitle:'大师 · 折返双岔',rings:24},
  {title:'每周追风赛',gate:20,subtitle:'同赛 · 航线每周轮换',rings:22}
]
const limit=(x,a,b)=>Math.max(a,Math.min(x,b))
export const stamp=t=>Math.floor(t/3600)+':'+String(Math.floor(t/60)%60).padStart(2,'0')+'.'+String(Math.floor((t%60)*100/60)).padStart(2,'0')
export function course(id,week=0){
  if(!Number.isInteger(id)||id<0||id>=COURSES.length||!Number.isSafeInteger(week)||week<0||week>99999||(week!==0&&id!==3))throw Error('无效赛道')
  const spec=COURSES[id],zone=id<3?id:week%3,level=id===3?2:id
  let seed=id===3?week+7857:1041+3157*id
  const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed>>>8)%n}
  const gates=[]
  let m=0,x=0
  for(let i=0;i<spec.rings;i++){
    const fork=level===2&&i%6===4
    const amplitude=level&&i>1&&i%3===2?10+rand(4):0
    const radius=(!i?24:fork?14:20-level*2)
    const sign=i%2?-1:1
    const turn=rand(3)===0?1:-1
    const way=x>22?-1:x< -22?1:sign*turn
    x=i===0?0:fork?35:limit(x+way*(24+rand(31)),amplitude-49,49-amplitude)
    m+=i?80+rand(11):106
    gates.push({i,z:m*HZ,x,radius,amplitude,phase:rand(180),fork})
  }
  const length=m+74
  return {...spec,id,week,zone,gates,length,finish:length*HZ,
    bronze:Math.ceil(spec.rings*.42),silver:Math.ceil(spec.rings*.68),gold:Math.ceil(spec.rings*.86),goldTime:Math.floor(length*HZ/51)}
}
// 动环摆到两端会折返，输入、判定和远景都使用同一条轨迹。
export function ringAt(g,t){
  return g.x+Math.round(g.amplitude*(Math.abs((g.phase+t)%180-90)-45)/45)
}
export const centerAt=(g,t,x)=>g.fork&&x<0?-g.x:ringAt(g,t)
export const canRace=(s,id)=>Number.isInteger(id)&&!!COURSES[id]&&s.stage>=COURSES[id].gate
export const gradeOf=f=>!f.finished||f.passed<f.route.bronze?0:f.passed>=f.route.gold&&f.tick<=f.route.goldTime?3:f.passed>=f.route.silver?2:1
export const compare=(a,b)=>a.tick-b.tick||b.perfect-a.perfect||b.passed-a.passed

export class Race{
  constructor(route,pilot,recording=null){
    if(!Number.isInteger(pilot)||pilot<0||pilot>2)throw Error('请选择一条龙')
    this.route=route;this.pilot=pilot;this.ghost=recording!==null
    this.tape=recording??[]
    this.emit=null
    this.x=0;this.vx=0;this.dx=0;this.z=0;this.tick=0;this.speed=40
    this.passed=0;this.perfect=0;this.streak=0;this.longest=0;this.next=0
    this.boost=0;this.charge=0;this.surge=0;this.penalty=0;this.bursts=0
    this.splits=[];this.finished=false;this.settled=false
  }
  get ready(){return this.charge>=100&&this.boost===0}
  get gate(){return this.route.gates[this.next]}
  step(axis=0,trigger=false){
    if(this.finished)return
    if(this.tick>=MAX_TICKS)throw Error('飞行超时')
    if(this.tick%SAMPLE===0){
      if(this.ghost){
        const value=this.tape[this.tick/SAMPLE]
        if(!Number.isInteger(value)||value<0||value>255||(value&127)>2*EDGE)throw Error('飞行录影中断')
        axis=(value&127)-EDGE
        trigger=!!(value&128)
        if(trigger&&!this.ready)throw Error('加速记录无效')
      }else{
        axis=limit(Number.isFinite(axis)?Math.round(axis):0,-EDGE,EDGE)
        trigger=!!trigger&&this.ready
        this.tape.push((axis+EDGE)|(trigger?128:0))
      }
      this.dx=axis*10
      if(trigger){
        this.boost=144;this.charge=0;this.bursts++
        this.emit?.('boost')
      }
    }
    const error=this.dx-this.x
    const wanted=limit(Math.trunc(error/3),-26,26)
    this.vx+=limit(wanted-this.vx,-5,5)
    if(Math.abs(error)<=Math.max(3,Math.abs(this.vx))&&this.vx*error>=0){this.x=this.dx;this.vx=0}
    else this.x=limit(this.x+this.vx,-10*EDGE,10*EDGE)
    this.speed=40+(this.boost>0?22:0)+(this.surge>0?5:0)-(this.penalty>0?7:0)
    this.z+=this.speed;this.tick++
    if(this.boost)this.boost--
    if(this.surge)this.surge--
    if(this.penalty)this.penalty--
    if(this.gate&&this.z>=this.gate.z)this.cross(this.gate)
    if(this.z>=this.route.finish){
      this.finished=true
      this.emit?.('finish')
    }
  }
  cross(g){
    const center=centerAt(g,this.tick,this.x)
    const delta=Math.abs(this.x-center*10)
    const pass=delta<=g.radius*10,precise=delta<=60
    this.next++;this.splits.push(this.tick)
    if(pass){
      this.streak++;this.passed++
      if(precise)this.perfect++
      this.longest=Math.max(this.longest,this.streak)
      this.charge=Math.min(100,this.charge+(precise?50:35))
      this.surge=precise?78:40
    }else{
      this.streak=0;this.penalty=65;this.surge=0
    }
    this.emit?.('ring',{center,pass,precise,i:g.i})
  }
}
