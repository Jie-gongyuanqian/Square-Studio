import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import { readScene } from './protocol'
import { goboKeys,type Studio } from './state'

// Fixed field order saves space without rounding coordinates or relying on preset defaults.
const fields=['subjectSize','subjectZ','backdrop','presetId','step','hss','ch','id','solo','helpers','trueScale',
  'category','pro','swapped','ratio','guide','rotation','compositionOffset','props','camera'] as const
const lightFields=['active','on','model','role','evSteps','modifier','gel','gelHex','zoomMm','pitch','yaw',
  'position','target','autoAim','led','brightness','kelvin','flashModel','flashZoom'] as const
function unpack(keys:readonly string[],values:unknown[]){
  if(!Array.isArray(values)||values.length!==keys.length)throw Error('无效配方')
  return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
}
function checkedName(name:unknown){
  if(typeof name!=='string'||!name.trim()||name.length>64)throw Error('无效预设名称')
  return name.trim()
}
export function encodeRecipe(s:Studio,presetName?:string){
  if(s.assets)throw Error('自定义模型请用完整 JSON 分享，以保留模型和贴图')
  // Optional trailing fields keep the original fixed-width V2 tuples readable both ways.
  const data:unknown[]=[2,fields.map(k=>s[k]),s.lights.map(l=>lightFields.map(k=>l[k])),s.orbit,s.boards,s.beams]
  if(s.blocks?.length||s.secondCamera||s.activeCamera||presetName!==undefined)data.push([s.blocks,s.secondCamera,s.activeCamera])
  if(presetName!==undefined)data.push(checkedName(presetName))
  const p=s.posture
  const adjusted=p&&(p.id!=='natural'||p.body||p.head||p.lift||p.lean)
  // Keep untouched recipes byte-compatible and populate the portrait slot before appending gobos.
  const hasGobos=s.gobos&&goboKeys.some(k=>{
    const p=s.gobos[k]
    return p&&(p.on||p.axis!==undefined||p.rotation!==undefined||p.offset.some(n=>n!==0))
  })
  if((s.subjectMode??'bust')!=='bust'||adjusted||hasGobos)data[8]=[s.subjectMode,s.posture,0]
  if(hasGobos)data[9]=s.gobos
  const raw=strToU8(JSON.stringify(data))
  const bytes=deflateSync(raw,{level:9})
  if(raw.length>65536||bytes.length>6000)throw Error('配方过长，请用完整 JSON 分享')
  return '#r='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decodeShare(hash:string){
  if(!/^#r=[\w-]{1,8000}$/.test(hash))throw Error('无效配方')
  const raw=atob(hash.slice(3).replaceAll('-','+').replaceAll('_','/'))
  const bytes=inflateSync(Uint8Array.from(raw,c=>c.charCodeAt(0)),{out:new Uint8Array(65536)})
  const [version,state,lights,orbit,boards,beams,extras,name,portrait,gobos]=JSON.parse(strFromU8(bytes))
  if(version!==2||!Array.isArray(lights)||lights.length!==4)throw Error('未知配方版本')
  const studio={...unpack(fields,state),lights:lights.map(l=>unpack(lightFields,l)),orbit:orbit??undefined,boards,beams,
    ...(portrait===undefined?{}:unpack(['subjectMode','posture','lesson'],portrait)),
    ...(gobos===undefined?{}:{gobos}),
    ...(extras==null?{}:unpack(['blocks','secondCamera','activeCamera'],extras))}
  // Use the same validation and portrait migration as scene files and saved presets.
  return {studio:readScene(JSON.stringify({schema:'square-studio-v1',studio})),
    presetName:name==null?undefined:checkedName(name)}
}
export function decodeRecipe(hash:string){
  return decodeShare(hash).studio
}
