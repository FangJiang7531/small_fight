import {ROUTES,canFly,skyLoot,gainFor,stars} from './chart.js'
import {Flight} from './flight.js'
import {learn,dragonBond} from '../dragon-bond.js'
import {award} from '../world.js'

// 巡空可单独指定巨龙，对主线阵容和登记的竞技守军没有副作用。
export function flightPower(s,id){
  const b=dragonBond(s,id)
  if(!b)return 0
  return 1+(b.rank-1)*.02+Math.min(s.dragons[id]-1,60)*.003
}
export function startFlight(s,id,dragon,emit){
  const power=flightPower(s,dragon)
  if(!canFly(s,id)||!Number.isInteger(dragon)||!power)return
  const f=new Flight(ROUTES[id],dragon,power,emit)
  s.sky.preferred=dragon
  return f
}
export function settleFlight(s,f){
  if(!(f instanceof Flight)||f.won===null||f.settled||!canFly(s,f.route.id))return
  f.settled=true
  const {route:r,dragon,won,score,hits,kills}=f
  const run=won?1+(kills>=r.required?2:0)+(hits<=r.hitLimit?4:0):0
  const previous=s.sky.medals[r.id],earned=run&~previous
  const record=won&&s.sky.best[r.id]<score
  const items=skyLoot(r,earned)
  if(record)s.sky.best[r.id]=score
  if(earned){
    s.sky.medals[r.id]|=earned
    award(s,items)
  }
  const bond=learn(s,dragon,gainFor(earned))
  return {run,previous,earned,record,items,bond,total:stars(run|previous)}
}
