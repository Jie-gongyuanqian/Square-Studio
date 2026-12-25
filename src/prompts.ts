import { focus,lit,measure,poses,type Studio } from './state'

export function templates(s:Studio){
  const lights=s.lights.filter((_,i)=>lit(s,i))
  const key=lights.find(l=>l.role===1)??lights[0]
  const [x,y]=s.compositionOffset
  const frame=s.ratio+' · '+s.camera.focalLength+'mm · '+Math.round(s.rotation)+'°'
  const subject={small:['静物特写','product close-up'],medium:['半身肖像','bust portrait'],large:['全身人像','full-length portrait']}[s.subjectSize]
  let cn='仅环境光',en='ambient light only'
  if(key){
    const {az,el}=measure(key.position,focus(s))
    const side=Math.round((az-measure(s.camera.position,focus(s,true)).az+360)/45)%8
    cn=['正前','右前','正右','右后','正后','左后','正左','左前'][side]+'方主光，仰角 '+Math.round(el)+'°'
    en='key light from '+['front','front right','right','back right','behind','back left','left','front left'][side]+', elevation '+Math.round(el)+'°'
    const colors=lights.map(l=>(s.category==='led'?l.kelvin+'K ':'')+l.gelHex).join(' / ')
    cn+='，灯光色调 '+colors;en+=', light palette '+colors
  }
  const position=Math.abs(x)<.02?0:x<0?1:2
  const pose=s.camera.pose
  const angle=pose?poses[pose]:'自定义机位'
  const view=pose?{level:'eye level',high:'high angle',low:'low angle',top:'overhead'}[pose]:'custom viewpoint'
  const offset=Math.round((x+.5)*100)+'% × '+Math.round((y+.5)*100)+'%'
  return [
    `按语义色块图分区，珊瑚红 #FF4D4F 替换为【新主体】，黑色 #000000 替换为【新背景环境】。保留明黄 #FAAD14 展台、青绿 #13C2C2 前景遮挡和宝蓝 #2F54EB 后景道具的位置，不把标记色带入成片。严格沿用光影图的主光方向、阴影与色温氛围，保留参考图的${subject[0]}景别、${angle}、${frame} 构图和转角，${['居中','偏左','偏右'][position]}（画面锚点 ${offset}）。${cn}。按深度图保持前后景遮挡、轮廓、明暗过渡和投影方向，真实摄影质感，无文字或参考线。`,
    `Use the mask map to replace coral #FF4D4F with [new subject] and black #000000 with [new environment]. Keep the yellow #FAAD14 base, teal #13C2C2 foreground occluders and blue #2F54EB rear props in place. Do not paint mask colors into the photo. Match the lighting image exactly in key direction, shadows and color temperature. Preserve the ${subject[1]}, ${view}, framing and turn (${frame}), ${['centered','left of center','right of center'][position]} (frame anchor ${offset}). Use ${en}. Follow the depth map for occlusion and silhouettes. Match tonal falloff and cast shadows. Photorealistic, no text or guides.`
  ]
}
