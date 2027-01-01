// 顺序同时是存档 ID，新增内容只在末尾追加。
export const ITEMS = {
  coin:'辉露', food:'粮食', wood:'木材', gem:'星珀', ore:'精铁',
  scale:'龙鳞', seal:'勋章', book:'战术书', feather:'风羽', star:'星砂', ticket:'招募令',elixir:'灵髓',firepot:'炉火'
}
export const ITEM_QUALITY={coin:1,food:0,wood:0,gem:4,ore:1,scale:3,seal:3,book:2,feather:2,star:4,ticket:3,elixir:2,firepot:2,windmark:3,edict:6}
export const HERO_QUALITY=[2,2,3,3,4,4,4,5,5]
export const PACK_PICS={hearth:'kettle',foundry:'automill',first:'h2',auto:'porter',month:'mooncard',fund:'foundation',pass:'badgepass',daily:'freecase',supply:'packsupply',hero:'letters',fire:'packegg',training:'packstudy',forge:'packsteel',convoy:'mailship',master:'visor',g1:'sunstar',g2:'packstar',g3:'packroyal',g4:'mail3'}
export const TROOPS = [
  // 名称，开放关卡数，血量，攻击，护甲，攻击间隔，射程，移动，训练消耗，说明
  ['王国盾卫',0,165,17,.28,1,25,77,{food:40,coin:15},'前排承伤，替身边的友军挡下部分伤害。'],
  ['林地射手',0,85,21,.04,.85,183,63,{food:46,wood:20},'远距离速射，优先狙击空中目标。'],
  ['疾风骑兵',3,151,27,.15,1,39,122,{food:72,coin:46},'首击冲锋造成三倍伤害，优先突袭远程。'],
  ['星辉法师',7,76,29,.03,1.42,152,64,{food:85,wood:60},'奥术弹在命中位置爆炸，溅射周围敌人。'],
  ['矮人弩手',14,99,49,.09,1.38,191,56,{food:104,coin:65},'专攻重甲，弩箭无视护甲并优先攻击首领。'],
  ['天翼狮鹫',24,141,36,.17,.96,45,112,{food:155,wood:102,coin:80},'空中单位，扇动羽翼横扫邻近目标。']
].map(([name,gate,hp,atk,armor,rate,range,speed,cost,desc],id)=>({id,name,gate,hp,atk,armor,rate,range,speed,cost,desc,pic:'u'+id}))

export const HEROES = [
  // 攻击与防御按站位分工。技能冷却按秒计算。
  ['莱昂','晨曦骑士','先锋',0,0,685,56,.20,.88,35,85,6,'破晓回旋','旋剑横扫身边的敌人，造成 310% 伤害，并获得生命上限 18% 的护盾。','swords'],
  ['希露','森语游侠','射手',0,1,348,65,.06,.72,201,69,5.6,'穿林箭雨','向最多 8 个目标射出箭雨，造成 205% 伤害。优先瞄准飞行单位。','bow'],
  ['米娅','星辰魔女','法师',2,2,311,82,.04,1.16,182,65,7.5,'紫星坠落','陨星造成 380% 范围伤害，命中后灼烧 3 秒。','meteor'],
  ['布鲁诺','熔铁之锤','守卫',4,2,880,48,.30,1.05,37,72,7,'撼地重锤','震击周围敌人，造成 230% 伤害，眩晕 1.6 秒并击退。','hammer'],
  ['艾琳','白羽圣使','支援',6,3,404,50,.09,.95,160,72,6.5,'圣光咏唱','为全体友军恢复自身攻击力 185% 的生命，清除灼烧。','heal'],
  ['夜隼','暮影之刃','刺客',10,4,415,77,.13,.64,37,110,6,'幻影斩','锁定后排或残血目标，造成 560% 伤害，斩杀生命低于 20% 的普通敌人。','rage'],
  ['菲娅','绯红战姬','先锋',16,5,598,78,.18,.83,48,95,7.4,'烈火长枪','贯穿敌阵，造成 290% 范围伤害，全队攻击提升 22%，持续 4 秒。','flame'],
  ['洛汐','霜海女王','法师',26,6,396,91,.09,.98,180,75,8,'永冻潮汐','全屏冰风造成 235% 伤害并冻结敌人 1.8 秒。','ice'],
  ['奥瑞恩','白狮王','守卫',40,7,1010,69,.31,1.05,43,78,8.5,'不落王旗','为全军施加 20% 生命护盾，咆哮造成 320% 范围伤害。','guard']
].map(([name,title,role,gate,cost,hp,atk,armor,rate,range,speed,cd,skill,desc,icon],id)=>({id,name,title,role,gate,cost,hp,atk,armor,rate,range,speed,cd,skill,desc,icon,pic:'h'+id}))

