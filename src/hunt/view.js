import {MASTERS,PLOTS,INTENTS,TRAITS,DRAGON_ART,LABELS,MOVES,goals,canHunt} from './book.js'
import {summit,project,intent,range,price,badges,reenter,guardCap} from './duel.js'
import {huntTurn} from './progress.js'
import {prefersQuiet} from '../quiet.js'
import {chronicle,bindReview} from '../sky/journal.js'
import {intentMap,turnReview} from './journal.js'
import {strike} from './strike.js'
import {HEROES} from '../content.js'
import {img,svg,note,rewards} from '../ui.js'

const btn=(k,body,cls='',off=false,aria='')=>'<button type="button" class="'+cls+'" data-hunt="'+k+'"'+(aria?' aria-label="'+aria+'"':'')+(off?' disabled':'')+'>'+body+'</button>'
const headBar=(n,m,name,cls='')=>'<div class="duel-bar '+cls+'"><i style="width:'+Math.round(n/m*100)+'%"></i><span>'+name+'　'+n+' / '+m+'</span></div>'
const flame=n=>'<span class="hunt-fire" aria-label="龙焰 '+n+'/6">'+[0,1,2,3,4,5].map(i=>'<i class="'+(i<n?'on':'')+'"></i>').join('')+'</span>'
const tag=(k,msg)=>'<span class="duel-'+k+'">'+msg+'</span>'
const turnName=b=>b.broken?'追击 · 伤害 +65%':['一阶段','二阶段','终阶段'][b.phase]
const allowed=(b,row)=>range(b,row)?'':b.ice===row?'冻结':'太远'
const effectText=v=>v.killed?'终结':v.shattered?'破韧':v.iceCast?'凝时':v.repair?'敌回血':v.interrupt?'打断':v.harm?'受伤 '+v.harm:v.counter?'反击':'安全'
const moveName=(b,a)=>a===3?DRAGON_ART[b.dragon][0]:MOVES[a][0]

