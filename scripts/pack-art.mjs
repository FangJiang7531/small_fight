// 将内置生图工具产出的原始 PNG 切为独立游戏精灵。原图保存在本地 .source 中。
import sharp from 'sharp'
import { mkdir, access } from 'node:fs/promises'

const dir = 'assets/art'
await mkdir(dir, {recursive:true})
const armorSet=(a,b)=>[a,b].flatMap(q=>Array.from({length:8},(_,i)=>'gear'+q+'_'+i))
const lists = {
  smithies:Array.from({length:4},(_,i)=>'anvil'+i),
  gardenLights:Array.from({length:9},(_,i)=>'lantern'+i),
  harborTools:['firepot','pico','pointing','guidebook','automill','rally','scribe','waxseal','kettle'],
  masters:Array.from({length:4},(_,i)=>'master'+i),
  ringArt:Array.from({length:4},(_,i)=>'gate'+i),
  couriers:Array.from({length:9},(_,i)=>'flyer'+i),
  racePorts:Array.from({length:9},(_,i)=>'port'+i),
  skywings:Array.from({length:9},(_,i)=>'wing'+i),
  windfleet:Array.from({length:9},(_,i)=>'fleet'+i),
  armory12:armorSet(1,2),
  armory34:armorSet(3,4),
  armory56:armorSet(5,6),
  parcels:['mail0','mail1','mail2','mail3','letters','porter','mooncard','foundation','badgepass','freecase','packsupply','packsteel','packegg','packstudy','packstar','packroyal'],
  portbadges:['mailship','finch','journal','scroll','mill','visor','regiment','dial','ensign','gizmo','mallet','satchel','dewdrop','sunstar','parcel','handbell'],
  aether:['dew','prism','elixir','crystal','blade','circlet','plate','shoes','ring','cape','case','pick','city','knight','compass','banner'],
  crests:['windmark','edict',...Array.from({length:14},(_,i)=>'cre'+i)],
  icons:['coin','food','wood','gem','helm','shield','swords','map','dragon','cup','chest','bag','quest','shop','gift','book'],
  heroes:Array.from({length:9}, (_,i)=>'h'+i),
  monsters:Array.from({length:16}, (_,i)=>'m'+i),
  units:Array.from({length:9}, (_,i)=>'u'+i),
  relics:['ore','scale','seal','feather','crown','hammer','axe','potion','amulet','boot','bow','heart','pass','star','ticket','auto'],
  skills:['flame','ice','heal','thunder','rage','vortex','guard','speed','meteor'],
}
const wanted = process.argv.slice(2)
const exists = path=>access(path).then(()=>true,()=>false)
if((!wanted.length||wanted.includes('effigies'))&&await exists('.source/effigies.png')){
  const atlas=sharp('.source/effigies.png')
  // 三列的上下排留白不在同一条线上，保留最外缘的宝石和尾羽。
  for(let i=0;i<6;i++){
    const y=[480,490,468][i%3]
    const frame=await atlas.clone().extract({left:i%3*512,top:i<3?0:y,width:512,height:i<3?y:1024-y}).png().toBuffer()
    const {data,info}=await sharp(frame).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    // 图集中透明区域偶有很弱的半透明色噪，去除后可降低手机上的解码开销。
    for(let a=3;a<data.length;a+=4)data[a]=data[a]<35?0:data[a]>231?255:data[a]
    await sharp(data,{raw:{width:info.width,height:info.height,channels:4}}).trim({threshold:19}).resize({width:420,height:420,fit:'inside'}).webp({quality:88,alphaQuality:88,effort:5}).toFile(dir+'/halo'+(i+1)+'.webp')
  }
}
if((!wanted.length||wanted.includes('triumph'))&&await exists('.source/triumph.png')){
  const banners=sharp('.source/triumph.png')
  for(const [i,name] of ['homecoming','retreat','showdown'].entries()){
    await banners.clone().extract({top:i*341+3,left:0,width:1536,height:335}).resize({width:1080}).webp({quality:90}).toFile(dir+'/'+name+'.webp')
  }
}
if((!wanted.length||wanted.includes('banners'))&&await exists('.source/banners.png')){
  const src=sharp('.source/banners.png')
  const {width,height}=await src.metadata()
  for(const [i,name] of ['market','guild','legion','journey'].entries()){
    await src.clone().extract({left:0,top:Math.floor(i*height/4)+2,width,height:Math.floor(height/4)-5})
      .resize({width:940}).webp({quality:90}).toFile(dir+'/'+name+'.webp')
  }
}
if((!wanted.length||wanted.includes('banderoles'))&&await exists('.source/banderoles.png')){
  const atlas=sharp('.source/banderoles.png')
  for(const [name,top,bottom] of [['ribbon',0,280],['wingboard',290,515],['wingbutton',525,750],['logpaper',751,1024]]){
    const cropped=await atlas.clone().extract({left:0,top,width:1536,height:bottom-top}).png().toBuffer()
    await sharp(cropped).trim({threshold:25}).resize({width:880}).webp({quality:90,alphaQuality:95}).toFile(dir+'/'+name+'.webp')
  }
}
// 图集在等分线两侧各内缩 2 像素，避免相邻画面进入边缘。
for(const [source,rows,target] of [['airlanes',1,['air0','air1','air2']],['drakelegends',1,['drake0','drake1','drake2']],['voyagers',1,['tale0','tale1','tale2']],['guardians',1,['tale3','tale4','tale5']],['regents',1,['tale6','tale7','tale8']],['horizons',1,['frostline','caldera','starpalace']],['astral',2,Array.from({length:6},(_,i)=>'astral'+(i+8))]]){
  if(wanted.length&&!wanted.includes(source)||!await exists('.source/'+source+'.png'))continue
  const src=sharp('.source/'+source+'.png')
  const {width,height}=await src.metadata()
  for(const [i,name] of target.entries()){
    await src.clone().extract({left:Math.round(i%3*width/3)+2,top:Math.round(Math.floor(i/3)*height/rows)+2,width:Math.floor(width/3)-4,height:Math.floor(height/rows)-4})
      .webp({quality:90,effort:5}).toFile(dir+'/'+name+'.webp')
  }
}
if((!wanted.length||wanted.includes('fields'))&&await exists('.source/fields.png')){
  const src=sharp('.source/fields.png')
  const {width,height}=await src.metadata()
  for(const [i,name] of ['tundra','ember','arena'].entries()){
    await src.clone().extract({left:Math.floor(i*width/3)+2,top:0,width:Math.floor(width/3)-4,height})
      .webp({quality:89}).toFile(dir+'/'+name+'.webp')
  }
}
for(const n of ['haven','town','meadow','tundra','ember','arena','journey','market','sky','twilight','ruins','frontier','vault','coastcanvas','windharbor','nautical','mailhouse','flightchart',...Object.keys(lists)]){
  if (wanted.length && !wanted.includes(n)) continue
  const path = '.source/'+n+'.png'
  if (!await exists(path)) continue
  const img = sharp(path)
  if (!lists[n]){
    await img.resize({width:n==='haven'?1320:n==='sky'?1680:1080,withoutEnlargement:true}).webp({quality:n==='town'?92:84,effort:5}).toFile(dir+'/'+n+'.webp')
    continue
  }
  const list=lists[n], grid=Math.sqrt(list.length)
  const {data,info:{width:w,height:h}}=await img.ensureAlpha().raw().toBuffer({resolveWithObject:true})
  const ids=new Int32Array(w*h).fill(-1), queue=new Uint32Array(w*h)
  const cluster=Array.from({length:list.length},()=>({l:w,r:0,t:h,b:0,count:0}))
  // 按不透明连通区域的重心分配角色，保留越过名义网格的武器和披风。
  for(let p=0;p<ids.length;p++){
    const cutoff=n.startsWith('armory')||['aether','crests','portbadges','parcels','windfleet','skywings','couriers','racePorts','ringArt','masters','gardenLights','harborTools','smithies'].includes(n)?145:55
    if(ids[p]!==-1 || data[p*4+3]<cutoff) continue
    let a=0,b=1,l=w,t=h,r=0,u=0,xx=0,yy=0
    queue[0]=p;ids[p]=-2
    while(a<b){
      const j=queue[a++], x=j%w, y=Math.floor(j/w)
      l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);u=Math.max(u,y);xx+=x;yy+=y
      for(const z of [x>0?j-1:-1,x<w-1?j+1:-1,j-w,j+w]){
        if(ids[z]===-1 && data[z*4+3]>=cutoff){ ids[z]=-2;queue[b++]=z }
      }
    }
    if (b<28) continue
    const k=Math.floor(xx/b*grid/w)+grid*Math.floor(yy/b*grid/h)
    if (r-l>w/grid*1.23 || u-t>h/grid*1.22) throw Error(n+' 图块相连 '+[l,t,r,u])
    const c=cluster[k];c.l=Math.min(c.l,l);c.r=Math.max(c.r,r);c.t=Math.min(c.t,t);c.b=Math.max(c.b,u);c.count+=b
    for(let i=0;i<b;i++) ids[queue[i]]=k
  }
  for (let k=0;k<list.length;k++){
    const {l,r,t,b,count}=cluster[k]
    if(count<2500)throw Error('缺失 '+list[k])
    const width=r-l+5,height=b-t+5,buf=Buffer.alloc(width*height*4)
    for(let y=Math.max(0,t-2);y<=Math.min(h-1,b+2);y++){
      for(let x=Math.max(0,l-2);x<=Math.min(w-1,r+2);x++){
        const p=y*w+x
        if(ids[p]!==k && (ids[p]!==-1 || ![p+1,p-1,p+w,p-w].some(i=>ids[i]===k)))continue
        buf.writeUInt32LE(data.readUInt32LE(p*4), ((y-t+2)*width+x-l+2)*4)
      }
    }
    const size=n==='smithies'?400:n==='gardenLights'?215:n==='harborTools'?(k===1?340:228):n==='masters'?580:n==='ringArt'?256:n==='couriers'?360:n==='racePorts'?300:n==='skywings'?256:n==='windfleet'&&k>=6?385:n==='parcels'&&k<4?320:n==='heroes'?368:n==='units'&&k>=6?300:n==='monsters'&&k>=12?255:182
    await sharp(buf,{raw:{width,height,channels:4}}).resize({width:size,height:size,fit:'inside',withoutEnlargement:true}).webp({quality:90,alphaQuality:95}).toFile(dir+'/'+list[k]+'.webp')
  }
  console.log(n,list.length)
}

