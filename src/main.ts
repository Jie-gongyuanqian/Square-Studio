import './style.css'
import { modelPoses,adjustments,posture,type ModelPose,type Adjustment } from './poses'
import { createPresetStore } from './customPresets'
import { prepareCommand,summarize,type AgentCommand } from './agent'
import { connectBridge } from './bridge'
import { labelControls } from './controls'
import { mountLayout,phone,showSheet,type Sheet } from './layout'
import { createPlayer } from './player'
import {
  setSubject,setFraming,addBlock,duplicateBlock,removeBlock,blockShapes,blockSize,type BlockShape,type BlockMode,
  addLight,removeLight,addSecondCamera,removeSecondCamera,orbitCamera,takingCamera,
  aim,apply,brightness,clamp,configure,count,stageSize,direct,explanation,lampModes,orbitLamp,
  dragLight,focalLabel,focus,getPreset,initial,leds,lightMeter,lit,measure,models,mods,power,
  axisMin,axisMax,goboKeys,presets,propRotation,rad,ratios,roles,setBrightness,setCategory,setDepth,setPose,
  tint,usesKelvin,type Category,type LampMode,type Light,type Pose,type Studio,type Vec,type Wall,walls
} from './state'
import { blockStart,boardStart,goboStart,goboAxis,slideGobo,cameraPick,selectPanel,secondPick,clearObjects,allObjectNames,resetObject,sceneObject,toggleObject } from './props'
import { maskParts,type MaskMode } from './mask'
import { blockColor,blockPalette } from './colors'
import { cameraHint,cameraButtons,cameraPanel,params,type Param } from './cameraPanel'
import { $,shell,icon,opt,btn,options,slider,lampControls } from './ui'
import { Stage } from './stage'
import { mountLanding } from './landing'
import { agentActions } from './showcase'
import { decodeShare,encodeRecipe } from './share'
import { templates } from './prompts'
import { fileAssets,parseAssets,fit } from './subjects'
import type { Object3D } from 'three'
$('#app').innerHTML=shell
let s=initial(),invalidLink=false,sharedName:string|undefined
if(location.hash.startsWith('#r=')){
  try{({studio:s,presetName:sharedName}=decodeShare(location.hash))}catch{invalidLink=true}
}
const stage=new Stage(s,$('#world'),$('#image'),$('#labels'))
const player=createPlayer(s,(animate,layout)=>{
  if(layout){
    framing()
    stage.select(player.theater()?-1:selected,motion,blockMode)
  }
  updateValues()
  stage.resize()
  stage.refresh(animate)
})
stage.preview=player.view
stage.cuePoint=player.point
let selected=-1,group=s.solo??s.lights.findIndex(l=>l.active),linked=false,custom:Object3D|undefined
let motion:LampMode='orbit'
let blockMode:BlockMode='translate'
const selectedBlock=()=>s.blocks[selected-blockStart]
const selectedObject=()=>selected>=6&&selected<secondPick?sceneObject(s,selected-6):undefined
const saved=createPresetStore()
let timer=0
function toast(text:string,duration=2700){
  const el=$('#toast');el.textContent=text;el.hidden=false
  clearTimeout(timer);timer=window.setTimeout(()=>el.hidden=true,duration)
}
stage.onModelError=()=>{
  changeSubject('bust')
  toast('拍照模特加载失败，已恢复大卫胸像，请重试')
}
const n2=(n:number)=>String(n).padStart(2,'0')
function changeSubject(mode:Studio['subjectMode']){
  if(s.subjectMode===mode)return
  selected=-1;stage.select(-1);custom=undefined;delete s.assets
  setSubject(s,mode)
  rotation.open=false
  stage.replaceSubject(undefined,false);stage.resetView();sync()
}
function updateMeter(){
  player.sync()
  const meter=lightMeter(player.view())
  $('#meter').textContent=(meter.ratio?'光比 ':'')+meter.label
}
const rotation=$<HTMLDetailsElement>('#rotation')
const turns:Record<number,string>={0:'正对',30:'微侧',45:'半侧',75:'侧颜'}
function posePicker(){
  const p=s.posture
  $('#yaw').textContent='姿势 · '+modelPoses[p.id].name.split(' /')[0]
  const buttons=Object.entries(modelPoses).map(([id,{name}])=>btn(name,'data-posture="'+id+'"',p.id===id)).join('')
  const sliders=(Object.keys(adjustments) as Adjustment[]).map(key=>{
    const [label,min,max,unit]=adjustments[key]
    return `<label>${label}${slider(min,max,1,p[key],'data-tune="'+key+'" aria-label="'+label+'"')}<output>${p[key]}${unit}</output></label>`
  }).join('')
  return buttons+sliders
}
function turnLabel(){
  $('#yaw').textContent=(turns[s.rotation]??'转角')+' '+s.rotation+'°'
}
const objects=$<HTMLDetailsElement>('#objects')
$('#propList').innerHTML=`<strong>灯光与机位</strong>
  <div class="addGrid"><button id="addLight"></button><button class="pro" id="addCamera"></button></div>
  <strong class="pro">自由白模</strong><div class="addGrid shapes pro">${Object.entries(blockShapes).map(([k,v])=>btn('+ '+v,'data-shape="'+k+'"')).join('')}</div>
  <strong>经典构图</strong>`+
  allObjectNames.map((name,i)=>{
    const row=`<label><input type="checkbox" aria-label="${name}" data-prop="${i}">${name}<span></span></label>`
    if(i>=goboStart)return `<div class="goboRow">${row}<button data-pick="${6+i}" aria-label="调整${name}">调整</button></div>`
    return (i===boardStart?'<strong>控光 / 光影道具</strong>':'')+row
  }).join('')+
  '<button id="clearObjects">清空全部道具与白模</button>'
