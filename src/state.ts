import { modelHeight, posture, type Posture } from './poses'
import { nextBlockColor } from './colors'

export const subjectSizes = ['medium','small','large'] as const // Historical inputs only
export type Vec = [number,number,number]
export const blockShapes={box:'方块',cylinder:'圆柱',sphere:'球体',wall:'墙片',arch:'拱门',steps:'台阶'}
export type BlockShape=keyof typeof blockShapes
export const maskRoles={
  subject:['主体红','red subject'],base:['底座黄','yellow base'],foreground:['前景青','teal foreground'],
  background:['后景蓝','blue rear prop'],void:['背景黑','black environment']
} as const
export type MaskRole=keyof typeof maskRoles
export type BlockMode='translate'|'rotate'|'scale'
export interface WhiteboxBlock {
  id:string; name:string; shape:BlockShape; maskRole:MaskRole; blockColor?:string
  // Centre relative to the top of the column in subject heights, XYZ Euler radians, local scale.
  position:Vec; rotation:Vec; scale:Vec
}
export type Modifier = 'bare' | 'softbox' | 'grid'
export type Gel = keyof typeof tint | 'custom'
export type Wall = 'white' | 'gray' | 'black'
export type Pose = 'level' | 'high' | 'low' | 'top'
export const walls = { white:'#E8E8E8',gray:'#4A4D52',black:'#18191B' }
export const poses = { level:'平拍',high:'微俯',low:'低仰',top:'顶拍' }
export const mods = { bare:'裸灯',softbox:'柔光箱',grid:'蜂巢' }
export const tint = {
  none:'#FFFFFF',cto:'#FF8A2B',halfCTO:'#FFB870',ctb:'#58A6FF',green:'#2EE66B',halfGreen:'#8DF0A8',
  cyan:'#22D3EE',magenta:'#F43F8E',purple:'#A855F7',red:'#FF3B30',amber:'#FACC15'
}
export const gels:Record<Gel,string> = {
  none:'白光（无色片）',cto:'CTO 暖橙 (3200K)',halfCTO:'1/2 CTO 浅暖 (4200K)',ctb:'CTB 冷蓝 (7500K)',
  green:'翠绿 (+Green)',halfGreen:'浅绿 (1/2 Green)',cyan:'冰青 (Cyan)',magenta:'洋红 (Magenta)',
  purple:'霓虹紫 (Purple)',red:'烈焰红 (Red)',amber:'琥珀黄 (Amber)',custom:'自定义色片'
}
export const gelName=(l:Light)=>l.gel==='custom'?l.gelHex:gels[l.gel].split(' (')[0]
// Model indices are part of the original scene format. Append new models only.
export const models = [
  { name:'圆头机顶闪光灯 (GN 28)',short:'圆头机顶灯',code:'S',gn:28,minZoom:28,maxZoom:105,max:80 },
  { name:'便携迷你闪光灯 (1/1024 · GN 18)',short:'便携迷你灯',code:'X',gn:18,minZoom:28,maxZoom:28,max:100 },
  { name:'标准热靴闪光灯 (GN 60)',short:'标准热靴灯',code:'S',gn:60,minZoom:20,maxZoom:200,max:80 },
  { name:'通用热靴闪光灯 (GN 36)',short:'通用热靴灯',code:'L',gn:36,minZoom:24,maxZoom:105,max:70 },
  { name:'影室外拍棚闪 (GN 52)',short:'外拍棚闪',code:'S',gn:52,minZoom:24,maxZoom:105,max:80 }
] as const
export function configure(l:Light,model:number){
  const m=models[model]
  l.model=model;l.evSteps=Math.min(m.max,l.evSteps)
  l.zoomMm=clamp(l.zoomMm??28,m.minZoom,m.maxZoom)
}
export const leds=[
  {name:'口袋补光灯',watts:30,profile:1},
  {name:'便携 COB 常亮灯',watts:100,profile:0},
  {name:'标准影视聚光灯',watts:150,profile:2},
  {name:'影棚大功率 COB',watts:300,profile:4}
] as const
export const ratios={'3:4':3/4,'9:16':9/16,'16:9':16/9,'1:1':1}
export const guides={none:'无',thirds:'九宫格',diagonal:'对角线',center:'中心十字'}
export const propNames=['后景拱门与几何柱','前景遮挡框','错落阶梯展台']
export const propKeys=['arch','frame','plinth'] as const
export const boardKeys=['reflector','flag'] as const
export type Board=typeof boardKeys[number]
export const boardNames={reflector:'白反光板',flag:'黑旗板'}
export const goboKeys=['blinds','window','leaves','slit','circle','archWindow'] as const
export type Gobo=typeof goboKeys[number]
export const goboNames={blinds:'百叶窗栅格',window:'法式窗框',leaves:'树叶光影板',slit:'一线天狭缝板',circle:'圆形聚光孔',archWindow:'复古拱形窗'}
const windowTip='在家平替：窗边自然光 / 纸箱挖十字窗格'
export const goboTips:Record<Gobo,string>={
  blinds:'在家平替：百叶窗帘 / 黑色卡纸剪平行条',window:windowTip,archWindow:windowTip,
  leaves:'在家平替：一盆龟背竹或绿植放灯前',slit:'在家平替：两块黑卡纸或书本夹出一道窄缝',
  circle:'在家平替：纸箱剪圆孔或套纸筒聚光'
}
export const activeGobos=(s:Studio)=>goboKeys.filter(k=>s.gobos[k].on)
export const objectKeys=[...propKeys,...boardKeys,...goboKeys] as const
export const objectNames=[...propNames,...boardKeys.map(k=>boardNames[k])]
export const allObjectNames=[...objectNames,...goboKeys.map(k=>goboNames[k])]
export type ObjectKey=typeof objectKeys[number]
// Optional radians relative to the home orientation. Omission keeps old scenes compact.
export type Prop={on:boolean;offset:Vec;rotation?:Vec}
export const propRotation=(p:Prop):Vec=>p.rotation??[0,0,0]
export function sceneObject(s:Studio,i:number):Prop{
  if(i<propKeys.length)return s.props[i]
  const j=i-propKeys.length
  return j<boardKeys.length?s.boards[boardKeys[j]]:s.gobos[goboKeys[j-boardKeys.length]]
}
// Fraction of the focus-to-key distance. Manual XYZ offsets remain relative to this anchor.
export type GoboProp=Prop & {axis?:number}
export const axisMin=.28,axisMax=.88
const newGobos=()=>Object.fromEntries(goboKeys.map(k=>[k,{on:false,offset:[0,0,0]}])) as Record<Gobo,GoboProp>
const newBoards=():Record<Board,Prop>=>({
  reflector:{on:false,offset:[0,0,0]},flag:{on:false,offset:[0,0,0]}
})
export type Category='led'|'strobe'
export const usesKelvin=(l:Light,category:Category)=>category==='led'&&l.gelHex.toUpperCase()===tint.none
export const lampModes={orbit:'环绕角度',translate:'自由移动',rotate:'手动朝向'}
export type LampMode=keyof typeof lampModes
export const brightness=(ev:number)=>100*2**(-ev/20)
export function setBrightness(l:Light,value:number){
  l.brightness=clamp(value,0,100)
  l.evSteps=clamp(Math.round(-20*Math.log2(l.brightness/100)),0,models[l.model].max)
}
export function setCategory(s:Studio,category:Category){
  if(s.category===category)return
  for(const l of s.lights){
    if(category==='led'){
      l.flashModel=l.model;l.flashZoom=l.zoomMm
      configure(l,leds[l.led].profile)
      setBrightness(l,l.brightness)
    }else{
      l.zoomMm=l.flashZoom
      configure(l,l.flashModel)
      setBrightness(l,l.brightness)
    }
  }
  s.category=category
}
export function optics(l:Light,category:Category='strobe'){
  const bare=l.modifier==='bare',grid=l.modifier==='grid'
  const led=category==='led'
  const angle=bare?Math.atan(28/l.zoomMm):grid?.36:1.05
  // Compress the gain from concentrating the same energy into a smaller solid angle.
  const gain=bare?((1-Math.SQRT1_2)/(1-Math.cos(angle)))**.48:grid?3.65:1
  const strength=gain*(led?(leds[l.led].watts/100)**.65*(l.brightness/100)**2:(models[l.model].gn/28)**1.45*2**(-l.evSteps/10))
  return {angle,strength,penumbra:bare?.12:grid?.32:.78,radius:bare?1.2:grid?2:5.5}
}
export const sensorHeight=(c:Camera)=>c.sensorFormat==='APS-C'?16:24
export const fov=(mm:number,height:number)=>2*Math.atan(height/(2*mm))/rad
export const focalLabel=(c:Camera)=>c.focalLength+'mm'+(c.sensorFormat==='APS-C'?' (等效 '+Math.round(c.focalLength*1.5)+'mm)':'')
export const roles = ['未标注','主光','轮廓','辅光','背景']
export const dims = {
  full:{height:modelHeight,base:0,dist:2.15,focus:1.05,cam:3.08,scale:1.35},
  half:{height:modelHeight,base:0,dist:1.85,focus:1.32,cam:3.34,scale:1.35},
  medium:{height:.50,base:.85,dist:1.50,focus:1.16,cam:2.36,scale:1}
}
export const rad = Math.PI/180
export const clamp = (x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
export interface Light {
  led:number; brightness:number; kelvin:number; flashModel:number; flashZoom:number; active:boolean; on:boolean; model:number; role:number; evSteps:number
  modifier:Modifier; gel:Gel; gelHex:string; zoomMm:number; pitch:number; yaw:number; position:Vec; target:Vec; autoAim:boolean
}
export interface Camera {
  framing?:'full'|'half'
  sensorFormat:'FF'|'APS-C'; focalLength:number; aperture:number; iso:number; position:Vec; target:Vec; pose:Pose|null; autoAim:boolean
}
export type Asset = {name:string; data:string}
export interface Studio {
  category:Category; pro:boolean; swapped:boolean; ratio:keyof typeof ratios; guide:keyof typeof guides
  rotation:number; compositionOffset:[number,number]; props:Prop[]
  beams:boolean; boards:Record<Board,Prop>; gobos:Record<Gobo,GoboProp>
  blocks:WhiteboxBlock[]; secondCamera:Camera|null; activeCamera:0|1
  subjectMode:'bust'|'model'; posture:Posture
  subjectSize:'medium'; subjectZ:number; backdrop:Wall; presetId:string|null
  camera:Camera; lights:Light[]; step:number; hss:boolean; ch:number; id:number
  assets?: Asset[]; orbit?: {position:Vec;target:Vec}; solo:number|null; helpers:boolean; trueScale:boolean
}
type Setup = [az:number,el:number,modifier:Modifier,evSteps:number,
  gel?:(keyof typeof tint),role?:number,zoomMm?:number,distanceScale?:number]
export interface Preset {
  id:string; code:string; name:string; tip:string; wall:Wall; lamps:Setup[]
  gobo?:{key:Gobo; roll:number; axis:number; reflector?:boolean}
}
function recipe(code:string,name:string,tip:string,wall:Wall,lamps:Setup[],gobo?:Preset['gobo']):Preset {
  return {code,id:code==='Key-Rim'?'portrait-key-cto-rim':code.toLowerCase(),name,tip,wall,lamps,gobo}
}
const key:Setup=[-45,38,'softbox',40]
const fill:Setup=[35,10,'softbox',60,'none',3]
const rim:Setup=[135,24,'grid',50,'cto',2]
const four:Setup[]=[[-40,38,'softbox',40],fill,[-135,22,'grid',50,'ctb',2],[135,22,'grid',50,'cto',2]]
export const presets:Preset[]=[
  recipe('Short45','45° 侧脸 · 短光轮廓','脸转向右侧，主光照亮远侧脸颊，左后方暖光勾出轮廓','gray',[[82,26,'softbox',38],[-132,24,'grid',58,'halfCTO',2]]),
  recipe('Butterfly','蝴蝶光','主光正前高位下压，鼻下形成对称蝴蝶影','gray',[[0,42,'softbox',40]]),
  recipe('Loop','环形光','斜前高位柔光，鼻影斜向嘴角，不与面颊阴影相连','gray',[[-35,28,'softbox',40]]),
  recipe('Rembrandt','伦勃朗光','斜前 48° 高位塑形，暗面颧骨留出经典倒三角高光','gray',[[-48,42,'softbox',40]]),
  recipe('Split','分割光','蜂巢从正侧面打来，让鼻梁把脸分成一明一暗两半','black',[[-90,8,'grid',53]]),
  recipe('Side-Rim','侧逆轮廓','侧后方蜂巢硬光勾勒边缘，用暗背景衬出轮廓','black',[[-125,16,'grid',50,'none',2]]),
  recipe('Key-Rim','主光 + 橙片轮廓','主光 45° 柔光塑形，对角 135° 橙片蜂巢勾边分离背景','black',[key,rim]),
  recipe('Ratio-1-4','1:4 商业光比','主辅相差两档，保留立体明暗和暗部细节','gray',[[-45,35,'softbox',40],[35,12,'softbox',60,'none',3]]),
  recipe('Ratio-1-2','1:2 柔和人像','补光比主光低一档，脸上留一点阴影，肤色更柔和','gray',[[-35,32,'softbox',40],[35,18,'softbox',50,'none',3]]),
  recipe('Clamshell','蚌壳光（顶+底补）','上下夹光消除眼袋与颈影，美妆人像柔滑通透','gray',[[0,42,'softbox',40,'none',1,28,1.04],[0,-18,'softbox',55,'none',3,28,1.04]]),
  recipe('White','打白无影墙','背景灯高一档打白无影墙，主体拉离墙面防溢光','white',[[-35,30,'softbox',40],[150,15,'bare',30,'none',4,28,.72]]),
  recipe('ThreePoint','经典三点布光','主光定调，辅光控反差，后高位发丝光分离背景','gray',[key,[40,10,'softbox',60,'none',3],[140,45,'grid',50,'none',2]]),
  recipe('High-Key','高调商业白底','左右双灯对称照亮无影墙，得到均匀商业白底','white',[[-30,32,'softbox',40],[-140,15,'bare',30,'none',4,28,.74],[140,15,'bare',30,'none',4,28,.74]]),
  recipe('Low-Key','暗调双侧轮廓','正面只留一点光，让背后的蓝光和橙光勾出两侧轮廓','black',[[0,38,'softbox',65],four[2],four[3]]),
  recipe('FourPoint','四灯冷暖包围','主辅稳固主体，左右冷暖双侧蜂巢勾勒轮廓','black',four),
  recipe('Retouch','全能棚拍精修','主辅光照脸，发丝灯提亮头顶，背景灯单独打出光斑','gray',[key,fill,[160,55,'grid',50,'none',2],[-145,12,'grid',62,'none',4,28,.72]]),
  recipe('Beauty','柔白美妆','上下柔光保留眼神光，两盏背景灯分别提亮白墙两侧','white',[[0,40,'softbox',40],[0,-16,'softbox',55,'none',3],[-140,15,'bare',30,'none',4,28,.74],[140,15,'bare',30,'none',4,28,.74]]),
  recipe('Blinds','百叶窗电影感','让斜纹掠过眼睛，右后方用暖橙光勾出发梢','black',
    [[-35,10,'bare',41],rim],{key:'blinds',roll:-6,axis:.65}),
  recipe('French','午后法式窗影','从左上方打入暖光，让窗棂斜过脸颊，白板提亮暗面','gray',
    [[-36,32,'bare',36,'halfCTO']],{key:'window',roll:13,axis:.59,reflector:true}),
  recipe('Leaves','斑驳树影人像','让暖光穿过叶隙，右前方柔光轻轻托起暗部','gray',
    [[-34,17,'bare',36,'halfCTO'],[38,12,'softbox',69,'none',3]],{key:'leaves',roll:27,axis:.50}),
  recipe('Slit','一线天眼神光','用两块挡板收窄光束，只留一道硬光照亮双眼','black',
    [[-17,4,'bare',36,'none',1,28,1.4]],{key:'slit',roll:-3,axis:.66}),
  recipe('Sunset','日落圆斑氛围','圆孔收住暖橙主光，右后方用微弱冷蓝光描边','gray',
    [[-12,6,'bare',29,'cto',1,28,1.2],[135,20,'grid',64,'ctb',2]],{key:'circle',roll:0,axis:.63}),
]
export const getPreset=(s:Studio)=>presets.find(p=>p.id===s.presetId)
export const count=(s:Studio)=>s.lights.filter(l=>l.active).length
export const lit=(s:Studio,i:number)=>s.lights[i].active && (s.category!=='led'||s.lights[i].brightness>0) && (s.solo===null?s.lights[i].on:s.solo===i)
export const title=(s:Studio)=>getPreset(s)?.name??'自由布光'
export const power=(ev:number)=>'1/'+2**Math.ceil(ev/10)+(ev%10?'+0.'+(10-ev%10):'')
export const stageSize=(s:Studio,c=takingCamera(s))=>s.subjectMode==='model'?dims[c.framing??'full']:dims.medium
export const focus=(s:Studio,c=takingCamera(s)):Vec=>[0,stageSize(s,c).focus,s.subjectZ]
// Shift the frame down from eye level to include the capital without tilting the camera.
export function frameOffset(s:Studio,c:Camera):[number,number]{
  const [x,y]=s.compositionOffset
  if(s.subjectMode==='model')return [x,y-(c.framing==='half'?.025:.09)]
  const {el}=measure(c.position,c.target)
  return [x,y-.13*Math.cos(el*rad)]
}
export function polar(o:Vec,az:number,el:number,dist:number):Vec {
  const r=dist*Math.cos(el*rad)
  return [o[0]+r*Math.sin(az*rad),o[1]+dist*Math.sin(el*rad),o[2]+r*Math.cos(az*rad)]
}
export function measure(p:Vec,o:Vec) {
  const [x,y,z]=p.map((v,i)=>v-o[i])
  return {az:Math.atan2(x,z)/rad,el:Math.atan2(y,Math.hypot(x,z))/rad,dist:Math.hypot(x,y,z)}
}
// Board centres and drag offsets use subject heights, just like the scenic props.
const boardHome={reflector:[1.04,.62],flag:[-.49,.36]}
export function boardPosition(s:Studio,key:Board,offset=s.boards[key].offset):Vec{
  const [x,z]=boardHome[key],h=stageSize(s).height
  const [dx,dy,dz]=offset
  return [(x+dx)*h,Math.max(.51*h,focus(s)[1]+dy*h),s.subjectZ+(z+dz)*h]
}
export function setBoard(s:Studio,key:Board,on:boolean){
  const board=s.boards[key]
  if(on&&!board.on&&board.offset.every(v=>v===0)){
    const main=lightMeter(s).lights[0]
    if(main&&main.az>0)board.offset[0]=-2*boardHome[key][0]
  }
  board.on=on
}
export const aimedAtWall=(s:Studio,i:number)=>!s.lights[i].autoAim&&Math.abs(s.lights[i].target[2]+1.68*stageSize(s).scale)<1e-6
export function lightMeter(s:Studio){
  const o=focus(s)
  let rim=false
  const lights=s.lights.flatMap((l,i)=>{
    if(!lit(s,i)||aimedAtWall(s,i))return []
    const m=measure(l.position,o)
    if(Math.abs(m.az)>100+1e-9){rim=true;return []}
    const illuminance=optics(l,s.category).strength/Math.max(.01,m.dist**2)
    return [{i,...m,illuminance}]
  }).sort((a,b)=>b.illuminance-a.illuminance)
  const key=lights[0]?.illuminance??0
  const distance=measure(boardPosition(s,'reflector'),o).dist
  const reference=Math.hypot(...boardHome.reflector)*stageSize(s).height
  // Quarter-strength at the default position. Limit gain close to the finite panel.
  const bounce=s.boards.reflector.on?key*Math.min(.65,.25*reference**2/Math.max(.01,distance**2)):0
  const fill=lights.slice(1).reduce((sum,l)=>sum+l.illuminance,bounce)
  if(!fill)return {lights,bounce,ratio:null,ev:null,label:!key?'无主光':rim?'单灯主光 + 轮廓':'单灯主光'}
  const ratio=key/fill,ev=Math.log2(ratio)
  const label=`${+ratio.toFixed(1)}:1 · ${ev.toFixed(1)} EV`
  return {lights,bounce,ratio,ev,label}
}
// Yaw zero faces -Z. Positive pitch tilts up, positive yaw aims right.
export function readAngles(l:Light){
  const {az,el}=measure(l.target,l.position)
  l.pitch=clamp(el,-85,85); l.yaw=az>=0?180-az:-180-az
}
export function direct(l:Light,pitch:number,yaw:number){
  l.autoAim=false;l.pitch=clamp(pitch,-85,85);l.yaw=clamp(yaw,-180,180)
  l.target=polar(l.position,180-l.yaw,l.pitch,Math.max(.05,measure(l.target,l.position).dist))
}
export function aim(s:Studio,l:Light){
  l.autoAim=true;l.target=focus(s);readAngles(l)
}
export function orbitLamp(s:Studio,l:Light,change:Partial<ReturnType<typeof measure>>){
  const o=focus(s),d=stageSize(s)
  const {az,el,dist}=measure(l.position,o)
  const radius=change.dist===undefined?dist:clamp(change.dist,.05,25)
  // Limit the angle before projecting. Clamping Y or Z afterwards changes the radius.
  // Leave room for the lower rim of the modifier, including in true-scale view.
  const clearance=(l.modifier==='softbox'?.15:.09)*d.scale
  const floor=Math.asin(Math.max(-1,(clearance-o[1])/radius))/rad
  const elevation=clamp(change.el??el,Math.max(-20,floor),85)
  l.position=polar(o,clamp(change.az??az,-180,180),elevation,radius)
  aim(s,l)
}
// Use displacement from the pointer-down angles so event frequency cannot affect the result.
export function dragLight(s:Studio,i:number,start:ReturnType<typeof measure>,dx:number,dy:number){
  const l=s.lights[i]
  const az=((start.az+dx*180+180)%360+360)%360-180
  orbitLamp(s,l,{az,el:start.el-dy*105})
  s.presetId=null
  const m=measure(l.position,focus(s)),angle=Math.round(m.az)
  const side=angle===0?'正前':Math.abs(angle)===180?'正后':(angle<0?'左':'右')+(Math.abs(angle)===90?'侧':Math.abs(angle)<90?'前':'后')
  return `${'ABCD'[i]} ${roles[l.role]||'灯位'} · ${side} ${Math.abs(angle)}° · 仰角 ${Math.round(m.el)}°`
}
// Nominal width, height and depth in subject heights.
export const blockSize:Record<BlockShape,Vec>={
  box:[.3,.3,.3],cylinder:[.28,.52,.28],sphere:[.3,.3,.3],
  wall:[1.25,1.45,.08],arch:[1.04,1.55,.16],steps:[.46,.36,.54]
}
function blockHome(s:Studio,shape:BlockShape,except?:WhiteboxBlock):Vec{
  const [w,h,d]=blockSize[shape],rear=shape==='arch'||shape==='wall'
  const occupied=s.blocks.filter(b=>b!==except)
  for(let n=0;;n++){
    const side=n%2?-1:1,row=Math.floor(n/2)
    const x=side*((rear?.26:.21+w/2)+Math.floor(row/3)*(w+.06))
    const z=rear?-.65-row*(d+.08):.16+[0,-1,1][row%3]*(d+.08)
    if(occupied.some(b=>{
      const [bw,,bd]=blockSize[b.shape]
      return Math.abs(b.position[0]-x)<(w+bw*b.scale[0])/2&&Math.abs(b.position[2]-z)<(d+bd*b.scale[2])/2
    }))continue
    return [x,h/2,z]
  }
}
function nextBlockNumber(s:Studio){
  const ids=new Set(s.blocks.map(b=>b.id))
  let n=s.blocks.length+1
  while(ids.has('block-'+n))n++
  return n
}
export function addBlock(s:Studio,shape:BlockShape){
  const n=nextBlockNumber(s)
  const block:WhiteboxBlock={
    id:'block-'+n,shape,name:'白模'+blockShapes[shape]+' '+n,position:blockHome(s,shape),blockColor:nextBlockColor(s.blocks),
    rotation:[0,0,0],scale:[1,1,1],maskRole:shape==='arch'||shape==='wall'?'background':shape==='steps'?'base':'foreground'
  }
  s.blocks.push(block)
  return block
}
export function duplicateBlock(s:Studio,source:WhiteboxBlock){
  const copy=structuredClone(source)
  copy.id='block-'+nextBlockNumber(s)
  copy.name+=' 副本'
  copy.blockColor=nextBlockColor(s.blocks)
  const [x,y,z]=source.position
  const offset=Math.min(.45,blockSize[source.shape][0]*source.scale[0]+.04)
  copy.position=[x+(x<0?-offset:offset),y,z]
  s.blocks.push(copy)
  return copy
}
export function resetBlock(s:Studio,b:WhiteboxBlock){
  b.position=blockHome(s,b.shape,b);b.rotation=[0,0,0];b.scale=[1,1,1]
}
export function removeBlock(s:Studio,id:string){
  const i=s.blocks.findIndex(b=>b.id===id)
  if(i>=0)s.blocks.splice(i,1)
  return i>=0
}
export function addLight(s:Studio,i=s.lights.findIndex(l=>!l.active)){
  const l=s.lights[i]
  if(!l||l.active)return -1
  const o=focus(s),d=stageSize(s)
  const choices=[35,-45,125,-125,78,-78,0,165].map(az=>polar(o,az,24,d.dist))
  const clearance=(p:Vec)=>Math.min(...s.lights.filter(m=>m.active).map(m=>measure(p,m.position).dist))
  l.position=choices.reduce((a,b)=>clearance(a)>=clearance(b)?a:b)
  l.active=l.on=true;l.role=[1,3,2,2][i]
  if(!l.brightness)setBrightness(l,25)
  aim(s,l);s.solo=null;s.presetId=null
  return i
}
export function removeLight(s:Studio,i:number){
  const l=s.lights[i]
  if(!l?.active||count(s)<=1)return false
  l.active=l.on=false;l.role=0
  s.solo=null;s.presetId=null
  return true
}
export const takingCamera=(s:Studio)=>s.activeCamera===1&&s.secondCamera?s.secondCamera:s.camera
export function addSecondCamera(s:Studio){
  if(!s.secondCamera){
    const target=focus(s),az=s.camera.position[0]>0?-35:35
    s.secondCamera={...s.camera,target,position:polar(target,az,6,stageSize(s).cam),
      autoAim:true,focalLength:s.subjectMode==='model'?s.camera.focalLength:50,pose:null}
  }
  switchCamera(s,1)
  return s.secondCamera
}
export function switchCamera(s:Studio,index:0|1){
  if(index!==0&&(index!==1||!s.secondCamera))return false
  const before=stageSize(s)
  s.activeCamera=index
  adaptLights(s,before)
  return true
}
export function removeSecondCamera(s:Studio){
  switchCamera(s,0);s.secondCamera=null
}
export function orbitCamera(s:Studio,change:Partial<ReturnType<typeof measure>>){
  const c=takingCamera(s),o=focus(s)
  const {az,el,dist}=measure(c.position,o)
  const p=polar(o,change.az??az,clamp(change.el??el,-89.98,89.98),clamp(change.dist??dist,.05,25))
  p[1]=Math.max(.02,p[1]);p[2]=Math.max(-1.65*stageSize(s).scale,p[2])
  c.target=c.autoAim?o:c.target.map((v,i)=>v+p[i]-c.position[i]) as Vec
  c.position=p;c.pose=null
}
export function setPose(s:Studio,pose:Pose,c=takingCamera(s)) {
  const o=focus(s,c), d=stageSize(s,c)
  const az=c===s.secondCamera?measure(c.position,o).az:0
  // A third-line composition needs room on the near shoulder, especially at 9:16.
  const margin=s.subjectMode==='bust'&&s.presetId==='short45'&&c===s.camera?1.33:1
  const distance=d.cam*(s.subjectMode==='model'?c.focalLength/(c.framing==='half'?85:35):1)*24/sensorHeight(c)*margin*Math.max(1,.63/ratios[s.ratio])
  Object.assign(c,{target:o,position:polar(o,az,{level:0,high:20,low:-10,top:89.98}[pose],distance),pose,autoAim:true})
  c.position[1]=Math.max(.07*d.scale,c.position[1])
}
function adaptLights(s:Studio,previous:typeof dims.medium,previousZ=s.subjectZ){
  const d=stageSize(s)
  if(previous===d)return
  for(const l of s.lights){
    const backdrop=!l.autoAim&&Math.abs(l.target[2]+1.68*previous.scale)<1e-6
    if(!l.autoAim&&!backdrop)continue
    const {az,el,dist}=measure(l.position,[0,previous.focus,previousZ])
    l.position=polar(focus(s),az,el,dist*d.dist/previous.dist)
    l.position[1]=Math.max(.2,l.position[1])
    if(backdrop){l.target=[0,d.focus,-1.68*d.scale];readAngles(l)}
    else aim(s,l)
  }
}
export function setFraming(s:Studio,framing:'full'|'half',focal=framing==='half'?85:35){
  const c=takingCamera(s),previous=stageSize(s)
  c.framing=framing;c.focalLength=focal
  setPose(s,c.pose??'level')
  adaptLights(s,previous)
  s.compositionOffset[1]=0
}
export function setSubject(s:Studio,mode:Studio['subjectMode']){
  if(s.subjectMode===mode)return
  const before=stageSize(s),previousZ=s.subjectZ
  s.subjectMode=mode
  s.subjectZ*=stageSize(s).scale/before.scale
  delete s.assets
  s.rotation=0;s.compositionOffset=[0,0]
  for(const c of [s.camera,s.secondCamera]){
    if(!c)continue
    if(mode==='model')c.framing='full'
    else delete c.framing
    c.focalLength=mode==='model'?35:85
    setPose(s,'level',c)
  }
  adaptLights(s,before,previousZ)
}
export function apply(s:Studio,p:Preset) {
  const d=stageSize(s)
  s.presetId=p.id;s.backdrop=p.wall;s.solo=null;setDepth(s,0)
  const short=p.code==='Short45'
  s.rotation=short?45:0
  s.guide=short?'thirds':'none'
  s.compositionOffset=[short?-1/6:0,0]
  s.props=propNames.map((_,i)=>({on:short&&i===0,offset:[0,0,0]}))
  s.boards=newBoards()
  s.gobos=newGobos()
  if(p.gobo){
    const {key,roll,axis,reflector}=p.gobo
    s.gobos[key]={on:true,offset:[0,0,0],rotation:[0,0,roll*rad],axis}
    s.boards.reflector.on=!!reflector
  }
  s.camera.focalLength=s.subjectMode==='model'&&s.camera.framing!=='half'?35:85
  setPose(s,'level',s.camera)
  s.lights=[0,1,2,3].map(i=>{
    const [az,el,modifier,evSteps,gel='none',role=1,zoomMm=28,distanceScale=1]=p.lamps[i]??four[i]
    const target=focus(s), position=polar(target,az,el,d.dist*distanceScale)
    const model=i===1&&p.code==='Key-Rim'?1:0
    const lamp:Light={led:model===1?0:1,flashModel:model,flashZoom:zoomMm,brightness:brightness(p.lamps[i]?evSteps:60),kelvin:5600,gelHex:tint[gel],zoomMm,pitch:0,yaw:0,active:!!p.lamps[i],on:!!p.lamps[i],model,
      role:p.lamps[i]?role:0,evSteps:p.lamps[i]?evSteps:60,modifier,gel,position,autoAim:role!==4,
      target:role===4?[0,d.focus,-d.scale*1.68]:target}
    readAngles(lamp)
    return lamp
  })
}
export function initial():Studio {
  const s:Studio={subjectMode:'bust',posture:posture(),category:'led',pro:false,swapped:true,ratio:'3:4',guide:'none',compositionOffset:[0,0],props:[],rotation:0,subjectSize:'medium',subjectZ:0,backdrop:'black',presetId:null,
    blocks:[],secondCamera:null,activeCamera:0,gobos:newGobos(),
    camera:{sensorFormat:'FF',focalLength:85,aperture:2.8,iso:100,position:[0,0,0],target:[0,0,0],pose:'level',autoAim:true},
    lights:[],step:3,hss:false,ch:11,id:7,solo:null,helpers:true,trueScale:true,boards:newBoards(),beams:true}
  apply(s,presets.find(p=>p.code==='Key-Rim')!);return s
}
export function setDepth(s:Studio,z:number) {
  const delta=z-s.subjectZ
  s.subjectZ=z
  for(const c of [s.camera,s.secondCamera])if(c?.autoAim){c.position[2]+=delta;c.target=focus(s,c)}
  for(const l of s.lights)if(l.autoAim)aim(s,l)
}
export function explanation(s:Studio,i:number) {
  if(getPreset(s))return getPreset(s)!.tip
  const {az,el,dist}=measure(i===4?takingCamera(s).position:s.lights[i].position,focus(s))
  return (i===4?'相机':'ABCD'[i]+' 组')+'  ·  '+(Math.abs(az)>90?'后':'前')+(az<0?'左':'右')+' '+Math.abs(Math.round(az))+'°  ·  仰角 '+Math.round(el)+'°  ·  距主体 '+dist.toFixed(2)+' m'
}