for(const [atlas,from] of [['windfolioA',0],['windfolioB',4]]){
  if(wanted.length&&!wanted.includes(atlas)||!await exists('.source/'+atlas+'.png'))continue
  const file=sharp('.source/'+atlas+'.png')
  const info=await file.metadata()
  const w=info.width/2,h=info.height/2
  for(let i=0;i<4;i++){
    await file.clone().extract({left:i%2*w+2,top:Math.floor(i/2)*h+2,width:w-4,height:h-4})
      .webp({quality:88,effort:5}).toFile(dir+'/folio'+(from+i)+'.webp')
  }
}

if((!wanted.length||wanted.includes('courseViews'))&&await exists('.source/courseViews.png')){
  const file=sharp('.source/courseViews.png')
  const {width,height}=await file.metadata()
  for(let i=0;i<3;i++)await file.clone()
    .extract({left:width*i/3+2,top:0,width:width/3-4,height})
    .webp({quality:89,effort:5}).toFile(dir+'/course'+i+'.webp')
}

if((!wanted.length||wanted.includes('tapestryCovers'))&&await exists('.source/tapestryCovers.png')){
  const page=sharp('.source/tapestryCovers.png')
  const d=await page.metadata()
  for(let i=0;i<6;i++){
    const left=Math.round(d.width*(i%3)/3)+5,top=Math.round(d.height*Math.floor(i/3)/2)+5
    await page.clone().extract({left,top,width:Math.floor(d.width/3)-10,height:Math.floor(d.height/2)-10})
      .resize(400,600).webp({quality:91,effort:5}).toFile(dir+'/cover'+(i+1)+'.webp')
  }
}


