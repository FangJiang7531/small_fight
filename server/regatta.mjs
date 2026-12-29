import {weeklyKey} from '../src/rifts.js'
import {compare,gradeOf,stamp} from '../src/race/course.js'
import {openRun} from '../src/race/replay.js'
import {parts,personalOrder,bestRelay} from '../src/race/relay.js'
import {expect,positive} from './rules.mjs'

const scene=(db,week)=>{
  const runs=db.all(`SELECT w.player_id AS id, w.at, w.tick, w.passed, w.perfect, w.pilot, w.medal, w.pledged,
    w.first, w.middle, w.finish, p.name, p.avatar, g.name AS guild
    FROM wind_runs w JOIN players p ON p.id=w.player_id
    LEFT JOIN guilds g ON g.id=p.guild_id AND g.id=w.pledged WHERE w.week=?`,week)
    .sort(personalOrder).map(({first,middle,finish,...player},i)=>({...player,rank:i+1,legs:[first,middle,finish]}))
  const groups=new Map()
  for(const row of runs)if(row.guild){
    if(!groups.has(row.pledged))groups.set(row.pledged,[])
    groups.get(row.pledged).push(row)
  }
  const teams=[]
  for(const [id,members] of groups)if(members.length>=3){
    teams.push({id,name:members[0].guild,count:members.length,...bestRelay(members)})
  }
  teams.sort((a,b)=>a.tick-b.tick||a.id-b.id)
  teams.forEach((t,i)=>t.rank=i+1)
  return {runs,teams,groups}
}
function visible(rows,own){
  const top=rows.slice(0,20)
  if(own?.rank>20)top.push(own)
  return top
}
export function regattaState(db,a,p){
  const week=weeklyKey(p.day)
  const {runs,teams,groups}=scene(db,week)
  const my=runs.find(v=>v.id===a.id),team=teams.find(v=>v.id===a.guild_id)
  const previous=db.one('SELECT report FROM wind_history WHERE week=?',week-1)
  return {week,count:runs.length,rows:visible(runs,my),teams:visible(teams,team),
    members:(groups.get(a.guild_id)||[]).map(v=>v.id),last:previous?JSON.parse(previous.report):null}
}

export function regattaAction(db,a,b,at,p){
  const week=weeklyKey(p.day)
  expect(week===b.week,'周赛已经换线，请刷新排行榜。','WIND_WEEK',409)
  if(b.type==='windReplay'){
    const track=db.one('SELECT course_code FROM wind_runs WHERE week=? AND player_id=?',week,positive(b.id))
    expect(track,'该飞行记录已不在本周榜单。','NO_RACE',404)
    return {code:track.course_code,week,watch:!!b.watch}
  }
  // 不接收客户端给出的时间、奖章、分段或排名。服务端重演完整操作序列。
  let run
  try{run=openRun(b.code)}catch{expect(false,'飞行码不完整，请从赛道重新提交。','BAD_RACE')}
  expect(run.route.id===3&&run.route.week===week,'只能提交本周追风赛的完整飞行。','WIND_WEEK',409)
  const grade=gradeOf(run)
  expect(grade>=1,'需要在周赛取得铜章或更高成绩。','NO_MEDAL')
  const old=db.one('SELECT * FROM wind_runs WHERE week=? AND player_id=?',week,a.id)
  const pledged=old?.pledged??a.guild_id
  expect((a.guild_id??null)===(b.guildId??null),'公会已变更，请重新确认参与名单。','GUILD_CHANGED',409)
  const record=!old||compare(run,old)<0
  const now=parts(run),prev=old?[old.first,old.middle,old.finish]:null
  const legs=now.map((v,k)=>prev?Math.min(v,prev[k]):v)
  const gain=prev?legs.filter((v,k)=>v<prev[k]).length:0
  const enlist=!old?.pledged&&!!pledged
  if(record){
    db.run(`INSERT INTO wind_runs(week,player_id,at,pilot,tick,perfect,passed,medal,course_code,first,middle,finish,pledged)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (week,player_id) DO UPDATE SET
      at=excluded.at,pilot=excluded.pilot,tick=excluded.tick,perfect=excluded.perfect,passed=excluded.passed,
      medal=excluded.medal,course_code=excluded.course_code,first=excluded.first,middle=excluded.middle,
      finish=excluded.finish,pledged=excluded.pledged`,week,a.id,at,run.pilot,run.tick,run.perfect,run.passed,grade,b.code.trim(),...legs,pledged)
  }else if(gain||enlist)db.run('UPDATE wind_runs SET first=?,middle=?,finish=?,pledged=? WHERE week=? AND player_id=?',...legs,pledged,week,a.id)
  if(enlist)db.log(pledged,at,a.name+' 以 '+stamp(run.tick)+' 加入本周三棒接力。')
  return {record,gain,enlist,message:record?'本周纪录 · '+stamp(run.tick):enlist?'已加入本公会本周接力。':gain?'刷新 '+gain+' 段最佳时间。':'保留了更快的纪录。'}
}
export function settleRegatta(db,at,lastDay){
  const week=weeklyKey(lastDay)
  const {runs,teams}=scene(db,week)
  if(runs.length){
    const summary={week,count:runs.length,rows:runs.slice(0,10),teams:teams.slice(0,10)}
    db.run('INSERT INTO wind_history VALUES(?,?)',week,JSON.stringify(summary))
    const ranks=new Map(teams.map(t=>[t.id,t.rank]))
    for(const r of runs){
      const joined=r.guild&&ranks.has(r.pledged)
      const note=joined?'公会接力第 '+ranks.get(r.pledged)+' 名，附上接力补给。':''
      db.mail(r.id,at,'追风赛完赛信','用时 '+stamp(r.tick)+'，个人第 '+r.rank+' 名。'+note,
        {ore:40,scale:15,...(joined?{book:6,star:20}:{})})
    }
    for(const t of teams)db.log(t.id,at,'接力完赛 · 第 '+t.rank+' 名，用时 '+stamp(t.tick)+'。')
  }
  db.run('DELETE FROM wind_runs WHERE week<=?',week)
  db.run('DELETE FROM wind_history WHERE week<?',week-12)
}
