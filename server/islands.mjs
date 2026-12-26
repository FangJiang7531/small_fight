import {competitive} from '../src/modes.js'
import {resolveBattle} from '../src/battle.js'
import {DAY} from '../src/world.js'
import {expect,index,positive,squadOf} from './rules.mjs'

const FORTS=[
  {id:0,name:'麦风台地',pic:'food',points:30},
  {id:1,name:'流金矿岛',pic:'coin',points:50},
  {id:2,name:'龙脊要塞',pic:'dragon',points:80}
]
const GUARDS=[
  {name:'麦风守军',avatar:0,team:[0],army:[12,6,0,0,0,0],formation:0,dragon:-1},
  {name:'流金守军',avatar:3,team:[3,1],army:[6,8,4,0,0,0],formation:1,dragon:-1},
  {name:'龙脊守军',avatar:6,team:[6,2,4],army:[6,3,0,4,3,2],formation:2,dragon:0}
]
const limit=4,dispatchLimit=2
const usage=(db,id)=>db.one('SELECT attacks,dispatches FROM war_usage WHERE player_id=?',id)||{attacks:0,dispatches:0}
const rankList=db=>db.all(
  'SELECT g.id,g.name,w.score FROM war_scores w JOIN guilds g ON w.guild_id=g.id ORDER BY score DESC,g.id'
).map((x,i)=>({...x,rank:i+1}))
const guard=x=>x.squad?JSON.parse(x.squad):competitive(GUARDS[x.id])
const allowed=(x,a)=>x.owner===a.guild_id&&(!x.defender||x.defender===a.id||a.role==='leader'||a.role==='officer')
function addScore(db,guild,points){
  db.run('INSERT INTO war_scores(guild_id,score) VALUES(?,?) ON CONFLICT(guild_id) DO UPDATE SET score=score+excluded.score',guild,points)
}

export function warState(db,a,p){
  const {attacks,dispatches}=usage(db,a.id)
  const list=rankList(db),self=list.find(x=>x.id===a.guild_id)
  const ranking=list.slice(0,100)
  if(self?.rank>100)ranking.push(self)
  const islands=db.all('SELECT i.*,g.name AS guildName FROM islands i LEFT JOIN guilds g ON i.owner=g.id ORDER BY i.id').map(x=>({
    ...FORTS[x.id],revision:x.revision,guildId:x.owner,guildName:x.guildName||'',defenderId:x.defender,
    defender:guard(x),npc:!x.defender,at:x.occupied_at,canDispatch:allowed(x,a)&&dispatches<dispatchLimit
  }))
  const reports=db.all(
    'SELECT id,at,island_id AS islandId,attacker,defender,attacker_guild AS attackerGuild,defender_guild AS defenderGuild,npc,duel FROM war_reports WHERE home=? OR away=? ORDER BY id DESC LIMIT 20',a.guild_id,a.guild_id
  ).map(({duel,...r})=>({...r,npc:!!r.npc,win:JSON.parse(duel).win}))
  return {end:(p.day+1)*DAY-28800000,attacks,limit,dispatches,dispatchLimit,score:self?.score||0,
    rank:self?.rank||0,islands,ranking,reports}
}
function station(db,seat,g,a,squad,at){
  db.run('UPDATE islands SET revision=revision+1,owner=?,defender=?,squad=?,occupied_at=? WHERE id=?',
    g.id,a.id,JSON.stringify(squad),at,seat.id)
}

