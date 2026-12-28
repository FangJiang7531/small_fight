import {Race,MAX_TICKS,SAMPLE,course} from './course.js'

// 一条记录只含赛道、周次、龙的编号和每 0.1 秒一次的操作。
// 同样的操作连续出现时只保留一次并写入持续时间。成绩永远从操作重演计算。
const MAX_INPUT=Math.ceil(MAX_TICKS/SAMPLE)
export const MAX_CODE=2048
const prefix='FW1'
const requireValid=ok=>{if(!ok)throw Error('飞行码不完整或格式无效')}
export function exportRun(run){
  requireValid(run instanceof Race&&run.finished)
  const tape=run.tape
  let binary=''
  for(let i=0;i<tape.length;){
    let end=i+1
    while(end<tape.length&&end-i<255&&tape[i]===tape[end])end++
    binary+=String.fromCharCode(tape[i],end-i)
    i=end
  }
  const data=btoa(binary).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
  return [prefix,run.route.id,run.route.week,run.pilot,data].join('.')
}
export function openRun(str){
  requireValid(typeof str==='string'&&str.length<=MAX_CODE)
  const code=str.trim()
  const pattern=/^FW1\.([0-3])\.(0|[1-9]\d{0,4})\.([0-2])\.([\w-]+)$/
  const m=pattern.exec(code)
  requireValid(m)
  const route=course(+m[1],+m[2])
  const packed=atob(m[4].replaceAll('-','+').replaceAll('_','/'))
  requireValid(packed.length%2===0&&packed.length<=MAX_INPUT*2)
  const tape=[]
  for(let i=0;i<packed.length;i+=2){
    const value=packed.charCodeAt(i),count=packed.charCodeAt(i+1)
    requireValid(count>0&&tape.length+count<=MAX_INPUT)
    for(let j=0;j<count;j++)tape.push(value)
  }
  const race=new Race(route,+m[3],tape)
  while(!race.finished)race.step()
  requireValid(tape.length===Math.ceil(race.tick/SAMPLE)&&exportRun(race)===code)
  return race
}
export function replayOf(run){
  if(!run?.finished)return null
  return new Race(run.route,run.pilot,run.tape)
}
export const sameCourse=(run,r)=>!!run&&run.route.id===r.id&&run.route.week===r.week
