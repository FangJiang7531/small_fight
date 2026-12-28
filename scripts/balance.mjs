import * as W from '../src/world.js'
import * as M from '../src/modes.js'
import {HEROES} from '../src/content.js'
import {difficulty} from '../src/battle.js'
export function grow(s){
  for(let j=0;j<4&&W.mission(s).ready;j++)W.claim(s,'mission')
  W.upgrade(s,'keep',0,3)
  for(const i of [1,2,4,3,5,6,7,8]){
    if(!s.heroes[i]&&s.stage>=HEROES[i].gate)W.hire(s,i)
  }
  s.team=[7,2,0,1].filter(k=>s.heroes[k]).slice(0,W.slots(s))
  let n=W.teamCap(s)-W.troopCount(s)
  for(let j=0;j<n;j++)W.train(s,j%2,1)
  for(const i of [0,1,2,3])W.upgrade(s,'gear',i,1)
  W.upgrade(s,'dragons',0,1)
  for(const i of s.team)W.upgrade(s,'stars',i)
  for(const i of s.team)W.upgrade(s,'heroes',i,2)
  for(const i of [0,1])W.upgrade(s,'trained',i)
  for(const i of [1,2])W.upgrade(s,'tech',i)
}
export function simulate(size=240,withGrowth=true,silent=false){
  const s=W.createWorld(Date.UTC(2027,0,1))
  for(let i=0;i<5;i++)W.harvest(s)
  for(let n=1;n<=size;n++){
    if(withGrowth)grow(s)
    const b=M.beginBattle(s)
    while(b.won===null)b.step()
    M.settle(s,b)
    if(!silent&&(n%10===0||!b.won||n<=5)){
      console.log(n,b.won?'胜':'负',Math.round(b.clock*10)/10+'秒',b.kills+'击败',W.force(s)+'战力',s.keep+'王城',s.team.map(id=>s.heroes[id]),Math.round(difficulty(n))+'难度',s.bag.coin+'辉露')
    }
    if(!b.won)break
  }
  return s
}
if(process.argv[1]?.endsWith('balance.mjs')){
  const flat=simulate(40,false),grown=simulate(300,true)
  if(process.argv.includes('--verify')&&(flat.stage>=40||grown.stage<300))throw Error('新手停止培养应遇到瓶颈，持续培养应可进入第 301 关')
  console.log('初始阵容通关 '+flat.stage+' 关，持续培养通关 '+grown.stage+' 关')
}
