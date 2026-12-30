import {FEATURES,PERKS} from '../content.js'

export const BASE_FIRE=80
export const INTERVAL=75_000
export const WATCH_LIMIT=40
export const reserveOptions=[0,5,15,30]
export const CHAIN=[5,10,20,30,50]
export const fuels=[
  ['kettle','值班热茶','每日第一壶，免费领取。','tea',1,18,{}],
  ['wood','烧制松炭','用领地的木材和粮食添火。','burns',4,12,{wood:180,food:90}],
  ['star','灵髓点焰','在星铸台精炼出一束长明火。','fusions',3,25,{ore:6,elixir:1}]
]
export const freshHarbor=()=>({progress:0,hints:true,noted:[],lights:[],reserve:5,batch:10,stopBoss:false,orders:[]})
export function readHarbor(raw){
  const h=freshHarbor()
  if(raw===undefined)return h
  const list=(a,max,valid)=>Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(valid)
  if(!raw||!Number.isInteger(raw.progress)||raw.progress<0||raw.progress>=INTERVAL||
      !list(raw.lights,9,i=>Number.isInteger(i)&&i>=0&&i<9)||
      !list(raw.noted,90,k=>typeof k==='string'&&/^[a-zA-Z]{1,24}$/.test(k))||
      !list(raw.orders??[],256,k=>Number.isInteger(k)&&k>=0&&k<256))throw Error('港口纪事格式不符')
  return {...h,progress:raw.progress,hints:raw.hints!==false,noted:[...raw.noted],lights:[...raw.lights],
    reserve:reserveOptions.includes(raw.reserve)?raw.reserve:h.reserve,batch:CHAIN.includes(raw.batch)?raw.batch:h.batch,
    stopBoss:!!raw.stopBoss,orders:[...(raw.orders||[])]}
}
export const fireCap=s=>BASE_FIRE+Math.min(80,Math.floor(s.stage/20)*8)
export function replenish(s,ms){
  const h=s.harbor,limit=fireCap(s)
  if(s.bag.firepot>=limit){h.progress=0;return 0}
  const total=h.progress+Math.max(0,Math.floor(ms))
  const gained=Math.min(limit-s.bag.firepot,Math.floor(total/INTERVAL))
  s.bag.firepot+=gained
  h.progress=s.bag.firepot<limit?total%INTERVAL:0
  return gained
}
export function fireTimer(s){
  if(s.bag.firepot>=fireCap(s))return s.bag.firepot>fireCap(s)?'储备中':'已满'
  const seconds=Math.ceil((INTERVAL-s.harbor.progress)/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' +1'
}
export const fuelLeft=(s,i)=>Math.max(0,fuels[i][4]-(s.today[fuels[i][3]]||0))
export function refuel(s,i){
  if(!Number.isInteger(i)||!fuels[i]||!fuelLeft(s,i))return
  const [,,,key,,count,cost]=fuels[i]
  if(Object.entries(cost).some(([k,v])=>s.bag[k]<v))return
  for(const [k,n] of Object.entries(cost))s.bag[k]-=n
  s.today[key]=(s.today[key]||0)+1
  s.bag.firepot=Math.min(9_999_999_999_999,s.bag.firepot+count)
  if(s.bag.firepot>=fireCap(s))s.harbor.progress=0
  return {firepot:count}
}
export function patrolPrize(s){
  if(s.today.watch>=WATCH_LIMIT)return null
  const count=s.today.watch=(s.today.watch||0)+1
  return {coin:12+3*s.keep,...(count%8===0?{ore:2,elixir:1,firepot:2}:{})}
}
// 付费面额只模拟试用。每项调度功能也能从主线永久获得。
export const autoGrade=s=>PERKS.findLastIndex(v=>s.pay>=v)
export const maxChain=s=>s.stage>=80||autoGrade(s)>=6?50:s.stage>=40||autoGrade(s)>=4?30:
  s.stage>=20||autoGrade(s)>=2?20:s.stage>=FEATURES.patrol[0]||autoGrade(s)>=1?10:0
export const chainCount=s=>s.settings.chain?Math.min(s.harbor.batch,maxChain(s)):0
export const hasPress=s=>s.stage>=10||s.purchased.includes('auto')||autoGrade(s)>=1
export const pressCap=s=>s.stage>=60||autoGrade(s)>=5?50:s.stage>=25||autoGrade(s)>=3?30:10
export function pressSize(s,n){
  if(!hasPress(s)||!Number.isInteger(n)||n<1)return 0
  return Math.min(n,pressCap(s),Math.max(0,s.bag.firepot-s.harbor.reserve))
}
