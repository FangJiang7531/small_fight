"""Build a signed Android APK using the official platform and build tools, JDK and Node."""
from pathlib import Path
import tempfile
import subprocess
import xml.etree.ElementTree as ET
import os, json, shutil, zipfile, secrets

ROOT=Path(__file__).resolve().parent.parent
os.chdir(ROOT)
source=ROOT/'android'
local=ROOT/'.local'/'android'
local.mkdir(parents=True,exist_ok=True)
sdk=Path(os.getenv('ANDROID_SDK_ROOT') or os.getenv('ANDROID_HOME') or ROOT/'.source/android/sdk').resolve()
build=sdk/'build-tools'/'36.0.0'
android=sdk/'platforms/android-36/android.jar'
extension='.exe' if os.name=='nt' else ''
aapt=build/('aapt2'+extension)
align=build/('zipalign'+extension)
if not aapt.exists() or not android.exists():raise SystemExit('需要 Android SDK Platform 36 和 Build Tools 36.0.0')
if not (ROOT/'game.js').exists():raise SystemExit('请先执行 npm run build')
version=ET.parse(source/'AndroidManifest.xml').getroot().get('{http://schemas.android.com/apk/res/android}versionName')
release=ROOT/'dist'/('小小战争-龙翼浮岛-'+version+'-安卓试玩版.apk')
release.parent.mkdir(exist_ok=True)
def call(*args,env=None):
    # Windows 上 aapt2 和 zipalign 需要相对路径，项目可以放在中文目录。
    params=[x.relative_to(ROOT) if isinstance(x,Path) and x.is_relative_to(ROOT) else x for x in args]
    subprocess.run(list(map(str,params)),check=True,env=env)
def jartool(name,*args,env=None):
    main={'d8':'com.android.tools.r8.D8','apksigner':'com.android.apksigner.ApkSignerTool'}[name]
    call('java','-Dfile.encoding=UTF-8','-cp',build/'lib'/(name+'.jar'),main,*args,env=env)

# 密钥仅留在本机。默认生成一次，后续同包名覆盖安装必须沿用同一个密钥。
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

with tempfile.TemporaryDirectory(dir=local,prefix='apk-') as workspace:
    tmp=Path(workspace)
    classes=tmp/'classes';classes.mkdir()
    dex=tmp/'dex';dex.mkdir()
    archive=tmp/'contents.apk'
    call(aapt,'compile','--dir',source/'res','-o',tmp/'compiled.zip')
    call(aapt,'link','-I',android,'--manifest',source/'AndroidManifest.xml','-o',archive,tmp/'compiled.zip')
    call('javac','-encoding','UTF-8','-g:none','-source','8','-target','8','-Xlint:-options',
         '-bootclasspath',android,'-classpath',build/'core-lambda-stubs.jar','-d',classes,*source.rglob('*.java'))
    jartool('d8','--lib',android,'--min-api','26','--output',dex,*classes.rglob('*.class'))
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
    jartool('apksigner','sign','--ks',keystore,'--ks-key-alias','skyward','--ks-pass','file:'+str(password),
          '--v4-signing-enabled','false','--out',signed,aligned)
    jartool('apksigner','verify','--verbose',signed)
    call(align,'-c','4',signed)
    with zipfile.ZipFile(signed) as package:
        assert package.testzip() is None
        names=package.namelist()
        assert all(k in names for k in ['AndroidManifest.xml','classes.dex','assets/www/index.html','assets/www/game.js','assets/trials/42.json','assets/trials/180.json'])
        assert not any(n.endswith(('.p12','.pass','.db','.sqlite','.jks')) for n in names)
    shutil.copyfile(signed,release)
    print(release.name,release.stat().st_size,'bytes')