export function islandAction(db,a,b,g,at){
  if(b.type==='replayIsland'){
    const match=db.one('SELECT id,duel FROM war_reports WHERE id=? AND (home=? OR away=?)',positive(b.id),g.id,g.id)
    expect(match,'本公会没有这份战报。','NO_MATCH',404)
    return {message:'重温浮岛之战。',duel:{...JSON.parse(match.duel),id:match.id}}
  }
  const fort=index(FORTS,b.id)
  const x=db.one('SELECT * FROM islands WHERE id=?',fort.id)
  expect(b.revision===x.revision,'据点已改变，请刷新后再试。','STALE',409)
  const {attacks,dispatches}=usage(db,a.id)
  const player=competitive({...squadOf(b.squad),name:a.name,avatar:a.avatar})
  db.run('INSERT OR IGNORE INTO war_usage(player_id) VALUES(?)',a.id)
  if(b.type==='dispatchIsland'){
    expect(allowed(x,a),'只有本会管理者或驻守人可以换防，空缺时本会成员均可接替。','ROLE',403)
    expect(dispatches<dispatchLimit,'今日已无换防次数。','LIMIT',409)
    station(db,x,g,a,player,at)
    db.run('UPDATE war_usage SET dispatches=dispatches+1 WHERE player_id=?',a.id)
    db.run('UPDATE players SET weekly=weekly+2,contribution=contribution+2 WHERE id=?',a.id)
    db.run('UPDATE guilds SET weekly=weekly+2 WHERE id=?',g.id)
    db.log(g.id,at,a.name+' 接防了'+fort.name+'。')
    return {message:'已派驻 '+fort.name+'。'}
  }
  expect(x.owner!==g.id,'据点已归本会，请使用换防。','OWN',409)
  expect(attacks<limit,'今天已无进攻次数。','LIMIT',409)
  const previous=x.owner?db.one('SELECT name FROM guilds WHERE id=?',x.owner).name:''
  const options={mode:'arena',n:1,player,opponent:guard(x),seed:db.seed()}
  const match=resolveBattle(options)
  const duel={...options,win:match.won,frames:match.frame,delta:0}
  const {lastInsertRowid:id}=db.run(
    'INSERT INTO war_reports(at,island_id,home,away,attacker_guild,defender_guild,attacker,defender,npc,duel) VALUES(?,?,?,?,?,?,?,?,?,?)',
    at,x.id,g.id,x.owner,g.name,previous,a.name,options.opponent.name,Number(!x.defender),JSON.stringify(duel))
  db.run('UPDATE war_usage SET attacks=attacks+1 WHERE player_id=?',a.id)
  db.run('UPDATE players SET weekly=weekly+5,contribution=contribution+5 WHERE id=?',a.id)
  db.run('UPDATE guilds SET weekly=weekly+5 WHERE id=?',g.id)
  if(match.won){
    station(db,x,g,a,player,at)
    addScore(db,g.id,10)
  }
  db.log(g.id,at,a.name+(match.won?' 攻占了':' 未能攻下')+fort.name+'。')
  if(x.owner)db.log(x.owner,at,g.name+(match.won?' 夺取了':' 进攻失败，守住了')+fort.name+'。')
  return {message:match.won?'占领成功，战分 +10。':'守军击退了进攻。',duel:{...duel,id}}
}

export function settleIslands(db,at,newWeek){
  // 离线期间只结算最后一次实际驻守，随后据点恢复中立。
  const held=new Map()
  for(const seat of db.all('SELECT id,owner FROM islands WHERE owner IS NOT NULL')){
    held.set(seat.owner,(held.get(seat.owner)||0)+FORTS[seat.id].points)
  }
  for(const [owner,points] of held){
    addScore(db,owner,points)
    db.run('UPDATE guilds SET weekly=weekly+? WHERE id=?',points,owner)
    const detail='零点驻守收获 '+points+' 战分和公会周积分。'
    db.log(owner,at,detail)
    for(const m of db.all('SELECT id FROM players WHERE guild_id=? AND weekly>0',owner)){
      db.mail(m.id,at,'浮岛占领奖励',detail,{gem:points,ore:points/5})
    }
  }
  if(newWeek){
    for(const v of rankList(db)){
      const detail=v.name+' 本周共获 '+v.score+' 战分，位列第 '+v.rank+' 名。'
      db.log(v.id,at,detail)
      for(const m of db.all('SELECT id FROM players WHERE guild_id=? AND weekly>0',v.id)){
        db.mail(m.id,at,'浮岛战周榜',detail,{gem:v.rank===1?240:v.rank<=3?180:90,ticket:v.rank<=3?3:1})
      }
    }
    db.run('DELETE FROM war_scores')
  }
  db.run('UPDATE islands SET revision=revision+1,owner=NULL,defender=NULL,squad=NULL,occupied_at=0')
  db.run('DELETE FROM war_usage')
  db.run('DELETE FROM war_reports WHERE at<?',at-90*DAY)
}
