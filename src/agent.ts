import { aim,apply,brightness,count,dims,focus,gels,guides,lit,measure,models,mods,polar,poses,power,presets,ratios,readAngles,setBrightness,setCategory,setPose,sizes,tint,walls,type Studio,type Vec } from './state'
import { command,legacy,uri } from './protocol'

const propKeys=['arch','frame','plinth'] as const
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
  subjectSize?:Studio['subjectSize']
  subjectYaw?:number
  backdrop?:Studio['backdrop']
  aspect?:Studio['ratio']
  guide?:Studio['guide']
  composition?:keyof typeof offsets
  cameraMain?:boolean
  pose?:keyof typeof poses
  focalLength?:number
  props?:Partial<Record<typeof propKeys[number],boolean>>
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
  subjectSize:list(...Object.keys(sizes)),subjectYaw:range(-90,90),backdrop:list(...Object.keys(walls)),
  aspect:list(...Object.keys(ratios)),guide:list(...Object.keys(guides)),composition:list(...Object.keys(offsets)),
  cameraMain:bool,pose:list(...Object.keys(poses)),focalLength:range(24,135),
  props:v=>validate(v,{arch:bool,frame:bool,plinth:bool},'props'),
  lights:v=>Array.isArray(v)&&v.length<=4&&v.every((l,i)=>validate(l,lampChecks,'lights['+i+']')&&Object.hasOwn(l,'group'))&&new Set(v.map(l=>l.group)).size===v.length,
  modal:list('transfer','ai-ref','compare',null),replayIntro:bool,snapCompare:bool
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
const aimedAtWall=(s:Studio,i:number)=>!s.lights[i].autoAim&&Math.abs(s.lights[i].target[2]+1.68*dims[s.subjectSize].scale)<1e-6
function resizeSubject(s:Studio,size:Studio['subjectSize']){
  const old=dims[s.subjectSize],next=dims[size],origin=focus(s),camera=focus(s,true)
  s.subjectSize=size
  s.subjectZ*=next.scale/old.scale
  const scale=(p:Vec,o:Vec,to:Vec,k:number)=>p.map((x,i)=>to[i]+(x-o[i])*k) as Vec
  for(const l of s.lights){
    l.position=scale(l.position,origin,focus(s),next.dist/old.dist)
    l.target=scale(l.target,origin,focus(s),next.scale/old.scale)
    readAngles(l)
  }
  if(s.camera.pose)setPose(s,s.camera.pose)
  else for(const key of ['position','target'] as const)s.camera[key]=scale(s.camera[key],camera,focus(s,true),next.cam/old.cam)
}
// Validate and edit a detached draft so a bad group cannot partially update the stage.
export function prepareCommand(current:Studio,input:unknown){
  validate(input,checks,'command')
  const c=input as AgentCommand
  const s=structuredClone({...current,assets:undefined})
  if(c.preset){
    const p=findPreset(c.preset)
    s.subjectSize=c.subjectSize??(p.product?'small':s.subjectSize==='small'?'medium':s.subjectSize)
    if(p.product!==(s.subjectSize==='small'))throw Error('预设与主体类型不匹配')
    apply(s,p)
  }else if(c.subjectSize&&c.subjectSize!==s.subjectSize){
    resizeSubject(s,c.subjectSize);s.presetId=null
  }
  if(c.uiMode){s.pro=c.uiMode==='pro';if(!s.pro)s.solo=null}
  if(c.lightType)setCategory(s,c.lightType)
  if(c.subjectYaw!==undefined)s.rotation=c.subjectYaw
  if(c.backdrop)s.backdrop=c.backdrop
  if(c.aspect)s.ratio=c.aspect
  if(c.guide)s.guide=c.guide
  if(c.composition)s.compositionOffset=[offsets[c.composition],0]
  if(c.cameraMain!==undefined)s.swapped=c.cameraMain
  if(c.pose)setPose(s,c.pose)
  if(c.focalLength)s.camera.focalLength=c.focalLength
  propKeys.forEach((k,i)=>s.props[i].on=c.props?.[k]??s.props[i].on)
  if(c.lights?.length)s.presetId=null
  for(const patch of c.lights??[]){
    const i='ABCD'.indexOf(patch.group),l=s.lights[i],d=dims[s.subjectSize]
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
  const {assets,...state}=s
  return {state,command:c}
}
export function summarize(s:Studio){
  const x=s.compositionOffset[0],base=dims[s.subjectSize].dist
  return structuredClone({
    uiMode:s.pro?'pro':'novice',lightType:s.category,presetId:s.presetId,subjectSize:s.subjectSize,
    subjectYaw:s.rotation,subjectZ:s.subjectZ,customModel:!!s.assets,backdrop:s.backdrop,aspect:s.ratio,
    guide:s.guide,composition:x<-.02?'left':x>.02?'right':'center',compositionOffset:s.compositionOffset,
    cameraMain:s.swapped,pose:s.camera.pose,focalLength:s.camera.focalLength,camera:s.camera,
    props:Object.fromEntries(propKeys.map((k,i)=>[k,s.props[i].on])),propOffsets:s.props.map(p=>p.offset),
    ch:s.ch,id:s.id,hss:s.hss,solo:s.solo,step:s.step,helpers:s.helpers,trueScale:s.trueScale,
    lights:s.lights.map((l,i)=>{
      const {az,el,dist}=measure(l.position,focus(s))
      return {...l,group:'ABCD'[i],azimuth:az,elevation:el,distance:dist,distanceScale:dist/base,
        aimBackdrop:aimedAtWall(s,i),lit:lit(s,i),power:power(l.evSteps)}
    }),
    squareV1Uri:uri(s),remoteCommand:command,remoteImportJson:legacy(s)
  })
}
