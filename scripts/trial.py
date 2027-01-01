"""将当前提交和对应的离线文件打成中文试玩包。只装入运行所需的白名单文件。"""
import io
import json
import subprocess
import zipfile
from pathlib import Path
from datetime import datetime

root=Path(__file__).resolve().parent.parent
def run(*args):
    return subprocess.check_output(args,cwd=root)
rev=run("git","rev-parse","HEAD").decode().strip()
target=root/"dist"/("小小战争-龙翼浮岛-试玩版-"+rev[:7]+".zip")
offline=(root/"dist/小小战争.html").read_bytes()
snapshot=zipfile.ZipFile(io.BytesIO(run("git","archive","--format=zip",rev)))
assert snapshot.read('game.js') in offline and snapshot.read('liveops.js') in offline, '请先提交构建结果'
files=['index.html','game.js','liveops.js','server.mjs','启动联机版.cmd','停止联机版.cmd']
for p in snapshot.namelist():
    if not p.endswith('/') and (p.startswith(('assets/','src/','server/')) or ('/' not in p and p.endswith('.css'))):
        files.append(p)
for p in files:
    if snapshot.read(p).replace(b'\r\n',b'\n')!=(root/p).read_bytes().replace(b'\r\n',b'\n'):
        raise ValueError('存在未提交的运行文件 '+p)
samples=json.loads(run("node","scripts/trial-saves.mjs"))
guide=f"""小小战争 · 龙翼浮岛　　试玩版 {rev[:7]}
封装于 {datetime.now():%Y-%m-%d}

一、开始游戏
请先将整个压缩包解压到一个新文件夹。电脑用 Chrome 或 Edge 打开「开始游戏.html」即可。
不需要登录、安装或付费。离线文件包含所有美术、字体和声音。
如果浏览器提示选择打开方式，请选择浏览器。不要在压缩包或聊天工具的预览窗口中运行。

二、第一次玩
跟着啾啾点铁砧五次，领取主线奖励。去军团补兵，在英雄页招募希露，然后点出征。
每次采集用 1 点炉火，每 75 秒恢复 1 点。点炉火读数可免费领热茶，也可直接打战役。
点「灯树」看功能引导或领航海日志印章。奖励、材料、背包与图鉴里的物品都可以查详情。
打过 1-1，点前线「夜巡」。按住战场走位，滑开首领的红线，点亮武技。点左上角暂停可保存本局。
打过 1-3，在「冒险 → 云港防线」试试炮台和弩楼。打开「军团 → 军令」预览编制和消耗。
点「藏馆」浏览星盘，点「管家」设定连锻、连战。通关 1-10 后可在冒险选择远航分支。
守城暂停与结算时点「守城战报」，可按波次查看塔位、伤害和漏敌。猎场、巡空、竞速的战报支持左右滑动。
战场中点敌人可以集火。右上角调节倍速，左下角切换自动与手动，左上角暂停。
商店里显示的是体验面额，点击领取标明的固定物资，没有真实扣款。

三、跳过前期（可选）
想保留自己的进度，请先在右上角菜单 → 设置与存档 → 导出存档。
同一页点「读取存档」，选择「体验存档」中的 JSON，核对后再确认替换。
42 关体验档　从龙巢选择三条龙和不同龙语。到冒险体验巡空、守卫矿车和远航。
180 关体验档　打开星铸工坊的套装图鉴，切换军印。冒险中的星门可自由组合契约。
两个档案由本地测试生成，不含真人数据。读取会覆盖当前个人进度，不会更换联机身份。
进度保存在当前浏览器。换设备、换地址、换浏览器、更新版本或退出隐私窗口前请导出备份。

四、服务器版与本机调试
服务器部署请在完整源码仓库查看 docs/开服手册.md。指向固定域名的网页和安卓包启动即入服。
下列命令仅供开发者调试。
电脑安装 Node.js 24 后，在「联机版」中双击「启动联机版.cmd」。
在电脑打开 http://127.0.0.1:4173/phone ，让同一可信 Wi-Fi 下的手机扫码进入。
电脑需保持运行，路由器需允许设备间互访。不要将服务直接暴露到公网。
两名玩家各自通关 1-6 登记竞技防守，1-7 可加入公会。关闭服务用终端 Ctrl+C。
非 Windows 可进入联机版目录运行 node server.mjs --lan --port 4173
各地址的浏览器进度相互独立，手机也能在游戏内读取上面的个人体验档。
"""
with zipfile.ZipFile(target,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    z.writestr('先读我.txt',guide.replace('\n','\r\n').encode('utf-8-sig'))
    z.writestr('开始游戏.html',offline)
    for doc in ['启航志','港灯与防线','逐风巡夜','开服手册','安卓试玩版','年度运营计划']:
        f='docs/'+doc+'.md'
        z.writestr(f,snapshot.read(f))
    for image in ['night-patrol','night-port','rampart','harbor-review']:
        p='docs/preview/'+image+'.webp'
        z.writestr(p,snapshot.read(p))
    for name,s in samples.items():
        z.writestr('体验存档/'+name+'.json',json.dumps(s,ensure_ascii=False,separators=(',',':')).encode())
    z.writestr('联机版/package.json',json.dumps({'name':'small-fight-trial','private':True,'type':'module','engines':{'node':'>=22.18.0'}}))
    for p in files:
        data=snapshot.read(p)
        if p.endswith('.cmd'):
            data=data.replace(b'\r\n',b'\n').replace(b'\n',b'\r\n')
        z.writestr('联机版/'+p,data)
with zipfile.ZipFile(target) as z:
    assert z.testzip() is None
    print(rev[:7],len(z.namelist()),target.stat().st_size)
