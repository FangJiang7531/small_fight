"""Build a signed Android APK using the official platform and build tools, JDK and Node."""
from pathlib import Path
import tempfile
import subprocess
import xml.etree.ElementTree as ET
import os, json, shutil, zipfile, secrets, re, argparse

def server_origin(value):
    # 只允许 HTTPS 域名根地址，端口固定为 443，避免把任意脚本、凭证或路径编入 APK。
    if not value:return ''
    pattern=r'https://((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(?::443)?/?'
    match=re.fullmatch(pattern,value.strip(),re.ASCII|re.IGNORECASE)
    if not match or len(match[1])>253 or match[1].lower()=='appassets.androidplatform.net':
        raise SystemExit('GAME_SERVER_ORIGIN 需为 HTTPS 根域名，例如 https://play.example.com，不支持路径、非 443 端口或 IP 地址')
    return 'https://'+match[1].lower()

def prepare_origin(tmp,manifest,origin):
    generated=tmp/'HarborConfig.java'
    generated.write_text('package cn.fangjiang.skyward;\nfinal class HarborConfig {\n'
                         '    static final String ORIGIN="'+origin+'";\n}\n',encoding='ascii')
    if origin:
        data=ET.parse(manifest)
        data.find('application').set('{http://schemas.android.com/apk/res/android}usesCleartextTraffic','false')
        ET.register_namespace('android','http://schemas.android.com/apk/res/android')
        manifest=tmp/'AndroidManifest.xml'
        data.write(manifest,encoding='utf-8',xml_declaration=True)
    return manifest,generated

ROOT=Path(__file__).resolve().parent.parent
os.chdir(ROOT)
source=ROOT/'android'
options=argparse.ArgumentParser()
options.add_argument('--check-origin',action='store_true',help='只检查 APK 的服务器配置，无需签名和 SDK')
options.add_argument('--check-shell',action='store_true',help='编译并验证 Android 外壳，跳过签名和客户端打包')
args=options.parse_args()
origin=server_origin(os.getenv('GAME_SERVER_ORIGIN'))
if args.check_origin:
    print(origin or '未指定服务器，沿用试玩版设置')
    raise SystemExit()
local=ROOT/'.local'/'android'
local.mkdir(parents=True,exist_ok=True)
sdk=Path(os.getenv('ANDROID_SDK_ROOT') or os.getenv('ANDROID_HOME') or ROOT/'.source/android/sdk').resolve()
build=sdk/'build-tools'/'36.0.0'
android=sdk/'platforms/android-36/android.jar'
extension='.exe' if os.name=='nt' else ''
aapt=build/('aapt2'+extension)
align=build/('zipalign'+extension)
if not aapt.exists() or not android.exists():raise SystemExit('需要 Android SDK Platform 36 和 Build Tools 36.0.0')
if not args.check_shell and not (ROOT/'game.js').exists():raise SystemExit('请先执行 npm run build')
version=ET.parse(source/'AndroidManifest.xml').getroot().get('{http://schemas.android.com/apk/res/android}versionName')
suffix='-安卓同服版.apk' if origin else '-安卓试玩版.apk'
release=ROOT/'dist'/('小小战争-龙翼浮岛-'+version+suffix)
release.parent.mkdir(exist_ok=True)
def call(*args,env=None):
    # Windows 上 aapt2 和 zipalign 需要相对路径，项目可以放在中文目录。
    params=[x.relative_to(ROOT) if isinstance(x,Path) and x.is_relative_to(ROOT) else x for x in args]
    subprocess.run(list(map(str,params)),check=True,env=env)
def jartool(name,*args,env=None):
    main={'d8':'com.android.tools.r8.D8','apksigner':'com.android.apksigner.ApkSignerTool'}[name]
    call('java','-Dfile.encoding=UTF-8','-cp',build/'lib'/(name+'.jar'),main,*args,env=env)

