// 从本地保存的五段装备音效母带导出手机端短音效。运行时只需要输出的 mp3。
import {execFileSync} from 'node:child_process'
import {existsSync} from 'node:fs'
const source=process.argv[2]||'.source/fx/armor.wav'
if(!existsSync(source))throw Error('请在命令行参数中指定五段装备音效的原始 WAV。')
for(const [id,offset,duration,db] of [
  ['tide',.09,.86,10.6],['lunar',2.58,2.04,13],['corona',5.55,2.04,8],
  ['fury',8.8,2.08,2.4],['astral',12.4,3.36,7.1]
]){
  const filter='highpass=f=64,volume='+db+'dB,afade=t=in:d=0.008,afade=t=out:st='+(duration-.11).toFixed(2)+':d=0.11'
  execFileSync('ffmpeg',['-y','-v','error','-ss',String(offset),'-t',String(duration),'-i',source,'-af',filter,'-ar','44100','-codec:a','libmp3lame','-b:a','128k','-map_metadata','-1','assets/music/'+id+'.mp3'],{windowsHide:true})
}
