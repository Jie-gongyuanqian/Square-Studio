import { activeGobos,maskRoles,frameOffset,takingCamera,focus,lit,measure,poses,usesKelvin,type Gobo,type Studio,type Light } from './state'
import { maskParts,type MaskMode } from './mask'
import { bodyYaw, modelPoses } from './poses'
import { maskColors } from './colors'

const shadows:Record<Gobo,[string,string]>={
  blinds:['百叶窗条纹','Venetian blind stripes'],window:['六格窗影','six-pane window shadows'],
  leaves:['斑驳树影','dappled leaf shadows'],slit:['眼部狭缝光带','narrow band of light across the eyes'],
  circle:['圆形光斑','circular spotlight'],archWindow:['拱形窗影','arched window shadows']
}
export function templates(s:Studio,mode?:MaskMode){
  const camera=takingCamera(s)
  const {legend}=maskParts(s,mode??'flat')
  const mapping=(lang:'zh'|'en')=>legend.map(p=>p.color+' '+p[lang]).join(lang==='zh'?'、':', ')
  // Keep the original five-class vocabulary for callers of templates(scene).
  const legacy=(lang:0|1)=>mode?'':(lang?' Legacy key: ':' 旧版图例为')+
    [Object.values(maskColors).join(' / '),...s.blocks.map(b=>b.name+' ('+maskRoles[b.maskRole][lang]+')')].join(', ')
  const lights=s.lights.filter((_,i)=>lit(s,i))
  const key=lights.find(l=>l.role===1)??lights.find(l=>l.role!==2)
  const [x,y]=frameOffset(s,camera)
  const frame=s.ratio+' · '+camera.focalLength+'mm · '+Math.round(s.rotation+(s.subjectMode==='model'?bodyYaw(s.posture):0))+'°'
  const subject=s.subjectMode==='model'?['拍照模特 · '+modelPoses[s.posture.id].name,'portrait model · '+s.posture.id]:s.assets?['导入模型','imported model']:['胸像人像','bust portrait']
  const cameraAz=measure(camera.position,focus(s)).az
  function direction(l:Light,lang:0|1){
    const {az,el}=measure(l.position,focus(s))
    const side=Math.round((az-cameraAz+360)/45)%8
    const tone=usesKelvin(l,s.category)?l.kelvin+'K':l.gelHex
    const rim=l.role===2
    const angle=Math.round(el)+'°'
    return lang?
      (rim?'rim':'key')+' light from '+['front','front right','right','back right','behind','back left','left','front left'][side]+', elevation '+angle+', '+tone:
      ['正前','右前','正右','右后','正后','左后','正左','左前'][side]+(rim?'方轮廓光':'方主光')+'，仰角 '+angle+'，'+tone
  }
  const sources=lights.filter(l=>l===key||l.role===2)
  const lighting=(lang:0|1)=>sources.length?sources.map(l=>direction(l,lang)).join(lang?'. ':'。'):lang?'ambient light only':'仅环境光'
  const position=Math.abs(x)<.02?0:x<0?1:2
  const pose=camera.pose
  const angle=pose?poses[pose]:'自定义机位'
  const view=pose?{level:'eye level',high:'high angle',low:'low angle',top:'overhead'}[pose]:'custom viewpoint'
  const offset=Math.round((x+.5)*100)+'% × '+Math.round((y+.5)*100)+'%'
  const patterns=activeGobos(s).map(k=>shadows[k])
  const shadow=(lang:0|1)=>!patterns.length?'':lang?
    ' Preserve the angle and spacing of the projected '+patterns.map(p=>p[1]).join(' and ')+'.':
    '保留参考图中'+patterns.map(p=>p[0]).join('与')+'的投影角度和间距。'
  return [
    `按${mode==='lit'?'光影色块的底色':'纯平色块'}分区替换物体，${mapping('zh')}。不要将标记色带入成片。保留${subject[0]}、${angle}、${frame} 构图和转角，${['居中','偏左','偏右'][position]}（画面锚点 ${offset}）。${lighting(0)}。${shadow(0)}沿用参考光影的明暗反差、投影方向与色温，按深度图保留轮廓和遮挡，真实摄影质感，无文字或参考线。`+legacy(0),
    `Replace objects by ${mode==='lit'?'base color in the shaded mask':'flat mask color'} (${mapping('en')}). Keep marker colors out of the photo. Preserve the ${subject[1]}, ${view}, framing and turn (${frame}), ${['centered','left of center','right of center'][position]} (frame anchor ${offset}). Use ${lighting(1)}.${shadow(1)} Match contrast, cast shadows and color temperature. Follow the depth map for occlusion and silhouettes. Photorealistic, no text or guides.`+legacy(1)
  ]
}
