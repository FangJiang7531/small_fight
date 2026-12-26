// 使用 SQLite 在线备份接口，避免直接复制仍在写入的主数据库文件。
import {DatabaseSync,backup} from 'node:sqlite'
import {mkdir,mkdtemp,stat} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const ROOT=dirname(dirname(fileURLToPath(import.meta.url)))

export async function snapshot(
  source=process.env.GAME_DB||join(ROOT,'.local','realm.sqlite'),
  folder=join(ROOT,'.local','backups')
){
  const original=resolve(source)
  if(!(await stat(original)).isFile())throw Error('没有找到本服数据库。')
  const db=new DatabaseSync(original,{readOnly:true})
  try{
    if(!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='guilds'").get()){
      throw Error('该文件不包含小小战争的公会数据。')
    }
    await mkdir(folder,{recursive:true})
    const stamp=new Date().toISOString().replaceAll(':','-').replace(/\.\d{3}Z$/,'Z')
    const dest=join(await mkdtemp(join(folder,stamp+'-')),'realm.sqlite')
    await backup(db,dest)
    const copy=new DatabaseSync(dest,{readOnly:true})
    try{
      if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||
        copy.prepare('PRAGMA foreign_key_check').get()){
        throw Error('数据库校验失败。请勿使用此快照。')
      }
      const counts=copy.prepare('SELECT (SELECT count(*) FROM players) AS players, (SELECT count(*) FROM guilds) AS guilds').get()
      return {path:dest,...counts}
    }finally{copy.close()}
  }finally{db.close()}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const info=await snapshot()
    console.log('备份已校验，共 '+info.players+' 名玩家、'+info.guilds+' 个公会。')
    console.log(info.path)
  }catch(e){
    console.error('无法完成联机库备份。'+(e.code==='ENOENT'?'请检查 GAME_DB 或先启动默认服务器。':e.message))
    process.exitCode=1
  }
}
