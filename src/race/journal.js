import {stamp} from './course.js'

// 环心和命中直接采用穿环瞬间的判定，不用静态航线坐标重猜漂移风环的位置。
export function gateReview(open,r,flown,other){
  const firstMiss=flown.findIndex(q=>!q.pass)
  const focus=flown.length<r.rings?flown.length:firstMiss<0?flown.length-1:firstMiss
  const delta=(t,n)=>t===n?'平手':(t<n?'快':'慢')+(Math.abs(t-n)/60).toFixed(2)+'秒'
  return open(r.rings,focus,i=>{
    const gate=r.gates[i],hit=flown[i]
    const result=hit?(hit.precise?'精准':hit.pass?'穿过':'漏环'):gate.fork?'双岔环':gate.amplitude?'漂移环':'固定环'
    const title='第 '+(i+1)+' / '+r.rings+' 环　'+result
    const tip=!hit?(gate.fork?'双环分岔，左、右任选一侧。':gate.amplitude?'跟着亮色刻度移动，提前对准环心。':Math.abs(gate.x)<10?'居中穿环，注意下一道弯。':gate.x>0?'目标在右侧，提前向右横滑。':'目标在左侧，提前向左横滑。'):
      !hit.pass?'偏'+(hit.x>hit.center*10?'右，向左':'左，向右')+'回调，穿过亮色区域。':
      other?stamp(hit.time)+'　比对手'+delta(hit.time,other.splits[i]):
        stamp(hit.time)+'　'+(hit.precise?'击中环心，充能 +50':'穿过风环，充能 +35')
    const points=r.gates.map((g,k)=>{
      const run=flown[k]
      const x=7+k*222/(r.rings-1)
      const y=20-(run?.center??g.x)*.28
      const alt=g.fork?40-y:y
      return {x,y,alt,run}
    })
    const nodes=points.map(({x,y,alt,run},k)=>{
      const status=!run?'waiting':run.precise?'perfect':run.pass?'passed':'miss'
      return '<g class="'+status+'" transform="translate('+x+' '+y+')">'+
        (alt===y||run?'':'<circle cx="0" cy="'+(alt-y)+'" r="2.2"/>')+
        (run?.precise?'<path d="M0 -4 L4 0 0 4 -4 0Z"/>':run&&!run.pass?'<path d="M-3 -3L3 3M-3 3L3 -3"/>':'<circle r="2.5"/>')+
        (k===i?'<circle r="5" class="active"/>':'')+'</g>'
    }).join('')
    const path=points.map(p=>p.x+','+p.y).join(' ')
    return '<strong>'+title+'</strong><svg class="gate-record" viewBox="0 0 236 40" aria-hidden="true">'+
      '<polyline points="'+path+'"/>'+nodes+'</svg><span>'+tip+'</span>'
  },'风环记录')
}
