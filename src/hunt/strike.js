import {TAU,burst,oval,spark,outlinedText,drawArt,bolt,beam,fade,ease} from '../visual/geometry.js'

const hues=['#ffc95f','#71eaff','#83fb8f']
const spell=['#ffad4d','#81e6ff','#ff6541','#d8a0ff']
const point=(x,y,t)=>x+(y-x)*t
const wrap=a=>Math.abs(a-Math.floor(a)-.5)*2
function flash(c,x,y,r,t,color,n){
  if(t<0||t>=1)return
  c.save();c.globalAlpha=Math.min(1,1.8*(1-t))
  burst(c,x,y,Math.sin(Math.PI*Math.sqrt(t))*r,color)
  oval(c,x,y,r*ease(t),r*.7*ease(t),null,color,Math.max(1,(1-t)*6))
  for(let i=0;i<n;i++){
    const angle=i*TAU/n+.07*Math.sin(i*7),dist=r*(.28+wrap(i*.137))*ease(t)
    const xx=x+Math.cos(angle)*dist,yy=y+Math.sin(angle)*dist+t*t*23
    if(i%2)spark(c,xx,yy,6-t*3,12-t*7,i%3?color:'#fffde7')
    else beam(c,xx,yy,xx-16*Math.cos(angle)*(1-t),yy-16*Math.sin(angle)*(1-t),'#fffcde',2)
  }
  c.restore()
}
function sword(c,x,y,t,color,angle){
  if(t<0||t>=1)return
  c.save();c.translate(x,y);c.rotate(angle)
  c.globalAlpha=fade((1-t)*2.4)
  const u=point(-100,126,ease(t)),v=point(-125,111,t*t)
  c.lineCap='round'
  beam(c,v,0,u,0,color,14*(1-t));beam(c,v,0,u,0,'#fffde5',5*(1-t))
  c.restore()
}
// 装饰绘制不参与回合。跳过、切后台和关闭时仅执行尚未显示的反馈。
export function strike(canvas,from,r,actor,boss,sound,done){
  const rect=canvas.getBoundingClientRect(),c=canvas.getContext('2d')
  const h=420*rect.height/rect.width,k=Math.min(devicePixelRatio||1,1.8)
  canvas.width=k*rect.width;canvas.height=k*rect.height
  c.setTransform(canvas.width/420,0,0,canvas.height/h,0,0)
  const pos=x=>420*((x+.5)/3*.936+.032)
  const px=pos(r.x),py=.635*h,bx=210,by=.301*h
  const d=from.dragon,sp=spell[Math.floor(from.id/3)],color=r.a===3?hues[d]:r.shattered?'#faabff':'#ffbf56'
  const cast=r.a===3,shield=r.a===1,broke=r.shattered||r.iceCast
  const impact=cast?.48:.22,reply=impact+.24,duration=impact+.67
  let start=performance.now(),frame=0,hit=false,replyFired=false,closed=false
  const finish=()=>{
    if(closed)return
    closed=true;cancelAnimationFrame(frame)
    c.clearRect(0,0,420,h)
    boss.classList.remove('flinching','lunge')
    actor.classList.remove('hit','rush')
    done()
  }
  if(cast)sound(['fury','tide','lunar'][d],.87)
  else sound(shield?'upgrade':'magic',.54)
  actor.classList.add('rush')
  function render(now){
    if(closed)return
    const t=Math.max(0,(now-start)/1000)
    c.clearRect(0,0,420,h)
    if(t>duration){finish();return}
    const u=ease(t/impact),v=t-impact,w=t-reply
    if(v>=0&&!hit){
      hit=true;boss.classList.add('flinching')
      sound(broke?'corona':'hit',broke?.94:.68)
    }
    if(w>=0&&!replyFired){
      replyFired=true
      if(!r.killed&&!r.interrupt&&r.plan.harm.some(Boolean)){
        boss.classList.add('lunge')
        if(r.harm){actor.classList.add('hit');sound('hit',.8)}
        else if(r.counter)sound('tide',.58)
      }
    }
    if(cast&&v<.22){
      c.save();c.globalAlpha=fade(1-v/.22)
      const xx=point(px,bx,u),yy=point(py,by,u)-Math.sin(u*Math.PI)*42
      burst(c,xx,yy,101,color)
      drawArt(c,'flyer'+(3*d+[0,1,2,1][Math.floor(t*14)%4]),xx,yy,153)
      for(let j=0;j<4;j++){
        const a=t*10+TAU*j/4
        spark(c,xx+Math.sin(a)*81,yy+Math.cos(a)*66,7,14,color)
      }
      c.restore()
    }
    if(shield){
      c.save();c.globalAlpha=Math.min(1,t*7,(duration-t)*5)
      oval(c,px,py,55,65,'#5ff4ea60','#fff5ca',3)
      drawArt(c,'guard',px,py-9,54);c.restore()
    }
    if(!shield&&!cast&&v<.06){
      const xx=point(px,bx,u),yy=point(py,by,u)
      beam(c,xx,yy,point(px,bx,Math.max(0,u-.25)),point(py,by,Math.max(0,u-.25)),color,6)
      burst(c,xx,yy,18,color)
    }
    if(v>=0){
      flash(c,bx,by,broke?142:cast?126:82,v/.49,color,broke?38:19)
      sword(c,bx,by,v/.33,color,-.7)
      if(cast||r.a===2||broke)sword(c,bx,by,(v-.068)/.29,'#ffecab',.79)
      c.globalAlpha=fade((duration-t)*5)
      const label=r.shattered?'破韧！':r.iceCast?'凝时！':r.follow?'追击！':r.weak?'弱点！':''
      outlinedText(c,label+'−'+r.damage,bx,by-18-35*ease(v/.5),v<.13?34:29,'#fff7a6','#5d180e')
      c.globalAlpha=1
    }
    if(w>=0&&!r.interrupt&&!r.killed){
      for(let i=0;i<3;i++)if(r.plan.harm[i]){
        const x=pos(i)
        c.globalAlpha=fade(1-w/.25)
        if(from.id>=9)bolt(c,bx,by,x,py,i+3,sp,1.75)
        else{
          beam(c,bx,by,x,py,sp,13)
          beam(c,bx,by,x,py,'#fffdec',3)
        }
        c.globalAlpha=1
        flash(c,x,py,63,w/.39,sp,13)
      }
      if(r.harm||r.counter||r.heal){
        const val=r.harm?'−'+r.harm:r.counter?'格挡':'恢复 '+r.heal
        outlinedText(c,val,px,py-48-w*63,24,r.harm?'#ffe0d1':'#baffea','#21152b')
      }
    }
    frame=requestAnimationFrame(render)
  }
  frame=requestAnimationFrame(render)
  return finish
}