# 密钥仅留在本机。默认生成一次，后续同包名覆盖安装必须沿用同一个密钥。
def signing_key():
    vault=Path(os.getenv('HARBOR_SIGNING_DIR') or local/'signing')
    vault.mkdir(mode=0o700,parents=True,exist_ok=True)
    keystore=vault/'skyward.p12'
    password=vault/'key.pass'
    if keystore.exists()!=password.exists():
        raise SystemExit('缺少一部分签名文件，先恢复完整的私密签名目录')
    if not keystore.exists():
        with password.open('x',encoding='ascii') as f:f.write(secrets.token_urlsafe(32))
        password.chmod(0o600)
        call('keytool','-genkeypair','-alias','skyward','-storetype','PKCS12','-keystore',keystore,
             '-storepass:file',password,'-keypass:file',password,'-keyalg','RSA','-keysize','3072','-validity','10000',
             '-dname','CN=Skyward Trial, OU=Wind Harbor, O=Small Fight')
        keystore.chmod(0o600)
    return keystore,password

with tempfile.TemporaryDirectory(dir=local,prefix='apk-') as workspace:
    tmp=Path(workspace)
    classes=tmp/'classes';classes.mkdir()
    dex=tmp/'dex';dex.mkdir()
    archive=tmp/'contents.apk'
    manifest,config=prepare_origin(tmp,source/'AndroidManifest.xml',origin)
    call(aapt,'compile','--dir',source/'res','-o',tmp/'compiled.zip')
    call(aapt,'link','-I',android,'--manifest',manifest,'-o',archive,tmp/'compiled.zip')
    call('javac','-encoding','UTF-8','-g:none','-source','8','-target','8','-Xlint:-options',
         '-bootclasspath',android,'-classpath',build/'core-lambda-stubs.jar','-d',classes,config,*source.rglob('*.java'))
    jartool('d8','--lib',android,'--min-api','26','--output',dex,*classes.rglob('*.class'))
    if args.check_shell:
        if origin:
            if origin.encode('ascii') not in (dex/'classes.dex').read_bytes():
                raise SystemExit('未在 DEX 找到同服域名')
            attrs=ET.parse(manifest).find('application').attrib
            if attrs.get('{http://schemas.android.com/apk/res/android}usesCleartextTraffic')!='false':
                raise SystemExit('同服版未禁用明文连接')
        print('已通过资源、清单和 DEX 编译检查',origin or '试玩版')
        raise SystemExit()
    saves=json.loads(subprocess.check_output(['node','scripts/trial-saves.mjs']))
    with zipfile.ZipFile(archive,'a') as apk:
        apk.write(dex/'classes.dex','classes.dex',zipfile.ZIP_STORED)
        for item in ['index.html','game.js','liveops.js',*sorted(p.name for p in ROOT.glob('*.css'))]:
            apk.write(ROOT/item,'assets/www/'+item,zipfile.ZIP_DEFLATED)
        for kind in ['art','music','fonts']:
            for file in sorted((ROOT/'assets'/kind).glob('*')):
                if file.suffix in {'.webp','.mp3','.woff2','.txt'}:
                    apk.write(file,'assets/www/assets/'+kind+'/'+file.name,zipfile.ZIP_STORED)
        for save in saves.values():
            apk.writestr('assets/trials/'+str(save['stage'])+'.json',json.dumps(save,ensure_ascii=False).encode(),zipfile.ZIP_DEFLATED)
    aligned=tmp/'aligned.apk'
    signed=tmp/'signed.apk'
    call(align,'-p','4',archive,aligned)
    keystore,password=signing_key()
    jartool('apksigner','sign','--ks',keystore,'--ks-key-alias','skyward','--ks-pass','file:'+str(password),
          '--v4-signing-enabled','false','--out',signed,aligned)
    jartool('apksigner','verify','--verbose',signed)
    call(align,'-c','4',signed)
    with zipfile.ZipFile(signed) as package:
        assert package.testzip() is None
        names=package.namelist()
        assert all(k in names for k in ['AndroidManifest.xml','classes.dex','assets/www/index.html','assets/www/game.js','assets/trials/42.json','assets/trials/180.json'])
        assert not any(n.endswith(('.p12','.pass','.db','.sqlite','.jks')) for n in names)
        if origin:assert origin.encode('ascii') in package.read('classes.dex')
    shutil.copyfile(signed,release)
    if origin:print('同服地址',origin)
    print(release.name,release.stat().st_size,'bytes')
