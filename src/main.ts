import './style.css'
import { prepareCommand,summarize,type AgentCommand } from './agent'
import { connectBridge } from './bridge'
import { labelControls } from './controls'
import { maskColors } from './mask'
import { $,shell,icon,opt } from './ui'
import { Stage } from './stage'
import { decodeRecipe,encodeRecipe } from './share'
import { templates } from './prompts'
import { ratios,leds,guides,propNames,setCategory,setBrightness,brightness,type Category,type Studio,aim,apply,configure,direct,focalLabel,readAngles,tint,clamp,count,dims,explanation,focus,gels,initial,lit,measure,models,mods,polar,poses,power,presets,roles,setDepth,setPose,sizes,walls,type Light,type Size,type Wall,type Pose,type Vec } from './state'
import { fileAssets,parseAssets,fit } from './subjects'
import type { Object3D } from 'three'
$('#app').innerHTML=shell
let s=initial(),invalidLink=false
if(location.hash.startsWith('#r=')){
  try{s=decodeRecipe(location.hash)}catch{invalidLink=true}
}
const stage=new Stage(s,$('#world'),$('#image'),$('#labels'))
let selected=-1,group=s.solo??s.lights.findIndex(l=>l.active),linked=false,custom:Object3D|undefined
let timer=0
function toast(text:string){
  const el=$('#toast');el.textContent=text;el.hidden=false
  clearTimeout(timer);timer=window.setTimeout(()=>el.hidden=true,2700)
}
const btn=(label:string,attr:string,active=false,cls='')=>`<button ${attr} class="${cls} ${active?'active':''}">${label}</button>`
const options=(set:Record<string,string>,val:string,key:string,cls='')=>Object.entries(set).map(([k,label])=>btn(label,`data-${key}="${k}"`,k===val,cls)).join('')
const n2=(n:number)=>String(n).padStart(2,'0')
function header(){
  document.body.classList.toggle('novice',!s.pro)
  $('#level').innerHTML=options({novice:'新手模式',pro:'专业模式'},s.pro?'pro':'novice','level')
  $('#category').innerHTML=options({led:'常亮灯 (LED)',strobe:'闪光灯 (Strobe)'},s.category,'category')
  $('#cards').style.setProperty('--power-label',s.category==='led'?'"亮度"':'"功率"')
  $('#flash').innerHTML=icon(s.category==='led'?'camera':'flash',17)+(s.category==='led'?'定格对比':'试闪对比')
  $('#angles').innerHTML=[0,30,45,75].map((a,i)=>btn(['正对','微侧','半侧','侧颜'][i]+a+'°','data-turn="'+a+'"',a===s.rotation)).join('')+
    (s.pro?slider(-90,90,1,s.rotation,'id="turn" aria-label="主体朝向"')+'<output>'+s.rotation+'°</output>':'')
  $('#propList').innerHTML=propNames.map((name,i)=>'<label><input type="checkbox" data-prop="'+i+'" '+(s.props[i].on?'checked':'')+'>'+name+'</label>').join('')
  $('#objects').classList.toggle('enabled',s.props.some(p=>p.on))
  framing()

  $('#sizes').innerHTML=options(sizes,s.subjectSize,'size')
  $('#walls').innerHTML=Object.entries(walls).map(([k,col],i)=>`<button class="${s.backdrop===k?'chosen':''}" data-wall="${k}" title="${['白','灰','黑'][i]}色无影墙" style="background:${col}"></button>`).join('')
  $('#count').innerHTML=[1,2,3,4].map(n=>btn(String(n),`title="${n} 盏灯" data-count="${n}"`,count(s)===n)).join('')
  $('#presets').innerHTML=(s.presetId?'':'<span>自由布光</span>')+presets.filter(p=>p.product===(s.subjectSize==='small')&&p.lamps.length===count(s)).map(p=>btn(p.name,`data-preset="${p.id}"`,false,p.id===s.presetId?'current':'')).join('')
  $('#scale').classList.toggle('active',s.trueScale)
  $('#scale').title=s.trueScale?'切换到紧凑灯位示意':'按实际距离显示灯位和相机'
  $('#clean').classList.toggle('active',!s.helpers)
  $('#poses').innerHTML=btn(icon('camera',16),'data-pick="4" title="调整相机位置"')+Object.entries(poses).map(([k,label])=>btn(label,`data-pose="${k}"`,false,k===s.camera.pose?'picked':'')).join('')+(custom?btn('恢复素模','id="restore"'):'')
  $('#address').textContent='CH'+n2(s.ch)+' · ID'+n2(s.id)
  $('#steps').innerHTML=`<span>步进</span><div class="seg">${[10,3,1].map(n=>btn((n/10).toFixed(1),`data-step="${n}"`,s.step===n)).join('')}</div>EV ${btn('HSS','id="hss"',s.hss,'outline')}`
  cameraControls()
  for(const root of ['header','.toolbar','#sceneTools','.console','footer'])labelControls($(root))
  stage.resize()
}
function framing(){
  const stageEl=$('#stage')
  stageEl.classList.toggle('swapped',s.swapped)
  stageEl.style.setProperty('--ratio',String(ratios[s.ratio]))
  const main=s.swapped?$('#image'):$('#orbit'),small=s.swapped?$('#orbit'):$('#image')
  if(main.parentElement!==$('#hero')){$('#hero').append(main);$('#inset').append(small)}
  $('#enlarge span').textContent=s.swapped?'STUDIO VIEW':'CAMERA VIEW'
  $('#image').dataset.guide=s.guide
  const choices=Object.keys(ratios)
  $('#composition').innerHTML=`<div class="row"><select id="guide" aria-label="构图参考线">${opt(Object.keys(guides),s.guide,['无参考线',...Object.values(guides).slice(1)])}</select>
  <select id="ratio" aria-label="画幅比例">${opt(choices,s.ratio)}</select></div>
  <div id="positions">${[-1,0,1].map((v,i)=>btn(['左三分','居中','右三分'][i],'data-offset="'+v+'"',s.compositionOffset[0]===v/6&&!s.compositionOffset[1])).join('')}</div>`
  labelControls($('#composition'))
}
const params={
  focalLength:['焦距',24,135,1],aperture:['光圈',1.4,16,.1],iso:['感光度',100,1600,10]
} as const
type Param=keyof typeof params
let adjustment:Param|null=null
function slider(min:number,max:number,step:number,value:number,attrs:string){
  return `<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${attrs} style="--pc:${100*(value-min)/(max-min)}%">`
}
function cameraControls(){
  const c=s.camera
  $('#sensor').innerHTML=options({'FF':'FF 全画幅','APS-C':'APS-C 半画幅'},c.sensorFormat,'format')
  $('#exposure').innerHTML=(Object.keys(params) as Param[]).map(key=>
    btn('',`data-adjust="${key}" title="调整${params[key][0]}"`,key===adjustment)).join('')
  const bar=$('#adjust')
  bar.hidden=!adjustment
  if(adjustment){
    const [label,min,max,step]=params[adjustment]
    bar.innerHTML=slider(min,max,step,c[adjustment],`aria-label="${label}" data-expose="${adjustment}"`)
  }
  cameraValues()
}
function cameraValues(){
  const c=s.camera
  const focal=$('[data-adjust=focalLength]')
  const label=focalLabel(c)
  focal.textContent=label
  if(c.sensorFormat==='APS-C'){
    const equivalent=document.createElement('small')
    equivalent.textContent=label.slice(label.indexOf('('))
    focal.replaceChildren(c.focalLength+'mm',equivalent)
  }
  labelControls($('#pip'))
  $('[data-adjust=aperture]').textContent='f/'+c.aperture
  $('[data-adjust=iso]').textContent='ISO '+c.iso
}
function flashControls(l:Light){
  const m=models[l.model]
  const color=Object.entries(tint).map(([id,hex])=>
    `<button data-gel="${id}" title="${gels[id as keyof typeof tint]}" aria-label="${gels[id as keyof typeof tint]}" aria-pressed="${l.gel===id}" style="background:${hex}"></button>`).join('')
  const fixed=m.minZoom===m.maxZoom
  const zoom=fixed?'':slider(m.minZoom,m.maxZoom,1,l.zoomMm,'aria-label="灯头焦段" data-zoom')
  const temperature=s.category==='led'?`<div class="row temp"><span>色温</span>${slider(2700,6500,50,l.kelvin,'data-temp aria-label="色温"')}<output>${l.kelvin}K</output></div>`:''
  return temperature+`<div class="palette">${color}<label class="rainbow" title="自定义色片" data-picked="${l.gel==='custom'}" style="--gel:${l.gelHex}"><input type="color" aria-label="自定义色片" value="${l.gelHex}"></label></div>
    ${s.category==='strobe'?`<div class="row zoom"><span>灯头焦段</span>${zoom}<output>${fixed?'固定 ':''}${l.zoomMm}mm</output>${l.modifier==='softbox'?'<small>柔光箱漫射</small>':''}</div>`:''}`
}
const max=(l:Light)=>s.category==='led'?100:models[l.model].max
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
      <div class="row">
      <button class="badge" data-pick="${i}" title="移动 ${'ABCD'[i]} 组灯位">${'ABCD'[i]}</button>
      <button class="mode ${l.on?'':'off'}" data-mode title="开关此组">${l.on?'ON':'OFF'}</button>
      ${modelSelect(l)}
      <select class="role" title="灯光角色">${opt([0,1,3,2,4],l.role,[roles[0],roles[1],roles[3],roles[2],roles[4]])}</select></div>
      <div class="chips">${options(mods,l.modifier,'modifier','chip')}</div>${flashControls(l)}
      <div class="row power">
      ${btn(icon('minus',13),'data-ev="-1" title="降低功率"',false,'fine')}
      <input type="range" min="0" max="${max(l)}" step="1" value="${s.category==='led'?l.brightness:max(l)-l.evSteps}" aria-label="${'ABCD'[i]} 组功率">
      ${btn(icon('plus',13),'data-ev="1" title="提高功率"',false,'fine')}
      <output></output><small>参考</small></div>
      <button class="details" data-detail="${i}" aria-expanded="${selected===i}">灯位与朝向精调 ${icon('down',14)}</button>
      <div class="precision" hidden></div></article>`:
    `<button class="slot" data-enable="${i}"><span><b>${'ABCD'[i]}</b>未启用</span>${icon('plus',16)}</button>`).join('')
  inspect();updateValues();labelControls($('#cards'))
}
function updateValues(){
  document.querySelectorAll<HTMLElement>('.card').forEach(el=>{
    const i=Number(el.dataset.index),l=s.lights[i],r=el.querySelector<HTMLInputElement>('.power input')!
    const led=s.category==='led'
    r.value=String(led?l.brightness:max(l)-l.evSteps);progress(r)
    el.querySelector('.power output')!.textContent=led?Math.round(l.brightness)+'%':power(l.evSteps)
    el.classList.toggle('focused',selected===i)
    el.classList.toggle('muted',!lit(s,i))
  })
  $('#solo').classList.toggle('active',s.solo!==null)
  $('#all').classList.toggle('active',linked)
  const tip=$('#tip'),message=explanation(s,selected===4?4:group)
  if(tip.textContent!==message){
    tip.textContent=message
    if(s.presetId)tip.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:400})
  }
}
function inspect(){
  const i=selected
  const inspector=$('#inspector')
  inspector.hidden=!s.pro||i<4||i>5||!s.helpers
  document.querySelectorAll<HTMLElement>('.precision').forEach(panel=>{
    const open=s.pro&&Number(panel.parentElement!.dataset.index)===i
    panel.hidden=!open
    panel.previousElementSibling!.setAttribute('aria-expanded',String(open))
    if(!open)panel.replaceChildren()
  })
  if(inspector.hidden)inspector.replaceChildren()
  if(!s.pro||i<0||i>5||!s.helpers)return
  const el=i<4?$('[data-index="'+i+'"] .precision'):inspector
  const q=i===4?s.camera:s.lights[i],d=dims[s.subjectSize]
  const top=`<div class="row"><strong>${i===5?'主体位置':i===4?'相机':'ABCD'[i]+' 组灯位'}</strong>${i===5?'':btn(q.autoAim?'自动对准  /  移动':'自由旋转','id="aim" title="切换位置 / 旋转"',q.autoAim,'outline')}${btn(icon('close',14),'data-pick="-1"')}</div>`
  if(i===5){
    el.innerHTML=top+`<div class="row"><label>距墙</label><input type="range" id="depth" min="${-1.02*d.scale}" max="${.85*d.scale}" step=".001" value="${s.subjectZ}" style="--pc:${(s.subjectZ/d.scale+1.02)/1.87*100}%"><output>${(1.68*d.scale+s.subjectZ).toFixed(2)} m</output></div>`
  }else{
    const {az,el:e,dist}=measure(q.position,focus(s,i===4))
    const row=(labels:string[],values:number[],key:string)=>'<div class="row">'+labels.map((a,j)=>`<label>${a}<br><input type="number" step="${key==='xyz'||j===2?.01:1}" data-${key}="${j}" value="${Number(values[j].toFixed(key==='xyz'||j===2?3:1))}"></label>`).join('')+'</div>'
    const angle=(key:'pitch'|'yaw',limit:number,label:string)=>{
      const val=Number(s.lights[i][key].toFixed(1))
      return `<div class="row angle"><label>${label}</label>${slider(-limit,limit,.1,val,'aria-label="'+label+'" data-angle="'+key+'"')}
        <input data-angle="${key}" type="number" aria-label="${label}数值" step=".1" min="${-limit}" max="${limit}" value="${val}">°</div>`
    }
    const heading=i<4?`<div class="row">${btn(q.autoAim?'自动瞄准 · 移动':'手动朝向 · 旋转','id="aim" title="切换位置 / 旋转"',false,'outline')}${btn(icon('focus',14)+'对准主体','id="center"',q.autoAim,'outline')}</div>`:top
    el.innerHTML=heading+row(['X / m','Y / m','Z / m'],q.position,'xyz')+row(['方位角 °','仰角 °','距离 m'],[az,e,dist],'polar')+
      (i<4?angle('pitch',85,'X 俯仰')+angle('yaw',180,'Y 偏航'):'')+
      (i<4&&count(s)>1?btn('停用此组','id="remove"'):'')
  }
  labelControls(el)
}
function select(i:number){
  if(i>=0&&i<4&&!s.lights[i].active)return
  selected=i
  if(i>=0&&i<4){
    group=i
    if(s.solo!==null){s.solo=i;stage.refresh()}
  }
  if(i>=0&&!s.helpers){s.helpers=true;stage.refresh();header()}
  stage.select(i);inspect();updateValues()
  if(i>=0&&i<4)$('[data-index="'+i+'"]')?.scrollIntoView({block:'nearest'})
}
stage.onpick=select
stage.onedit=()=>{if(!$('#presets span'))header();inspect();updateValues()}
function sync(animated=false){header();cards();stage.refresh(animated)}
function free(){s.presetId=null;header();inspect();updateValues()}
function preset(id:string){
  const p=presets.find(p=>p.id===id)!
  select(-1);group=0;linked=false;apply(s,p)
  sync(true)
  $('#presets .current')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function changeSize(size:Size){
  if(size===s.subjectSize)return
  const n=count(s)
  const choices=presets.filter(p=>p.product===(size==='small')&&p.lamps.length===n)
  const p=choices.find(p=>p.id===s.presetId)??choices[0]
  const keepComposition=s.subjectSize!=='small'&&size!=='small'
  const framing=keepComposition?{props:s.props,guide:s.guide,compositionOffset:s.compositionOffset,rotation:s.rotation}:null
  s.subjectSize=size;apply(s,p)
  if(framing)Object.assign(s,framing)
  group=0;linked=false;selected=-1;stage.select(-1)
  stage.replaceSubject(custom);stage.resetView();sync()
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
  s.swapped=!s.swapped;framing();stage.resize()
  $('#world').animate([{opacity:.45},{opacity:1}],{duration:240})
}
const image=$('#image')
let drag:{x:number;y:number;offset:[number,number]}|undefined
image.onpointerdown=e=>{
  image.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,offset:s.compositionOffset}
}
image.onpointermove=e=>{
  if(!drag||!image.hasPointerCapture(e.pointerId))return
  const [x,y]=drag.offset
  s.compositionOffset=[clamp(x+(e.clientX-drag.x)/image.clientWidth,-.5,.5),clamp(y+(e.clientY-drag.y)/image.clientHeight,-.5,.5)]
  stage.refresh()
}
image.onlostpointercapture=()=>{drag=undefined;framing()}
document.addEventListener('click',e=>{
  const target=e.target as HTMLElement
  if(!target.closest('#json'))$('#menu').hidden=true
  if(!target.closest('#objects'))$<HTMLDetailsElement>('#objects').open=false
  const b=target.closest('button')
  if(!b)return
  const a=b.dataset
  if(a.level){
    s.pro=a.level==='pro'
    if(!s.pro){s.solo=null;linked=false;adjustment=null;select(-1)}
    sync()
  }
  if(a.category){setCategory(s,a.category as Category);sync()}
  if(a.turn){s.rotation=+a.turn;sync(true)}
  if(a.offset){s.compositionOffset=[+a.offset/6,0];framing();stage.refresh(true)}
  if(a.format){
    s.camera.sensorFormat=a.format as 'FF'|'APS-C';cameraControls();stage.refresh()
  }
  if(a.adjust){
    adjustment=adjustment===a.adjust?null:a.adjust as Param
    cameraControls();stage.resize()
  }
  if(a.detail)select(selected===+a.detail?-1:+a.detail)
  if(a.size)changeSize(a.size as Size)
  if(a.wall){s.backdrop=a.wall as Wall;header();stage.refresh()}
  if(a.count)preset(presets.find(p=>p.product===(s.subjectSize==='small')&&p.lamps.length===Number(a.count))!.id)
  if(a.preset)preset(a.preset)
  if(a.pose){setPose(s,a.pose as Pose);select(-1);header();stage.refresh(true)}
  if(a.step){s.step=Number(a.step);header()}
  if(a.pick)select(+a.pick)
  if(a.enable){
    const i=+a.enable,l=s.lights[i]
    l.active=l.on=true;l.role=i===0?1:i===1?3:2
    if(s.lights.some((m,j)=>j!==i&&m.active&&measure(m.position,l.position).dist<.01)) l.position=polar(focus(s),[0,35,-135,135][i],24,dims[s.subjectSize].dist)
    aim(s,l);s.presetId=null;s.solo=null;sync(true);select(i)
  }
  const card=b.closest<HTMLElement>('.card')
  if(card){
    const i=Number(card.dataset.index),l=s.lights[i]
    if(a.mode!==undefined){l.on=!l.on;group=i;s.solo=null;free();cards();stage.refresh()}
    if(a.ev)powerBy(i,+a.ev*(s.category==='led'?1:s.step))
    if(a.modifier||a.gel){
      if(a.modifier)l.modifier=a.modifier as Light['modifier']
      if(a.gel){l.gel=a.gel as keyof typeof tint;l.gelHex=tint[l.gel]}
      group=i;free();cards();stage.refresh()
    }
  }
  switch(b.id){
    case 'replay':select(-1);stage.replay();break
    case 'center':aim(s,s.lights[selected]);free();stage.refresh();break
    case 'aim':{
      const q=selected===4?s.camera:s.lights[selected];q.autoAim=!q.autoAim
      if(q.autoAim){if(selected===4)q.target=focus(s,true);else aim(s,s.lights[selected])}
      free();stage.refresh();break
    }
    case 'remove':{
      const l=s.lights[selected];l.active=l.on=false;l.role=0
      s.solo=null;group=s.lights.findIndex(l=>l.active);s.presetId=null;select(-1);sync(true);break
    }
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
  const slider=(e.target as HTMLElement).closest<HTMLElement>('.power input')
  if(s.category==='strobe'&&slider&&['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){
    e.preventDefault()
    const i=Number(slider.closest<HTMLElement>('.card')!.dataset.index)
    powerBy(i,(['ArrowUp','ArrowRight'].includes(e.key)?1:-1)*s.step)
  }
  if(e.key==='Escape'&&!$('dialog').hasAttribute('open')){
    if(s.swapped)swap()
    else {select(-1);$('#menu').hidden=true}
  }
})
function progress(input:HTMLInputElement){
  input.style.setProperty('--pc',((+input.value-Number(input.min))/(Number(input.max)-Number(input.min)))*100+'%')
}
function updatePanel(input:HTMLInputElement,l:Light){
  // Keep the focused input alive while typing, including intermediate signs and decimal points.
  const panel=input.closest<HTMLElement>('.precision')!
  const m=measure(l.position,focus(s))
  panel.querySelectorAll<HTMLInputElement>('input').forEach(field=>{
    if(field===input&&field.type==='number')return
    const {angle,xyz,polar}=field.dataset
    const value=angle?l[angle as 'pitch'|'yaw']:xyz?l.position[+xyz]:[m.az,m.el,m.dist][Number(polar)]
    field.value=String(+value.toFixed(angle?1:3))
    if(field.type==='range')progress(field)
  })
  $('#aim').textContent=l.autoAim?'自动瞄准 · 移动':'手动朝向 · 旋转'
  $('#center').classList.toggle('active',l.autoAim)
}
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement,a=input.dataset
  if(input.type==='range')progress(input)
  if(input.id==='turn'){
    s.rotation=+input.value
    $('#angles output').textContent=s.rotation+'°'
    document.querySelectorAll<HTMLElement>('[data-turn]').forEach(b=>b.classList.toggle('active',Number(b.dataset.turn)===s.rotation))
    stage.refresh();return
  }
  if(a.expose){
    s.camera[a.expose as Param]=+input.value;cameraValues();stage.refresh();return
  }
  const card=input.closest<HTMLElement>('.card')
  if(card){
    const i=Number(card.dataset.index),l=s.lights[i]
    const raw=input.valueAsNumber
    if(input.closest('.power')){powerBy(i,s.category==='led'?raw-l.brightness:raw-max(l)+l.evSteps);return}
    if(a.temp!==undefined){
      l.kelvin=raw;card.querySelector('.temp output')!.textContent=raw+'K'
    }else if(a.zoom!==undefined){
      l.flashZoom=l.zoomMm=raw;card.querySelector('.zoom output')!.textContent=raw+'mm'
    }else if(input.type==='color'){
      l.gel='custom';l.gelHex=input.value
      input.parentElement!.dataset.picked='true';input.parentElement!.style.setProperty('--gel',input.value)
      card.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false')
    }else if(a.angle||a.xyz){
      if(!Number.isFinite(raw))return
      if(a.angle)direct(l,a.angle==='pitch'?raw:l.pitch,a.angle==='yaw'?raw:l.yaw)
      else move(input)
      updatePanel(input,l)
    }else return
    group=i
    if(s.presetId){s.presetId=null;header()}
    updateValues();stage.refresh()
  }
  if(input.id==='depth'){
    setDepth(s,+input.value);s.presetId=null;header();stage.refresh();updateValues()
    $('#inspector output').textContent=(1.68*dims[s.subjectSize].scale+s.subjectZ).toFixed(2)+' m'
  }
})
document.addEventListener('change',e=>{
  const input=e.target as HTMLInputElement,a=input.dataset
  const card=input.closest<HTMLElement>('.card')
  if(input.id==='guide'){s.guide=input.value as Studio['guide'];framing();return}
  if(input.id==='ratio'){s.ratio=input.value as Studio['ratio'];framing();stage.resize();stage.refresh();return}
  if(a.prop!==undefined){
    s.props[+a.prop].on=input.checked
    select(-1);sync(true);return
  }
  if(a.angle){
    const key=a.angle as 'pitch'|'yaw'
    input.value=String(+s.lights[selected][key].toFixed(1))
    return
  }
  if(card&&(a.xyz||a.polar)){
    const l=s.lights[selected]
    move(input)
    if(s.presetId){s.presetId=null;header()}
    updatePanel(input,l)
    if(a.xyz)input.value=String(+l.position[+a.xyz].toFixed(3))
    else{
      const m=measure(l.position,focus(s))
      input.value=String(+[m.az,m.el,m.dist][Number(a.polar)].toFixed(3))
    }
    updateValues();stage.refresh();return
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
  if(a.xyz||a.polar){move(input);free();stage.refresh()}
})
function move(input:HTMLInputElement){
    const a=input.dataset
    const q=selected===4?s.camera:s.lights[selected],o=focus(s,selected===4)
    const p=q.position.slice() as Vec
    const val=input.valueAsNumber
    if(!Number.isFinite(val))return
    if(a.xyz)p[+a.xyz]=clamp(val,-25,25)
    else{
      const {az,el,dist}=measure(p,o),v=[az,el,dist];v[Number(a.polar)]=val
      Object.assign(p,polar(o,v[0],clamp(v[1],-89.98,89.98),clamp(v[2],.05,25)))
    }
    p[1]=Math.max(.02,p[1]);p[2]=Math.max(-1.65*dims[s.subjectSize].scale,p[2])
    if(q.autoAim)q.target=o
    else q.target=q.target.map((v,j)=>v+p[j]-q.position[j]) as Vec
    q.position=p;if(selected===4)s.camera.pose=null
    else if(q.autoAim)readAngles(s.lights[selected])
}
let wheel=0
$('#cards').addEventListener('wheel',e=>{
  const el=(e.target as HTMLElement).closest<HTMLElement>('.card')
  if(!el||!e.deltaY||(e.target as HTMLElement).closest('.precision,.zoom'))return
  if($('#cards').scrollHeight>$('#cards').clientHeight&&!(e.target as HTMLElement).closest('.power'))return
  e.preventDefault()
  wheel+=e.deltaY
  if(Math.abs(wheel)>10){powerBy(Number(el.dataset.index),-Math.sign(wheel)*(s.category==='led'?1:s.step));wheel=0}
},{passive:false})
$('#presets').addEventListener('wheel',e=>{if(e.deltaY){$('#presets').scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false})
sync()
stage.replay(s.orbit)
if(invalidLink)toast('配方链接无效，已打开默认影棚')
window.addEventListener('hashchange',()=>{
  if(!location.hash.startsWith('#r='))return
  try{
    const next=decodeRecipe(location.hash)
    dialog.close();selected=-1;linked=false;stage.select(-1)
    delete s.assets;delete s.orbit;Object.assign(s,next)
    group=s.solo??s.lights.findIndex(l=>l.active)
    custom=undefined;stage.replaceSubject();sync();stage.replay(s.orbit)
  }catch{toast('配方链接无效，已保留当前场景')}
})

import { card,json,png,qr,watermark } from './card'
import { command,legacy,readScene,sceneFile,uri } from './protocol'
async function load(files:File[]){
  if(!files.length)return
  try{
    const scene=files.length===1&&/\.json$/i.test(files[0].name)
    const next=scene?readScene(await files[0].text()):{...s,assets:await fileAssets(files)}
    const model=next.assets?await parseAssets(next.assets):undefined
    if(model){
      fit(model,next.subjectSize)
    }
    selected=-1;linked=false;stage.select(-1)
    delete s.assets;delete s.orbit;Object.assign(s,next)
    group=s.solo??s.lights.findIndex(l=>l.active)
    custom=model;stage.replaceSubject(custom)
    if(scene)stage.resetView(next.orbit)
    sync();notifyChange();toast(scene?'已还原完整场景':'模型已居中并适配展台')
  }catch(e){toast(e instanceof Error?e.message:'导入失败，请检查文件')}
}
for(const id of ['#modelFile','#sceneFile']){
  const input=$<HTMLInputElement>(id)
  input.onchange=()=>{load(Array.from(input.files??[]));input.value=''}
}
window.addEventListener('dragover',e=>{e.preventDefault();$('#drop').hidden=false})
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
    const shot=stage.capture(...dimensions()),snapshot=structuredClone(s)
    // Match the card's QR mask to the photograph, without changing the working set.
    if(s.solo!==null)snapshot.lights.forEach((l,i)=>l.on=lit(s,i))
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
async function renderKit(){
  await stage.settled()
  const [w,h]=dimensions()
  const canvases=(['lighting','depth','mask'] as const).map(pass=>stage.capture(w,h,pass))
  return {w,h,canvases,prompts:templates(s)}
}
async function showKit(){
  const {w,h,canvases,prompts}=await renderKit()
  const files=['lighting','depth','mask']
  const names=['光影图','深度图','色块图']
  const legend=['主体','主展台 / 底座','前景遮挡','后景拱门 / 阶梯','墙面 / 地面']
  modal('AI 垫图参考',`<div class="previews">
    ${files.map((file,i)=>`<div><button id="download-${file}" class="outline">${icon('save')}${names[i]} PNG</button></div>`).join('')}
    </div><div class="mask-legend">${Object.values(maskColors).map((color,i)=>`<span title="${color}"><i style="background:${color}"></i>${legend[i]}</span>`).join('')}</div>
    <div class="actions"><p>${w} × ${h} px　·　${s.ratio}</p><button id="triptych">${icon('save')}下载三联图</button></div>
    <textarea readonly aria-label="重绘提示词"></textarea>
    <div class="actions"><span id="copyStatus" role="status"></span><button id="zh" class="outline">复制中文提示词</button><button id="en" class="accent">Copy English</button></div>`,'ai')
  canvases.forEach((canvas,i)=>{
    const button=$('#download-'+files[i])
    canvas.ariaLabel=names[i]
    button.before(canvas)
    button.onclick=()=>png(canvas,files[i]+'.png')
  })
  $('#triptych').onclick=()=>{
    const combined=document.createElement('canvas')
    combined.width=w*3;combined.height=h
    const ctx=combined.getContext('2d')!
    canvases.forEach((canvas,i)=>ctx.drawImage(canvas,i*w,0))
    png(combined,'lighting-depth-mask.png')
  }
  const field=$<HTMLTextAreaElement>('dialog textarea')
  field.value=prompts[0]
  ;['#zh','#en'].forEach((id,i)=>$(id).onclick=()=>{
    field.value=prompts[i];void copyText(field.value,'已复制')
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
  return {...summarize(s),orbit:stage.orbitData(),shareUrl,modal:currentModal(),animating:stage.animating}
}
async function runCommand(payload:AgentCommand){
  const {command:c,state}=prepareCommand(s,payload)
  const resized=state.subjectSize!==s.subjectSize
  const changed=Object.keys(c).some(k=>!['instant','modal','snapCompare','replayIntro'].includes(k))
  if(changed){
    Object.assign(s,state)
    if(!s.pro||c.preset){linked=false;adjustment=null}
    if(c.preset||!s.lights[group].active)group=s.lights.findIndex(l=>l.active)
    selected=-1;stage.select(-1)
    if(resized){stage.replaceSubject(custom,false);stage.resetView()}
    sync(!c.instant)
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
const api={
  getState,command:runCommand,applyPreset:(preset:string,options?:{instant?:boolean})=>runCommand({preset,...options}),
  getShareUrl,getSquareV1Uri:()=>uri(s),getRemoteImportJson:()=>legacy(s),
  async captureAiKit(){
    const {canvases,prompts:[promptZh,promptEn]}=await renderKit()
    const [lightingDataUrl,depthDataUrl,maskDataUrl]=canvases.map(canvas=>canvas.toDataURL())
    return {lightingDataUrl,depthDataUrl,maskDataUrl,promptZh,promptEn}
  }
}
declare global {interface Window {squareStudio:typeof api}}
stage.onsettled=notifyChange
dialog.addEventListener('close',notifyChange)
window.squareStudio=api
void connectBridge(api)
