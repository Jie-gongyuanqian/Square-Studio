export type Size = 'small' | 'medium' | 'large'
export type Vec = [number,number,number]
export type Modifier = 'bare' | 'softbox' | 'grid'
export type Gel = keyof typeof tint | 'custom'
export type Wall = 'white' | 'gray' | 'black'
export type Pose = 'level' | 'high' | 'low' | 'top'
export const sizes = { small:'静物',medium:'胸像',large:'全身' }
export const walls = { white:'#E8E8E8',gray:'#4A4D52',black:'#18191B' }
export const poses = { level:'平拍',high:'微俯',low:'低仰',top:'顶拍' }
export const mods = { bare:'裸灯',softbox:'柔光箱',grid:'蜂巢' }
export const tint = {
  none:'#FFFDF9',cto:'#FF8A2B',halfCTO:'#FFB870',ctb:'#58A6FF',green:'#2EE66B',halfGreen:'#8DF0A8',
  cyan:'#22D3EE',magenta:'#F43F8E',purple:'#A855F7',red:'#FF3B30',amber:'#FACC15'
}
export const gels:Record<Gel,string> = {
  none:'无色 (5600K)',cto:'CTO 暖橙 (3200K)',halfCTO:'1/2 CTO 浅暖 (4200K)',ctb:'CTB 冷蓝 (7500K)',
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
export type Category='led'|'strobe'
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
  small: {height:.20,base:.055,dist:.75,focus:.16,cam:.81,scale:.53},
  medium:{height:.50,base:.10,dist:1.35,focus:.425,cam:2.18,scale:1},
  large: {height:1.70,base:0,dist:2.6,focus:1.06,cam:7.25,scale:2.55}
}
export const rad = Math.PI/180
export const clamp = (x:number,min:number,max:number)=>Math.min(max,Math.max(min,x))
export interface Light {
  led:number; brightness:number; kelvin:number; flashModel:number; flashZoom:number; active:boolean; on:boolean; model:number; role:number; evSteps:number
  modifier:Modifier; gel:Gel; gelHex:string; zoomMm:number; pitch:number; yaw:number; position:Vec; target:Vec; autoAim:boolean
}
export interface Camera {
  sensorFormat:'FF'|'APS-C'; focalLength:number; aperture:number; iso:number; position:Vec; target:Vec; pose:Pose|null; autoAim:boolean
}
export type Asset = {name:string; data:string}
export interface Studio {
  category:Category; pro:boolean; swapped:boolean; ratio:keyof typeof ratios; guide:keyof typeof guides
  rotation:number; compositionOffset:[number,number]; props:{on:boolean;offset:Vec}[]
  subjectSize:Size; subjectZ:number; backdrop:Wall; presetId:string|null
  camera:Camera; lights:Light[]; step:number; hss:boolean; ch:number; id:number
  assets?: Asset[]; orbit?: {position:Vec;target:Vec}; solo:number|null; helpers:boolean; trueScale:boolean
}
type Setup = [az:number,el:number,modifier:Modifier,evSteps:number,
  gel?:(keyof typeof tint),role?:number,zoomMm?:number,distanceScale?:number]
