# 联机协议 v1

同源 JSON。路径与字段不使用中文。所有日期为 Unix 毫秒，北京时间零时跨日，周一和每月一日结算。逻辑数据以响应内的 state 为准。失败返回非 2xx 的 `{error:中文说明,code:机器码}`，401 表示 token 无效，429 需稍候再试。

## 路由

* `POST /api/session` 首次联机传 `{squad}`，获得 `{token,state}`。squad 推荐传 `validateSquad(lineup(s))`。昵称、头像、兵种比例、阵型、英雄、龙种是仅有的公开属性，不要发送整个存档。缺省不报名天梯。
* `GET /api/state` 和 `POST /api/action` 都需要 `Authorization: Bearer <token>`。状态返回 `{state}`，可前台 10~20 秒轮询。
* 动作传 `{type,rid,...附加字段}`。rid 是每次新操作唯一、8 至 72 位的字母数字或 _ -。返回 `{state,result,repeated}`。如遇网络中断，使用相同请求重试可取回原始 result。请用 result 中邮件 ID 在本地存档去重。不同参数不能复用同一 rid。
* `GET /api/health` 无需身份，返回 `{ok:true,protocol:1}`。

## 状态

以下示例的数字 ID 均为整数。实际列表可为空，除注明外，最近记录按新到旧排列。本人未在公会时 guild 为 null。所有玩家提供的名称和文字都须用 esc。

```js
{
  now:0, online:2, season:"2027-01", weekEnd:0, seasonEnd:0,
  me:{
    id:1, realm:123456789012, name:"小队长", avatar:0, squad:{name,avatar,army,team,formation,dragon},
    registered:false, rating:1000, wins:0, losses:0, rank:0,
    guildId:1, role:"leader", credit:0, contribution:0, weekly:0,pveBonus:0.02,
    daily:{signed:false, donations:0, raids:0, duels:0}
  },
  players:[{id,name,avatar,online,registered,rating,rank,wins,losses,guildName,squad}],
  matches:[{id,at,attackerId,defenderId,attacker,defender,win,delta,seed}],
  guilds:[{id,name,level,count,capacity,leader,weekly,kills,rank}],
  guild:{
    id,name,level,count,capacity,leader,weekly,kills,rank,notice:"公会公告",treasury:0,pveBonus:0.02,
    actions:{
      sign:{points:20,credit:21,treasury:30,items:{gem:30,coin:500}},
      donate:{points:25,credit:26,treasury:40,items:{}},
      raid:{points:35,credit:36,treasury:45,items:{scale:10,seal:8}}
    },
    members:[{id,name,avatar,online,role,weekly,contribution}],
    buildings:[{id:"hall",name:"议事厅",pic:"crown",level:1,max:10,cost:120,desc:"当前效果"}],
    boss:{name:"深渊龙王",pic:"m15",level:1,hp:0,max:1},
    goals:[{id:0,target:120,items:{gem:100},claimed:false}],
    shop:[{id:0,name:"招募令",pic:"ticket",items:{ticket:1},cost:60,count:0,limit:3}],
    logs:[{id,at,text}],
    war:{
      end,attacks,limit:4,dispatches,dispatchLimit:2,score,rank,
      islands:[{id,name,pic,points,revision,guildId,guildName,defenderId,defender,npc,at,canDispatch}],
      ranking:[{id,name,score,rank}],
      reports:[{id,at,islandId,attacker,defender,attackerGuild,defenderGuild,win,npc}]
    }
  },
  channels:{world:[{id,at,playerId,name,avatar,text}],guild:[]},
  phrases:["..."], notices:["..."],
  mail:[{id,at,title,text,items:{coin:100},claimed:false}]
}
```

* me.guildId 为 null 时 role 为空字符串。其余职位 leader、officer、member 分别为会长、副会长、成员。credit 为可兑换的个人贡献币，换会保留。contribution 是在本会的总贡献。weekly 为本周贡献。daily 数字是已用次数，每日捐献三次、讨伐两次、主动竞技十次。签到发奖励邮件。公会资源不扣本地财物。
* players 展示已报名玩家（含自己），按赛季排名；未报名时 rank=0。matches 为本人的攻防日志，win 是进攻方是否胜利，delta 为进攻方积分变化，防守方取相反数。guilds 为公开公会，按本周积分排序。channels 消息按时间从旧到新。
* 每封邮件可领取一次。result 中 items 只在 claim / claimAll 中出现，其他奖励均寄往邮箱。贡献币仅服务端增减。所有动作返回 result.message 作为可选提示。
* me.realm 为随数据库持久化的 12 位服务器标识。邮件编号在本库单调递增，客户端可用 me.realm 和邮件编号去重。
* guild.war.end 为本轮结算时刻，attacks 与 dispatches 是本人当日已用次数。三座岛编号 0 至 2，未占领时 guildId 为空值。defender 为标准化驻防队伍。npc 标记系统守军。战报和周榜均可在公会的争夺页查看。
* me.pveBonus 与 guild.pveBonus 是当前公会对单机冒险的增益比例，范围 0~0.2。退出或离线时客户端按 0 处理。建筑 effects 由服务端核算，actions 内给出每次对应操作的具体奖励。
* 列表限制为玩家与公会各前 100 名，若本人或本会在榜外，附加本人的行。消息与公会动态各 30 条，战报 20 条，邮箱优先显示未领取再按新到旧合计 60 条。一键领取覆盖所有未领取邮件。

