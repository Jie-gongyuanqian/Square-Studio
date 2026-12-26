import { posture,modelPoses,adjustments,type Adjustment,type ModelPose } from './poses'
import {
  setSubject,setFraming,aim,aimedAtWall,apply,boardKeys,brightness,count,stageSize,focus,gels,guides,lightMeter,lit,measure,models,mods,
  polar,poses,power,presets,propKeys,goboKeys,axisMin,axisMax,objectKeys,propRotation,sceneObject,type ObjectKey,type Gobo,ratios,readAngles,setBoard,setBrightness,setCategory,setPose,
  addSecondCamera,removeSecondCamera,switchCamera,takingCamera,subjectSizes,tint,type Board,type Studio,type Vec,walls
} from './state'
import { command,legacy,retiredPreset,uri,validBlocks,validCamera,vec } from './protocol'

const offsets={left:-1/6,center:0,right:1/6}
type Check=(value:unknown)=>boolean
const bool:Check=v=>typeof v==='boolean'
const list=(...values:unknown[]):Check=>v=>values.includes(v)
const range=(min:number,max:number):Check=>v=>typeof v==='number'&&v>=min&&v<=max
function validate(input:unknown,checks:Record<string,Check>,path:string){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error(path+' 必须是对象')
  for(const [k,v] of Object.entries(input)){
    if(!Object.hasOwn(checks,k)||!checks[k](v))throw Error(path+'.'+k+' 参数无效')
  }
  return true
}
function gelKey(name:string){
  const value=name.trim().toLowerCase()
  return (Object.keys(tint) as (keyof typeof tint)[]).find(k=>{
    const label=gels[k].split(' (')[0].toLowerCase()
    return k.toLowerCase()===value||label===value||label.split(' ').at(-1)===value||gels[k].toLowerCase()===value
  })
}
interface LampCommand {
  group:'A'|'B'|'C'|'D'
  active?:boolean
  on?:boolean
  azimuth?:number
  elevation?:number
  distanceScale?:number
  modifier?:keyof typeof mods
  gel?:string
  kelvin?:number
  brightness?:number
  evSteps?:number
  aimBackdrop?:boolean
}
export interface AgentCommand {
  preset?:string
  instant?:boolean
  uiMode?:'novice'|'pro'
  lightType?:Studio['category']
  subjectSize?:typeof subjectSizes[number]
  subjectMode?:Studio['subjectMode']
  modelPose?:ModelPose
  adjustments?:Partial<Record<Adjustment,number>>
  framing?:'full'|'half'
  subjectYaw?:number
  backdrop?:Studio['backdrop']
  aspect?:Studio['ratio']
  guide?:Studio['guide']
  composition?:keyof typeof offsets
  cameraMain?:boolean
  secondCamera?:Studio['secondCamera']|boolean
  activeCamera?:0|1
  blocks?:Studio['blocks']
  pose?:keyof typeof poses
  focalLength?:number
  beams?:boolean
  props?:Partial<Record<ObjectKey,boolean>>
  propRotations?:Partial<Record<ObjectKey,Vec>>
  goboOffsets?:Partial<Record<Gobo,Vec>>
  goboAxes?:Partial<Record<Gobo,number>>
  boardOffsets?:Partial<Record<Board,Vec>>
  lights?:LampCommand[]
  modal?:'transfer'|'ai-ref'|'compare'|null
  replayIntro?:boolean
  snapCompare?:boolean
}
const lampChecks:Record<keyof LampCommand,Check>={
  group:list(...'ABCD'),active:bool,on:bool,aimBackdrop:bool,
  azimuth:range(-180,180),elevation:range(-20,85),distanceScale:range(.01,25),
  modifier:list(...Object.keys(mods)),gel:v=>typeof v==='string'&&(/^#[0-9a-f]{6}$/i.test(v)||!!gelKey(v)),
  kelvin:v=>Number.isInteger(v)&&range(2700,6500)(v),brightness:range(0,100),
  evSteps:v=>Number.isInteger(v)&&range(0,100)(v)
}
const checks:Record<keyof AgentCommand,Check>={
  preset:v=>typeof v==='string'&&!!v.trim(),instant:bool,uiMode:list('novice','pro'),lightType:list('led','strobe'),
  subjectMode:list('model','bust'),modelPose:list(...Object.keys(modelPoses)),framing:list('full','half'),
  adjustments:v=>validate(v,Object.fromEntries(Object.entries(adjustments).map(([k,[,min,max]])=>[k,range(min,max)])),'adjustments'),
  subjectSize:list(...subjectSizes),subjectYaw:range(-90,90),backdrop:list(...Object.keys(walls)),
  aspect:list(...Object.keys(ratios)),guide:list(...Object.keys(guides)),composition:list(...Object.keys(offsets)),
  cameraMain:bool,pose:list(...Object.keys(poses)),focalLength:range(24,135),
  secondCamera:v=>v===null||bool(v)||validCamera(v as Studio['camera']),activeCamera:list(0,1),blocks:validBlocks,
  beams:bool,
  props:v=>validate(v,Object.fromEntries(objectKeys.map(k=>[k,bool])),'props'),
  propRotations:v=>validate(v,Object.fromEntries(objectKeys.map(k=>[k,vec])),'propRotations'),
  goboOffsets:v=>validate(v,Object.fromEntries(goboKeys.map(k=>[k,validOffset])),'goboOffsets'),
  goboAxes:v=>validate(v,Object.fromEntries(goboKeys.map(k=>[k,range(axisMin,axisMax)])),'goboAxes'),
  boardOffsets:v=>validate(v,{reflector:validOffset,flag:validOffset},'boardOffsets'),
  lights:v=>Array.isArray(v)&&v.length<=4&&v.every((l,i)=>validate(l,lampChecks,'lights['+i+']')&&Object.hasOwn(l,'group'))&&new Set(v.map(l=>l.group)).size===v.length,
  modal:list('transfer','ai-ref','compare',null),replayIntro:bool,snapCompare:bool
}
function validOffset(v:unknown){
  return vec(v)&&v.every(n=>Math.abs(n)<=10)
}
export function findPreset(name:string){
  const normalize=(v:string)=>v.toLowerCase().replace(/[\s·+°-]/g,'')
  const key=normalize(name)
  const match=presets.find(p=>[p.id,p.code,p.name].some(v=>normalize(v)===key))
  if(match)return match
  const candidates=presets.filter(p=>normalize(p.name).includes(key))
  if(candidates.length!==1)throw Error(candidates.length?'预设名称不唯一，请使用完整名称或 ID':'未找到预设 '+name)
  return candidates[0]
}
// Validate and edit a detached draft so a bad group cannot partially update the stage.
export function prepareCommand(current:Studio,input:unknown){
  validate(input,checks,'command')
  const c=input as AgentCommand
  const s=structuredClone({...current,assets:undefined})
  s.subjectSize='medium'
  if(c.subjectMode)setSubject(s,c.subjectMode)
  if(c.modelPose)s.posture=posture(c.modelPose)
  Object.assign(s.posture,c.adjustments)
  if(c.preset)apply(s,findPreset(retiredPreset(c.preset)?'Key-Rim':c.preset))
  if(c.uiMode){s.pro=c.uiMode==='pro';if(!s.pro)s.solo=null}
  if(c.lightType)setCategory(s,c.lightType)
  if(c.subjectYaw!==undefined)s.rotation=c.subjectYaw
  if(c.backdrop)s.backdrop=c.backdrop
  if(c.aspect)s.ratio=c.aspect
  if(c.guide)s.guide=c.guide
  if(c.composition)s.compositionOffset=[offsets[c.composition],0]
  if(c.cameraMain!==undefined)s.swapped=c.cameraMain
  if(c.blocks)s.blocks=structuredClone(c.blocks)
  if(c.secondCamera===true)addSecondCamera(s)
  else if(c.secondCamera===false||c.secondCamera===null)removeSecondCamera(s)
  else if(c.secondCamera)s.secondCamera=structuredClone(c.secondCamera)
  if(c.activeCamera!==undefined&&!switchCamera(s,c.activeCamera))throw Error('请先添加副机位')
  if(c.framing&&s.subjectMode==='model')setFraming(s,c.framing,c.focalLength)
  if(c.pose)setPose(s,c.pose)
  if(c.focalLength)takingCamera(s).focalLength=c.focalLength
  propKeys.forEach((k,i)=>s.props[i].on=c.props?.[k]??s.props[i].on)
  if(c.lights?.length)s.presetId=null
  for(const patch of c.lights??[]){
    const i='ABCD'.indexOf(patch.group),l=s.lights[i],d=stageSize(s)
    if(patch.active&&!l.active&&!l.role)l.role=[1,3,2,2][i]
    l.active=patch.active??l.active
    l.on=patch.on??l.on
    if(patch.modifier)l.modifier=patch.modifier
    if(patch.gel){
      const key=gelKey(patch.gel)
      l.gel=key??'custom';l.gelHex=key?tint[key]:patch.gel
    }
    if(patch.kelvin!==undefined)l.kelvin=patch.kelvin
    if(patch.brightness!==undefined)setBrightness(l,patch.brightness)
    if(patch.evSteps!==undefined&&(patch.brightness===undefined||s.category==='strobe')){
      l.evSteps=Math.min(patch.evSteps,models[l.model].max)
      l.brightness=brightness(l.evSteps)
    }
    if(patch.azimuth!==undefined||patch.elevation!==undefined||patch.distanceScale!==undefined){
      const o=focus(s),m=measure(l.position,o)
      const pos=polar(o,patch.azimuth??m.az,patch.elevation??m.el,patch.distanceScale===undefined?m.dist:patch.distanceScale*d.dist)
      if(!l.autoAim&&!aimedAtWall(s,i))l.target=l.target.map((v,j)=>v+pos[j]-l.position[j]) as Vec
      l.position=pos;readAngles(l)
    }
    if(patch.aimBackdrop){
      l.autoAim=false;l.target=[0,d.focus,-1.68*d.scale];readAngles(l)
    }else if(patch.aimBackdrop===false)aim(s,l)
  }
  if(!count(s))throw Error('请保留至少一个灯组，可用 on:false 关闭输出')
  if(s.solo!==null&&!s.lights[s.solo].active)s.solo=null
  s.beams=c.beams??s.beams
  for(const key of boardKeys){
    const on=c.props?.[key],offset=c.boardOffsets?.[key]
    if(on!==undefined)setBoard(s,key,on)
    if(offset)s.boards[key].offset=[...offset]
  }
  for(const key of goboKeys){
    const p=s.gobos[key],offset=c.goboOffsets?.[key]
    p.on=c.props?.[key]??p.on
    const axis=c.goboAxes?.[key]
    if(axis!==undefined)p.axis=axis
    if(offset)p.offset=[...offset]
  }
  objectKeys.forEach((key,i)=>{
    const angles=c.propRotations?.[key]
    if(angles)sceneObject(s,i).rotation=[...angles]
  })
  const {assets,...state}=s
  return {state,command:c}
}
export function summarize(s:Studio,view=s){
  const x=s.compositionOffset[0],base=stageSize(s).dist
  return structuredClone({
    uiMode:s.pro?'pro':'novice',lightType:s.category,presetId:s.presetId,subjectSize:s.subjectSize,
    subjectMode:s.subjectMode,posture:s.posture,
    subjectYaw:s.rotation,subjectZ:s.subjectZ,customModel:!!s.assets,backdrop:s.backdrop,aspect:s.ratio,
    guide:s.guide,composition:x<-.02?'left':x>.02?'right':'center',compositionOffset:s.compositionOffset,
    cameraMain:s.swapped,pose:takingCamera(s).pose,focalLength:takingCamera(s).focalLength,camera:s.camera,
    secondCamera:s.secondCamera,activeCamera:s.activeCamera,blocks:s.blocks,
    props:{...Object.fromEntries(propKeys.map((k,i)=>[k,s.props[i].on])),
      ...(goboKeys.some(k=>s.gobos[k].on)?Object.fromEntries(goboKeys.map(k=>[k,s.gobos[k].on])):{})},
    propOffsets:s.props.map(p=>p.offset),gobos:s.gobos,
    propRotations:Object.fromEntries(objectKeys.map((k,i)=>[k,propRotation(sceneObject(s,i))])),
    boards:s.boards,beams:s.beams,lightMeter:lightMeter(view),
    ch:s.ch,id:s.id,hss:s.hss,solo:s.solo,step:s.step,helpers:s.helpers,trueScale:s.trueScale,
    lights:s.lights.map((l,i)=>{
      const {az,el,dist}=measure(l.position,focus(s))
      return {...l,group:'ABCD'[i],azimuth:az,elevation:el,distance:dist,distanceScale:dist/base,
        aimBackdrop:aimedAtWall(s,i),lit:lit(view,i),power:power(l.evSteps)}
    }),
    squareV1Uri:uri(s),remoteCommand:command,remoteImportJson:legacy(s)
  })
}