export interface Preset {id:string; code:string; name:string; tip:string; wall:Wall; lamps:Setup[]; product:boolean; pose:Pose}
function recipe(code:string,name:string,tip:string,wall:Wall,lamps:Setup[],pose:Pose='level'):Preset {
  return {code,id:code==='Key-Rim'?'portrait-key-cto-rim':code.toLowerCase(),name,tip,wall,lamps,pose,product:code.startsWith('P-')}
}
const key:Setup=[-45,38,'softbox',40]
const fill:Setup=[35,10,'softbox',60,'none',3]
const rim:Setup=[135,24,'grid',50,'cto',2]
const four:Setup[]=[[-40,38,'softbox',40],fill,[-135,22,'grid',50,'ctb',2],[135,22,'grid',50,'cto',2]]
export const presets:Preset[]=[
  recipe('Short45','45° 侧脸 · 短光轮廓','脸转向右侧，主光照亮远侧脸颊，左后方暖光勾出轮廓','gray',[[82,26,'softbox',38],[-132,24,'grid',53,'halfCTO',2]]),
  recipe('P-Grid','九宫格三分 · 商业静物','瓶身放在左三分线，右侧留给拱门和阶梯，前景压暗边缘','gray',[[-42,34,'softbox',36],[125,24,'softbox',42,'halfCTO',2]]),
  recipe('Butterfly','蝴蝶光','主光正前高位下压，鼻下形成对称蝴蝶影','gray',[[0,42,'softbox',40]]),
  recipe('Loop','环形光','斜前高位柔光，鼻影斜向嘴角，不与面颊阴影相连','gray',[[-35,28,'softbox',40]]),
  recipe('Rembrandt','伦勃朗光','斜前 48° 高位塑形，暗面颧骨留出经典倒三角高光','gray',[[-48,42,'softbox',40]]),
  recipe('Split','分割光','蜂巢从正侧面打来，让鼻梁把脸分成一明一暗两半','black',[[-90,8,'grid',40]]),
  recipe('Side-Rim','侧逆轮廓','侧后方蜂巢硬光勾勒边缘，用暗背景衬出轮廓','black',[[-125,16,'grid',40,'none',2]]),
  recipe('Key-Rim','主光 + 橙片轮廓','主光 45° 柔光塑形，对角 135° 橙片蜂巢勾边分离背景','black',[key,rim]),
  recipe('Ratio-1-4','1:4 商业光比','主辅相差两档，保留立体明暗和暗部细节','gray',[[-45,35,'softbox',40],[35,12,'softbox',60,'none',3]]),
  recipe('Ratio-1-2','1:2 柔和人像','补光比主光低一档，脸上留一点阴影，肤色更柔和','gray',[[-35,32,'softbox',40],[35,18,'softbox',50,'none',3]]),
  recipe('Clamshell','蚌壳光（顶+底补）','上下夹光消除眼袋与颈影，美妆人像柔滑通透','gray',[[0,42,'softbox',40,'none',1,28,.83],[0,-18,'softbox',55,'none',3,28,.83]]),
  recipe('White','打白无影墙','背景灯高一档打白无影墙，主体拉离墙面防溢光','white',[[-35,30,'softbox',40],[150,15,'bare',30,'none',4]]),
  recipe('ThreePoint','经典三点布光','主光定调，辅光控反差，后高位发丝光分离背景','gray',[key,[40,10,'softbox',60,'none',3],[140,45,'grid',50,'none',2]]),
  recipe('High-Key','高调商业白底','左右双灯对称照亮无影墙，得到均匀商业白底','white',[[-30,32,'softbox',40],[-140,15,'bare',30,'none',4],[140,15,'bare',30,'none',4]]),
  recipe('Low-Key','暗调双侧轮廓','正面只留一点光，让背后的蓝光和橙光勾出两侧轮廓','black',[[0,38,'softbox',65],four[2],four[3]]),
  recipe('FourPoint','四灯冷暖包围','主辅稳固主体，左右冷暖双侧蜂巢勾勒轮廓','black',four),
  recipe('Retouch','全能棚拍精修','主辅光照脸，发丝灯提亮头顶，背景灯单独打出光斑','gray',[key,fill,[160,55,'grid',50,'none',2],[-145,12,'grid',45,'none',4]]),
  recipe('P-45','45° 立体单灯','柔光箱贴近产品 45° 斜打，一面受光一面渐暗显体积','gray',[[-45,40,'softbox',40,'none',1,28,.83]],'high'),
  recipe('P-Top','顶光漫射','顶部微偏后柔光下压，顶面高光顺滑，阴影压在底座','gray',[[180,76,'softbox',40]]),
  recipe('P-Sun','硬光斜影（日光感）','裸灯调成长焦从左前方斜照，让瓶子投下边缘清晰的长影','gray',[[-55,35,'bare',50,'none',1,105]]),
  recipe('P-Rim','逆光剪影勾边','把蜂巢藏在瓶后偏右，让一线亮边从黑底里跳出来','black',[[160,22,'grid',45,'none',2]]),
  recipe('P-Sides','瓶身双侧夹光','左右侧后对称夹光，勾出玻璃和金属的修长高光','black',[[-115,18,'softbox',50],[115,18,'softbox',50,'none',2]]),
  recipe('P-Fill','主光 + 1:4 补光','右侧柔光比主光低两档，照出暗面的字又不冲淡立体感','gray',[key,[40,18,'softbox',60,'none',3]]),
  recipe('P-Spot','主光 + 彩色背景斑','柔光照清瓶身，冰青蜂巢单独打向黑墙，留下彩色光晕','black',[key,[135,12,'grid',32,'cyan',4]]),
  recipe('P-Edge','顶光 + 侧逆勾边','柔光从上往下压，再用橙片从右后方勾亮瓶肩','black',[[180,76,'softbox',40],rim]),
  recipe('P-White','电商三灯纯白底','主光保材质，侧逆蜂巢提边缘，背景灯打出纯白底','white',[[-45,36,'softbox',40],[135,25,'grid',50,'none',2],[165,15,'bare',30,'none',4,28,.48]]),
  recipe('P-Luxe','暗调奢品三灯','主光调弱保留深色调，两支蜂巢从背后勾出冷暖亮边','black',[[-30,35,'softbox',62],four[2],four[3]]),
  recipe('P-Three','经典三点静物','左前塑形，右前补暗部，后上方的灯照亮瓶盖','gray',[key,fill,[150,56,'grid',50,'none',2]]),
  recipe('P-Four','静物四灯冷暖大片','主辅光定质感，双侧冷暖勾边衬托商品轮廓','black',[key,fill,[-135,22,'grid',50,'cyan',2],rim]),
  recipe('P-Wrap','无影全包围精修','顶部和两侧柔光一起压淡阴影，最后用独立灯打亮白墙','white',[[180,76,'softbox',45],[-77,18,'softbox',45,'none',3],[77,18,'softbox',45,'none',2],[150,12,'bare',30,'none',4,28,.48]])
]
export const getPreset=(s:Studio)=>presets.find(p=>p.id===s.presetId)
export const count=(s:Studio)=>s.lights.filter(l=>l.active).length
export const lit=(s:Studio,i:number)=>s.lights[i].active && (s.category!=='led'||s.lights[i].brightness>0) && (s.solo===null?s.lights[i].on:s.solo===i)
export const title=(s:Studio)=>getPreset(s)?.name??'自由布光'
export const power=(ev:number)=>'1/'+2**Math.ceil(ev/10)+(ev%10?'+0.'+(10-ev%10):'')
export const focus=(s:Studio,camera=false):Vec=>[0,camera?dims[s.subjectSize].base+dims[s.subjectSize].height*.51:dims[s.subjectSize].focus,s.subjectZ]
export function polar(o:Vec,az:number,el:number,dist:number):Vec {
  const r=dist*Math.cos(el*rad)
  return [o[0]+r*Math.sin(az*rad),o[1]+dist*Math.sin(el*rad),o[2]+r*Math.cos(az*rad)]
}
export function measure(p:Vec,o:Vec) {
  const [x,y,z]=p.map((v,i)=>v-o[i])
  return {az:Math.atan2(x,z)/rad,el:Math.atan2(y,Math.hypot(x,z))/rad,dist:Math.hypot(x,y,z)}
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
export function setPose(s:Studio,pose:Pose) {
  const o=focus(s,true), d=dims[s.subjectSize]
  Object.assign(s.camera,{target:o,position:polar(o,0,{level:0,high:20,low:-10,top:89.98}[pose],d.cam),pose,autoAim:true})
  s.camera.position[1]=Math.max(.07*d.scale,s.camera.position[1])
}
export function apply(s:Studio,p:Preset) {
  const d=dims[s.subjectSize]
  s.presetId=p.id;s.backdrop=p.wall;s.solo=null;s.subjectZ=0
  const grid=p.code==='P-Grid',portrait=p.code==='Short45'
  s.rotation=portrait?45:grid?30:0
  s.guide=grid||portrait?'thirds':'none'
  s.compositionOffset=[grid||portrait?-1/6:0,0]
  s.props=propNames.map((_,i)=>({on:grid||portrait&&i===0,offset:[0,0,0]}))
  // Leave the right edge of the thirds composition just inside the foreground slats.
  if(grid){s.props[1].offset[0]=.24;s.props[2].offset[0]=.10}
  if(portrait)s.props[1].offset[0]=.10
  s.camera.focalLength=grid?42:p.product?50:85
  setPose(s,p.pose)
  s.lights=[0,1,2,3].map(i=>{
    const [az,el,modifier,evSteps,gel='none',role=1,zoomMm=28,distanceScale=1]=p.lamps[i]??four[i]
    const target=focus(s), position=polar(target,az,el,d.dist*distanceScale)
    const model=i===1&&p.code==='Key-Rim'?1:0
    const lamp:Light={led:model===1?0:1,flashModel:model,flashZoom:zoomMm,brightness:brightness(p.lamps[i]?evSteps:60),kelvin:5600,gelHex:tint[gel],zoomMm,pitch:0,yaw:0,active:!!p.lamps[i],on:!!p.lamps[i],model,
      role:p.lamps[i]?role:0,evSteps:p.lamps[i]?evSteps:60,modifier,gel,position,autoAim:role!==4,
      target:role===4?[0,d.focus+(modifier==='bare'&&p.product?.16*d.scale:0),-d.scale*1.68]:target}
    readAngles(lamp)
    return lamp
  })
}
export function initial():Studio {
  const s:Studio={category:'led',pro:false,swapped:false,ratio:'3:4',guide:'none',compositionOffset:[0,0],props:[],rotation:0,subjectSize:'medium',subjectZ:0,backdrop:'black',presetId:null,
    camera:{sensorFormat:'FF',focalLength:85,aperture:2.8,iso:100,position:[0,0,0],target:[0,0,0],pose:'level',autoAim:true},
    lights:[],step:3,hss:false,ch:11,id:7,solo:null,helpers:true,trueScale:false}
  apply(s,presets.find(p=>p.code==='Key-Rim')!);return s
}
export function setDepth(s:Studio,z:number) {
  const delta=z-s.subjectZ
  s.subjectZ=z
  if(s.camera.autoAim){ s.camera.position[2]+=delta;s.camera.target=focus(s,true) }
  for(const l of s.lights)if(l.autoAim)aim(s,l)
}
export function explanation(s:Studio,i:number) {
  if(getPreset(s))return getPreset(s)!.tip
  const {az,el,dist}=measure(i===4?s.camera.position:s.lights[i].position,focus(s,i===4))
  return (i===4?'相机':'ABCD'[i]+' 组')+'  ·  '+(Math.abs(az)>90?'后':'前')+(az<0?'左':'右')+' '+Math.abs(Math.round(az))+'°  ·  仰角 '+Math.round(el)+'°  ·  距主体 '+dist.toFixed(2)+' m'
}
