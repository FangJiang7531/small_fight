"""用本游戏实际使用的字生成中文界面子集。原字体与许可见 assets/fonts。"""
from pathlib import Path
import os, sys
sys.path.insert(0,str(Path('.source/python')))
from fontTools import subset
from fontTools.ttLib import TTFont

files=[*Path('src').rglob('*.js'),*Path('server').glob('*.mjs'),*Path('.').glob('*.css'),Path('liveops.js'),Path('index.html')]
words=''.join(f.read_text(encoding='utf8') for f in files)
chars=sorted(set(ord(c) for c in words if 0x3000<=ord(c)<=0x9fff or 0xff01<=ord(c)<=0xff65))
for family,target in [('MaShanZheng','port-ink'),('ZCOOLKuaiLe','port-sign')]:
    file=Path('.source',family+'.ttf')
    if not file.exists():
        print('原字体缺失，保留仓库原有子集',file)
        continue
    f=TTFont(file,recalcTimestamp=False)
    flags=subset.Options()
    flags.name_IDs=['*']
    flags.name_languages=['*']
    use=subset.Subsetter(options=flags)
    use.populate(unicodes=chars)
    use.subset(f)
    for record in f['name'].names:
        if record.nameID in (1,3,4,6,16):
            record.string=target.encode(record.getEncoding())
    f.flavor='woff2'
    f.save('assets/fonts/'+target+'.woff2')
    print(family,'字形',len(f.getBestCmap()))
