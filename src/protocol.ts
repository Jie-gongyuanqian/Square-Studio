import {
  subjectSizes,blockShapes,maskRoles,boardKeys,goboKeys,axisMin,axisMax,propKeys,getPreset,models,title,
  initial,presets,dims,focus,setPose,takingCamera,tint,readAngles,brightness,ratios,guides,leds,
  type Prop,type Studio,type Vec,type Camera,type WhiteboxBlock
} from './state'

const mask=(s:Studio,predicate:(i:number)=>boolean)=>s.lights.reduce((n,_,i)=>n+(predicate(i)?1<<i:0),0)
export const command='python tools/remote.py import setup.squarev24.json --apply'
export function square(s:Studio){
  const active=mask(s,i=>s.lights[i].active),on=mask(s,i=>s.lights[i].active&&s.lights[i].on&&(s.category!=='led'||s.lights[i].brightness>0))
  return {v:1,active,type:s.lights.map(l=>models[l.model].code).join(''),roles:s.lights.map(l=>l.active?l.role:0),
    preset:[active,on,...s.lights.map(l=>l.evSteps),Number(s.hss)]}
}
export function uri(s:Studio,mac=false){
  const v=square(s)
  // Short ASCII titles keep the percent-encoded URI below 100 bytes, even for four X groups.
  const name=encodeURIComponent(getPreset(s)?.code??'Custom')
  return (mac?'squarelight://import':'squarev1://preset')+'?v=1&name='+name+'&active='+v.active+'&type='+v.type+'&p='+v.preset+'&roles='+v.roles
}
// remote.py compact() requires a full V24 configuration, including four slots.
// The legacy X profile only accepts 0/3/7 tenths, with a 1/16 floor in HSS.
export function legacy(s:Studio){
  const {active,preset,roles,type}=square(s)
  const raw=s.lights.map((l,i)=>{
    const v=l.evSteps
    return type[i]!=='X'?v:v-v%10+[0,0,3,3,3,7,7,7,7,10][v%10]
  })
  const live=[preset[1],...raw.map((v,i)=>s.hss&&type[i]==='X'&&s.lights[i].on?Math.min(40,v):v)]
  return {v:24,ch:s.ch,id:s.id,n:s.lights.filter(l=>l.active).length,x:mask(s,i=>type[i]==='X'),idle:30,live,
    presets:[live,[3,50,60,60,60],[7,50,60,60,60],[15,60,60,60,60]],step_ev:s.step/10,hss_enabled:s.hss,
    groups:s.lights.map((_,i)=>({muted:!(live[0]&(1<<i))})),pre_hss_power:s.hss?raw:null,active,
    basic:mask(s,i=>type[i]==='L'),roles:roles.map(r=>[0,1,3,2,4][r]),brightness:1,usb:true,
    preset_active:[active,3,7,15],preset_hss:Number(s.hss)}
}
export function sceneFile(s:Studio){
  return {schema:'square-studio-v1',name:title(s),squareV1:square(s),v24Compat:legacy(s),studio:s}
}
export const vec=(a:unknown):a is Vec=>Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>Number.isFinite(a[i])&&Math.abs(a[i])<1000)
const validProp=(p:Prop)=>p&&typeof p.on==='boolean'&&vec(p.offset)&&(p.rotation===undefined||vec(p.rotation))
const validAccessory=(p:Prop)=>validProp(p)&&p.offset.every(n=>Math.abs(n)<=10)
const range=(v:number,lo:number,hi:number)=>Number.isFinite(v)&&v>=lo&&v<=hi
const int=(n:number,hi:number,lo=0)=>Number.isInteger(n)&&n>=lo&&n<=hi
export function validCamera(c:Camera){
  return !!c&&vec(c.position)&&vec(c.target)&&typeof c.autoAim==='boolean'&&[null,'level','high','low','top'].includes(c.pose)&&
    range(c.focalLength,24,135)&&range(c.aperture,1.4,16)&&range(c.iso,100,1600)&&['FF','APS-C'].includes(c.sensorFormat)
}
export function validBlocks(value:unknown):value is WhiteboxBlock[]{
  if(!Array.isArray(value))return false
  const ids=new Set<string>()
  for(const b of value){
    if(!b||typeof b.id!=='string'||!b.id.trim()||ids.has(b.id)||typeof b.name!=='string'||!b.name.trim()||
      typeof b.shape!=='string'||!Object.hasOwn(blockShapes,b.shape)||typeof b.maskRole!=='string'||!Object.hasOwn(maskRoles,b.maskRole)||
      (b.blockColor!==undefined&&(typeof b.blockColor!=='string'||!/^#[0-9a-f]{6}$/i.test(b.blockColor)))||
      !vec(b.position)||!vec(b.rotation)||!vec(b.scale)||!b.scale.every((v:number)=>v>0))return false
    ids.add(b.id)
  }
  return true
}
// V1/V2 store absolute metres. Rebase the rigs only after validating all vectors.
// Old medium scenes share the same size key, but used a much lower aim point.
const oldStages={
  small:{focus:.16,center:.157,dist:.75,cam:.81,scale:.53},
  medium:{focus:.425,center:.355,dist:1.35,cam:2.18,scale:1},
  large:{focus:1.06,center:.867,dist:2.6,cam:7.25,scale:2.55}
}
export const retiredPreset=(id:string)=>/^p-(grid|45|top|sun|rim|sides|fill|spot|edge|white|luxe|three|four|wrap)$/i.test(id)
function migrateStage(s:Studio,size:typeof subjectSizes[number]){
  const old=oldStages[size],d=dims.medium,z=s.subjectZ
  const near=(a:number,b:number)=>Math.abs(a-b)<1e-6
  if(near(s.camera.target[1],d.focus)&&s.lights.every(l=>!l.autoAim||near(l.target[1],d.focus)))return
  if(size==='medium'&&!(s.camera.autoAim&&near(s.camera.target[1],old.center))&&
    !s.lights.some(l=>l.autoAim&&near(l.target[1],old.focus)))return
  s.subjectZ=z/old.scale
  const move=([x,y,depth]:Vec,center:number,k:number):Vec=>
    [x*k,d.focus+(y-center)*k,s.subjectZ+(depth-z)*k]
  for(const c of [s.camera,s.secondCamera]){
    if(!c)continue
    c.position=move(c.position,old.center,d.cam/old.cam)
    c.target=move(c.target,old.center,d.cam/old.cam)
  }
  for(const l of s.lights){
    l.position=move(l.position,old.focus,d.dist/old.dist)
    l.target=move(l.target,old.focus,1/old.scale)
    readAngles(l)
  }
  // The overview is an editor view, independent of the saved taking cameras.
  delete s.orbit
}
// Rebase the former full/half camera heights and deeper set without changing device settings.
function migratePortrait(s:Studio){
  const z=s.subjectZ,active=takingCamera(s)
  const half='framing' in active&&active.framing==='half'
  s.subjectZ=z/1.35
  for(const c of [s.camera,s.secondCamera]){
    if(!c)continue
    c.focalLength=85
    setPose(s,c.pose??'level',c)
  }
  for(const l of s.lights){
    const wall=!l.autoAim&&Math.abs(l.target[2]+1.68*1.35)<1e-6
    const [x,y,depth]=l.position,k=dims.medium.dist/(half?1.85:2.15)
    l.position=[x*k,dims.medium.focus+(y-(half?1.32:1.05))*k,s.subjectZ+(depth-z)*k]
    if(wall)l.target=[0,dims.medium.focus,-1.68]
    else if(l.autoAim)l.target=focus(s)
    readAngles(l)
  }
  delete s.orbit
}
export function readScene(text:string):Studio{
  const data=JSON.parse(text)
  if(data?.schema!=='square-studio-v1'||!data.studio)throw Error('请选择 Square Studio 完整场景 JSON')
  const portrait=data.studio.subjectMode==='model'
  if(portrait||'pose' in data.studio)delete data.studio.assets
  if(portrait)data.studio.subjectMode='bust'
  for(const key of ['lesson','posture','modelPose','pose','adjustments','framing'])delete data.studio[key]
  const old=data.studio.category===undefined
  const defaults=initial(),s:Studio={...defaults,...data.studio}
  // V4.0.1 stored both original panels together. Only migrate that exact shape.
  if(s.gobos&&Object.keys(s.gobos).length===2&&s.gobos.blinds&&s.gobos.window)
    s.gobos={...defaults.gobos,...s.gobos}
  const size:typeof subjectSizes[number]=s.subjectSize
  if(!subjectSizes.includes(size))throw Error('场景主体无效')
  s.subjectSize='medium'
  if(typeof s.presetId==='string'&&retiredPreset(s.presetId))s.presetId=null
  if(old){s.category='strobe';s.pro=true}
  const c=s.camera
  if(c&&typeof c==='object'&&c.sensorFormat===undefined)c.sensorFormat='FF'
  const invalid=()=>{throw Error('场景参数无效，已保留原场景')}
  if(s.subjectMode!=='bust'||!['led','strobe'].includes(s.category)||typeof s.ratio!=='string'||!Object.hasOwn(ratios,s.ratio)||
    typeof s.guide!=='string'||!Object.hasOwn(guides,s.guide)||!range(s.rotation,-90,90)||
    typeof s.pro!=='boolean'||typeof s.swapped!=='boolean'||!Array.isArray(s.compositionOffset)||
    s.compositionOffset.length!==2||!s.compositionOffset.every(v=>range(v,-.5,.5))||
    !Array.isArray(s.props)||s.props.length!==propKeys.length||!s.props.every(validProp)||
    typeof s.beams!=='boolean'||!s.boards||Object.keys(s.boards).length!==boardKeys.length||
    !boardKeys.every(k=>validAccessory(s.boards[k]))||
    !s.gobos||Object.keys(s.gobos).length!==goboKeys.length||!goboKeys.every(k=>{
      const p=s.gobos[k]
      return validAccessory(p)&&(p.axis===undefined||range(p.axis,axisMin,axisMax))
    })||
    !['black','gray','white'].includes(s.backdrop)||
    !Number.isFinite(s.subjectZ)||Math.abs(s.subjectZ)>(portrait?1.35:oldStages[size].scale)*1.03||
    (s.presetId!==null&&!presets.some(p=>p.id===s.presetId))||
    ![1,3,10].includes(s.step)||typeof s.hss!=='boolean'||typeof s.helpers!=='boolean'||typeof s.trueScale!=='boolean'||
    !int(s.ch,32,1)||!int(s.id,99)||!validCamera(c)||!validBlocks(s.blocks)||
    (s.secondCamera!==null&&!validCamera(s.secondCamera))||!int(s.activeCamera,s.secondCamera?1:0)||
    !Array.isArray(s.lights)||s.lights.length!==4||
    (s.orbit&&(!vec(s.orbit.position)||!vec(s.orbit.target))))invalid()
  for(const l of s.lights){
    if(!l||!int(l.model,models.length-1)||!int(l.evSteps,models[l.model].max)||!int(l.role,4)||
      ![l.active,l.on,l.autoAim].every(x=>typeof x==='boolean')||!vec(l.position)||!vec(l.target)||
      !['bare','softbox','grid'].includes(l.modifier)||typeof l.gel!=='string'||(l.gel!=='custom'&&!Object.hasOwn(tint,l.gel)))invalid()
    if(old)Object.assign(l,{led:l.model===1?0:1,flashModel:l.model,flashZoom:l.zoomMm??28,brightness:brightness(l.evSteps),kelvin:5600})
    if(!int(l.led,leds.length-1)||!int(l.flashModel,models.length-1)||!int(l.flashZoom,models[l.flashModel].maxZoom,models[l.flashModel].minZoom)||!range(l.brightness,0,100)||!int(l.kelvin,6500,2700))invalid()
    const m=models[l.model]
    if(l.zoomMm===undefined)l.zoomMm=28
    if(l.pitch===undefined&&l.yaw===undefined)readAngles(l)
    if(l.gel!=='custom')l.gelHex=tint[l.gel]
    if(!range(l.pitch,-85,85)||!range(l.yaw,-180,180)||!int(l.zoomMm,m.maxZoom,m.minZoom)||
      typeof l.gelHex!=='string'||!/^#[a-f0-9]{6}$/i.test(l.gelHex))invalid()
  }
  if(!s.lights.some(l=>l.active)||s.solo!==null&&(!int(s.solo,3)||!s.lights[s.solo].active))invalid()
  if(s.assets&&!Array.isArray(s.assets))invalid()
  if(portrait&&('framing' in c||Math.abs(s.subjectZ)>1.03||c.target[1]!==dims.medium.focus))migratePortrait(s)
  else migrateStage(s,size)
  for(const camera of [s.camera,s.secondCamera])if(camera&&'framing' in camera)delete camera.framing
  return s
}