## 动作

|type|额外参数|生效内容|
|---|---|---|
|profile|squad|同步昵称、头像、当前阵容，保留原报名状态|
|register|squad|登记并更新当前防守阵容|
|withdraw|无|暂停接受挑战，保留本季积分|
|duel|target 目标玩家 ID，squad 本次进攻阵容|需要双方已报名。当日主动挑战同一人最多三次。返回 result.duel = {player,opponent,seed,win,delta,id,frames}，双方已标准化，调用 beginBattle(s,'arena',{...duel,source:'online'})，n 固定 1。赛季积分由服务端结算，本地冒险奖励与服务器赛季积分彼此独立。|
|replay|id 战报编号|仅参与双方可取。result.duel 格式同上。回放不改积分、不发奖励。|
|create|name|会名 2~10 个汉字或字母数字，可用 · _ -，不重名|
|join|guildId|立即加入有空位的公会|
|leave|无|成员离开。会长需先交接或解散|
|dissolve|无|仅剩会长一人时可解散|
|promote / demote / transfer / kick|target 玩家 ID|会长任免副会长、交接；会长或副会长可移出下级|
|notice|index|会长或副会长选择 notices 的序号，0 起算|
|sign|无|每日签到一次|
|donate|无|每日指派三趟物资车，每次增加贡献和公会资金|
|build|building 字符串|会长或副会长使用公会资金升级 hall / forge / vault|
|raid|squad|每日两次。返回 result.raid = {damage,killed,level,remaining,max,seed,frames,rawDamage,mode,player,n,auto}，服务器计算的对本层实际伤害与余血。rawDamage 表示战斗全程伤害。击破后 state 中为新首领。播片用 new Battle(result.raid)，不能手动施放或重复领奖。|
|goal|id|成员达成个人周贡献并且公会达到目标，方可领取对应周奖励邮件|
|buy|id|用贡献币兑换，每周限量。物品从邮箱领取|
|chat|channel 为 world 或 guild，index 为 phrases 序号|快捷发送指定短语，2 秒间隔，不收自由文本|
|claim|id|领取一封邮件。返回 result = {message,items,ids:[id]}|
|claimAll|无|一次领取未领邮件。返回 result = {message,items,ids:[...]}，items 为合计|
|attackIsland|id、revision、squad|用当前据点版本号进攻。胜利自动驻防，公会战分增加 10。result.duel 仅供回放，不授予个人排位积分。|
|dispatchIsland|id、revision、squad|本会换防，canDispatch 表示当前操作权限和换防次数允许。|
|replayIsland|id 战报编号|仅参战两会当前成员可访问，result.duel 与进攻时相同。|

注：表示多个动作的「/」只是分隔符，type 每次填其中之一。单个动作的其他字段与 type、rid 同级。


## 手机连接恢复

客户端每次同步完成后再等 13 秒刷新。一次失败保留已经打开的同服页面并提示，连续失败时按 1.5、3、6、12、24、45 秒附近的间隔重新读取，带少量随机偏移，最长 45 秒。切入后台或系统离线暂停轮询，回前台或联网后核对一次。身份失效与接口版本不兼容需要处理对应原因，不自动创建新领主。

写操作使用同一份请求体和操作号。若正常状态码的回包被截断，会重试一次，仍未确认则把原操作保留在本机。回到同源同一浏览器，在公会、竞技或消息页点击「取回操作结果」。邮件额外通过存档内的收件凭据去重。浏览器拒绝本地存储或玩家清除站点数据时，无法承诺跨刷新恢复。


## 追风联赛

`state.regatta` 含服务器周次、参赛数、个人与公会前二十及自己、同会参赛者编号、上一周前十摘要。周次采用 `weeklyKey(day)`。榜单行只含成绩，不随轮询下发原始录影。缺少联赛字段的旧服务仍能使用单机赛道。

- `windPost {week,code,guildId}` 在个人确认后提交飞行码。没有公会传 null。服务器逐步重演、核对当周赛道、分段、奖章与当前公会。只更新更好成绩，分段和全程分别比较。
- `windReplay {week,id,watch}` 获取当前周次某位飞手的个人最快录影。watch 表示直接回看，关闭则发起对飞。此操作不产生领用权益。
- 周一封存后删除飞行表，只在历史表保留最近 13 个结算周的前十摘要。标准操作回执仍按原有规则保留 45 天。换周结算和完赛信在同一事务落盘。
