// 系统减少动态效果优先于游戏的播放设置。只在表现层读取，不回写玩家存档。
const preference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
export const systemQuiet=()=>!!preference?.matches
export const prefersQuiet=s=>!!s?.settings?.lowMotion||systemQuiet()
export const watchQuiet=cb=>preference?.addEventListener?.('change',cb)
