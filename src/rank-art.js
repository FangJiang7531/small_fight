// 即使不辨色，仍能依靠外轮廓、印记和名称识别物品品质。
export const RANK_GESTURE=['锤纹','青叶','潮翼','双月','日冕','龙焰','星门']
export const RANK_SOUND=['temper','upgrade','tide','lunar','corona','fury','astral']
export const RANK_SPAN=[.65,1.2,1.49,1.86,2.13,2.39,2.87]
export const RANK_BEAT=[.04,.22,.35,.4,.79,.59,.66]
const marks=[
  'M3 12 15 4 27 12 15 20Z',
  'M4 20Q2 5 26 2Q25 19 8 19L19 8Z',
  'M1 3 13 8 15 13 17 8 29 3 25 12 19 13 22 15 15 22 8 15 11 13 5 12Z',
  'M11 1C-2 3-2 21 13 23C5 16 6 7 11 1M19 1C32 3 32 21 17 23C25 16 24 7 19 1M15 4 19 12 15 20 11 12Z',
  'M15 0 18 6 25 3 23 9 30 12 23 15 25 21 18 18 15 24 12 18 5 21 7 15 0 12 7 9 5 3 12 6Z',
  'M1 1 11 9 7 1 15 7 23 1 19 9 29 1 25 13 18 18 15 24 12 18 5 13ZM8 11 10 15 14 14ZM22 11 20 15 16 14Z',
  'M15 0 18 8 27 3 22 10 30 12 22 14 27 21 18 16 15 24 12 16 3 21 8 14 0 12 8 10 3 3 12 8ZM15 7 18 12 15 17 12 12Z'
]
export const rankGlyph=q=>'<svg class="rank-glyph" viewBox="0 0 30 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="'+marks[q]+'"/></svg>'
export function brackets(q){
  if(q<2)return ''
  const edge=[
    '', '',
    'M3 34 3 9Q4 3 12 3H32M5 17Q17 15 20 5L7 8Z',
    'M2 42V21Q2 2 25 2H42M5 24Q25 24 19 5Q17 18 5 24ZM4 7 7 3 11 7 7 11Z',
    'M3 39V13L13 3H46M6 25 9 10 25 6 17 12 18 17 12 16ZM4 3 7 7 3 9Z',
    'M3 46V20L8 9 21 3H41M1 32 7 14 17 8 13 2 27 6 14 14 8 27 6 21ZM10 14 16 11 12 16Z',
    'M3 44V24Q3 3 29 3H46M8 28Q13 11 29 7M12 0 14 10 25 12 15 15 12 27 9 15 0 12 9 9Z'
  ][q]
  return '<svg class="rank-rail" aria-hidden="true" viewBox="0 0 100 136" preserveAspectRatio="none">'+
    ['','translate(100 0) scale(-1 1)','translate(100 136) scale(-1 -1)','translate(0 136) scale(1 -1)'].map(transform=>'<path transform="'+transform+'" d="'+edge+'" stroke="currentColor" stroke-linejoin="round" stroke-width=".95" fill="none"/>').join('')+'</svg>'
}


// 真实边缘跑灯。外层吸附物品四角，内层负责扫光，不占触控区。
export const jewelTrail=q=>q>=3?'<span class="rare-lights light-'+q+'" aria-hidden="true"><i></i>'+(q>=4?'<u></u>':'')+(q>=5?'<u></u>':'')+(q===6?'<em></em>':'')+'</span>':''
