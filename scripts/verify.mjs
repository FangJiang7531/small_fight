// node scripts/verify.mjs [--core]    逐项验证，单项失败时仍收集其余结果。
import {spawn} from 'node:child_process'
import {mkdir,readdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {performance} from 'node:perf_hooks'

const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const folder='qa/verify'
await mkdir(folder,{recursive:true})
const selection=process.argv.slice(2)
if(selection.some(x=>x!=='--core'))throw new Error('只支持 --core，或不加参数执行完整验收')
const full=!selection.includes('--core')
const tests=(await readdir('tests')).sort()
const subset=extension=>tests.filter(n=>n.endsWith(extension)).map(n=>'tests/'+n)
const entries=[
  ['构建',['scripts/build.mjs']],
  ['规则',['--test','--test-reporter=tap',...subset('.test.mjs')]],
  ['成长曲线',['scripts/balance.mjs','--verify']],
  ...(full?['tests/browser.mjs','tests/arena-view.mjs',...subset('.browser.mjs')].map(path=>[path.split('/')[1].split('.')[0],[path]]):[])
]
const results=[]
const start=performance.now()
for(const [name,args] of entries){
  const n=String(results.length+1).padStart(2,'0')
  const log=n+'-'+name+'.log'
  const now=performance.now()
  process.stdout.write(n+'/'+entries.length+' '+name+' … ')
  const task=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],windowsHide:true})
  let output=''
  for(const pipe of [task.stdout,task.stderr])pipe.setEncoding('utf8').on('data',data=>{output+=data})
  const status=await new Promise((ok,reject)=>{
    task.once('error',reject)
    task.once('close',(code,signal)=>ok(code??signal??1))
  })
  const seconds=Math.round((performance.now()-now)/100)/10
  const passed=status===0
  const note=name==='规则'?output.split(/\r?\n/).filter(l=>/^# (tests|pass|fail|skipped) /.test(l)).join(' '):
    passed?output.trim().split(/\r?\n/).at(-1)?.slice(0,140):''
  await writeFile(folder+'/'+log,output)
  results.push({name,args,status,seconds,log,note})
  console.log((passed?'通过':'失败')+' · '+seconds+' 秒',note||'')
  if(!passed){
    process.exitCode=1
    console.error(output.slice(-900),'\n详见 '+folder+'/'+log)
  }
  if(!passed&&name==='构建')break // 不能用上一个版本的客户端冒充测试结果
}
const seconds=Math.round((performance.now()-start)/1000)
const report={created:new Date().toISOString(),full,passed:!process.exitCode,seconds,results}
await writeFile(folder+'/result.json',JSON.stringify(report,null,2)+'\n')
console.log('完成 '+results.filter(x=>!x.status).length+'/'+entries.length+' 项，用时 '+seconds+' 秒 · '+folder+'/result.json')
