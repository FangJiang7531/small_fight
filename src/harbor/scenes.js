import {asset,img} from '../ui.js'
import {FEATURES} from '../content.js'

// 入口、物品去向、整页背景从同一张地点表取图。第三项为该地点的前景。
const locations={
  pilot:['garden1','lantern','lantern0'], 'pilot:1':['nightbay','bay','mailship'], 'pilot:2':['atlasRoom','stars','pico'],
  menu:['nightbay','bay','compass'], help:['atlasRoom','stars','guidebook'], profile:['starpalace','stars','crown'],
  settings:['musterboard','bay','dial'], tasks:['postDesk','coast','scroll'], 'tasks:1':['postDesk','amber','scribe'],
  shop:['mailhouse','amber','parcel'], 'shop:3':['market','amber','mailship'], event:['festivalBay','lantern','gift'],
  pass:['starpalace','stars','pass'], vip:['relicRoom','amber','crown'], honors:['atlasRoom','amber','badgepass'],
  vault:['vault','stars','windmark'], 'vault:1':['observatory','stars','edict'], museum:['observatory','stars','cre7'],
  realm:['town','coast','mill'], castle:['town','coast','crown'], research:['atlasRoom','stars','book'],
  adventure:['waychart','coast','compass'], dispatch:['nightbay','bay','mailship'], tower:['towerWatch','ice','crown'],
  raid:['wyrmGate','cinder','m15'], rush:['oreConvoy','cinder','u4'], sweep:['musterhall','coast','feather'],
  arena:['arena','amber','cup'], guild:['nightbay','bay','ensign'], chat:['mailhouse','bay','finch'], regatta:['course1','ice','port8'],
  army:['musterhall','bay','u0'], 'army:1':['musterboard','bay','u3'], heroes:['tale1','coast','h1'], hero:['tale0','coast','h0'],
  links:['starpalace','stars','cre0'], kit:['forgeDeck','cinder','mallet'], forge:['forgeDeck','cinder','hammer'],
  furnace:['forgeDeck','cinder','kettle'], auto:['forgeDeck','cinder','automill'], gather:['windharbor','coast','anvil0'],
  bag:['relicRoom','amber','satchel'], 'bag:1':['sanctuary0','stars','m0'], legacy:['observatory','stars','prism'],
  story:['windharbor','coast','rally'], dragon:['drake0','cinder','u6'], 'dragon:1':['drake1','ice','u7'], 'dragon:2':['drake2','stars','u8'],
  rift:['starpalace','stars','cre6'], sky:['air0','coast','wing1'], travel:['nightbay','bay','map'],
  watch:['watchField0','bay','watchArt5'], 'watch:1':['watchField1','ice','watchArt2'], 'watch:2':['watchField2','cinder','watchArt3'],
  hunt:['sanctuary0','bay','master0'], race:['course0','ice','port8'], rampart:['bulwark0','coast','bastion1']
}
const owned=new Set(['army','heroes','hero','museum','travel','story','castle','forge','research','dragon'])
export const place=to=>locations[to]||locations[to.split(':')[0]]||['nightbay','bay',FEATURES[to]?.[2]||'compass']
export function locationStyle(p,s){
  if(p.key==='rampart'){
    const zone=Math.floor(s.rampart.focus/4)
    return 'data-site="'+['coast','ice','cinder'][zone]+'" style="--view:url('+asset('bulwark'+zone)+')"'
  }
  if(owned.has(p.key))return ''
  const [scene,tone]=place(p.key+':'+p.tab)
  return 'data-site="'+tone+'" style="--view:url('+asset(scene)+')"'
}
export function landmark(to,icon){
  const [scene,,subject]=place(to)
  return '<span class="landmark" aria-hidden="true">'+img(scene,'place-land')+img(icon||subject,'place-hero')+'</span>'
}
export const mural=to=>'style="--mural:url('+asset(place(to)[0])+')"'