export const DRAGONS = [
  {name:'焰翼',element:'烈焰',skill:'熔火龙息',pic:'u6',icon:'flame',gate:5,desc:'向全场喷射火焰并持续灼烧。对密集的怪潮效果出色。'},
  {name:'凛冬',element:'寒霜',skill:'极寒领域',pic:'u7',icon:'ice',gate:18,desc:'对全场造成冰霜伤害并冻结 2.2 秒。首领控制时间缩短。'},
  {name:'青芽',element:'自然',skill:'翡翠复苏',pic:'u8',icon:'heal',gate:32,desc:'治愈全体友军 26% 生命并获得短暂护盾。持久战首选。'}
]

export const FOES = [
  ['芽芽怪',.68,.68,.01,1,25,68],['绿皮斥候',1,1,.07,.95,28,83],
  ['灰鬃狼',.84,1.08,.04,.78,27,112],['暗夜蝠',.60,.8,0,.75,26,116],
  ['遗骨卫兵',1.22,.99,.23,1,30,68],['山贼弓手',.77,.88,.05,1.1,163,63],
  ['暴躁菇',1.03,1.16,.08,1.2,26,80],['石像守卫',2.35,1.3,.37,1.43,40,48],
  ['冰原雪猿',1.76,1.22,.13,1,37,81],['火翼魔',.82,1.12,.05,1.12,110,102],
  ['幽影',.95,1.08,.08,.79,38,97],['荒野巫医',1.24,.88,.09,1.44,148,65],
  ['蛮斧大王',9,2,.18,1.18,55,66],['冻土领主',10,2.1,.16,1.2,54,60],
  ['熔心巨像',11,2.2,.26,1.24,56,59],['深渊龙王',12,2.28,.21,1.1,118,77]
].map(([name,hp,atk,armor,rate,range,speed],id)=>({id,name,hp,atk,armor,rate,range,speed,pic:'m'+id}))

export const CHAPTERS = [
  ['风铃草原','王城的晨钟敲到一半，一群绿团子吞走了最后一颗风铃。','meadow',[0,1,2,3,6],12],
  ['冰镜峡湾','沿着狼群的脚印翻过雪线，冰下传来一阵阵敲门声。','tundra',[8,4,2,5,7],13],
  ['赤焰山口','风炉沉睡了三百年，今天，矿车突然自己跑了回来。','ember',[9,1,7,5,6],14],
  ['星落古城','倒悬的钟塔指向地下。找到失落的刻度，时间才能重新向前。','arena',[10,4,11,3,5],15],
  ['翡翠回廊','旧王留下六条一模一样的路，只有风知道哪条通往出口。','meadow',[6,11,2,3,7],12],
  ['极夜港','雪原上停着最后一艘飞船，船上挂着你的旗。','tundra',[8,10,5,7,3],13],
  ['烬火荒原','龙巢里留下三枚空蛋壳。远处，火山的呼吸渐渐急促。','ember',[9,11,4,7,10],14],
  ['金穹遗迹','云顶的斗场为无名军团点灯，获胜者能听见龙的真名。','arena',[7,4,5,10,9],15],
  ['雾海森境','收拢迷路的斥候，逐盏点亮林间的萤火。','meadow',[11,3,10,6,8],12],
  ['碎星雪峰','古老的寒潮在追赶浮岛，挡住它，给最后一批飞艇争取时间。','tundra',[8,4,11,5,2],13],
  ['陨铁深井','矿井深处埋着让群岛漂浮的机关，熔岩即将漫过核心。','ember',[7,9,6,10,11],14],
  ['天穹之门','穿越最后一座风门。门后，另一片星空下的王国还在等待援军。','arena',[10,11,9,8,7],15]
].map(([name,story,field,foes,boss],id)=>({name,story,field,foes,boss,id}))