export function mountHunt({root,s,film,leave,save,sound}){
  const low=prefersQuiet(s)
  const run=film||s.hunt.active
  const {id,hero,dragon,style,rank}=run
  const plot=PLOTS[id],m=MASTERS[plot.zone],heroInfo=HEROES[hero]
  let b=film?summit(id,hero,dragon,style,rank):reenter(s.hunt.active)
  let x=b.pos,stop=null,hidden=false,closed=false,modal=false,result=null,autoplay=false,scheduled
  let message=''
  const controller=new AbortController(),on=(target,event,handler)=>target.addEventListener(event,handler,{signal:controller.signal})
  const book=bindReview(root,on,sound)
  root.innerHTML='<div class="duel-screen zone-'+plot.zone+(low?' calm':'')+'">'+img(m.arena,'duel-field')+
    '<div class="duel-shade"></div><div class="duel-top"></div><figure class="duel-giant">'+img(m.art,'',m.name)+'</figure>'+
    '<div class="duel-forecast"></div><div class="duel-lanes"></div><div class="duel-actor">'+img(heroInfo.pic,'',heroInfo.name)+'</div>'+
    '<div class="duel-console"></div><canvas class="duel-effects" aria-hidden="true"></canvas><div class="duel-curtain sky-mask" hidden></div></div>'
  const find=cls=>root.querySelector('.duel-'+cls)
  const modalBox=find('curtain'),panel=find('console'),owner=find('actor'),boss=find('giant'),screen=find('screen'),track=find('lanes'),top=find('top'),forecast=find('forecast')
  const moveActor=()=>owner.style.setProperty('--pad',x)
  function choose(){
    const info=intent(b)
    if(film&&!b.finished)x=film.orders[b.turn]>>2
    else if(!range(b,x))x=[b.pos,1,0,2].find(n=>range(b,n))
    moveActor()
    const current=info.key==='wall'?'命中弱点可阻止回血':info.key==='rest'?'下回合全场重击':b.turn===0&&id===0?'先点金色弱点，再点出击':'下回合　'+info.next
    const omen=info.harm.every(v=>v>0)?'全场':info.harm.some(Boolean)?info.harm.map((n,i)=>n?LABELS[i]:'').join(''):''
    forecast.innerHTML='<b>'+info.name+(omen?' · '+omen:'')+'</b><span>'+current+'</span>'
    track.innerHTML=LABELS.map((label,i)=>{
      const lock=allowed(b,i)
      const hazard=info.harm[i]
      const sub=lock||(i===info.freeze?'下轮结冰':i===info.mark?'留下熔痕':i===b.burn?'熔痕爆发':i===x?'已选择':label+'路')
      const status=lock||((info.weak===i?'◆ 弱点':'')+(hazard?' −'+hazard:info.weak===i?'':'安全'))
      return btn('lane:'+i,'<strong>'+status+'</strong><em>'+sub+'</em>',
        'duel-pad'+(x===i?' selected':'')+(hazard?' danger':'')+(info.weak===i?' exposed':''),!!lock||!!film,label+'路 '+status)
    }).join('')
    const status=img(heroInfo.pic)+'<b>'+heroInfo.name+'</b>'+headBar(b.hp,b.max,'生命','self')+flame(b.energy)
    const deck=MOVES.map((a,i)=>{
      const out=project(b,x,i),cost=price(b,i)
      const glyph=img(i===3?DRAGON_ART[dragon][1]:a[1])
      const label=out?(out.damage+' · '+(i===2&&!out.shattered&&!out.harm?'削韧 '+out.chip:effectText(out))):('需 '+cost+' 龙焰')
      const cue=out?.shattered||out?.killed||out?.iceCast
      const icon=cost?'−'+cost:out?.delta>0?'+'+out.delta:out?.delta<0?'−'+(-out.delta):'满'
      return btn('do:'+i,glyph+'<b>'+moveName(b,i)+'</b><small>'+label+'</small>'+tag('cost',icon),
        'duel-action'+(cue?' ready':'')+(out?.harm?' hurt':''),!out,moveName(b,i)+' '+label)
    }).join('')
    const replay=film?'<div class="duel-review">'+btn('prior','上一步','btn dark',!b.turn)+
      btn('play',autoplay?'暂停':'连播','btn blue')+
      btn('step',LABELS[x]+'路 · '+moveName(b,film.orders[b.turn]%4)+' '+svg('play',14),'btn')+'</div>':''
    const msg=message||(b.turn?'从上个回合继续':id===0?'点路面选站位，下方数值为伤害和结果':'金色为弱点　红色为落点　保持警惕')
    panel.innerHTML='<div class="duel-report" aria-live="polite">'+msg+'</div><div class="duel-self">'+status+'</div>'+(film?replay:'<div class="duel-deck">'+deck+'</div>')
  }
  function draw(){
    if(closed||b.finished)return
    const prefix=film?'回放 ':''
    screen.dataset.turn=b.turn;screen.dataset.phase=b.phase
    top.innerHTML='<div class="duel-cap">'+btn('back',svg('pause',21),'duel-round',false,'暂停')+
      '<div><strong>'+m.name+'</strong><small>'+turnName(b)+'</small></div>'+
      '<span>'+prefix+(b.turn+1)+' / '+plot.limit+' 回合</span>'+btn('detail',svg('info',20),'duel-round',false,'招式说明')+'</div>'+
      headBar(b.enemy,plot.hp,'生命','foe')+headBar(b.guard,guardCap(b),'韧性','shell')
    choose()
  }
  function pop(title,body,foot){
    modal=true;modalBox.hidden=false;autoplay=false;clearTimeout(scheduled)
    for(const v of [track,top,panel])v.inert=true
    modalBox.innerHTML=chronicle({
      title,place:m.realm+'　/　'+m.name,art:m.art,scene:m.arena,stamp:b.won?'cup':'',
      state:!b.finished?'':film?'wing-replay':b.won?'sky-pass':'sky-loss',body,foot,theme:'wing-hunt'
    })
  }
  function hide(){
    modal=false;modalBox.hidden=true;modalBox.replaceChildren()
    for(const v of [track,top,panel])v.inert=false
    draw()
  }
  function pause(detail){
    if(modal||b.finished||stop)return
    const plan=intent(b)
    const extra=detail?'<div class="duel-primer">'+MOVES.map(([,icon,effect],i)=>
      '<div>'+img(i===3?DRAGON_ART[dragon][1]:icon)+'<b>'+moveName(b,i)+'</b><span>'+(i===3?DRAGON_ART[dragon][2]:effect)+'</span></div>').join('')+'</div>'+
      note('打空韧性会打断首领，下回合伤害提高 65%。')+note(TRAITS[hero][0]+' · '+TRAITS[hero][1]):note(m.tip)+note(film?'回放中不发奖励。':'已自动保存。回到猎场可从这里继续。')
    pop(detail?'出招说明':film?'回看战记':'交战暂停','<h3>'+plot.name+' · '+plan.name+'</h3>'+intentMap(b,plan,x)+note(INTENTS[plan.key][2])+
      (!detail?turnReview(book,run,b.turn):'')+extra+
      note('已受伤 '+b.hits+' 次　·　战星时限 '+plot.par+' 回合'),
      btn('leave',film?'结束回看':'暂离','btn dark')+btn('resume','继续','btn'))
  }
  function finish(){
    if(closed)return
    const marks=badges(b)
    const header=film?'回看结束':b.won?'讨伐成功':b.hp?'时间耗尽':'撤回营地'
    if(!film)sound(b.won?'win':'lose')
    const stats='<div class="sky-record"><strong>'+b.turn+'<small>回合</small></strong><strong>'+b.shatters+'<small>破韧</small></strong><strong>'+b.hits+'<small>受伤</small></strong></div>'
    const tasks='<div class="sky-tasks">'+goals(plot).map((v,i)=>'<span class="'+(marks&(1<<i)?'lit':'')+'"><b>★</b>'+v+'</span>').join('')+'</div>'
    const gains=film?note('最快取胜战记，回看不会改动战星。'):!b.won?note('还差 '+b.enemy+' 点伤害。'+(b.hp?'试着把龙技留到破韧后的追击回合。':m.tip)):
      (result.newMarks?rewards(result.items,true):note('本次达成的战星均已领取。'))+
      (result.unlocked.length?note('解锁战法 · '+result.unlocked.join('、'),'good'):'')
    const more=b.won&&canHunt(s,id+1)
    pop(header,'<h3>'+plot.name+(result?.record?' · 最快战记':'')+'</h3>'+stats+tasks+turnReview(book,run,b.turn)+gains,
      btn('leave','猎场','btn dark')+(film?(btn('again','再看一次','btn')):(btn('retry','再战',more?'btn blue':'btn')+(more?btn('next','下一战','btn shine'):''))))
  }
  function order(k){
    if(stop||closed||modal||b.finished)return
    let out
    if(film){
      const action=film.orders[b.turn]
      out=project(b,action>>2,action%4)
    }else{
      const change=huntTurn(s,b.turn,x,k)
      if(!change)return
      out=change.outcome;result=change.result
      save(true)
    }
    const from=b
    b=out.after
    screen.classList.add('acting')
    const done=()=>{
      stop=null;screen.classList.remove('acting')
      if(closed)return
      if(b.finished){finish();return}
      const report=out.shattered?'破韧！下回合追击':out.repair?'首领修复 +12':out.counter&&!out.harm?'格挡成功':out.iceCast?'凝时打断':out.harm?'受伤 '+out.harm:'未受伤'
      message=moveName(b,out.a)+' '+out.damage+'　·　'+report+(b.phase!==from.phase?'　·　阶段变化':'')
      draw()
      if(film&&autoplay&&!hidden)scheduled=setTimeout(()=>order(),low?650:480)
    }
    if(low){sound('hit');done()}
    else stop=strike(find('effects'),from,out,owner,boss,sound,done)
  }
  function back(){
    if(stop){stop();return}
    if(b.finished){leave('leave',id);return}
    if(modal)hide()
    else pause(false)
  }
  on(root,'click',e=>{
    const el=e.target.closest('[data-hunt]')
    if(!el||el.disabled||closed)return
    const [k,index]=el.dataset.hunt.split(':'),i=+index
    if(stop){if(k==='play'&&film)autoplay=false;return}
    if(modal){
      if(k==='resume')hide()
      if(k==='leave'||b.finished&&['retry','next','again'].includes(k))leave(k,id)
      return
    }
    if(k==='lane'&&!film&&range(b,i)){x=i;sound('click');choose()}
    if(k==='do'&&!film)order(i)
    if(k==='back'||k==='detail')pause(k==='detail')
    if(!film)return
    if(k==='prior'&&b.turn){
      clearTimeout(scheduled);autoplay=false
      b=reenter({...film,orders:film.orders.slice(0,b.turn-1)})
      message='回到第 '+(b.turn+1)+' 回合';draw()
    }
    if(k==='step'){clearTimeout(scheduled);autoplay=false;order()}
    if(k==='play'){
      clearTimeout(scheduled);autoplay=!autoplay
      if(autoplay){draw();order()}
      else draw()
    }
  })
  on(window,'blur',()=>{hidden=true;autoplay=false;clearTimeout(scheduled);if(!film)save();stop?.();if(!modal&&film)draw()})
  on(window,'focus',()=>{hidden=false})
  draw()
  return {back,destroy(){closed=true;clearTimeout(scheduled);stop?.();controller.abort()}}
}
