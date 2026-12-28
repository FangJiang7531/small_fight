import {paintSeal,sealTint} from './seal-fx.js'
import {clamp} from '../world.js'
import {randomStream} from '../battle.js'
import {TAU,linear,fade,ease,oval,beam,burst,bolt,drawArt,spark,outlinedText} from './geometry.js'

export const spellColors=[
  '#ffbf27','#6cd838','#b569ff','#ee8131','#56e68d','#ff4a62','#ff7031','#64c5ff','#ffe64e',
  '#fff08a','#58e2ff','#ff6427','#84d6ff','#84ef64'
]
const smoke=['#fff6d8','#ffd693','#fff4e5','#fff8b5']
const damageText=n=>n>=1e7?(n/1e6).toFixed(1)+'M':n>=10000?(n/1000).toFixed(1)+'k':Math.round(n)+''
export const sizeOf=u=>u.boss?105:u.type==='c'?67:u.type==='h'?72:u.type==='d'?76:u.type==='u'?51:[7,8,11].includes(u.id)?55:u.id===3?43:47

// 飞行轨迹与粒子使用本地随机序列，永远不消耗模拟器的随机状态。
export class BattleFX{
  constructor(battle,projection,reduced=false){
    this.b=battle
    this.p=projection
    this.rnd=randomStream(battle.seed+7989)
    this.low=reduced
    this.seals=[];this.particles=[];this.fx=[];this.floats=[];this.kick=0
    this.time=0
  }
  add(kind,x,y,duration,other={}){
    if(this.fx.length>=88)this.fx.shift()
    this.fx.push({kind,x,y,life:duration,start:this.b.clock,...other})
  }
  particlesAt(x,y,z,color,n=6,velocity=95,style='glint'){
    if(this.low)return
    const rand=this.rnd
    const cap=this.b.units.length>=44?86:132
    for(let i=0;i<n&&this.particles.length<cap;i++){
      const t=rand()*TAU,v=(.35+rand()*.85)*velocity
      this.particles.push({x,y,z,start:this.b.clock,vx:Math.cos(t)*v,vy:Math.sin(t)*v-v*.50,
        color:i%3===0?'#fffad9':color,life:.23+rand()*.4,size:1.6+rand()*3.8,style})
    }
  }
  float(u,points,color,critical=false,kind='normal'){
    const maximum=this.low?9:20
    const repeat=this.floats.find(d=>d.uid===u.uid&&d.kind===kind&&this.b.clock-d.start<.17)
    if(repeat){
      repeat.amt+=points
      if(critical){repeat.crit=true;repeat.color=color}
      return
    }
    if(this.floats.length>=maximum){
      if(!critical&&!u.boss&&u.type!=='h')return
      this.floats.shift()
    }
    let x=clamp(u.x+(this.rnd()-.5)*25,25,395),dy=0
    for(let i=0;i<4&&this.floats.some(t=>Math.abs(x-t.x)<34&&Math.abs((u.y+dy)-(t.y+t.dy))<20);i++)dy-=17
    this.floats.push({uid:u.uid,amt:points,x,y:u.y,dy,z:sizeOf(u)*.66,crit:critical,color,kind,
      vx:24*(this.rnd()-.5),start:this.b.clock,life:critical?.81:.62})
  }
  on(kind,o){
    const {a,b,u}=o
    if(kind==='seal'){
      const {rank,x,y}=o
      if(!this.low||!o.beat){
        const life=this.low?.45:[0,1.18,.98,1.08,1.05,.84,1.26][rank]
        this.seals.push({...o,age:0,life})
        this.particlesAt(x,y,19,sealTint(rank),rank===5?7:13,167)
        if(!this.low&&rank>=4)this.kick=Math.max(this.kick,rank===5?2.5:1.8)
      }
    }else if(kind==='hit'){
      const quality=b.boss||b.type==='h'||o.crit
      const hits=this.b.units.length>26
      if(quality||!hits||(!b.side?.25:.70)>this.rnd()){
        const shield=o.blocked===o.points
        const color=shield?'#73eaff':o.crit?'#ffec62':o.dot?'#ff9b4c':b.side?(o.spell?'#ffe686':'#ffffff'):'#ff9681'
        this.float(b,o.points,color,o.crit,shield?'guard':o.dot?'burn':b.side?'normal':'wound')
      }
      if(this.low||o.dot)return
      if(!o.spell&&a.range<100){
        const angle=Math.atan2(b.y-a.y,b.x-a.x)
        this.add('cut',b.x,b.y,.25,{z:sizeOf(b)*.36,angle,scale:o.crit?1.4:1,color:a.side?'#ff875c':'#ffda60'})
      }
      if(o.crit||b.boss||!hits||this.rnd()<.40)this.particlesAt(b.x,b.y,sizeOf(b)*.37,o.crit?'#ff8425':'#ffe039',o.crit?7:3)
      if(o.crit&&a.side===0)this.kick=Math.max(this.kick,1.85)
    }else if(kind==='death'){
      this.add('defeat',u.x,u.y,.42,{u,scale:sizeOf(u),side:u.side})
      this.particlesAt(u.x,u.y,13,'#ffc228',u.boss?19:5,78)
      if(u.boss&&!this.low)this.kick=4
    }else if(kind==='heal'){
      if(o.q>10||u.type==='h'||u.type==='d')this.float(u,o.q,'#8fff9b',false,'heal')
      this.particlesAt(u.x,u.y,16,'#5ce980',3,39,'heal')
    }else if(kind==='pulse'){
      if(this.low&&o.r<70)return
      this.add('pulse',o.x,o.y,.42,{radius:o.r,color:o.ink})
      if(o.a?.boss&&!this.low){
        this.particlesAt(o.x,o.y,23,'#fc5929',18,208)
        this.kick=3.5
      }
    }else if(kind==='tap'){
      this.add('target',o.x,o.y,.42)
      this.particlesAt(o.x,o.y,24,'#ff6346',10,147)
    }else if(kind==='shot'){
      const magic=a.type==='d'||a.type==='u'&&a.id===3||a.type==='h'&&a.id!==1||a.type==='m'&&a.id!==5
      const color=magic?a.side?'#ff5635':a.type==='h'?spellColors[a.id]:a.type==='d'?spellColors[a.id+11]:'#5cc2ff':a.side?'#ff9063':'#ffde62'
      this.add('shot',a.x,a.y,this.low?.12:.18,{x2:b.x,y2:b.y,z:sizeOf(a)*.56,z2:sizeOf(b)*.4,magic,color,spell:o.spell})
    }else if(kind==='cast'){
      const color=spellColors[o.id]
      const targets=o.id===10||o.id===7||o.id===12||o.id===11
        ?this.b.fronts[1-a.side].slice(0,9).map(t=>({x:t.x,y:t.y,z:sizeOf(t)*.25})):[]
      this.add('cast',o.x,o.y,this.low?.27:o.all?.68:.51,{id:o.id,path:o.path,marks:o.strikes?.map(u=>({x:u.x,y:u.y})),color,ax:a.x,ay:a.y,targets,flip:a.side?1:-1})
      if(o.id===4||o.id===13){
        for(const q of this.b.fronts[a.side])this.particlesAt(q.x,q.y,14,color,3,65,'heal')
      }else this.particlesAt(o.x,o.y,23,color,15,223)
      if(!this.low&&[0,2,3,10,11].includes(o.id))this.kick=Math.max(this.kick,o.all?4.4:2.5)
    }
  }
  update(clock,dt,screenDt=dt){
    this.time=clock
    this.kick=Math.max(0,this.kick-dt*18)
    const alive=v=>clock-v.start<v.life
    this.particles=this.particles.filter(alive)
    this.floats=this.floats.filter(alive)
    this.fx=this.fx.filter(alive)
    // 三倍速改变逻辑帧数，独立的军印短演出仍按屏幕时间衰减。
    if(this.seals.length)this.seals=this.seals.filter(e=>(e.age+=screenDt)<e.life)
  }
  armor(c){
    if(!this.seals.length)return
    for(const e of this.seals){
      c.save()
      paintSeal(c,this.p,e,fade(e.age/e.life),this.low)
      c.restore()
    }
    for(const w of this.b.warnings){
      const y=this.p.y(w.y)
      oval(c,w.x,y,w.r,w.r*this.p.factor,null,'#c22a18',3.5)
      oval(c,w.x,y,w.r-2,w.r*this.p.factor-2,null,'#ffefd6',1.5)
    }
  }
  under(c){
    const p=this.p
    for(const e of this.fx){
      if(e.kind!=='pulse'&&e.kind!=='target')continue
      const t=fade((this.time-e.start)/e.life)
      const x=e.x,y=p.y(e.y),r=(e.radius||55)*ease(t)
      c.save();c.globalAlpha=1-t
      oval(c,x,y,r,r*.76,(e.color||'#ffa623')+'2c',e.color||'#fff38c',3.8)
      oval(c,x,y,r*.93,r*.70,null,'#fffad5',1.8)
      c.restore()
    }
    for(const w of this.b.warnings){
      const y=p.y(w.y),t=fade(1-w.t),r=w.r
      c.save();c.translate(w.x,y);c.scale(1,p.factor)
      oval(c,0,0,r,r,'#e92f1270','#9f1918',3)
      oval(c,0,0,r-3,r-3,null,'#ffe0b7',1.4)
      oval(c,0,0,r*t,r*t,'#ff6b3485','#ffae65',2.5)
      c.setLineDash([9,5]);c.lineDashOffset=-t*70
      oval(c,0,0,r-8,r-8,null,'#fff2be',2.2)
      c.restore()
    }
  }
  over(c){
    const p=this.p
    c.save();c.lineCap='round'
    for(const e of this.fx){
      if(e.kind==='pulse'||e.kind==='target')continue
      const t=fade((this.time-e.start)/e.life),x=e.x,y=p.y(e.y)
      c.save()
      if(e.kind==='defeat'){
        const a=t*e.life
        c.globalAlpha=(1-t)*.83
        if(!this.low&&t<.8){
          const dir=e.side?1:-1
          c.translate(x+dir*39*a,y-e.scale*.45-64*a+243*a*a)
          c.rotate(dir*t*.72)
          const size=e.scale*(1-t*.68)
          drawArt(c,e.u.pic,0,0,size)
          c.rotate(-dir*t*.72)
          c.translate(-dir*39*a,e.scale*.3)
        }else c.translate(x,y-e.scale*.36)
        if(!this.low){
          for(let i=0;i<4;i++){
            oval(c,Math.cos(i*2)*t*25,Math.sin(i*2)*t*15,(5+9*t)*(1-t*.3),5+6*t,smoke[i])
          }
        }
      }else if(e.kind==='cut'){
        c.globalAlpha=Math.sin(t*Math.PI)
        c.translate(x,y-e.z);c.rotate(e.angle-.85+1.7*t)
        const r=24*e.scale
        c.lineWidth=5;c.strokeStyle=e.color
        c.beginPath();c.arc(-12,0,r,-1.03,1);c.stroke()
        c.strokeStyle='#fffbd9';c.lineWidth=2.4;c.stroke()
      }else if(e.kind==='shot'){
        const ex=e.x2,ey=p.y(e.y2)-e.z2,uy=y-e.z
        const xx=linear(x,ex,t),yy=linear(uy,ey,t)-Math.sin(t*Math.PI)*12
        const f=Math.max(0,t-(e.spell?.48:.22))
        const tx=linear(x,ex,f),ty=linear(uy,ey,f)-Math.sin(f*Math.PI)*12
        c.globalAlpha=.91
        beam(c,tx,ty,xx,yy,e.color,e.spell?4.5:3.1)
        beam(c,tx,ty,xx,yy,'#fffde1',1.45)
        if(e.magic)burst(c,xx,yy,9,e.color)
        else{
          c.translate(xx,yy);c.rotate(Math.atan2(yy-ty,xx-tx))
          c.beginPath();c.moveTo(5,0);c.lineTo(-4,-3);c.lineTo(-2,0);c.lineTo(-4,3);c.closePath()
          c.fillStyle='#623c22';c.fill()
        }
      }else if(e.kind==='cast'){
        this.cast(c,e,x,y-16,t)
      }
      c.restore()
    }
    for(const d of this.particles){
      const a=this.time-d.start,t=a/d.life
      const x=d.x+a*d.vx,y=p.y(d.y)-d.z+a*d.vy+(d.style==='heal'?-110:253)*a*a
      const s=d.size*(1-.55*t)
      c.globalAlpha=fade((1-t)*1.65)
      if(d.style==='heal'){
        beam(c,x-s,y,x+s,y,d.color,2.5);beam(c,x,y-s,x,y+s,d.color,2.5)
      }else spark(c,x,y,s,s*1.42,d.color)
    }
    for(const f of this.floats){
      const t=fade((this.time-f.start)/f.life)
      const x=f.x+f.vx*t,y=Math.max(p.head+11,p.y(f.y)-f.z+f.dy-(this.low?4:39*ease(t)))
      c.globalAlpha=fade((1-t)*3.1)
      const size=(f.crit?21:f.kind==='wound'?13:15)*(this.low?1:1+.19*Math.sin(Math.min(t*6,1)*Math.PI))
      const text=(f.kind==='heal'?'+':f.kind==='wound'?'−':'')+damageText(f.amt)+(f.crit?'!':'')
      outlinedText(c,text,x,y,size,f.color,f.crit?'#87350e':f.kind==='heal'?'#144b42':'#1a253b')
    }
    c.globalAlpha=1
    for(const w of this.b.warnings){
      const y=clamp(p.y(w.y)-w.r*p.factor*.74,p.head+24,p.deck-44)
      const x=clamp(w.x,64,356)
      outlinedText(c,w.name+' !',x,y,19,'#fff5cf','#b12012')
    }
    c.restore()
  }
  cast(c,e,x,y,t){
    const p=this.p,k=e.id,alpha=fade((1-t)*1.9),color=e.color,r=ease(t)
    c.globalAlpha=alpha
    if(this.low){
      oval(c,x,y,55,39,color+'3d',color,2)
      return
    }
    if(e.path){
      c.save()
      if(k===13){
        // 归春在脚下开花，战歌从队伍后方向上推进。
        const yy=p.y(481),gold=e.path===2
        for(let i=0;i<10;i++){
          const a=i*TAU/10+t,dx=Math.cos(a)*123*r,dy=Math.sin(a)*79*r
          if(gold){
            const u=48+i*36,v=yy+60-178*r+Math.sin(i*3)*28
            beam(c,u-10,v+13,u,v,'#fffcbb',3)
            beam(c,u+10,v+13,u,v,'#fffcbb',3)
            beam(c,u,v,u,v+64,'#cbf66577',8)
          }else{
            c.save();c.translate(210+dx,yy+dy);c.rotate(a)
            oval(c,0,0,16*(1-t),6*(1-t),'#a9ef81','#c9fff3',1.5)
            spark(c,0,0,4,9,'#ffffaa')
            c.restore()
          }
        }
      }else if(e.path===2){
        const fire=k===11
        for(const m of e.marks){
          const end=p.y(m.y)-20,v=Math.max(.01,1-t*3)
          const w=fire?28:12
          beam(c,m.x-30*v,end-310*v,m.x,end,color+'8f',w*1.9)
          beam(c,m.x-30*v,end-310*v,m.x,end,fire?'#fff7a1':'#e5feff',w*.58)
          if(t>.18){
            const rr=ease((t-.18)*1.2)*(fire?62:37)
            oval(c,m.x,end,rr,rr*.48,null,color,4)
            spark(c,m.x,end,w*.58,w*2*(1-t),'#fffde1')
          }
        }
      }else if(k===11){
        for(let i=0;i<8;i++){
          const u=30+i*50,v=p.head+70+(i%3)*44+138*ease(t)
          beam(c,u+55,v-160,u,v,'#ef561687',14)
          beam(c,u+29,v-91,u,v,'#ffe580',5)
          burst(c,u,v,18*(1-t),color)
        }
      }else{
        for(let i=0;i<7;i++){
          const u=55+i*52,v=p.y(485+Math.cos(i*1.08)*42)
          oval(c,u,v,29*r,38*r,'#51c7ff24','#aefaff',2.2)
          spark(c,u,v-32*r,4,12,'#ffffff')
        }
      }
      c.restore()
    }
    if(k===10){
      for(const m of e.targets){
        const yy=p.y(m.y)-m.z
        bolt(c,m.x-45,p.head-15,m.x,yy,Math.floor(t*10)+m.x,color+'e0',1-t*.65)
        burst(c,m.x,yy,(1-t)*27,color)
      }
      return
    }
    if(k===11){
      for(const m of e.targets){
        const yy=p.y(m.y)-m.z
        const fx=linear(e.ax,m.x,Math.min(t*6,1)),fy=linear(p.y(e.ay)-40,yy,Math.min(t*6,1))
        if(t<.46){
          beam(c,e.ax,p.y(e.ay)-40,fx,fy,'#fd62116b',21*(1-t))
          beam(c,e.ax,p.y(e.ay)-40,fx,fy,'#ffd358cb',8*(1-t))
        }
        burst(c,fx,fy-33*t,29*(1.4-t),color)
        spark(c,fx,fy-20*t,12,28,'#ff9719')
        spark(c,fx,fy-8*t,7,12,'#ffef84')
      }
      return
    }
    if(k===7||k===12){
      for(const m of e.targets){
        const yy=p.y(m.y)-m.z
        c.save();c.translate(m.x,yy);c.rotate(t*.9)
        for(let i=0;i<6;i++){
          c.rotate(TAU/6)
          beam(c,0,0,0,r*24,color,3.2);beam(c,0,0,0,r*23,'#ecfdff',1.8)
          beam(c,0,r*16,5,r*10,'#f3ffff',1.5);beam(c,0,r*16,-5,r*10,'#f3ffff',1.5)
        }
        burst(c,0,0,15*(1-t),color);c.restore()
      }
      return
    }
    c.translate(x,y)
    if(k===0||k===8){
      c.scale(1,.76)
      for(let i=0;i<3;i++){
        c.rotate(TAU/3)
        const a=TAU*t
        const distance=(k===0?112:146)*Math.min(1,r*1.5)
        c.lineWidth=10-4*t;c.strokeStyle=color
        c.beginPath();c.arc(0,0,distance,a,a+1.72);c.stroke()
        c.lineWidth=4;c.strokeStyle='#fffee2';c.stroke()
        spark(c,Math.cos(a+1.72)*distance,Math.sin(a+1.72)*distance,12,22,'#fffbd3')
      }
      oval(c,0,0,111*r,111*r,'#ffe37c24','#fff7ac',1.4)
    }else if(k===1){
      for(let i=0;i<7;i++){
        const xx=(i-3)*25
        const yy=(1-Math.min(1,(t-i*.017)*5))*e.flip*174
        beam(c,xx-10,yy+34*e.flip,xx,yy,'#8eff62aa',7)
        beam(c,xx-10,yy+34*e.flip,xx,yy,'#fffa9f',2.3)
        spark(c,xx,yy,6,12,'#fffdeb')
      }
    }else if(k===2){
      const a=1-Math.min(1,t*4)
      if(t<.5){
        beam(c,-95*a-48,-260*a-115,-95*a,-260*a,color+'b8',29)
        beam(c,-95*a-36,-260*a-94,-95*a,-260*a,'#ffe2ff',8)
        burst(c,-95*a,-260*a,49,color)
      }
      if(t>.18){
        const f=ease((t-.18)*1.3)
        oval(c,0,0,f*107,f*68,'#8352ed42',color,6)
        oval(c,0,0,f*107,f*68,null,'#f4d7ff',2)
        burst(c,0,0,(1-f)*81,color)
      }
    }else if(k===3){
      c.scale(1,.67)
      oval(c,0,0,116*r,116*r,'#9e501e3b',color,6)
      oval(c,0,0,110*r,110*r,null,'#fff794',2)
      for(let i=0;i<9;i++){
        c.rotate(TAU/9)
        beam(c,0,13,4,58*r,'#854222',4.5);beam(c,4,58*r,-9,112*r,'#fff37b',2.1)
      }
    }else if(k===4||k===13){
      c.scale(1,.63)
      for(let i=0;i<3;i++){
        const q=(t+.33*i)%1
        oval(c,0,0,165*q,165*q,null,i===1?'#fffbcb':color,3*(1-q)+1)
      }
      burst(c,0,0,89*(1-t),color)
    }else if(k===5){
      for(let i=-1;i<=1;i++){
        beam(c,-44+18*i,52-9*i,39+18*i,-57-9*i,color,7)
        beam(c,-44+18*i,52-9*i,39+18*i,-57-9*i,'#fff3c4',2)
      }
      burst(c,0,0,44*(1-t),color)
    }else if(k===6){
      for(let i=-1;i<=1;i++){
        beam(c,i*38,200,i*38,-230,'#f84d276f',32*alpha)
        beam(c,i*38,210,i*38,-240,'#ffda61',5*alpha)
      }
      burst(c,0,0,82*(1-t),color)
    }
  }
}
