import { activeGobos,focus,gelName,getPreset,goboNames,goboTips,lit,measure,mods,type Gobo,type Studio,type Vec } from './state'

export type DemoMode='stack'|'single'
export interface DemoStep {
  label:string
  title:string
  hint:string
  lights:number[]
  reflector:boolean
  gobos?:Gobo[]
  cue?:string
  point?:Vec
}

// One short observation per lamp, in A–D order. Custom scenes fall back to roles.
const scripts:Record<string,string[]>={
  Butterfly:['鼻下留下对称的小阴影'],Loop:['鼻影斜落，不碰脸颊'],Rembrandt:['暗面留一小块三角光'],
  Split:['鼻梁把明暗分开'], 'Side-Rim':['亮边勾出侧脸'],
  Short45:['远侧脸颊先亮起来','暖边勾出后脑轮廓'],
  'Key-Rim':['斜光照出鼻梁的起伏','暖边让卷发离开黑底'],
  'Ratio-1-4':['先看暗侧脸颊','低两档，暗面仍有层次'],
  'Ratio-1-2':['先看鼻影的方向','低一档，鼻影变浅'],
  Clamshell:['上光在下巴投下阴影','下光抬亮下巴和眼窝'],
  White:['先看脸上的明暗','单独把身后的墙打亮'],
  ThreePoint:['斜光刻出颧骨','暗侧脸颊显出细节','发丝亮边分开人和背景'],
  'High-Key':['柔光照亮正脸','从左后方照亮白墙','另一盏抹平墙面明暗差'],
  'Low-Key':['正面只留一点细节','冷光描出左侧边缘','暖光描出右侧边缘'],
  FourPoint:['主光定下明暗','补光柔化暗侧','冷光勾出左侧轮廓','暖光勾出右侧轮廓'],
  Retouch:['主光塑造脸型','辅光托起阴影','高位光点亮发顶','墙上多了一圈光晕'],
  Beauty:['上光照亮额头和鼻梁','下光减淡眼窝阴影','左后方的灯照亮白墙','右后方补齐背景亮度']
}
// Approximate landmarks in local metres on the built-in bust, relative to its focus.
function landmark(code:string|undefined,role:number,az:number):Vec{
  const side=az<0?-1:1
  if(role===4)return [side*.19,0,0]
  if(role===2)return code==='Retouch'?[0,.16,0]:[side*.103,.067,.044]
  if(code==='Clamshell'||code==='Beauty'&&role===3)return [0,-.117,.11]
  if(code==='Rembrandt'||code==='Ratio-1-4')return [.046,-.027,.103]
  if(code&&['Butterfly','Loop','Split','Key-Rim','Ratio-1-2'].includes(code))return [0,-.044,.136]
  return [side*.05,-.023,.105]
}
const names=['灯','主光','轮廓光','辅光','背景光']
const hints=[
  '看看这盏灯照亮了哪里，影子落在哪边。',
  '看鼻子和脸颊的影子，脸的立体感就从这里来。',
  '看头发和肩膀的亮边，人物从背景里跳了出来。',
  '看背光那侧的脸，阴影里也能看清细节了。',
  '看人物身后的亮斑，背景的明暗也能单独控制。'
]

export function demoSteps(s:Studio,mode:DemoMode='stack'):DemoStep[]{
  // SOLO is an editor monitor. Demonstrate the saved lighting setup beneath it.
  const setup={...s,solo:null}
  const order=s.lights.flatMap((_,i)=>lit(setup,i)?[i]:[])
  const key=order.findIndex(i=>s.lights[i].role===1)
  if(key>0)order.unshift(...order.splice(key,1))
  const single=mode==='single'
  const plan=getPreset(s)
  const steps:DemoStep[]=order.map((i,n)=>{
    const l=s.lights[i],group='ABCD'[i],az=Math.round(measure(l.position,focus(s)).az)
    const direction=az===0?'正前方':(az<0?'左':'右')+Math.abs(az)+'°'
    const color=l.gel==='none'?'':gelName(l).split(' ').at(-1)+' '
    const action=single?'独看':n?'叠加':'点亮'
    const setup=plan?.lamps[i]
    const cue=plan&&setup&&az===setup[0]&&l.role===(setup[5]??1)?scripts[plan.code]?.[i]:undefined
    return {
      cue:cue??['观察投影的方向','明暗交界刻出脸型','亮边勾出轮廓','暗部显出细节','单独控制背景亮度'][l.role],
      point:landmark(plan?.code,l.role,az),
      label:(!single&&n?'+':'')+group,
      title:action+' '+group+' 组'+names[l.role]+'（'+direction+' '+color+mods[l.modifier]+'）',
      hint:hints[l.role],lights:single?[i]:order.slice(0,n+1),reflector:false
    }
  })
  if(order.length)steps.unshift({label:'底光',title:'关闭灯组',hint:'先看环境底光，再观察第一盏灯改变了哪里。',lights:[],reflector:false})
  // Compare the same key before and after each panel, before adding fill or rim.
  const panels=activeGobos(s)
  if(panels.length){
    for(const [i,step] of steps.entries())step.gobos=i<2||single?[]:panels
    const placements=panels.map((k,i)=>({
      label:panels.length===1?'造影':'影'+(i+1),title:'放上'+goboNames[k],
      lights:order.slice(0,1),reflector:false,gobos:panels.slice(0,i+1),
      cue:order.length?'看光影落在脸上的位置':'先开一盏灯观察投影',hint:goboTips[k]
    }))
    steps.splice(2,0,...placements)
  }
  const reflector=s.boards.reflector.on
  if(reflector)steps.push({
    label:'白板',title:'加入白反光板',reflector,lights:single?order.slice(0,1):order,
    cue:order.length?'反射光柔化阴影':undefined,
    hint:!order.length?'白板自己不会发光，先打开一盏灯。':
      single?'只留 '+'ABCD'[order[0]]+' 组给白板打光，和第一步比一比脸上的暗部。':
      '白板把光反射回来，看看阴影是不是柔和了一点。'
  })
  steps.push({label:'完整',title:'完整成片',lights:order,reflector,
    hint:order.length?(plan?.tip??'一起看脸上的明暗、轮廓和背景。'):'现在只有环境光。打开灯组或换个预设再试试。'})
  return steps
}

// Never write the temporary switches into the scene, even between animation frames.
export function demoView(s:Studio,step?:DemoStep,theater=false):Studio{
  if(!step)return s
  const gobos={...s.gobos}
  if(step.gobos)for(const k of activeGobos(s))gobos[k]={...gobos[k],on:step.gobos.includes(k)}
  return {...s,gobos,solo:null,swapped:theater||s.swapped,
    lights:s.lights.map((l,i)=>({...l,on:step.lights.includes(i)})),
    boards:{...s.boards,reflector:{...s.boards.reflector,on:step.reflector}}}
}
