-- 仅在进程启动时执行。每个用户操作独占一个事务。
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 4000;

CREATE TABLE IF NOT EXISTS clock (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  day INTEGER NOT NULL,
  week INTEGER NOT NULL,
  season TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS guilds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  notice INTEGER NOT NULL DEFAULT 0,
  hall INTEGER NOT NULL DEFAULT 1 CHECK(hall BETWEEN 1 AND 10),
  forge INTEGER NOT NULL DEFAULT 1 CHECK(forge BETWEEN 1 AND 10),
  vault INTEGER NOT NULL DEFAULT 1 CHECK(vault BETWEEN 1 AND 10),
  treasury INTEGER NOT NULL DEFAULT 0 CHECK(treasury >= 0),
  weekly INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  boss_damage INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  last_chat INTEGER,
  name TEXT NOT NULL,
  avatar INTEGER NOT NULL,
  squad TEXT NOT NULL,
  registered INTEGER NOT NULL DEFAULT 0 CHECK(registered IN (0,1)),
  rating INTEGER NOT NULL DEFAULT 1000 CHECK(rating >= 0),
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  guild_id INTEGER REFERENCES guilds(id),
  role TEXT NOT NULL DEFAULT '' CHECK(role IN ('','member','leader','officer')),
  credit INTEGER NOT NULL DEFAULT 0 CHECK(credit>=0),
  contribution INTEGER NOT NULL DEFAULT 0 CHECK(contribution>=0),
  weekly INTEGER NOT NULL DEFAULT 0,
  signed INTEGER NOT NULL DEFAULT 0,
  donations INTEGER NOT NULL DEFAULT 0,
  raids INTEGER NOT NULL DEFAULT 0,
  duels INTEGER NOT NULL DEFAULT 0,
  CHECK((guild_id IS NULL AND role='') OR (guild_id IS NOT NULL AND role!=''))
) STRICT;
CREATE INDEX IF NOT EXISTS by_guild ON players(guild_id,role);
CREATE UNIQUE INDEX IF NOT EXISTS single_leader ON players(guild_id) WHERE role='leader';
CREATE INDEX IF NOT EXISTS by_ladder ON players(registered, rating DESC, wins DESC, id);
CREATE INDEX IF NOT EXISTS by_presence ON players(seen);

-- 只记录进攻方胜场。赛季切换与清理对局录像不影响生涯里程碑。
CREATE TABLE IF NOT EXISTS ranked_progress (
  player_id INTEGER PRIMARY KEY REFERENCES players(id),
  attack_wins INTEGER NOT NULL DEFAULT 0 CHECK(attack_wins>=0)
) STRICT;

CREATE TABLE IF NOT EXISTS matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  day INTEGER NOT NULL,
  attacker_id INTEGER NOT NULL REFERENCES players(id),
  defender_id INTEGER NOT NULL REFERENCES players(id),
  attacker TEXT NOT NULL,
  defender TEXT NOT NULL,
  win INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  seed INTEGER NOT NULL,
  frames INTEGER NOT NULL,
  player TEXT NOT NULL,
  opponent TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS attack_log ON matches(attacker_id, id DESC);
CREATE INDEX IF NOT EXISTS defense_log ON matches(defender_id, id DESC);
CREATE INDEX IF NOT EXISTS daily_pairs ON matches(day, attacker_id, defender_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players(id),
  guild_id INTEGER REFERENCES guilds(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar INTEGER NOT NULL,
  text TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS by_channel ON messages(guild_id,id DESC);
CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  text TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS by_activity ON logs(guild_id,id DESC);
CREATE TABLE IF NOT EXISTS mail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id INTEGER NOT NULL REFERENCES players(id),
  at INTEGER NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  items TEXT NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE INDEX IF NOT EXISTS mailbox ON mail(player_id, claimed, id DESC);
-- 周限购、周目标绑定本人，避免换会重复领取。
CREATE TABLE IF NOT EXISTS weekly_actions (
  player_id INTEGER NOT NULL REFERENCES players(id),
  kind TEXT NOT NULL,
  slot INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY(player_id,kind,slot)
) STRICT;
-- 先扣次数或贡献再发邮件，两者和请求回执同时落库。
CREATE TABLE IF NOT EXISTS receipts (
  player_id INTEGER NOT NULL REFERENCES players(id),
  rid TEXT NOT NULL,
  at INTEGER NOT NULL,
  signature TEXT NOT NULL,
  result TEXT,
  PRIMARY KEY(player_id,rid)
) STRICT;
CREATE INDEX IF NOT EXISTS recent_receipts ON receipts(at) WHERE result IS NOT NULL;
CREATE TABLE IF NOT EXISTS realm_id (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  serial INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS islands (
  id INTEGER PRIMARY KEY,
  revision INTEGER NOT NULL DEFAULT 1,
  owner INTEGER REFERENCES guilds(id) ON DELETE SET NULL,
  defender INTEGER REFERENCES players(id),
  squad TEXT,
  occupied_at INTEGER NOT NULL DEFAULT 0
) STRICT;
INSERT OR IGNORE INTO islands(id) VALUES(0),(1),(2);
CREATE TABLE IF NOT EXISTS war_usage (
  player_id INTEGER PRIMARY KEY REFERENCES players(id),
  attacks INTEGER NOT NULL DEFAULT 0,
  dispatches INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS war_scores (
  guild_id INTEGER PRIMARY KEY REFERENCES guilds(id) ON DELETE CASCADE,
  score INTEGER NOT NULL
) STRICT;
-- 保留攻防双方的快照，公会解散后对方仍然能查看自己的战报。
CREATE TABLE IF NOT EXISTS war_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER NOT NULL,
  island_id INTEGER NOT NULL REFERENCES islands(id),
  home INTEGER NOT NULL,
  away INTEGER,
  attacker_guild TEXT NOT NULL,
  defender_guild TEXT NOT NULL,
  attacker TEXT NOT NULL,
  defender TEXT NOT NULL,
  npc INTEGER NOT NULL,
  duel TEXT NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS war_home ON war_reports(home,id DESC);
CREATE INDEX IF NOT EXISTS war_away ON war_reports(away,id DESC);
-- 只保留本周的操作录影，周结算后封存前十名和公会接力的分段成绩。
-- pledged 是本周首次为之出赛的公会编号。原公会解散时也不会改投另一支队伍。
CREATE TABLE IF NOT EXISTS wind_runs (
  week INTEGER NOT NULL,
  player_id INTEGER NOT NULL REFERENCES players(id),
  at INTEGER NOT NULL,
  pilot INTEGER NOT NULL,
  tick INTEGER NOT NULL,
  perfect INTEGER NOT NULL,
  passed INTEGER NOT NULL,
  medal INTEGER NOT NULL,
  course_code TEXT NOT NULL CHECK(length(course_code)<=2048),
  first INTEGER NOT NULL,
  middle INTEGER NOT NULL,
  finish INTEGER NOT NULL,
  pledged INTEGER,
  PRIMARY KEY (week,player_id)
) STRICT;
CREATE TABLE IF NOT EXISTS wind_history (
  week INTEGER PRIMARY KEY,
  report TEXT NOT NULL
) STRICT;
PRAGMA user_version = 3;