if((!wanted.length||wanted.includes('sanctuaries'))&&await exists('.source/sanctuaries.png')){
  const file=sharp('.source/sanctuaries.png')
  const {width,height}=await file.metadata()
  for(let i=0;i<4;i++)await file.clone()
    .extract({left:Math.round(width*i/4)+3,top:0,width:Math.floor(width/4)-6,height})
    .webp({quality:90,effort:5}).toFile(dir+'/sanctuary'+i+'.webp')
}


if((!wanted.length||wanted.includes('relayLegends'))&&await exists('.source/relayLegends.png')){
  const file=sharp('.source/relayLegends.png')
  const {width,height}=await file.metadata()
  for(const [i,name] of ['aircup','airteam','airhall','pier'].entries())await file.clone()
    .extract({left:0,top:Math.round(height*i/4)+3,width,height:Math.floor(height/4)-6})
    .resize({width:1040}).webp({quality:88,effort:5}).toFile(dir+'/'+name+'.webp')
}


if((!wanted.length||wanted.includes('lanternGarden'))&&await exists('.source/lanternGarden.png')){
  const file=sharp('.source/lanternGarden.png')
  const {width,height}=await file.metadata()
  for(let i=0;i<4;i++)await file.clone()
    .extract({left:Math.floor(width*(i%2)/2)+3,top:Math.floor(i/2)*Math.floor(height/2)+3,width:Math.floor(width/2)-6,height:Math.floor(height/2)-6})
    .webp({quality:90,effort:5}).toFile(dir+'/garden'+i+'.webp')
}
for(const name of ['waychart','observatory','forgeDeck']){
  if(wanted.length&&!wanted.includes(name)||!await exists('.source/'+name+'.png'))continue
  await sharp('.source/'+name+'.png').resize({width:960,withoutEnlargement:true}).webp({quality:89,effort:5}).toFile(dir+'/'+name+'.webp')
}