function updateObjects(){
  let total=s.pro?s.blocks.length:0
  $('#clearObjects').textContent=s.pro?'清空全部道具与白模':'清空道具与控光板'
  $('#propList').querySelectorAll<HTMLInputElement>('[data-prop]').forEach((field,i)=>{
    const {on}=sceneObject(s,i)
    field.checked=on
    field.nextElementSibling!.textContent=on?'已添加 ✓':'添加 +'
    if(on)total++
  })
  $('#propCount').textContent=String(total)
  $('#clearObjects').toggleAttribute('disabled',!total)
  const n=count(s)
  $('#addLight').textContent=n===4?'已达 4 盏上限':'+ 添加灯光'
  $('#lightCount').textContent='灯光 ('+n+')'
  for(const id of ['#addLight','#panelAddLight'])$(id).toggleAttribute('disabled',n===4)
  $('#panelAddLight').title=n===4?'已达 4 盏上限':'添加灯光'
  $('#addCamera').textContent=s.secondCamera?'副机位 ✓ 切换':'+ 添加副机位'
  objects.classList.toggle('enabled',total>0)
}
function editObjects(){
  updateObjects()
  if(!canSelect(selected))select(-1)
  else updateValues()
  stage.refresh()
}
function removeSelected(){
  if(selected<0||selected===4||selected===5||!s.pro&&selected>=secondPick)return
  if(selected<4){
    if(!removeLight(s,selected)){toast('至少保留一盏灯');return}
    group=s.lights.findIndex(l=>l.active)
  }else if(selected===secondPick)removeSecondCamera(s)
  else if(selectedBlock())removeBlock(s,selectedBlock().id)
  else toggleObject(s,selected-6,false)
  select(-1);sync(true)
}
function insertBlock(shape?:BlockShape){
  if(shape)addBlock(s,shape)
  else duplicateBlock(s,selectedBlock())
  objects.open=false;updateObjects();stage.refresh()
  select(blockStart+s.blocks.length-1)
}
const presetTab=(p=getPreset(s))=>p?.gobo?'gobo':String(p?.lamps.length??count(s))
let presetGroup=presetTab()
function renderPresets(){
  const list=$('#presets')
  const tabs=[['1','1灯入门'],['2','2灯轮廓'],['3','3灯精修'],['4','4灯大片'],['gobo','光影大片'],['5','我的预设']]
  $('#groups').innerHTML=tabs.map(([id,label])=>
    btn(label,`data-group="${id}" aria-pressed="${presetGroup===id}"`,presetGroup===id)).join('')
  labelControls($('#groups'))
  const plans=presets.filter(p=>presetTab(p)===presetGroup)
  const limit=presetGroup==='gobo'?plans.length:4
  const current=plans.findIndex(p=>p.id===s.presetId)
  if(current>=limit)plans.unshift(...plans.splice(current,1))
  list.innerHTML=plans.slice(0,limit).map(p=>btn(p.name,`data-preset="${p.id}" title="${p.tip}"`,false,p.id===s.presetId?'current':'')).join('')
  if(plans.length>limit)list.insertAdjacentHTML('beforeend','<select id="morePresets"><option value="">更多</option>'+
    plans.slice(limit).map(p=>`<option value="${p.id}">${p.name}</option>`).join('')+'</select>')
  const names=saved.names()
  if(presetGroup==='5'){
    const mine=document.createElement('div')
    mine.className='myPresets'
    if(!names.length)mine.textContent='点「存为预设」收藏当前布光'
    names.forEach((name,i)=>{
      const item=document.createElement('div')
      item.innerHTML=btn('',`data-custom="${i}"`)+btn(icon('link',14),`data-share-preset="${i}"`)+btn('×',`data-forget="${i}"`)
      item.firstElementChild!.textContent=name
      item.firstElementChild!.setAttribute('title','套用 '+name)
      item.children[1].setAttribute('title','分享预设 '+name)
      item.lastElementChild!.setAttribute('title','删除预设 '+name)
      mine.append(item)
    })
    list.prepend(mine)
  }
  labelControls(list)
}
function header(){
  document.body.classList.toggle('novice',!s.pro)
  $('#level').innerHTML=options({novice:'新手',pro:'专业'},s.pro?'pro':'novice','level')
  $('#category').innerHTML=options({led:'常亮灯',strobe:'闪光灯'},s.category,'category')
  $('#cards').style.setProperty('--power-label',s.category==='led'?'"亮度"':'"功率"')
  $('#flash').innerHTML=icon(s.category==='led'?'camera':'flash',17)+(s.category==='led'?'定格对比':'试闪对比')
  const portrait=s.subjectMode==='model'
  document.body.classList.toggle('portrait',portrait)
  $('#subjects').innerHTML=options({bust:s.assets?'导入模型':'大卫胸像',model:'拍照模特'},s.subjectMode,'subject')
  rotation.querySelector('summary')!.title=portrait?'姿势与微调':'主体转角'
  if(!portrait)turnLabel()
  $('#angles').innerHTML=portrait?posePicker():Object.entries(turns).map(([a,label])=>btn(label+' '+a+'°','data-turn="'+a+'"',+a===s.rotation)).join('')+
    (s.pro?slider(-90,90,1,s.rotation,'id="turn" aria-label="主体朝向"')+'<output>'+s.rotation+'°</output>':'')
  updateObjects()
  $('#beams').setAttribute('aria-pressed',String(s.beams))
  framing()

  $('#walls').innerHTML=Object.entries(walls).map(([k,col],i)=>`<button class="${s.backdrop===k?'chosen':''}" data-wall="${k}" title="${['白','灰','黑'][i]}色无影墙" style="background:${col}"></button>`).join('')
  renderPresets()
  $('#scale').classList.toggle('active',s.trueScale)
  $('#scale').title=s.trueScale?'切换到紧凑灯位示意':'按实际距离显示灯位和相机'
  $('#clean').classList.toggle('active',!s.helpers)
  $('#restore').hidden=!custom
  $('#address').textContent='CH'+n2(s.ch)+' · ID'+n2(s.id)
  $('#steps').innerHTML=`<span>步进</span><div class="seg">${[10,3,1].map(n=>btn((n/10).toFixed(1),`data-step="${n}"`,s.step===n)).join('')}</div>EV ${btn('HSS','id="hss"',s.hss,'outline')}`
  for(const root of ['header','.toolbar','#level','#sceneTools','#angles','#propList','#panels','.console','.quick','footer'])labelControls($(root))
  stage.resize()
}
let learned=false
try{learned=localStorage.getItem('square.dragLight')==='1'}catch{ /* private storage */ }
function framing(){
  const stageEl=$('#stage')
  const cameraMain=player.theater()||s.swapped
  stageEl.classList.toggle('swapped',cameraMain)
  stageEl.style.setProperty('--ratio',String(ratios[s.ratio]))
  const main=cameraMain?$('#image'):$('#orbit'),small=cameraMain?$('#orbit'):$('#image')
  if(main.parentElement!==$('#hero')){$('#hero').append(main);$('#inset').append(small)}
  $('#enlarge span').textContent=cameraMain?'3D 影棚':'实时成片'
  $('#image').ariaLabel=cameraMain?'拖动调整灯位，按住 Shift 拖动调整构图':'点击放大成片'
  $('#dragHint').textContent='左右或上下滑动，直接调整光线方向'
  $('#dragHint').classList.toggle('visible',!learned&&!s.pro&&cameraMain)
  $('#image').dataset.guide=s.guide
  const cameras=$('#cameras')
  cameras.hidden=!s.pro||!s.secondCamera
  cameras.innerHTML=s.secondCamera?cameraButtons(s):''
  cameraControls();updateMeter()
}
function showPanel(tab:'light'|'camera'){
  $('#cameraPanel').hidden=tab!=='camera'
  $('#lightPanel').hidden=tab!=='light'
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach(button=>{
    const active=button.dataset.panel===tab
    button.classList.toggle('active',active)
    button.setAttribute('aria-pressed',String(active))
  })
}
function frameModel(framing:'full'|'half',mm?:number){
  setFraming(s,framing,mm)
  if(cameraPick(selected)){
    motion='orbit'
    stage.select(selected,motion)
  }
  sync(true)
}
function cameraControls(){
  $('#cameraPanel').innerHTML=cameraPanel(s)
  $('#exposure').innerHTML=Object.entries(params).map(([key,[label]])=>
    btn('',`data-adjust="${key}" title="调整${label}"`)).join('')
  cameraValues()
  labelControls($('#cameraPanel'));labelControls($('#pip'))
}
function cameraValues(){
  const c=takingCamera(s),m=measure(c.position,focus(s))
  const values={focalLength:c.focalLength+'mm',aperture:'f/'+c.aperture,iso:String(c.iso)}
  for(const key of Object.keys(params) as Param[]){
    const input=$<HTMLInputElement>('[data-expose='+key+']')
    input.value=String(c[key]);progress(input)
    input.nextElementSibling!.textContent=values[key]
    $('[data-adjust='+key+']').textContent=key==='iso'?'ISO '+c.iso:values[key]
  }
  $('#lensHint').hidden=s.pro
  if(!s.pro){
    const hint=cameraHint(s).label
    $('#cameraHint').textContent=$('#lensHint').textContent=hint
  }
  const label=focalLabel(c)
  if(c.sensorFormat==='APS-C'){
    const equivalent=document.createElement('small')
    equivalent.textContent=label.slice(label.indexOf('('))
    $('[data-adjust=focalLength]').append(equivalent)
  }
  document.querySelectorAll<HTMLElement>('[data-prime]').forEach(b=>b.classList.toggle('active',Number(b.dataset.prime)===c.focalLength))
  document.querySelectorAll<HTMLElement>('[data-pose]').forEach(b=>b.classList.toggle('active',b.dataset.pose===c.pose))
  document.querySelectorAll<HTMLInputElement>('[data-orbit]').forEach(field=>{
    const key=field.dataset.orbit as keyof typeof m
    if(key==='dist'&&m.dist>+field.max)field.max=String(m.dist)
    field.value=String(m[key]);progress(field)
    field.nextElementSibling!.textContent=formatSpatial(m[key],key==='dist')
  })
}
function updateTemperature(card:HTMLElement,l:Light){
  const field=card.querySelector<HTMLInputElement>('[data-temp]')
  if(!field)return
  field.disabled=!usesKelvin(l,s.category)
  card.querySelector<HTMLElement>('.gelNotice')!.hidden=!field.disabled
}
const max=(l:Light)=>s.category==='led'?100:models[l.model].max
const powerSlider=(l:Light)=>slider(0,max(l),1,s.category==='led'?l.brightness:max(l)-l.evSteps,
  `aria-label="${s.category==='led'?'亮度':'功率'}"`)
