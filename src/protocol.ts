import { getPreset,models,title,type Studio,type Vec,initial,presets,dims,tint,readAngles,brightness,ratios,guides,leds } from './state'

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
const vec=(a:unknown):a is Vec=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<1000)
const range=(v:number,lo:number,hi:number)=>Number.isFinite(v)&&v>=lo&&v<=hi
const int=(n:number,hi:number,lo=0)=>Number.isInteger(n)&&n>=lo&&n<=hi
export function readScene(text:string):Studio{
  const data=JSON.parse(text)
  if(data?.schema!=='square-studio-v1'||!data.studio)throw Error('请选择 Square Studio 完整场景 JSON')
  const old=data.studio.category===undefined
  const s:Studio={...initial(),...data.studio}
  if(old){s.category='strobe';s.pro=true}
  const c=s.camera
  const invalid=()=>{throw Error('场景参数无效，已保留原场景')}
  if(!['led','strobe'].includes(s.category)||typeof s.ratio!=='string'||!Object.hasOwn(ratios,s.ratio)||
    typeof s.guide!=='string'||!Object.hasOwn(guides,s.guide)||!range(s.rotation,-90,90)||
    typeof s.pro!=='boolean'||typeof s.swapped!=='boolean'||!Array.isArray(s.compositionOffset)||
    s.compositionOffset.length!==2||!s.compositionOffset.every(v=>range(v,-.5,.5))||
    !Array.isArray(s.props)||s.props.length!==3||!s.props.every(p=>p&&typeof p.on==='boolean'&&vec(p.offset))||
    !['small','medium','large'].includes(s.subjectSize)||!['black','gray','white'].includes(s.backdrop)||
    !Number.isFinite(s.subjectZ)||Math.abs(s.subjectZ)>dims[s.subjectSize].scale*1.03||
    (s.presetId!==null&&!presets.some(p=>p.id===s.presetId))||
    ![1,3,10].includes(s.step)||typeof s.hss!=='boolean'||typeof s.helpers!=='boolean'||typeof s.trueScale!=='boolean'||
    !int(s.ch,32,1)||!int(s.id,99)||!c||!vec(c.position)||!vec(c.target)||typeof c.autoAim!=='boolean'||![null,'level','high','low','top'].includes(c.pose)||
    !range(c.focalLength,24,135)||!range(c.aperture,1.4,16)||
    !range(c.iso,100,1600)||!Array.isArray(s.lights)||s.lights.length!==4||
    (s.orbit&&(!vec(s.orbit.position)||!vec(s.orbit.target))))invalid()
  if(c.sensorFormat===undefined)c.sensorFormat='FF'
  if(!['FF','APS-C'].includes(c.sensorFormat))invalid()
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
  return s
}