// 各格等分的全幅背景，去掉图集拼合处的色边。
for(const [atlas,cols,rows,keys] of [
  ['windPromenades',1,4,['portRoof','postDesk','festivalBay','cargoRoom']],
  ['warfrontScenes',3,1,['towerWatch','wyrmGate','oreConvoy']],
  ['garrisonViews',1,2,['musterhall','musterboard']],
  ['musterPortraits',3,2,Array.from({length:6},(_,i)=>'muster'+i)],
  ['bulwarks',3,1,['bulwark0','bulwark1','bulwark2']],
  ['midnightPages',3,1,['nightbay','atlasRoom','relicRoom']]
]){
  if(wanted.length&&!wanted.includes(atlas)||!await exists('.source/'+atlas+'.png'))continue
  const f=sharp('.source/'+atlas+'.png'),{width,height}=await f.metadata()
  for(const [i,key] of keys.entries())await f.clone().extract({
    left:Math.round(i%cols*width/cols)+4,top:Math.round(Math.floor(i/cols)*height/rows)+4,
    width:Math.floor(width/cols)-8,height:Math.floor(height/rows)-8
  }).webp({quality:90,effort:5}).toFile(dir+'/'+key+'.webp')
}
// 炮台的下排略高于中线，使用实际分界保留晶石尖端。
for(const [atlas,x,y,size,keys] of [
  ['bastions',[0,636,1254],[0,595,1254],300,['bastion0','bastion1','bastion2','bastion3']],
  ['enamelPanels',[0,1269],[85,357,645,927,1200],560,['keyGold','keyTeal','keyNavy','keyRed']]
]){
  if(wanted.length&&!wanted.includes(atlas)||!await exists('.source/'+atlas+'.png'))continue
  const f=sharp('.source/'+atlas+'.png')
  for(const [i,key] of keys.entries()){
    const c=i%(x.length-1),r=Math.floor(i/(x.length-1))
    const crop=await f.clone().extract({left:x[c],top:y[r],width:x[c+1]-x[c],height:y[r+1]-y[r]}).png().toBuffer()
    await sharp(crop).trim({threshold:14}).resize(size,size,{fit:'inside'}).webp({quality:92,effort:5}).toFile(dir+'/'+key+'.webp')
  }
}

// 巡夜的横版场地图集与武技图集。武技原画中间一排略窄，沿分界裁切后取中心方形。
for(const [atlas,xs,ys,base] of [
  ['nightWatchTales',[0,1122],[0,467,935,1402],'watchTale'],
  ['nightWatchFields',[0,512,1024,1536],[0,1024],'watchField'],
  ['nightWatchArts',[0,362,724,1086,1448],[0,360,676,1086],'watchArt']
]){
  if(wanted.length&&!wanted.includes(atlas)||!await exists('.source/'+atlas+'.png'))continue
  const f=sharp('.source/'+atlas+'.png')
  for(let row=0;row<ys.length-1;row++)for(let col=0;col<xs.length-1;col++){
    const cut=f.clone().extract({left:xs[col]+3,top:ys[row]+3,width:xs[col+1]-xs[col]-6,height:ys[row+1]-ys[row]-6})
    const id=row*(xs.length-1)+col
    if(base==='watchArt')cut.resize(248,248,{fit:'cover'})
    await cut.webp({quality:91,effort:5}).toFile(dir+'/'+base+id+'.webp')
  }
}