const powerSwitch=(l:Light)=>btn(l.on?'ON':'OFF',`data-mode aria-pressed="${l.on}" title="开关此组"`,false,l.on?'mode':'mode off')
function modelSelect(l:Light){
  const led=s.category==='led',index=led?l.led:l.model
  const names=led?leds.map(m=>m.name+' ('+m.watts+'W)'):models.map(m=>m.name)
  const label=led?leds[index].name:models[index].short
  return `<label class="modelSelect" title="${names[index]}"><span>${label}</span><select class="model" aria-label="灯具型号">${opt(names.map((_,i)=>i),index,names)}</select></label>
    <span class="gn">${led?leds[index].watts+'W':'GN '+models[index].gn}</span>`
}
function cards(){
  $('#cards').innerHTML=s.lights.map((l,i)=>l.active?
    `<article class="card ${selected===i?'focused':''} ${lit(s,i)?'':'muted'}" data-index="${i}">
      <div class="row lampHead">
      <button class="badge" data-pick="${i}" title="${'ABCD'[i]} 组灯位">${'ABCD'[i]}</button>
      <span class="lampTitle">${l.role?roles[l.role]:'灯位'}</span>
      ${powerSwitch(l)}
      ${modelSelect(l)}
      <select class="role" title="灯光角色">${opt([0,1,3,2,4],l.role,[roles[0],roles[1],roles[3],roles[2],roles[4]])}</select></div>
      <div class="chips">${options(mods,l.modifier,'modifier','chip')}</div>${lampControls(s,l)}
      <div class="row power">
      ${btn(icon('minus',13),'data-ev="-1" title="降低功率"',false,'fine')}
      ${powerSlider(l)}
      ${btn(icon('plus',13),'data-ev="1" title="提高功率"',false,'fine')}
      <output></output><small>参考</small></div>
      <button class="details" data-detail="${i}" aria-expanded="${selected===i}">灯位与朝向精调 ${icon('down',14)}</button>
      <div class="precision" hidden></div></article>`:
    '').join('')
  document.querySelectorAll<HTMLElement>('.card').forEach(el=>updateTemperature(el,s.lights[Number(el.dataset.index)]))
  inspect();updateValues();labelControls($('#cards'))
}
function updateValues(){
  updateMeter()
  const view=player.view()
  document.querySelectorAll<HTMLElement>('.card,#inspector[data-index]').forEach(el=>{
    const i=Number(el.dataset.index),l=s.lights[i],r=el.querySelector<HTMLInputElement>('.power input')!
    const led=s.category==='led'
    r.value=String(led?l.brightness:max(l)-l.evSteps);progress(r)
    el.querySelector('.power output')!.textContent=led?Math.round(l.brightness)+'%':power(l.evSteps)
    el.classList.toggle('focused',selected===i)
    el.querySelector('.badge')?.setAttribute('aria-pressed',String(selected===i))
    el.classList.toggle('muted',!lit(view,i))
  })
  $('#solo').classList.toggle('active',s.solo!==null)
  $('#all').classList.toggle('active',linked)
  const tip=$('#tip'),message=explanation(s,cameraPick(selected)?4:group)
  if(tip.textContent!==message){
    tip.textContent=message
    if(s.presetId)tip.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:400})
  }
}
const inspector=$('#inspector')
function coordinates(labels:string[],values:number[],key:'xyz'|'polar'|'angle'){
  return '<div class="row coords">'+labels.map((label,j)=>{
    const field=key==='angle'?['pitch','yaw'][j]:j
    const metres=key==='xyz'||j===2
    return `<label>${label}<input type="number" step="${metres?.01:.1}" data-${key}="${field}" value="${+values[j].toFixed(metres?3:1)}"></label>`
  }).join('')+'</div>'
}
const xyz=(p:Vec)=>coordinates(['X / m','Y / m','Z / m'],p,'xyz')
function precisePolar(pos:Vec){
  const {az,el,dist}=measure(pos,focus(s))
  return coordinates(['方位角 °','仰角 °','距离 m'],[az,el,dist],'polar')
}
function spatialControls(l:Light){
  const range=(label:string,key:string,min:number,max:number,value:number,metres=false)=>
    `<label class="row spatial">${label}${slider(min,max,metres?.001:.1,value,`aria-label="${label}" data-${key}`)}<output>${formatSpatial(value,metres)}</output></label>`
  if(motion==='translate')return `<p>${icon('move',14)} 拖动三轴移动灯位，自动对准主体</p>`+xyz(l.position)
  if(motion==='rotate')return range('俯仰','angle="pitch"',-85,85,l.pitch)+range('偏航','angle="yaw"',-180,180,l.yaw)+
    btn(icon('focus',14)+'对准主体','id="center"',false,'outline')
  const {az,el,dist}=measure(l.position,focus(s)),base=stageSize(s).dist
  return range('方位角','polar="0"',-180,180,az)+range('仰角','polar="1"',-20,85,el)+
    range('灯距','polar="2"',Math.min(dist,base*.2),Math.max(dist,base*2.5),dist,true)
}
function updateObjectAngles(){
  const p=selectedObject()
  if(!p)return
  inspector.querySelectorAll<HTMLInputElement>('[data-prop-angle]').forEach(input=>{
    const degrees=propRotation(p)[Number(input.dataset.propAngle)]/rad
    // The three-axis gizmo can roll past the normal slider range.
    if(Math.abs(degrees)>+input.max){
      const limit=Math.max(180,Math.ceil(Math.abs(degrees)))
      input.min=String(-limit);input.max=String(limit)
    }
    input.value=String(degrees);progress(input)
    input.nextElementSibling!.textContent=formatSpatial(degrees,false)
  })
}
function inspect(){
  const i=selected,d=stageSize(s)
  inspector.hidden=i<0||!s.helpers||(!s.pro&&s.swapped&&i<4)
  delete inspector.dataset.index
  document.querySelectorAll<HTMLElement>('.precision').forEach(panel=>{
    const open=s.pro&&Number(panel.parentElement!.dataset.index)===i
    panel.hidden=!open
    panel.previousElementSibling!.setAttribute('aria-expanded',String(open))
    if(!open){panel.replaceChildren();return}
    const l=s.lights[i]
    panel.innerHTML=(motion==='orbit'?precisePolar(l.position):motion==='translate'?xyz(l.position):
      coordinates(['俯仰 °','偏航 °'],[l.pitch,l.yaw],'angle'))+
      (count(s)>1?btn('停用此组','id="remove"'):'')
    labelControls(panel)
  })
  if(inspector.hidden){inspector.replaceChildren();return}
  const top=(name:string,extra='')=>`<div class="row inspectorHead"><strong>${name}</strong>${extra}${btn(icon('close',15),'data-pick="-1" title="取消选中"')}</div>`
  if(i>=blockStart){
    const block=selectedBlock()
    const current=blockColor(block).toUpperCase()
    const colors=blockPalette.includes(current)?blockPalette:[...blockPalette.slice(0,-1),current]
    const dots=colors.map(color=>btn('<i style="background:'+color+'"></i>',
      'data-mask="'+color+'" title="色块颜色 '+color+'" aria-pressed="'+(color===current)+'"'))
    const fields=['宽','高','深'].map((label,j)=>
      `<label>${label} / cm<input type="number" min="0.01" step="any" data-dimension="${j}"></label>`)
    inspector.innerHTML=`<div class="row inspectorHead"><input id="blockName" type="text" aria-label="白模名称">
      <button id="duplicate" title="复制 (Ctrl+D)">复制</button>
      <button id="removeObject">删除</button>${btn(icon('close',15),'data-pick="-1" title="取消选中"')}</div>
      <div class="seg">${options({translate:'移动 W',rotate:'旋转 E',scale:'缩放 R'},blockMode,'block-mode')}</div>
      <div class="row coords">${fields.join('')}</div>
      <div class="maskChoices" role="group" aria-label="色块颜色"><span>色块颜色</span>${dots.join('')}</div>`
    $<HTMLInputElement>('#blockName').value=block.name
    updateBlockFields()
  }else if(i>=6&&!cameraPick(i)){
    const gobo=goboKeys[i-6-goboStart]
    const angle=(name:string,axis:number,limit:number)=>
      `<label class="row spatial propAngle">${name}${slider(-limit,limit,.1,0,`data-prop-angle="${axis}" aria-label="${name}"`)}<output></output></label>`
    inspector.innerHTML=top(allObjectNames[i-6])+`
      <div class="seg">${options({translate:'移动 W',rotate:'旋转 E'},blockMode,'block-mode')}</div>
      ${gobo?`<label class="goboSlide">沿光线前后滑 <span>影边清晰 ↔ 朦胧</span>
        ${slider(axisMin,axisMax,.001,goboAxis(s,gobo),'id="goboAxis"')}</label>`:''}
      ${blockMode==='rotate'?angle('水平转向',1,180)+angle('光条倾斜',2,90):''}
      <div class="row objectActions">
      ${btn(icon('reset',14)+'重置位置与角度','id="resetObject"',false,'outline')}
      ${btn('移除物体','id="removeObject"')}</div>`
    updateObjectAngles()
  }else if(i===5){
    inspector.innerHTML=top('主体位置')+`<div class="row"><label>距墙</label>${slider(-1.02*d.scale,.85*d.scale,.001,s.subjectZ,'id="depth"')}<output>${(1.68*d.scale+s.subjectZ).toFixed(2)} m</output></div>`
  }else if(cameraPick(i)){
    const remove=s.pro&&i===secondPick?btn('删除','id="removeObject"'):''
    inspector.innerHTML=top(s.pro?'相机 '+(s.activeCamera+1):'相机',btn('对准主体','id="aim"',false,'outline')+remove)+
      '<div class="seg">'+options(lampModes,motion,'motion')+'</div>'
  }else{
    const l=s.lights[i]
    inspector.dataset.index=String(i)
    const modes=Object.entries(lampModes).map(([k,name])=>btn(name,`data-motion="${k}" aria-pressed="${motion===k}"`,motion===k)).join('')
    inspector.innerHTML=top('ABCD'[i]+' 组',powerSwitch(l)+(count(s)>1?btn('删除灯组','id="removeObject"'):''))+
      `<div class="seg">${modes}</div><div class="spatialControls">${spatialControls(l)}</div>
      <label class="row power">${s.category==='led'?'亮度':'功率'}${powerSlider(l)}<output></output></label>
      <div class="chips">${options(mods,l.modifier,'modifier','chip')}</div>`
  }
  labelControls(inspector)
}
function updateBlockFields(){
  const b=selectedBlock(),size=blockSize[b.shape],h=stageSize(s).height
  inspector.querySelectorAll<HTMLInputElement>('[data-dimension]').forEach((field,j)=>{
    field.value=String(+(b.scale[j]*size[j]*h*100).toFixed(3))
  })
}
function canSelect(i:number){
  if(!s.pro&&(i>=blockStart||i===secondPick&&s.activeCamera!==1||i===4&&s.activeCamera===1))return false
  if(i>=blockStart)return !!s.blocks[i-blockStart]
  if(i===secondPick)return !!s.secondCamera
  if(i>=6)return sceneObject(s,i-6).on
  return i<0||i>=4||s.lights[i].active
}
function select(i:number){
  if(!canSelect(i))return
  const tab=selectPanel(s,i)
  if(tab)showPanel(tab)
  if(selected!==i){
    motion=cameraPick(i)&&!takingCamera(s).autoAim?'rotate':'orbit'
    blockMode='translate'
  }
  if(tab==='camera'){
    framing();stage.resize();stage.refresh(true)
    $('#cameraPanel').scrollTop=0
  }
  selected=i
  if(i>=0&&i<4){
    group=i
    if(s.solo!==null&&!player.active()){s.solo=i;stage.refresh()}
  }
  if(i>=0&&!s.helpers){s.helpers=true;stage.refresh();header()}
  stage.select(i,motion,blockMode);inspect();updateValues()
  if(i<0)return
  if(phone.matches)showSheet(tab??'objects')
  else if(i<4)$(`.card[data-index="${i}"]`).scrollIntoView({behavior:'smooth',block:'nearest'})
}
function setMotion(mode:LampMode){
  if(cameraPick(selected)){
    const c=takingCamera(s)
    motion=mode;c.autoAim=mode!=='rotate'
    if(c.autoAim)c.target=focus(s)
    stage.select(selected,mode);stage.refresh();inspect();cameraValues();updateMeter();return
  }
  const l=s.lights[selected],autoAim=mode!=='rotate'
  motion=mode
  const changed=l.autoAim!==autoAim
  if(changed){
    if(autoAim)aim(s,l)
    else l.autoAim=false
  }
  stage.select(selected,mode)
  if(changed){free();stage.refresh()}
  else {inspect();updateValues()}
}
stage.onpick=i=>{
  if(s.swapped)return
  if(phone.matches&&i<0)showSheet()
  select(i)
}
stage.onedit=()=>{
  if($('#presets .current'))renderPresets()
  if(selected>=0&&selected<4)updatePanel(s.lights[selected])
  else if(selectedBlock())updateBlockFields()
  else if(selectedObject())updateObjectAngles()
  else if(cameraPick(selected))cameraValues()
  else if(selected===5)inspect()
  updateValues()
}
function sync(animated=false){header();cards();stage.refresh(animated)}
function free(){s.presetId=null;header();inspect();updateValues()}
function preset(id:string){
  const p=presets.find(p=>p.id===id)!
  presetGroup=presetTab(p)
  select(-1);showPanel('light');group=0;linked=false;apply(s,p)
  player.sync(true)
  if(phone.matches&&player.active())showSheet('demo')
  sync(true)
  $('#cards').scrollTop=0
  $('#presets .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function powerBy(i:number,delta:number){
  if(!delta)return
  s.lights.forEach((l,k)=>{
    if(!l.active||i!==k&&!linked)return
    if(s.category==='led')setBrightness(l,l.brightness+delta)
    else {l.evSteps=clamp(l.evSteps-delta,0,max(l));l.brightness=brightness(l.evSteps)}
  })
  group=i;updateValues();stage.refresh()
}
function swap(){
  if(player.theater())return
  s.swapped=!s.swapped;framing();inspect();updateValues();stage.resize()
  $('#world').animate([{opacity:.45},{opacity:1}],{duration:240})
}
const image=$('#image')
const inset=$('#inset')
let tap:PointerEvent|undefined
inset.onpointerdown=e=>{tap=e.isPrimary?e:undefined}
inset.onpointermove=e=>{
  if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5)tap=undefined
}
inset.onclick=()=>{if(tap){tap=undefined;swap()}}
const hint=$('#dragHint')
let drag:{x:number;y:number;id:number;i:number;offset?:[number,number];start:ReturnType<typeof measure>;moved:boolean}|undefined
image.onpointerdown=e=>{
  if(!s.swapped||player.theater()||!e.isPrimary||e.button!==0||drag)return
  const i=s.solo??(selected>=0&&selected<4?selected:group)
  image.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,i,offset:e.shiftKey?s.compositionOffset:undefined,
    start:measure(s.lights[i].position,focus(s)),moved:false}
}
image.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId||!image.hasPointerCapture(e.pointerId))return
  const {i,offset,start}=drag,dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!drag.moved&&Math.hypot(dx,dy)<3)return
  if(offset){
    s.compositionOffset=[clamp(offset[0]+dx/image.clientWidth,-.5,.5),clamp(offset[1]+dy/image.clientHeight,-.5,.5)]
  }else{
    if(!drag.moved){
      if(player.active())player.close()
      group=i
      if(!learned){
        learned=true
        try{localStorage.setItem('square.dragLight','1')}catch{ /* session only */ }
      }
      if(selected===i&&motion!=='orbit'){motion='orbit';stage.select(i,motion);inspect()}
      hint.classList.add('visible')
    }
    hint.textContent=dragLight(s,i,start,dx/image.clientWidth,dy/image.clientHeight)
    if(!drag.moved)renderPresets()
    if(selected===i)updatePanel(s.lights[i])
    updateMeter()
  }
  drag.moved=true
  stage.refresh()
}
image.onlostpointercapture=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(drag.moved){
    if(drag.offset)framing()
    else {hint.classList.remove('visible');updateValues()}
  }
  drag=undefined
}
document.addEventListener('click',e=>{
  const target=e.target as HTMLElement
  if(!target.closest('#json'))$('#menu').hidden=true
  if(!target.closest('#rotation')||target.closest('[data-posture]'))rotation.open=false
  if(!target.closest('#objects'))objects.open=false
  const head=target.closest<HTMLElement>('.lampHead')
  if(head&&!target.closest('button,select,label')){
    const i=Number(head.parentElement!.dataset.index)
    select(selected===i?-1:i);return
  }
  const b=target.closest('button')
  if(!b)return
  const a=b.dataset
  if(a.group){presetGroup=a.group;renderPresets();$('#presets').scrollLeft=0;return}
  if(a.sheet){
    const tab=a.sheet as Sheet
    if($('#app').dataset.drawer===tab){showSheet();return}
    if(tab==='presets')player.pause()
    if(tab==='light'||tab==='camera')showPanel(tab)
    if(tab==='camera')select(s.activeCamera?secondPick:4)
    else if((tab==='light'&&selected>=4)||(tab==='objects'&&(selected<4||cameraPick(selected))))select(-1)
    showSheet(tab)
    return
  }
  if(a.subject)changeSubject(a.subject as Studio['subjectMode'])
  if(a.posture){
    s.posture=posture(a.posture as ModelPose)
    s.rotation=0;header();stage.refresh(true)
  }
  if(a.framing)frameModel(a.framing as 'half'|'full')
  if(a.shape)insertBlock(a.shape as BlockShape)
  if(a.blockMode){blockMode=a.blockMode as BlockMode;select(selected)}
  if(a.mask){selectedBlock().blockColor=a.mask;inspect()}
  if(a.panel==='camera')select(s.activeCamera?secondPick:4)
  if(a.panel==='light'){if(cameraPick(selected))select(-1);showPanel('light')}
  if(a.prime){
    if(s.subjectMode==='model'){
      frameModel(+a.prime>=65?'half':'full',+a.prime)
    }else{takingCamera(s).focalLength=+a.prime;cameraValues();stage.refresh()}
  }
  if(a.camera)select(a.camera==='1'?secondPick:4)
  if(a.custom||a.forget||a.sharePreset){
    const name=b.parentElement!.firstElementChild!.textContent!
    if(a.sharePreset)sharePreset(name)
    else if(a.custom)void applySaved(name)
    else{
      try{saved.remove(name);renderPresets()}
      catch{toast('未能删除本地预设')}
    }
  }
  if(a.level){
    s.pro=a.level==='pro'
    if(!s.pro){s.solo=null;linked=false;select(-1)}
    sync()
  }
  if(a.category){setCategory(s,a.category as Category);sync()}
  if(a.turn){rotation.open=false;s.rotation=+a.turn;sync(true)}
  if(a.offset){s.compositionOffset=[+a.offset/6,0];framing();stage.refresh(true)}
  if(a.format){
    takingCamera(s).sensorFormat=a.format as 'FF'|'APS-C';cameraControls();stage.refresh();updateMeter()
  }
  if(a.adjust){
    select(s.activeCamera?secondPick:4)
    const input=$<HTMLInputElement>('[data-expose='+a.adjust+']')
    input.focus({preventScroll:true});input.scrollIntoView({block:'nearest'})
  }
  if(a.detail)select(selected===+a.detail?-1:+a.detail)
  if(a.wall){s.backdrop=a.wall as Wall;header();updateMeter();stage.refresh()}
  if(a.preset)preset(a.preset)
  if(a.pose){
    setPose(s,a.pose as Pose);motion='orbit'
    select(s.activeCamera?secondPick:4)
  }
  if(a.step){s.step=Number(a.step);header()}
  if(a.pick){
    if(b.closest('.goboRow')){objects.open=false;select(+a.pick)}
    else select(selected===+a.pick?-1:+a.pick)
  }
  if(a.motion)setMotion(a.motion as LampMode)
  if(b.id==='panelAddLight'||b.id==='addLight'){
    const i=addLight(s)
    if(i>=0){objects.open=false;sync(true);select(i)}
  }
  const card=b.closest<HTMLElement>('[data-index]')
  if(card){
    const i=Number(card.dataset.index),l=s.lights[i]
    if(a.mode!==undefined){l.on=!l.on;group=i;s.solo=null;s.presetId=null;sync()}
    if(a.ev)powerBy(i,+a.ev*(s.category==='led'?1:s.step))
    if(a.modifier||a.gel||b.classList.contains('returnWhite')){
      if(a.modifier)l.modifier=a.modifier as Light['modifier']
      else {l.gel=(a.gel??'none') as keyof typeof tint;l.gelHex=tint[l.gel]}
      group=i;s.presetId=null;sync()
    }
  }
  switch(b.id){
    case 'beams':s.beams=!s.beams;b.setAttribute('aria-pressed',String(s.beams));stage.refresh();break
    case 'replay':select(-1);stage.replay();break
    case 'newCamera':case 'addCamera':objects.open=false;addSecondCamera(s);updateObjects();select(secondPick);break
    case 'save-preset':savePresetDialog();break
    case 'duplicate':insertBlock();break
    case 'deleteCamera':removeSecondCamera(s);updateObjects();select(4);break
    case 'clearObjects':
      if(s.pro)clearObjects(s)
      else allObjectNames.forEach((_,i)=>toggleObject(s,i,false))
      editObjects();break
    case 'resetObject':resetObject(s,selected-6);inspect();stage.refresh();break
    case 'remove':case 'removeObject':removeSelected();break
    case 'center':setMotion('orbit');break
    case 'centerCamera':case 'aim':
      if(!cameraPick(selected))select(s.activeCamera?secondPick:4)
      setMotion('orbit');break
    case 'restore':custom=undefined;delete s.assets;stage.replaceSubject();sync();break
    case 'clean':s.helpers=!s.helpers;select(-1);header();stage.refresh();break
    case 'scale':
      s.trueScale=!s.trueScale;stage.resetView();sync()
      toast(s.trueScale?'已按真实距离显示灯位和相机':'已切换到紧凑示意，拍摄参数不变')
      break
    case 'reset':stage.resetView();select(-1);break
    case 'enlarge':swap();break
    case 'solo':s.solo=s.solo===null?(selected>=0&&selected<4?selected:group):null;linked=false;stage.refresh();updateValues();break
    case 'all':s.solo=null;linked=!linked;stage.refresh();updateValues();break
    case 'hss':s.hss=!s.hss;header();break
    case 'json':$('#menu').hidden=!$('#menu').hidden;break
    case 'load':$('#modelFile').click();break
    case 'import':$('#sceneFile').click();$('#menu').hidden=true;break
  }
})

