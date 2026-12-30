// 从标准输入写入独立的恢复目录。只有核验通过才打印可用于切服的路径。
import {DatabaseSync} from 'node:sqlite'
import {createWriteStream} from 'node:fs'
import {mkdir,mkdtemp,unlink,rmdir} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {basename,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

export async function restore(input,folder=fileURLToPath(new URL('../.local/',import.meta.url))){
  await mkdir(folder,{recursive:true,mode:0o700})
  const dir=await mkdtemp(join(folder,'restored-'))
  const target=join(dir,'realm.sqlite')
  try{
    await pipeline(input,createWriteStream(target,{flags:'wx',mode:0o600}))
    const db=new DatabaseSync(target,{readOnly:true})
    try{
      db.exec('PRAGMA trusted_schema=OFF')
      if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').get()){
        throw Error('快照完整性或外键检查失败')
      }
      const info=db.prepare('SELECT serial AS realm,(SELECT count(*) FROM players) AS players,(SELECT count(*) FROM guilds) AS guilds FROM realm_id WHERE singleton=1').get()
      if(!info?.realm)throw Error('快照缺少同服编号')
      return {...info,file:basename(dir)+'/realm.sqlite'}
    }finally{db.close()}
  }catch(error){
    for(const suffix of ['','-wal','-shm'])await unlink(target+suffix).catch(()=>{})
    await rmdir(dir).catch(()=>{})
    throw error
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    if(process.stdin.isTTY)throw Error('请通过标准输入提供备份文件')
    const {file,realm,players,guilds}=await restore(process.stdin)
    console.log('已验证服务器 '+realm+'，共 '+players+' 名玩家、'+guilds+' 个公会。未修改原库。')
    console.log('REALM_FILE='+file)
  }catch(error){
    console.error('无法恢复此快照。'+error.message)
    process.exitCode=1
  }
}