export const FEATURES = {
  furnace:[0,'炉火驿站','firepot'], pilot:[0,'启航灯树','pico'], museum:[0,'星轨收藏馆','cre7'],
  vault:[0,'星穹典藏','edict'],kit:[0,'星铸','blade'],realm:[0,'领地','city'],menu:[0,'旅途手册','compass'],links:[2,'羁绊','cre0'],dispatch:[6,'派遣','banner'],honors:[0,'成就','pass'],legacy:[20,'星脉','prism'],
  shop:[0,'商店','shop'], heroes:[0,'英雄','helm'], army:[0,'兵营','shield'], castle:[0,'王城','crown'],
  story:[0,'出征','swords'], tasks:[0,'任务','quest'], event:[0,'庆典','gift'], bag:[0,'背包','bag'],
  adventure:[1,'冒险','map'], watch:[1,'逐风巡夜','watchArt5'], sweep:[1,'快速扫荡','feather'], forge:[3,'铁匠铺','hammer'], rampart:[3,'云港防线','bastion1'], tower:[4,'无尽之塔','crown'], guild:[7,'公会','pass'],
  dragon:[5,'龙巢','dragon'], hunt:[5,'破阵猎场','master0'], arena:[6,'竞技场','cup'], raid:[8,'讨伐首领','m15'],
  travel:[10,'云海远航','map'], sky:[11,'龙翼巡空','wing1'], race:[20,'龙翼竞速','port8'], regatta:[20,'追风联赛','port8'], research:[12,'学院','book'], rush:[15,'守卫矿车','u1'],
  patrol:[9,'连续出征','swords'],rift:[45,'星门裂隙','cre6']
}
export const GEAR = [
  ['破晓剑','swords','全军攻击'],['苍蓝盾','shield','全军生命'],['星海坠饰','amulet','技能伤害'],['轻羽靴','boot','攻击速度']
]
export const TECH = [['轮作制','food','手动和自动采集'],['列阵术','shield','士兵生命与攻击'],['龙语学','scale','巨龙威力'],['藏宝图','map','战役基础资源']]
export const TACTICS = [
  ['方圆阵','shield','前排获得额外减伤，士兵生命 +15%'],
  ['锋矢阵','swords','伤害 +16%，生命 -8%'],
  ['疾风阵','feather','移动与攻击速度 +18%，暴击率 +5%']
]
export const BLESS = [
  ['连环雷鸣','thunder','普攻有 25% 概率弹射至附近目标'],
  ['吸血秘术','heart','造成伤害时回复 10% 生命'],
  ['断钢','swords','全体伤害提高 28%'],
  ['寒冰新星','ice','击败敌人时冻结其周围目标'],
  ['战鼓','speed','攻击速度提高 32%'],
  ['神圣庇佑','guard','全体回复 30% 生命并获得 25% 护盾'],
  ['星火燎原','flame','普攻引燃敌人，持续 3 秒'],
  ['龙血','scale','最大生命与当前生命提高 40%'],
  ['魔力泉涌','book','英雄技能和龙息冷却缩短 28%']
]
export const QUESTS = [
  ['采集锻造 5 次','taps',5,'gather',{coin:260,wood:120,food:180}],
  ['训练 3 名士兵','trained',3,'army',{coin:350,ticket:1}],
  ['招募第二位英雄','recruited',2,'heroes',{food:500,gem:80,wood:150}],
  ['打赢第一场战斗','stage',1,'story',{coin:520,ticket:1}],
  ['把王城升到 2 级','keep',2,'castle',{coin:680,gem:100}],
  ['将一名英雄升到 3 级','heroLv',3,'heroes',{food:800,ticket:2}],
  ['通关 1-3，开放锻造','stage',3,'story',{ore:24,coin:1100}],
  ['锻造任意装备','gear',1,'forge',{scale:16,gem:150}],
  ['攻下第 1 层高塔','tower',1,'tower',{coin:1250,wood:700}],
  ['击败 1-5 的精英','stage',5,'story',{scale:32,ticket:2}],
  ['培养巨龙至 2 级','dragonLv',2,'dragon',{coin:1900,star:10}],
  ['完成一次竞技演练','duels',1,'arena',{seal:40,ticket:3}],
  ['挑战一次首领','raids',1,'raid',{scale:50,gem:200}],
  ['完成一次云海远航','trips',1,'travel',{book:10,ore:50}],
  ['通关 1-15','stage',15,'story',{star:30,gem:350}]
]
export const DAILIES = [
  ['采集 20 次','taps',20,'gather',{coin:300,gem:50}],
  ['训练 5 名士兵','trained',5,'army',{food:450,gem:35}],
  ['赢得 3 场战斗','wins',3,'story',{ticket:1,ore:5}],
  ['消灭 100 只魔物','kills',100,'story',{scale:8,gem:55}],
  ['完成 1 场竞技','duels',1,'arena',{seal:24,gem:35}],
  ['挑战首领 1 次','raids',1,'raid',{book:3,star:4}]
]
export const PACKS = [
  {id:'first',tab:0,name:'启程礼',pic:'h2',price:6,once:true,rewards:{gem:120,ticket:3,coin:2000},desc:'直接招募星辰魔女米娅，已拥有则获得 30 星砂。'},
  {id:'auto',tab:0,name:'采集管家',pic:'auto',price:12,once:true,rewards:{gem:180,wood:800,food:800},desc:'永久自动采集，在线每秒入库，离线至多积累 12 小时。'},
  {id:'month',tab:0,name:'浮岛月卡',pic:'pass',price:30,days:30,rewards:{gem:300,ticket:2},desc:'立即领 300 星珀和 2 枚招募令。含今天共 30 天，每天另领 100 星珀，漏领自动补发。'},
  {id:'fund',tab:0,name:'王城基金',pic:'crown',price:68,once:true,rewards:{gem:680},desc:'每升 2 级王城再领 300 星珀，持续到 40 级，已达成可补领。'},
  {id:'pass',tab:0,name:'远征战令',pic:'seal',price:45,once:true,rewards:{star:12,gem:450},desc:'永久解锁战令进阶栏，过去和未来达到的所有阶级都可领取。'},
  {id:'daily',tab:1,name:'每日行囊',pic:'bag',price:0,daily:true,rewards:{gem:40,wood:300,food:350}},
  {id:'supply',tab:1,name:'军需箱',pic:'chest',price:3,rewards:{coin:3000,wood:1500,food:1800}},
  {id:'hero',tab:1,name:'英雄契约',pic:'ticket',price:18,rewards:{ticket:8,star:30,coin:3000}},
  {id:'fire',tab:1,name:'龙骑军备',pic:'u6',price:30,rewards:{scale:80,ore:65,book:12}},
  {id:'training',tab:1,name:'星辉修习',pic:'elixir',price:12,rewards:{elixir:14,gem:120}},
  {id:'forge',tab:1,name:'铸造物资',pic:'plate',price:18,rewards:{ore:80,coin:3300,wood:2800}},
  {id:'convoy',tab:1,name:'远航特供',pic:'banner',price:28,rewards:{feather:24,book:15,star:10}},
  {id:'master',tab:1,name:'大师训练营',pic:'knight',price:68,rewards:{elixir:80,ticket:12,food:6000}},
  {id:'hearth',tab:1,name:'港口炉火',pic:'kettle',price:6,rewards:{firepot:60,wood:600,food:500},desc:'炉火超出自然上限会保留，消耗后继续恢复。'},
  {id:'foundry',tab:1,name:'远征工场',pic:'automill',price:48,rewards:{firepot:240,ore:130,elixir:30,wood:8000},desc:'用于连续锻造、军团研习与工坊建设。'},
  {id:'g1',tab:2,name:'星珀微光',pic:'gem',price:6,rewards:{gem:60}},
  {id:'g2',tab:2,name:'星珀流光',pic:'gem',price:30,rewards:{gem:330}},
  {id:'g3',tab:2,name:'星海馈赠',pic:'chest',price:98,rewards:{gem:1180}},
  {id:'g4',tab:2,name:'天幕宝库',pic:'crown',price:328,rewards:{gem:4380}}
]
export const EXCHANGE = [
  ['灵髓','elixir',3,'gem',75],['灵髓','elixir',1,'seal',12],['招募令','ticket',1,'gem',100],['辉露','coin',2000,'gem',50],['粮食','food',2500,'gem',45],['木材','wood',2000,'gem',45],
  ['龙鳞','scale',20,'gem',90],['精铁','ore',25,'gem',75],['星砂','star',10,'seal',22],['战术书','book',6,'seal',20],
  ['风羽','feather',6,'gem',40],['招募令','ticket',1,'seal',35]
]
export const PERKS=[0,6,18,48,98,198,398,648,998,1688,2688]
export const LOGIN=[{gem:100},{ticket:2},{ore:22},{scale:24},{star:15},{book:9},{gem:260,ticket:3}]
export const STAGE_NAMES=['追风小径','巡逻林哨','暮光石桥','先遣营地','边境遭遇','古木瞭台','溪谷岔路','驿站解围','失落营地','城门强攻','北岸渡口','斥候回廊','灯塔之下','幽径伏兵','尖塔突围','破晓山道','无主高台','远古战旗','王座前夜','领主决战']
export const EDGES = ['薄雾','丰收','猎龙','星火','试剑','长风','金潮']