document.addEventListener('keydown',e=>{
  if(landing.active()){
    if(!e.isComposing&&landing.key(e.key))e.preventDefault()
    return
  }
  if(player.theater()){
    if(e.key==='Escape')player.close()
    return
  }
  const target=e.target as HTMLElement
  if(target.id==='blockName'&&e.key==='Enter'&&!e.isComposing)target.blur()
  if(!e.isComposing&&!e.defaultPrevented&&!e.repeat&&!dialog.open&&!target.isContentEditable&&
    !target.closest('input:not([type=checkbox],[data-prop-angle],#goboAxis),textarea,select,[role="textbox"]')){
    if(selected>=0&&(e.key==='Delete'||e.key==='Backspace')){
      e.preventDefault();removeSelected();return
    }
    if(selectedBlock()||selectedObject()){
      const key=e.key.toLowerCase()
      if(selectedBlock()&&(e.ctrlKey||e.metaKey)&&key==='d'){
        e.preventDefault();insertBlock();return
      }
      const modes:Record<string,BlockMode>={w:'translate',e:'rotate',r:'scale'}
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&modes[key]&&(key!=='r'||selectedBlock())){
        e.preventDefault();blockMode=modes[key];select(selected);return
      }
    }
  }
  const slider=target.closest<HTMLElement>('.power input')
  if(s.category==='strobe'&&slider&&['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){
    e.preventDefault()
    const i=Number(slider.closest<HTMLElement>('[data-index]')!.dataset.index)
    powerBy(i,(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*s.step)
  }
  if(e.key==='Escape'&&!$('dialog').hasAttribute('open')){
    if(rotation.open)rotation.open=false
    else if(objects.open)objects.open=false
    else if(player.active())player.close()
    else if($('#app').dataset.drawer)showSheet()
    else if(!$('#menu').hidden)$('#menu').hidden=true
    else if(!s.swapped)swap()
    else {select(-1);$('#menu').hidden=true}
  }
})
function progress(input:HTMLInputElement){
  input.style.setProperty('--pc',((+input.value-Number(input.min))/(Number(input.max)-Number(input.min)))*100+'%')
}
function formatSpatial(value:number,metres:boolean){
  return metres?value.toFixed(2)+' m':+value.toFixed(1)+'°'
}
function updatePanel(l:Light,editing?:HTMLInputElement){
  const m=measure(l.position,focus(s))
  // Keep both views in sync without replacing the active slider or interrupting typing.
  document.querySelectorAll<HTMLInputElement>(':is(#inspector,.precision) :is([data-angle],[data-xyz],[data-polar])').forEach(field=>{
    if(field===editing&&field.type==='number')return
    const {angle,xyz,polar}=field.dataset
    const value=angle?l[angle as 'pitch'|'yaw']:xyz?l.position[+xyz]:[m.az,m.el,m.dist][Number(polar)]
    const metres=xyz!==undefined||polar==='2'
    field.value=String(+value.toFixed(metres?3:1))
    if(field.type==='range'){
      if(metres){
        field.min=String(Math.min(+field.min,value))
        field.max=String(Math.max(+field.max,value))
      }
      progress(field)
      field.nextElementSibling!.textContent=formatSpatial(value,metres)
    }
  })
}
function moveLamp(input:HTMLInputElement,l:Light){
  const {angle,xyz,polar}=input.dataset,value=input.valueAsNumber
  if(!Number.isFinite(value))return
  if(angle)direct(l,angle==='pitch'?value:l.pitch,angle==='yaw'?value:l.yaw)
  else if(xyz){
    const scale=stageSize(s).scale
    l.position[+xyz]=clamp(value,[-25,.05*scale,-1.65*scale][+xyz],25)
    aim(s,l)
  }else{
    const key=['az','el','dist'][Number(polar)]
    orbitLamp(s,l,{[key]:value})
  }
  updatePanel(l,input)
}
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement,a=input.dataset
  if(input.type==='range')progress(input)
  if(input.id==='goboAxis'){
    slideGobo(s,goboKeys[selected-6-goboStart],input.valueAsNumber)
    updateObjectAngles();stage.refresh();return
  }
  if(a.propAngle){
    const p=selectedObject()!
    p.rotation=propRotation(p)
    p.rotation[+a.propAngle]=input.valueAsNumber*rad
    updateObjectAngles();stage.refresh();return
  }
  if(input.id==='blockName'){
    if(input.value.trim())selectedBlock().name=input.value.trim()
    return
  }

  if(a.tune){
    const k=a.tune as Adjustment
    s.posture[k]=input.valueAsNumber
    input.nextElementSibling!.textContent=input.value+adjustments[k][3]
    stage.refresh();updateMeter();return
  }
  if(input.id==='turn'){
    s.rotation=+input.value
    turnLabel()
    $('#angles output').textContent=s.rotation+'°'
    document.querySelectorAll<HTMLElement>('[data-turn]').forEach(b=>b.classList.toggle('active',Number(b.dataset.turn)===s.rotation))
    stage.refresh();return
  }
  if(a.expose||a.orbit){
    if(a.orbit)orbitCamera(s,{[a.orbit]:+input.value})
    else takingCamera(s)[a.expose as Param]=+input.value
    cameraValues();stage.refresh();updateValues();return
  }
  const card=input.closest<HTMLElement>('[data-index]')
  if(card){
    const i=Number(card.dataset.index),l=s.lights[i]
    const raw=input.valueAsNumber
    if(input.closest('.power')){powerBy(i,s.category==='led'?raw-l.brightness:raw-max(l)+l.evSteps);return}
    if(a.temp!==undefined){
      if(!usesKelvin(l,s.category))return
      l.kelvin=raw;card.querySelector('.temp output')!.textContent=raw+'K'
    }else if(a.zoom!==undefined){
      l.flashZoom=l.zoomMm=raw;card.querySelector('.zoom output')!.textContent=raw+'mm'
    }else if(input.type==='color'){
      l.gel='custom';l.gelHex=input.value
      input.parentElement!.dataset.picked='true';input.parentElement!.style.setProperty('--gel',input.value)
      card.querySelector('.palette [aria-pressed=true]')?.setAttribute('aria-pressed','false')
      updateTemperature(card,l)
    }else if(a.angle||a.xyz||a.polar){
      moveLamp(input,l)
    }else return
    group=i
    if(s.presetId){s.presetId=null;header()}
    updateValues();stage.refresh()
  }
  if(input.id==='depth'){
    setDepth(s,+input.value);s.presetId=null;header();stage.refresh();updateValues()
    $('#inspector output').textContent=(1.68*stageSize(s).scale+s.subjectZ).toFixed(2)+' m'
  }
})
document.addEventListener('change',e=>{
  const input=e.target as HTMLInputElement,a=input.dataset
  if(input.id==='morePresets'&&input.value){preset(input.value);return}
  const card=input.closest<HTMLElement>('.card')
  if(input.id==='blockName'&&selectedBlock()){input.value=selectedBlock().name;return}
  if(a.dimension){
    const block=selectedBlock(),j=+a.dimension
    if(input.valueAsNumber>0)block.scale[j]=clamp(input.valueAsNumber/(blockSize[block.shape][j]*stageSize(s).height*100),.01,100)
    updateBlockFields();stage.refresh();return
  }
  if(input.id==='guide'){s.guide=input.value as Studio['guide'];framing();return}
  if(input.id==='ratio'){s.ratio=input.value as Studio['ratio'];framing();stage.resize();stage.refresh();return}
  if(a.prop!==undefined){
    toggleObject(s,+a.prop,input.checked);editObjects()
    if(input.checked){objects.open=false;select(6+Number(a.prop))}
    return
  }
  if(selected>=0&&selected<4&&(a.angle||a.xyz||a.polar)){
    updatePanel(s.lights[selected]);return
  }
  if(card&&input.tagName==='SELECT'){
    const l=s.lights[Number(card.dataset.index)]
    if(input.className==='model'){
      if(s.category==='led'){
        l.led=+input.value;configure(l,leds[l.led].profile);setBrightness(l,l.brightness)
      }else{
        configure(l,+input.value);l.flashModel=l.model;l.flashZoom=l.zoomMm;l.brightness=brightness(l.evSteps)
      }
    }
    if(input.className==='role')l.role=+input.value
    cards();stage.refresh()
  }
})
let wheel=0
$('#cards').addEventListener('wheel',e=>{
  const el=(e.target as HTMLElement).closest<HTMLElement>('.card')
  if(!el||!e.deltaY||(e.target as HTMLElement).closest('.precision,.zoom'))return
  if($('#cards').scrollHeight>$('#cards').clientHeight&&!(e.target as HTMLElement).closest('.power'))return
  e.preventDefault()
  wheel+=e.deltaY
  if(Math.abs(wheel)>10){powerBy(Number(el.dataset.index),-Math.sign(wheel)*(s.category==='led'?1:s.step));wheel=0}
},{passive:false})
$('#presets').addEventListener('wheel',e=>{if(!phone.matches&&e.deltaY){$('#presets').scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false})
mountLayout(()=>stage.resize())
sync()
$('#presets .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
const landing=mountLanding(stage,()=>{
  player.close()
  showSheet()
  stage.select(-1)
},scene=>{
  if(scene){
    if($('#app').classList.contains('sidebarClosed'))$('#sidebar').click()
    showPanel('light')
    void restoreScene(scene)
    $('#presets .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }else{
    stage.replaceSubject(custom)
    stage.select(selected,motion,blockMode)
  }
})
if(!landing.active())stage.replay(s.orbit)
showSharedPreset(sharedName)
if(invalidLink)toast('配方链接无效，已打开默认影棚')
window.addEventListener('hashchange',()=>{
  $('#sharedPreset').hidden=true
  if(!location.hash.startsWith('#r='))return
  landing.close()
  try{
    const {studio:next,presetName}=decodeShare(location.hash)
    dialog.close();selected=-1;linked=false;stage.select(-1)
    delete s.assets;delete s.orbit;Object.assign(s,next)
    presetGroup=presetTab()
    group=s.solo??s.lights.findIndex(l=>l.active)
    custom=undefined;player.sync(true);stage.replaceSubject();sync();stage.replay(s.orbit)
    showSharedPreset(presetName)
  }catch{toast('配方链接无效，已保留当前场景')}
})

import { card,json,png,qr,watermark } from './card'
import { command,legacy,readScene,sceneFile,uri } from './protocol'
async function restoreScene(next:Studio,resetView=true,animate=false){
  const model=next.assets?await parseAssets(next.assets):undefined
  if(model)fit(model)
  $('#sharedPreset').hidden=true
  selected=-1;linked=false;stage.select(-1)
  delete s.assets;delete s.orbit;Object.assign(s,next)
  presetGroup=presetTab()
  group=s.solo??s.lights.findIndex(l=>l.active)
  player.sync(true)
  if(phone.matches&&player.active())showSheet('demo')
  custom=model;stage.replaceSubject(custom,false)
  if(resetView)stage.resetView(next.orbit)
  sync(animate);notifyChange()
}
async function applySaved(name:string){
  try{
    await restoreScene(saved.load(name),true,true)
    toast('已套用「'+name+'」')
  }catch(e){toast(e instanceof Error?e.message:'无法读取预设')}
}
async function load(files:File[]){
  if(!files.length)return
  try{
    const scene=files.length===1&&/\.json$/i.test(files[0].name)
    const next=scene?readScene(await files[0].text()):structuredClone(s)
    if(!scene){setSubject(next,'bust');next.assets=await fileAssets(files)}
    await restoreScene(next,scene)
    toast(scene?'已还原完整场景':'模型已居中并适配柱头')
  }catch(e){toast(e instanceof Error?e.message:'导入失败，请检查文件')}
}
for(const id of ['#modelFile','#sceneFile']){
  const input=$<HTMLInputElement>(id)
  input.onchange=()=>{load(Array.from(input.files??[]));input.value=''}
}
window.addEventListener('dragover',e=>{e.preventDefault();landing.close();$('#drop').hidden=false})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop').hidden=true})
window.addEventListener('drop',e=>{e.preventDefault();$('#drop').hidden=true;load(Array.from(e.dataTransfer?.files??[]))})
$('#export').onclick=()=>{
  $('#menu').hidden=true;json(sceneFile({...s,orbit:stage.orbitData()}),'SquareStudio.scene.json')
}
$('#card').onclick=async()=>{
  const button=$<HTMLButtonElement>('#card')
  button.disabled=true
  try{
    await stage.ready()
    const shot=stage.capture(...dimensions()),snapshot=structuredClone({...player.view(),orbit:stage.orbitData()})
    if(player.active())snapshot.presetId=null
    // Match the card's QR mask to the photograph, without changing the working set.
    if(snapshot.solo!==null){
      snapshot.lights.forEach((l,i)=>l.on=lit(s,i))
      snapshot.solo=null
    }
    const out=await card(shot,snapshot)
    png(out,'SquareStudio-'+(s.presetId??'custom')+'.png')
    toast('已生成 1200 × 1600 布光卡')
  }catch{toast('布光卡生成失败，请重试')}
  finally{button.disabled=false}
}
const dialog=$<HTMLDialogElement>('dialog')
function modal(title:string,html:string,cls=''){
  dialog.className=cls
  dialog.innerHTML=`<div class="head"><h3>${title}</h3><button id="close" aria-label="关闭">${icon('close',19)}</button></div>${html}`
  $('#close').onclick=()=>dialog.close()
  labelControls(dialog)
  notifyChange()
  if(!dialog.open)dialog.showModal()
}
function sharePreset(name:string){
  try{
    const hash=encodeRecipe(saved.load(name),name)
    void copyText(location.href.split('#')[0]+hash,'已复制「'+name+'」的分享链接')
  }catch(e){toast(e instanceof Error?e.message:'分享失败')}
}
function savedNotice(name:string){
  presetGroup='5'
  renderPresets();$('#presets').scrollLeft=0
  toast(saved.persistent?'已保存「'+name+'」':'本地存储不可用，预设仅在本页有效',6000)
  const button=document.createElement('button')
  button.innerHTML=icon('link',15)+'分享'
  button.onclick=()=>sharePreset(name)
  $('#toast').append(button)
}
function showSharedPreset(name?:string){
  const banner=$('#sharedPreset')
  banner.hidden=!name
  if(!name)return
  const snapshot=structuredClone(s)
  $('#sharedPreset span').textContent='已加载分享预设「'+name+'」'
  $('#dismissPreset').onclick=()=>banner.hidden=true
  $('#keepPreset').onclick=()=>{
    try{
      savedNotice(saved.saveShared(name,snapshot))
      banner.hidden=true
    }catch{toast('存储空间不足或不可用，请导出完整 JSON')}
  }
}
function savePresetDialog(){
  const names=saved.names()
  const subject=s.subjectMode==='model'?modelPoses[s.posture.id].name:s.assets?'模型':'大卫'
  const base=subject+' · '+count(s)+' 灯布光 '
  let n=1
  while(names.includes(base+n))n++
  modal('存为预设',`<form id="presetForm"><input id="presetName" aria-label="预设名称" required maxlength="64" autocomplete="off">
    <div class="actions"><p>仅保存在本机，同名将覆盖</p><button id="confirmPreset" class="accent">保存</button></div></form>`)
  const input=$<HTMLInputElement>('#presetName')
  input.value=base+n;input.select()
  input.oninput=()=>$('#confirmPreset').textContent=names.includes(input.value.trim())?'覆盖预设':'保存'
  $('#presetForm').onsubmit=e=>{
    e.preventDefault()
    try{
      saved.save(input.value,{...s,orbit:stage.orbitData()})
      dialog.close()
      savedNotice(input.value.trim())
    }catch(error){
      $('#presetForm p').textContent=error instanceof DOMException?'存储空间不足或不可用，请导出完整 JSON':(error as Error).message
    }
  }
}
dialog.addEventListener('click',e=>{
  const r=dialog.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
})
document.addEventListener('click',e=>{
  if(!(e.target as HTMLElement).closest('#address'))return
  modal('无线设置',`<form><div class="row"><label>频道 CH　<input name="ch" type="number" min="1" max="32" required value="${s.ch}"></label>
  <label>识别码 ID　<input name="id" type="number" min="0" max="99" required value="${s.id}"></label></div>
  <p>CH 1–32　·　ID 0–99，0 代表关闭</p><button class="accent">保存</button></form>`)
  $('form').onsubmit=e=>{
    e.preventDefault();s.ch=+$<HTMLInputElement>('[name=ch]').value;s.id=+$<HTMLInputElement>('[name=id]').value
    header();dialog.close()
  }
})
$('#transfer').onclick=transfer
async function transfer(){
  const code=await qr(s)
  code.removeAttribute('style')
  const v=legacy(s)
  const changes=s.lights.map((l,i)=>v.live[i+1]===l.evSteps||!l.active?'':'ABCD'[i]+' → '+power(v.live[i+1])).filter(Boolean)
  modal('传到设备',`<section class="transfer"><div id="qr"><h4>iPhone · Square App</h4><p>扫码导入 SquareV1 预设</p></div>
  <div class="device"><h4>Mac · Square Light</h4><p>CH${n2(s.ch)} · ID${n2(s.id)}　${count(s)} 组灯具</p>
  <a class="accent" href="${uri(s,true)}">${icon('link')}打开 Square Light</a>
  <button id="v24" class="outline">${icon('save')}下载 setup.squarev24.json</button>
  <code>${command}</code>
  <button class="outline" id="copy">${icon('copy')}复制导入命令</button></div></section>
  <p class="notice">${s.category==='led'?'常亮灯亮度折算为闪光档位，色温、色片和构图仅保存在场景中。':''}仅写入预设，不会自动触发闪光灯。V24 导入会替换设备配置和预设槽，请先备份。当前布光存入第 1 槽，其余采用出厂值。${s.solo!==null?'临时 SOLO 不随设备预设导出。':''}${changes.length?'按 V24 支持的档位调整 '+changes.join('，')+'。':''}</p>`)
  $('#qr').append(code)
  $('#v24').onclick=()=>json(v,'setup.squarev24.json')
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(command);$('#copy').textContent='已复制'}
    catch{
      const range=document.createRange();range.selectNodeContents($('code'));window.getSelection()?.removeAllRanges();window.getSelection()?.addRange(range)
      $('#copy').textContent='已选中，请按 ⌘C 或 Ctrl+C'
    }
  }
}
const shots:HTMLCanvasElement[]=[]
function compare(){
  const two=shots.length===2
  const action=s.category==='led'?'定格':'试闪'
  modal(action+(two?'对比':'快照'),`<div class="compare">
    ${two?`<div class="split">${icon('arrows',19)}</div><span class="before">BEFORE</span><span class="after">AFTER</span><input type="range" aria-label="左右滑动对比" min="0" max="1000" value="500">`:''}
    </div><div class="actions">${two?'<button id="previous" class="outline">保存前一张</button>':'<p>调整灯光再拍一次，即可左右对比</p>'}
    <button id="latest" class="outline">${icon('save')}保存当前快照</button></div>`,'proof')
  const el=$('.compare')
  el.prepend(shots.at(-1)!)
  if(two){
    shots[0].className='left-photo';el.append(shots[0])
    const slider=$<HTMLInputElement>('.compare input')
    slider.oninput=()=>el.style.setProperty('--split',Number(slider.value)/10+'%')
    $('#previous').onclick=()=>png(shots[0],'SquareStudio-before.png')
  }
  $('#latest').onclick=()=>png(shots.at(-1)!,'SquareStudio-after.png')
}
$('#shots').onclick=compare
let audio:AudioContext|undefined
let audible=true
$('#sound').onclick=()=>{
  audible=!audible
  $('#sound').innerHTML=icon(audible?'sound':'mute')
  $('#sound').ariaLabel=$('#sound').title=audible?'关闭快门声':'打开快门声'
}
function shutter(){
  if(!audible||!window.AudioContext)return
  try{
    const ctx=audio??=new AudioContext()
    if(ctx.state==='suspended')void ctx.resume()
    const sound=ctx.createBuffer(1,Math.round(ctx.sampleRate*.075),ctx.sampleRate)
    const noise=sound.getChannelData(0)
    for(let j=0;j<noise.length;j++)noise[j]=(Math.random()*2-1)*Math.exp(-j/(ctx.sampleRate*.011))*.34
    for(const delay of [0,.065]){
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      source.buffer=sound;filter.type='bandpass';filter.frequency.value=delay?1050:2300
      source.connect(filter).connect(ctx.destination);source.start(ctx.currentTime+delay)
    }
  }catch{ /* Audio is optional on browsers with locked media playback. */ }
}
$('#flash').onclick=()=>snap(true)
async function snap(autoCompare=false){
  await stage.ready()
  shutter()
  const fx=$('#flashfx')
  fx.classList.remove('go');void fx.offsetWidth;fx.classList.add('go')
  const [w,h]=dimensions()
  if(shots.length&&shots[0].width/shots[0].height!==w/h)shots.length=0
  shots.push(watermark(stage.capture(w,h),s))
  if(shots.length>2)shots.shift()
  $('#shots').hidden=false
  if(shots.length===2&&autoCompare)setTimeout(compare,270)
  else toast('快照已保存，调整灯光后再次拍摄即可对比')
}

function dimensions():[number,number]{
  const ratio=ratios[s.ratio]
  return ratio>1?[1920,1920/ratio]:[1920*ratio,1920]
}
async function copyText(value:string,message:string){
  try{
    await navigator.clipboard.writeText(value)
    if(dialog.open)$('#copyStatus').textContent=message
    else toast(message)
  }catch{
    if(!dialog.open)modal('复制配方链接','<textarea readonly></textarea><p>浏览器未授权剪贴板，请手动复制选中的链接。</p>')
    const field=$<HTMLTextAreaElement>('dialog textarea')
    field.value=value;field.select()
    if($('#copyStatus'))$('#copyStatus').textContent='请手动复制选中的文字'
  }
}
$('#share').onclick=()=>{
  try{
    const hash=encodeRecipe({...s,orbit:stage.orbitData()})
    history.replaceState(null,'',hash)
    void copyText(location.href,'已复制配方链接，发给好友点开即可 1:1 复现现场')
  }catch(e){toast(e instanceof Error?e.message:'分享失败')}
}
$('#photo').onclick=async()=>{
  await stage.ready()
  png(stage.capture(...dimensions()),'lighting.png')
}
async function renderKit(mode:MaskMode='flat'){
  await stage.settled()
  const [w,h]=dimensions()
  const canvases=(['lighting','depth',mode==='lit'?'lit-mask':'mask'] as const).map(pass=>stage.capture(w,h,pass))
  return {w,h,canvases,prompts:templates(player.view(),mode)}
}
async function showKit(){
  player.pause()
  let mode:MaskMode='lit'
  const kit=await renderKit(mode)
  const {w,h,canvases}=kit
  const files=['lighting','depth','mask']
  const names=['光影图','深度图','色块图']
  modal('AI 垫图参考',`<div class="previews">
    ${files.map((file,i)=>`<div><button id="download-${file}" class="outline">${icon('save')}${names[i]} PNG</button></div>`).join('')}
    </div><div id="maskMode" class="seg" role="group" aria-label="色块图模式">${options({lit:'光影色块',flat:'纯平色块'},mode,'mask-mode')}</div>
    <div class="mask-legend"></div>
    <div class="actions"><p>${w} × ${h} px　·　${s.ratio}</p><button id="triptych">${icon('save')}下载三联图</button></div>
    <textarea readonly aria-label="重绘提示词"></textarea>
    <div class="actions"><span id="copyStatus" role="status"></span><button id="zh" class="outline">复制中文提示词</button><button id="en" class="accent">Copy English</button></div>`,'ai')
  canvases.forEach((canvas,i)=>{
    const button=$('#download-'+files[i])
    canvas.ariaLabel=names[i]
    button.before(canvas)
    button.onclick=()=>png(canvases[i],files[i]+'.png')
  })
  $('#triptych').onclick=()=>{
    const combined=document.createElement('canvas')
    combined.width=w*3;combined.height=h
    const ctx=combined.getContext('2d')!
    canvases.forEach((canvas,i)=>ctx.drawImage(canvas,i*w,0))
    png(combined,'lighting-depth-mask.png')
  }
  const field=$<HTMLTextAreaElement>('dialog textarea')
  let language=0
  function updateMask(){
    const legend=maskParts(player.view(),mode).legend.map(({color,zh})=>{
      const label=document.createElement('span'),dot=document.createElement('i')
      dot.style.background=color;label.title=color;label.append(dot,zh)
      return label
    })
    $('.mask-legend').replaceChildren(...legend)
    field.value=kit.prompts[language];$('#copyStatus').textContent=''
    dialog.querySelectorAll<HTMLElement>('[data-mask-mode]').forEach(button=>{
      const active=button.dataset.maskMode===mode
      button.classList.toggle('active',active)
      button.setAttribute('aria-pressed',String(active))
      if(active)canvases[2].ariaLabel=button.textContent
    })
  }
  updateMask()
  $('#maskMode').onclick=e=>{
    const next=(e.target as HTMLElement).closest('button')?.dataset.maskMode as MaskMode|undefined
    if(!next||next===mode)return
    try{
      const canvas=stage.capture(w,h,next==='lit'?'lit-mask':'mask')
      canvases[2].replaceWith(canvas);canvases[2]=canvas;mode=next
      kit.prompts=templates(player.view(),mode)
      updateMask()
    }catch{$('#copyStatus').textContent='色块图渲染失败，请重试'}
  }
  ;['#zh','#en'].forEach((id,i)=>$(id).onclick=()=>{
    language=i;field.value=kit.prompts[i];void copyText(field.value,'已复制')
  })
}
$('#ai').onclick=()=>showKit().catch(()=>toast('渲染失败，请检查 WebGL 支持'))

function notifyChange(){window.dispatchEvent(new Event('square-change'))}
function getShareUrl(){
  return location.href.split('#')[0]+encodeRecipe({...s,orbit:stage.orbitData()})
}
function currentModal(){
  if(!dialog.open)return null
  if(dialog.querySelector('#qr'))return 'transfer'
  if(dialog.classList.contains('ai'))return 'ai-ref'
  return dialog.classList.contains('proof')?'compare':'settings'
}
function getState(){
  let shareUrl:string|null=null
  try{shareUrl=getShareUrl()}catch{ /* Local assets require a scene file. */ }
  return {...summarize(s,player.view()),demo:player.status(),orbit:stage.orbitData(),shareUrl,modal:currentModal(),animating:stage.animating}
}
async function runCommand(payload:AgentCommand){
  const {command:c,state}=prepareCommand(s,payload)
  const changed=Object.keys(c).some(k=>!['instant','modal','snapCompare','replayIntro'].includes(k))
  if(changed){
    const changedMode=state.subjectMode!==s.subjectMode
    Object.assign(s,state)
    if(c.preset){presetGroup=presetTab();player.sync(true)}
    if(changedMode){
      custom=undefined;delete s.assets
      stage.replaceSubject(undefined,false);stage.resetView()
    }
    if(!s.pro||c.preset){linked=false}
    if(c.preset||!s.lights[group].active)group=s.lights.findIndex(l=>l.active)
    selected=-1;stage.select(-1)
    sync(!c.instant&&!changedMode)
    $('#presets .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  if(c.replayIntro)stage.replay()
  // Keep a visible QR or reference kit in sync when a later patch edits the scene.
  const requested=c.modal===undefined&&changed&&!c.snapCompare?currentModal():c.modal
  if(requested===null)dialog.close()
  if(c.snapCompare||c.modal==='compare'&&!shots.length){
    await stage.settled();await snap()
  }
  if(c.modal==='compare'||c.snapCompare&&c.modal===undefined&&shots.length===2)compare()
  else if(requested==='transfer')await transfer()
  else if(requested==='ai-ref')await showKit()
  notifyChange()
  return getState()
}
async function captureAiKit(mode:MaskMode='flat'){
  const {canvases,prompts:[promptZh,promptEn]}=await renderKit(mode)
  const [lightingDataUrl,depthDataUrl,maskDataUrl]=canvases.map(canvas=>canvas.toDataURL())
  return {lightingDataUrl,depthDataUrl,maskDataUrl,promptZh,promptEn}
}
const api={
  ...agentActions(landing.close,runCommand,captureAiKit),
  getState,getShareUrl,getSquareV1Uri:()=>uri(s),getRemoteImportJson:()=>legacy(s)
}
declare global {interface Window {squareStudio:typeof api}}
stage.onsettled=notifyChange
dialog.addEventListener('close',notifyChange)
window.squareStudio=api
void connectBridge(api)
