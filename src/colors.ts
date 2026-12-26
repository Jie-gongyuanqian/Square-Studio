import type { MaskRole,WhiteboxBlock } from './state'

export const maskColors={
  subject:'#FF4D4F',base:'#FAAD14',foreground:'#13C2C2',rear:'#2F54EB',background:'#000000'
} as const
export type Region=keyof typeof maskColors
export const blockRegion:Record<MaskRole,Region>={
  subject:'subject',base:'base',foreground:'foreground',background:'rear',void:'background'
}
export const blockPalette=['#10D595','#278AFF','#FF772B','#FF369A','#F6E637','#A565FF','#92D536','#EDB6FF']
export const blockColor=(b:WhiteboxBlock)=>b.blockColor??maskColors[blockRegion[b.maskRole]]

export function nextBlockColor(blocks:WhiteboxBlock[]){
  const used=new Set(blocks.map(b=>blockColor(b).toUpperCase()))
  const free=blockPalette.find(color=>!used.has(color))
  if(free)return free
  // Keep stepping around the hue wheel after the visible swatches run out.
  for(let i=0;;i++){
    const hue=(i*137.508%360)/60
    const rgb=[5,3,1].map(n=>{
      const k=(n+hue)%6
      return Math.round(132-(102-i%39)*Math.max(-1,Math.min(k,4-k,1))).toString(16)
    })
    const color='#'+rgb.join('').toUpperCase()
    if(!used.has(color))return color
  }
}
