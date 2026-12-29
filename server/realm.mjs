import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes,randomInt} from 'node:crypto'
import {readFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {resolveBattle} from '../src/battle.js'
import {competitive} from '../src/modes.js'
import {rankedMarks} from '../src/chronicle.js'
import {regattaAction,regattaState,settleRegatta} from './regatta.mjs'
import {islandAction,warState,settleIslands} from './islands.mjs'
import {DAY,merge} from '../src/world.js'
import {
  ONLINE,DAY_CAP,PHRASES,NOTICES,GOALS,STORE,expect,positive,index,squadOf,
  nameOf,period,capacity,pveBonus,guildBuildings,guildActions,bossOf,adjustment
} from './rules.mjs'

const hash=s=>createHash('sha256').update(s).digest('hex')
const decode=JSON.parse
const encode=JSON.stringify
const nowSeed=()=>randomInt(1,0x7fffffff)
const ids = (a,b)=>a.id-b.id
const ladderSort=(a,b)=>b.rating-a.rating||b.wins-a.wins||ids(a,b)
const guildSort=(a,b)=>b.weekly-a.weekly||b.kills-a.kills||ids(a,b)
const replayOf=r=>({
  id:r.id,win:!!r.win,mode:'arena',n:1,seed:r.seed,frames:r.frames,
  player:decode(r.player),opponent:decode(r.opponent),delta:r.delta
})
const live=(player,at)=>at-player.seen<ONLINE
const requireOfficer=p=>expect(['leader','officer'].includes(p.role),'需要会长或副会长权限。','ROLE',403)
const requireLeader=p=>expect(p.role==='leader','只有会长能进行这项操作。','ROLE',403)
const canJoin=p=>expect(!p.guild_id,'已有公会，请先退出当前公会。','IN_GUILD',409)
const msg=message=>({message})
const dayCodes={sign:'signed',donate:'donations',raid:'raids'}
const dayNames={sign:'公会签到',donate:'护送物资',raid:'联合讨伐'}

// 单进程小型同服。一个请求的状态变化、公会共享数值和幂等回执共用同一个事务。
export class Realm {
  constructor({dbPath=':memory:',now=Date.now,seed=nowSeed}={}){
    if(dbPath!==':memory:')mkdirSync(dirname(dbPath),{recursive:true})
    this.clock=now
    this.seed=seed
    this.db=new DatabaseSync(dbPath)
    this.stmts=new Map()
    this.db.exec(readFileSync(new URL('schema.sql',import.meta.url),'utf8'))
    this.run('INSERT OR IGNORE INTO realm_id VALUES(1,?)',randomInt(100000000000,1000000000000))
    this.serial=this.one('SELECT serial FROM realm_id WHERE singleton=1').serial
  }
  statement(sql){
    if(!this.stmts.has(sql))this.stmts.set(sql,this.db.prepare(sql))
    return this.stmts.get(sql)
  }
  one(sql,...params){return this.statement(sql).get(...params)}
  all(sql,...params){return this.statement(sql).all(...params)}
  run(sql,...params){return this.statement(sql).run(...params)}
  close(){if(this.db.isOpen)this.db.close()}
  transaction(fn){
    const at=Math.floor(this.clock())
    const p=period(at)
    this.db.exec('BEGIN IMMEDIATE')
    try{
      this.rollover(at,p)
      const output=fn(at,p)
      this.db.exec('COMMIT')
      return output
    }catch(err){
      this.db.exec('ROLLBACK')
      throw err
    }
  }
  mail(id,at,title,text,items){
    this.run('INSERT INTO mail(player_id,at,title,text,items) VALUES(?,?,?,?,?)',id,at,title,text,encode(items))
  }
  log(id,at,text){
    this.run('INSERT INTO logs(guild_id,at,text) VALUES(?,?,?)',id,at,text)
  }
  rollover(at,p){
    const last=this.one('SELECT * FROM clock WHERE id=1')
    if(!last){
      this.run('INSERT INTO clock VALUES(1,?,?,?)',p.day,p.week,p.season)
      return
    }
    // 依照上次实际存在的周和月结算。无人访问的空白周不补发奖励。
    expect(last.day<=p.day,'服务器时间发生回退，请检查服务器时钟。','CLOCK',503)
    if(last.day===p.day)return
    // 最后一日的占领收益必须记入上一周之后，再清除公会周贡献。
    settleIslands(this,at,p.week!==last.week)
    if(p.season!==last.season){
      const ranked=this.all('SELECT id,rating,wins FROM players WHERE registered=1 AND wins+losses>0').sort(ladderSort)
      ranked.forEach((a,i)=>{
        const gems=i<3?320:i<10?180:90
        this.mail(a.id,at,'竞技赛季结算',last.season+' 赛季第 '+(i+1)+' 名，最终积分 '+a.rating+'。',{gem:gems,seal:i<3?100:50})
      })
      this.run('UPDATE players SET rating=1000, wins=0, losses=0')
    }
    if(p.week!==last.week){
      settleRegatta(this,at,last.day)
      const active=this.all('SELECT id,name,weekly,kills FROM guilds WHERE weekly>0').sort(guildSort)
      active.forEach((g,i)=>{
        // 奖励只发给仍在本会且确有本周贡献的玩家。
        const loot={gem:i<3?150:80,ticket:1+Math.min(3,g.kills)}
        for(const m of this.all('SELECT id FROM players WHERE guild_id=? AND weekly>0',g.id)){
          this.mail(m.id,at,'公会周报',g.name+' 本周第 '+(i+1)+' 名，贡献 '+g.weekly+'，击破首领 '+g.kills+' 次。',loot)
        }
        this.log(g.id,at,'新的一周开始，首领和周目标已刷新。')
      })
      this.run('UPDATE guilds SET weekly=0,kills=0,boss_damage=0')
      this.run('UPDATE players SET weekly=0')
      this.run('DELETE FROM weekly_actions')
    }
    this.run('UPDATE players SET signed=0,donations=0,raids=0,duels=0')
    this.run('UPDATE clock SET day=?,week=?,season=? WHERE id=1',p.day,p.week,p.season)
    this.run('DELETE FROM messages WHERE at<?',at-7*DAY)
    this.run('DELETE FROM logs WHERE at<?',at-28*DAY)
    this.run('DELETE FROM mail WHERE claimed=1 AND at<?',at-45*DAY)
    this.run('DELETE FROM matches WHERE at<?',at-90*DAY)
    // 过期只清理回执内容，保留操作号，旧请求不再生效。
    this.run('UPDATE receipts SET result=NULL WHERE result IS NOT NULL AND at<?',at-45*DAY)
  }
  session({squad}){
    const clean=squadOf(squad)
    return this.transaction((at,p)=>{
      const token=randomBytes(32).toString('base64url')
      const {lastInsertRowid:id}=this.run(
        'INSERT INTO players(token_hash,created,seen,name,avatar,squad) VALUES(?,?,?,?,?,?)',
        hash(token),at,at,clean.name,clean.avatar,encode(clean))
      this.mail(id,at,'风铃港来信','欢迎抵达风铃港！在竞技场登记防守队伍，或创建公会并与伙伴一同建设。',{feather:2,coin:360})
      return {token,state:this.state(id,at,p)}
    })
  }
  authenticated(token,body=null){
    expect(typeof token==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(token),'请重新连接联机身份。','SESSION',401)
    const id=this.one('SELECT id FROM players WHERE token_hash=?',hash(token))?.id
    expect(id,'当前身份已失效，请重新连接。','SESSION',401)
    return this.transaction((at,p)=>{
      const a=this.one('SELECT * FROM players WHERE id=?',id)
      if(at-a.seen>=5000)this.run('UPDATE players SET seen=? WHERE id=?',at,id)
      if(body===null)return {state:this.state(id,at,p)}
      const {rid,type}=body
      expect(typeof rid==='string'&&/^[a-zA-Z0-9_-]{8,72}$/.test(rid),'请提供有效的操作号。','RID')
      expect(typeof type==='string'&&type.length<=24,'未知操作。')
      const prev=this.one('SELECT signature,result FROM receipts WHERE player_id=? AND rid=?',id,rid)
      const signature=hash(encode(body))
      if(prev){
        expect(prev.signature===signature,'操作号已被其他请求使用。','RID_CONFLICT',409)
        expect(prev.result,'该操作已处理，回执已过期。','EXPIRED',409)
        return {state:this.state(id,at,p),result:decode(prev.result),repeated:true}
      }
      const result=this.action(a,body,at,p)
      this.run('INSERT INTO receipts(player_id,rid,at,signature,result) VALUES(?,?,?,?,?)',id,rid,at,signature,encode(result))
      return {state:this.state(id,at,p),result,repeated:false}
    })
  }
  guildList(){
    return this.all(
      'SELECT g.*, m.name AS leader, (SELECT COUNT(*) FROM players WHERE guild_id=g.id) AS members FROM guilds g JOIN players m ON m.guild_id=g.id AND m.role=\'leader\''
    ).sort(guildSort).map((g,i)=>({
      id:g.id,name:g.name,level:g.hall,count:g.members,capacity:capacity(g),leader:g.leader,weekly:g.weekly,kills:g.kills,rank:i+1
    }))
  }
  guildState(a,g,summary,at){
    const members=this.all(
      "SELECT id,name,avatar,seen,role,weekly,contribution FROM players WHERE guild_id=? ORDER BY CASE role WHEN 'leader' THEN 1 WHEN 'officer' THEN 2 ELSE 3 END,weekly DESC,id",g.id
    ).map(({seen,...m})=>({...m,online:live({seen},at)}))
    const counters=this.all('SELECT kind,slot,count FROM weekly_actions WHERE player_id=?',a.id)
    const used=(kind,slot)=>counters.find(r=>r.kind===kind&&r.slot===slot)?.count||0
    return {
      ...summary,members,notice:NOTICES[g.notice],treasury:g.treasury,pveBonus:pveBonus(g),
      buildings:guildBuildings(g),boss:bossOf(g),actions:guildActions(g),
      goals:GOALS.map((goal,id)=>({...goal,id,claimed:used('goal',id)>0})),
      shop:STORE.map((item,id)=>({...item,id,count:used('buy',id)})),
      logs:this.all('SELECT id,at,text FROM logs WHERE guild_id=? ORDER BY id DESC LIMIT 30',g.id)
    }
  }
  state(id,at,p){
    const a=this.one('SELECT * FROM players WHERE id=?',id)
    const g=a.guild_id&&this.one('SELECT * FROM guilds WHERE id=?',a.guild_id)
    const pub=this.all(
      "SELECT p.id,p.name,p.avatar,p.seen,p.rating,p.wins,p.losses,p.squad,coalesce(g.name,'') AS guildName FROM players p LEFT JOIN guilds g ON p.guild_id=g.id WHERE p.registered=1 ORDER BY p.rating DESC,p.wins DESC,p.id"
    )
    const ranked=pub.map(({seen,squad,...x},i)=>({...x,online:live({seen},at),registered:true,rank:i+1,squad:decode(squad)}))
    const self=ranked.find(x=>x.id===id)
    const me={
      id,realm:this.serial,name:a.name,avatar:a.avatar,squad:decode(a.squad),registered:!!a.registered,
      rating:a.rating,wins:a.wins,losses:a.losses,rank:self?.rank||0,guildId:a.guild_id,
      attackWins:this.one('SELECT attack_wins FROM ranked_progress WHERE player_id=?',a.id)?.attack_wins||0,
      role:a.role,credit:a.credit,contribution:a.contribution,weekly:a.weekly,pveBonus:pveBonus(g),
      daily:{signed:!!a.signed,donations:a.donations,raids:a.raids,duels:a.duels}
    }
    const guilds=this.guildList()
    const visibleGuilds=guilds.slice(0,100)
    const info=guilds.find(x=>x.id===a.guild_id)
    if(info?.rank>100)visibleGuilds.push(info)
    const visiblePlayers=ranked.slice(0,100)
    if(self?.rank>100)visiblePlayers.push(self)
    const channel=guildId=>this.all(
      'SELECT id,at,player_id AS playerId,name,avatar,text FROM messages WHERE guild_id IS ? ORDER BY id DESC LIMIT 30',guildId
    ).reverse()
    return {
      now:at,online:this.one('SELECT count(*) AS n FROM players WHERE seen>?',at-ONLINE).n,
      season:p.season,weekEnd:p.weekEnd,seasonEnd:p.seasonEnd,
      me,players:visiblePlayers,regatta:regattaState(this,a,p),
      matches:this.all(
        'SELECT id,at,attacker_id AS attackerId,defender_id AS defenderId,attacker,defender,win,delta,seed FROM matches WHERE attacker_id=? OR defender_id=? ORDER BY id DESC LIMIT 20',id,id
      ).map(r=>({...r,win:!!r.win})),
      guilds:visibleGuilds,guild:g?{...this.guildState(a,g,info,at),war:warState(this,a,p)}:null,
      channels:{world:channel(null),guild:g?channel(g.id):[]},
      phrases:PHRASES,notices:NOTICES,
      mail:this.all(
        'SELECT id,at,title,text,items,claimed FROM mail WHERE player_id=? ORDER BY claimed,id DESC LIMIT 60',id
      ).map(r=>({...r,items:decode(r.items),claimed:!!r.claimed}))
    }
  }
  action(a,b,at,p){
    const uid=a.id
    switch(b.type){
      case 'profile':case 'register':{
        const x=squadOf(b.squad)
        const active=b.type==='register'
        this.run('UPDATE players SET name=?,avatar=?,squad=?,registered=? WHERE id=?',
          x.name,x.avatar,encode(x),active?1:a.registered,uid)
        return msg(active?'已登记同服防守阵容。':'已同步领主资料与阵容。')
      }
      case 'withdraw':
        this.run('UPDATE players SET registered=0 WHERE id=?',uid)
        return msg('已暂停接受挑战，本季积分保留。')
      case 'duel':return this.duel(a,b,at,p)
      case 'windPost':case 'windReplay':return regattaAction(this,a,b,at,p)
      case 'replay':{
        const r=this.one('SELECT * FROM matches WHERE id=? AND (attacker_id=? OR defender_id=?)',positive(b.id),uid,uid)
        expect(r,'未找到这份个人战报。','NO_MATCH',404)
        return {duel:replayOf(r),message:'重温当时的战斗。'}
      }
      case 'chat':{
        expect(b.channel==='world'||b.channel==='guild','频道无效。')
        const text=index(PHRASES,b.index)
        const guild=b.channel==='guild'
        expect(!guild||a.guild_id,'加入公会后才能在公会频道发言。','NOT_MEMBER',403)
        expect(a.last_chat===null||at-a.last_chat>=2000,'发言过快，请稍等两秒。','SLOW_DOWN',429)
        this.run('INSERT INTO messages(at,player_id,guild_id,name,avatar,text) VALUES(?,?,?,?,?,?)',
          at,uid,guild?a.guild_id:null,a.name,a.avatar,text)
        this.run('UPDATE players SET last_chat=? WHERE id=?',at,uid)
        return msg('已发送。')
      }
      case 'claim':case 'claimAll':return this.claim(uid,b)
      case 'create':{
        canJoin(a)
        const name=nameOf(b.name)
        expect(!this.one('SELECT id FROM guilds WHERE name=?',name),'公会名已被使用，请换一个。','NAME_TAKEN',409)
        const {lastInsertRowid:id}=this.run('INSERT INTO guilds(name) VALUES(?)',name)
        this.run("UPDATE players SET guild_id=?,role='leader' WHERE id=?",id,uid)
        this.log(id,at,a.name+' 建立了 '+name+'。')
        return msg('公会建立成功。')
      }
      case 'join':{
        canJoin(a)
        const target=this.one('SELECT * FROM guilds WHERE id=?',positive(b.guildId))
        expect(target,'这个公会已解散。','NO_GUILD',404)
        const size=this.one('SELECT count(*) AS n FROM players WHERE guild_id=?',target.id).n
        expect(size<capacity(target),'公会已满员。','FULL',409)
        this.run("UPDATE players SET guild_id=?,role='member' WHERE id=?",target.id,uid)
        this.log(target.id,at,a.name+' 加入公会。')
        return msg('欢迎加入 '+target.name+'！')
      }
    }
    expect(a.guild_id,'需要先加入公会。','NOT_MEMBER',403)
    const g=this.one('SELECT * FROM guilds WHERE id=?',a.guild_id)
    switch(b.type){
      case 'attackIsland':case 'dispatchIsland':case 'replayIsland':
        return islandAction(this,a,b,g,at)
      case 'leave':
        expect(a.role!=='leader','请先交接会长，或在仅剩自己时解散公会。','LEADER',409)
        this.leave(uid)
        this.log(g.id,at,a.name+' 离开了公会。')
        return msg('已退出公会，贡献币保留。')
      case 'dissolve':{
        requireLeader(a)
        expect(!this.one('SELECT id FROM players WHERE guild_id=? AND id!=?',g.id,uid),'还有其他成员，请先交接会长。','NOT_EMPTY',409)
        this.leave(uid)
        this.run('UPDATE islands SET revision=revision+1,owner=NULL,defender=NULL,squad=NULL,occupied_at=0 WHERE owner=?',g.id)
        this.run('DELETE FROM guilds WHERE id=?',g.id)
        return msg('公会已解散。')
      }
      case 'promote':case 'demote':case 'transfer':case 'kick':
        return this.personnel(a,b,g,at)
      case 'notice':
        requireOfficer(a)
        index(NOTICES,b.index)
        this.run('UPDATE guilds SET notice=? WHERE id=?',b.index,g.id)
        this.log(g.id,at,a.name+' 更新了公会公告。')
        return msg('公告已发布。')
      case 'sign':case 'donate':case 'raid':return this.support(a,b,g,at)
      case 'build':{
        requireOfficer(a)
        const x=guildBuildings(g).find(c=>c.id===b.building)
        expect(x,'没有这座建筑。')
        expect(x.level<x.max,'建筑已满级。','MAXED',409)
        expect(g.treasury>=x.cost,'公会资金不足，请安排补给车或讨伐首领。','FUNDS',409)
        // 标识符来自服务端固定建筑清单。
        this.run('UPDATE guilds SET treasury=treasury-?,'+x.id+'='+x.id+'+1 WHERE id=?',x.cost,g.id)
        this.log(g.id,at,a.name+' 花费 '+x.cost+' 公会资金，将'+x.name+'升至 '+(x.level+1)+' 级。')
        return msg(x.name+'升级，全员冒险加成提高。')
      }
      case 'goal':case 'buy':return this.redeem(a,b,g,at)
      default:expect(false,'未知操作。')
    }
  }
  duel(a,b,at,p){
    expect(a.registered,'请先登记防守阵容。','UNREGISTERED',409)
    expect(a.duels<DAY_CAP.duels,'今天已用完同服竞技次数。','LIMIT',409)
    expect(positive(b.target)!==a.id,'不能挑战自己。')
    const target=this.one('SELECT * FROM players WHERE id=? AND registered=1',b.target)
    expect(target,'对方已暂停接受挑战。','NO_OPPONENT',404)
    const n=this.one('SELECT count(*) AS n FROM matches WHERE day=? AND attacker_id=? AND defender_id=?',p.day,a.id,target.id).n
    expect(n<DAY_CAP.pair,'今天已与这名对手交锋三次，请换一名对手。','PAIR_LIMIT',409)
    const player=competitive({...squadOf(b.squad),name:a.name,avatar:a.avatar})
    const opponent=competitive(decode(target.squad))
    const seed=this.seed()
    const fight=resolveBattle({mode:'arena',n:1,player,opponent,seed})
    const win=Number(fight.won),delta=adjustment(a.rating,target.rating,!!win)
    this.run('UPDATE players SET rating=rating+?,wins=wins+?,losses=losses+?,duels=duels+1 WHERE id=?',delta,win,1-win,a.id)
    this.run('UPDATE players SET rating=rating-?,wins=wins+?,losses=losses+? WHERE id=?',delta,1-win,win,target.id)
    const {lastInsertRowid:id}=this.run(
      'INSERT INTO matches(at,day,attacker_id,defender_id,attacker,defender,win,delta,seed,frames,player,opponent) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
      at,p.day,a.id,target.id,a.name,target.name,win,delta,seed,fight.frame,encode(player),encode(opponent))
    if(win){
      this.run('INSERT INTO ranked_progress(player_id,attack_wins) VALUES(?,1) ON CONFLICT(player_id) DO UPDATE SET attack_wins=attack_wins+1',a.id)
      const wins=this.one('SELECT attack_wins FROM ranked_progress WHERE player_id=?',a.id).attack_wins
      const marks=rankedMarks(wins)
      if(marks.windmark)this.mail(a.id,at,'排位胜场纪念','主动挑战累计胜利 '+wins+' 场。前往星穹典藏收录新藏品。',marks)
    }
    return {message:'对战已结算。',duel:{id,n:1,mode:'arena',seed,frames:fight.frame,player,opponent,win:!!win,delta}}
  }
  claim(uid,b){
    const all=b.type==='claimAll'
    const letters=all?
      this.all('SELECT id,items FROM mail WHERE player_id=? AND claimed=0 ORDER BY id',uid):
      this.all('SELECT id,items FROM mail WHERE id=? AND player_id=? AND claimed=0',positive(b.id),uid)
    expect(letters.length,'没有可领取的邮件。','CLAIMED',409)
    let items={}
    for(const letter of letters)items=merge(items,decode(letter.items))
    if(all)this.run('UPDATE mail SET claimed=1 WHERE player_id=? AND claimed=0',uid)
    else this.run('UPDATE mail SET claimed=1 WHERE id=? AND player_id=?',b.id,uid)
    return {message:'已领取 '+letters.length+' 封邮件。',items,ids:letters.map(r=>r.id)}
  }
  leave(id){
    this.run('UPDATE islands SET revision=revision+1,defender=NULL,squad=NULL WHERE defender=?',id)
    this.run("UPDATE players SET guild_id=NULL,role='',weekly=0,contribution=0 WHERE id=?",id)
  }
  personnel(a,b,g,at){
    requireOfficer(a)
    const other=this.one('SELECT id,name,role FROM players WHERE id=? AND guild_id=?',positive(b.target),g.id)
    expect(other&&other.id!==a.id&&other.role!=='leader','请选择本会其他成员。','NO_MEMBER',404)
    let text=''
    if(b.type==='kick'){
      expect(a.role==='leader'||other.role==='member','无法移出同级成员。','ROLE',403)
      this.leave(other.id)
      text='移出了 '+other.name
    }else{
      requireLeader(a)
      if(b.type==='transfer'){
        this.run("UPDATE players SET role='officer' WHERE id=?",a.id)
        this.run("UPDATE players SET role='leader' WHERE id=?",other.id)
        text='把会长交接给 '+other.name
      }else{
        const up=b.type==='promote'
        expect(up?other.role==='member':other.role==='officer','职位已改变，请刷新后再试。','STALE',409)
        this.run('UPDATE players SET role=? WHERE id=?',up?'officer':'member',other.id)
        text=up?'任命 '+other.name+' 为副会长':'将 '+other.name+' 调整为成员'
      }
    }
    this.log(g.id,at,a.name+' '+text+'。')
    return msg('已'+text+'。')
  }
  support(a,b,g,at){
    const code=dayCodes[b.type],cfg=guildActions(g)[b.type],title=dayNames[b.type]
    expect(a[code]<(DAY_CAP[code]||1),'今日'+title+'次数已用完。','LIMIT',409)
    const result=msg(title+'完成，贡献币 +'+cfg.credit+'。')
    this.run('UPDATE players SET '+code+'='+code+'+1, credit=credit+?,contribution=contribution+?,weekly=weekly+? WHERE id=?',
      cfg.credit,cfg.points,cfg.points,a.id)
    this.run('UPDATE guilds SET treasury=treasury+?,weekly=weekly+? WHERE id=?',cfg.treasury,cfg.points,g.id)
    if(Object.keys(cfg.items).length)this.mail(a.id,at,title,'本次行动为 '+g.name+' 增加了 '+cfg.treasury+' 资金。',cfg.items)
    if(b.type==='raid'){
      const boss=bossOf(g)
      const player=competitive({...squadOf(b.squad),name:a.name,avatar:a.avatar})
      player.bonus=1+g.forge*.03
      const options={mode:'raid',player,auto:true,n:Math.min(32,12+2*g.kills),seed:this.seed()}
      const battle=resolveBattle(options)
      const damage=Math.min(boss.hp,battle.bossDamage)
      const remaining=boss.hp-damage,killed=remaining===0
      this.run('UPDATE guilds SET boss_damage=?,kills=kills+? WHERE id=?',
        killed?0:g.boss_damage+damage,Number(killed),g.id)
      this.log(g.id,at,a.name+' 对第 '+boss.level+' 层首领造成 '+damage+' 伤害。')
      if(killed){
        this.log(g.id,at,'深渊龙王已被击败！本周有贡献的在会成员已获奖励邮件。')
        const items={scale:15+Math.min(40,boss.level*2),gem:60}
        for(const m of this.all('SELECT id FROM players WHERE guild_id=? AND weekly>0',g.id)){
          this.mail(m.id,at,'联合讨伐告捷',g.name+' 击破第 '+boss.level+' 层首领！',items)
        }
      }
      result.raid={...options,damage,killed,level:boss.level,remaining,max:boss.max,frames:battle.frame,rawDamage:battle.bossDamage}
    }else this.log(g.id,at,a.name+' 完成'+title+'，公会资金 +'+cfg.treasury+'。')
    return result
  }
  redeem(a,b,g,at){
    const goal=b.type==='goal',reward=index(goal?GOALS:STORE,b.id)
    const used=this.one('SELECT count FROM weekly_actions WHERE player_id=? AND kind=? AND slot=?',a.id,b.type,b.id)?.count||0
    if(goal){
      expect(a.weekly>0&&g.weekly>=reward.target,'需要本周参与公会建设，且公会周积分达标。','GOAL',409)
      expect(!used,'本周已领取该档奖励。','CLAIMED',409)
    }else{
      expect(used<reward.limit,'本周兑换次数已用尽。','LIMIT',409)
      expect(a.credit>=reward.cost,'个人贡献币不足。','CREDIT',409)
      this.run('UPDATE players SET credit=credit-? WHERE id=?',reward.cost,a.id)
    }
    this.run('INSERT INTO weekly_actions VALUES(?,?,?,1) ON CONFLICT(player_id,kind,slot) DO UPDATE SET count=count+1',a.id,b.type,b.id)
    this.mail(a.id,at,goal?'公会周目标':'公会兑换',goal?'达到 '+reward.target+' 周积分。':'消耗 '+reward.cost+' 贡献币兑换'+reward.name+'。',reward.items)
    return msg('奖励已发送，请前往邮箱领取。')
  }
}
