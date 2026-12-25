import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { readScene } from './protocol'
import type { Studio } from './state'

// Fixed field order saves space without rounding coordinates or relying on preset defaults.
const fields=['subjectSize','subjectZ','backdrop','presetId','step','hss','ch','id','solo','helpers','trueScale',
  'category','pro','swapped','ratio','guide','rotation','compositionOffset','props','camera'] as const
const lightFields=['active','on','model','role','evSteps','modifier','gel','gelHex','zoomMm','pitch','yaw',
  'position','target','autoAim','led','brightness','kelvin','flashModel','flashZoom'] as const
function unpack(keys:readonly string[],values:unknown[]){
  if(!Array.isArray(values)||values.length!==keys.length)throw Error('无效配方')
  return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
}
export function encodeRecipe(s:Studio){
  if(s.assets)throw Error('自定义模型请用完整 JSON 分享，以保留模型和贴图')
  const data=[2,fields.map(k=>s[k]),s.lights.map(l=>lightFields.map(k=>l[k])),s.orbit]
  const bytes=deflateSync(strToU8(JSON.stringify(data)),{level:9})
  if(bytes.length>6000)throw Error('配方过长，请用完整 JSON 分享')
  return '#r='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decodeRecipe(hash:string){
  if(!/^#r=[\w-]{1,8000}$/.test(hash))throw Error('无效配方')
  const raw=atob(hash.slice(3).replaceAll('-','+').replaceAll('_','/'))
  const bytes=inflateSync(Uint8Array.from(raw,c=>c.charCodeAt(0)),{out:new Uint8Array(16384)})
  const [version,state,lights,orbit]=JSON.parse(strFromU8(bytes))
  if(version!==2||!Array.isArray(lights)||lights.length!==4)throw Error('未知配方版本')
  const studio={...unpack(fields,state),lights:lights.map(l=>unpack(lightFields,l)),orbit:orbit??undefined}
  return readScene(JSON.stringify({schema:'square-studio-v1',studio}))
}
