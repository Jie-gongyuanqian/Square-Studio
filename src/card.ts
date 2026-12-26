import QRCode from 'qrcode'
import { activeGobos,goboKeys,goboNames,goboTips,takingCamera,boardKeys,boardNames,boardPosition,lightMeter,rad,leds,stageSize,focus,getPreset,lit,measure,models,mods,power,gelName,optics,focalLabel,title,usesKelvin,type Studio } from './state'
import { goboStart,objectPose } from './props'
import { bodyYaw,modelPoses } from './poses'
import { uri } from './protocol'
import { encodeRecipe } from './share'

type Ctx=CanvasRenderingContext2D
const font='"Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif'
export function download(blob:Blob,name:string){
  const a=document.createElement('a')
  a.download=name;a.href=URL.createObjectURL(blob);a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function json(value:unknown,name:string){
  download(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),name)
}
export function png(canvas:HTMLCanvasElement,name:string) {
  canvas.toBlob(blob=>{if(blob)download(blob,name)},'image/png')
}
export async function qr(s:Studio,scale=9){
  const result=document.createElement('canvas')
  await QRCode.toCanvas(result,uri(s),{errorCorrectionLevel:'H',margin:4,scale,color:{dark:'#111111',light:'#ffffff'}})
  return result
}
export function cardUrl(s:Studio,href=location.href){
  return href.split('#')[0]+encodeRecipe(s)
}
async function recipeQr(s:Studio){
  const link=cardUrl(s)
  // Draw whole modules, including a four-module quiet zone, at native card resolution.
  const options={errorCorrectionLevel:'L',margin:4} as const
  const modules=QRCode.create(link,options).modules.size+8
  const scale=Math.floor(330/modules)
  if(scale<2)throw Error('配方过长')
  const canvas=document.createElement('canvas')
  await QRCode.toCanvas(canvas,link,{...options,scale,color:{dark:'#111111',light:'#ffffff'}})
  return canvas
}
function text(c:Ctx,label:string,x:number,y:number,size:number,color='#eee',weight=400,align:CanvasTextAlign='left',max=1200){
  c.fillStyle=color;c.textAlign=align;c.font=weight+' '+size+'px '+font;c.fillText(label,x,y,max)
}
function rect(c:Ctx,x:number,y:number,w:number,h:number,r:number,color:string,stroke?:string) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()
  if(stroke){c.strokeStyle=stroke;c.stroke()}
}
function line(c:Ctx,x:number,y:number,tx:number,ty:number,color='#363636',width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(tx,ty);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
export function watermark(photo:HTMLCanvasElement,s:Studio){
  const c=photo.getContext('2d')!,w=photo.width,h=photo.height,cam=takingCamera(s)
  const fade=c.createLinearGradient(0,h-139,0,h)
  fade.addColorStop(0,'#00000000');fade.addColorStop(1,'#000000cf')
  c.fillStyle=fade;c.fillRect(0,h-139,w,139)
  c.save()
  c.shadowColor='#0009';c.shadowBlur=6;c.letterSpacing='4px'
  text(c,'SQUARE STUDIO',w-43,61,18,'#ffffffc9',500,'right')
  c.letterSpacing='0px'
  const name=title(s)+(s.solo===null?'':'  /  SOLO '+'ABCD'[s.solo])
  text(c,name,42,h-43,25,'white',500)
  const dx=c.measureText(name).width
  text(c,'·   '+focalLabel(cam)+'    f/'+cam.aperture+'    ISO '+cam.iso,60+dx,h-43,23,'#d5d5d5')
  c.restore()
  return photo
}
const accent='#ffad64'
function diagram(c:Ctx,s:Studio){
  c.save();c.translate(0,928);c.beginPath();c.rect(0,0,600,672);c.clip()
  const portrait=s.subjectMode==='model'
  const o=focus(s),cx=300,cy=340
  text(c,portrait?'站位 · 机位 · 光位':'俯视布光图',42,50,23,'#eee',550)
  text(c,portrait?'俯视  /  正前方 0° ↓':'正前方  0° ↓',558,49,17,'#aaa',400,'right')
  c.lineWidth=1
  for(const r of [65,124,178,238]){
    c.beginPath();c.arc(cx,cy,r,0,2*Math.PI);c.strokeStyle='#343537';c.stroke()
  }
  line(c,42,cy,558,cy,'#343537');line(c,cx,80,cx,600,'#343537')
  const enabled=s.lights.map((l,i)=>({...l,i})).filter(l=>lit(s,l.i))
  const cam=takingCamera(s)
  const boards=boardKeys.filter(k=>s.boards[k].on).map(key=>({key,position:boardPosition(s,key)}))
  const panels=activeGobos(s).map(key=>{
    const {pos,rotation}=objectPose(s,goboStart+goboKeys.indexOf(key))
    const normal=pos.clone().set(0,0,1).applyQuaternion(rotation)
    return {key,position:pos.toArray(),angle:Math.atan2(normal.z,normal.x)}
  })
  const span=Math.max(stageSize(s).dist*.8,...[...enabled,...boards,...panels].map(l=>Math.hypot(l.position[0],l.position[2]-o[2])))
  const scale=178/span
  const lights=enabled.map(l=>{
    const [x,,z]=l.position,[tx,,tz]=l.target
    const a=Math.atan2(tz-z,tx-x)
    const u=cx+x*scale,v=cy+(z-o[2])*scale
    const color=l.gelHex,isSoft=l.modifier==='softbox'
    const bearing=Math.atan2(v-cy,u-cx)
    c.beginPath();c.arc(cx,cy,Math.hypot(u-cx,v-cy),bearing-.35,bearing+.35)
    c.lineWidth=2;c.strokeStyle=color+'90';c.stroke()
    const r=l.modifier==='grid'?43:isSoft?93:Math.min(146,152*optics(l,s.category).angle),front=isSoft?34:12
    c.save();c.translate(u,v);c.rotate(a)
    const len=Math.min(240,Math.max(95,Math.hypot(tx-x,tz-z)*scale+20))
    const grad=c.createLinearGradient(0,0,len,0)
    grad.addColorStop(0,color+'80');grad.addColorStop(.55,color+'24');grad.addColorStop(1,color+'00')
    c.fillStyle=grad;c.beginPath();c.moveTo(0,-front);c.lineTo(len,-r);c.lineTo(len,r);c.lineTo(0,front);c.closePath();c.fill()
    c.restore()
    return {...l,a,u,v,color,isSoft}
  })
  c.lineWidth=2
  for(const {u,v,a,color,isSoft} of lights){
    c.save();c.translate(u,v);c.rotate(a)
    rect(c,-43,-12,35,24,4,'#242424','#999')
    if(isSoft){
      c.beginPath();c.moveTo(-15,-12);c.lineTo(5,-43);c.lineTo(5,43);c.lineTo(-15,12);c.closePath();c.fill();c.stroke()
      rect(c,5,-43,10,86,2,color,'#999')
    }else{
      rect(c,-17,-17,20,34,3,'#2c2c2c','#999');rect(c,3,-15,6,30,1,color)
    }
    c.restore()
  }
  c.save();c.translate(cx,cy);c.rotate(-(s.rotation+(portrait?bodyYaw(s.posture):0))*rad)

  rect(c,-37,-8,74,16,8,'#191919','#aaa')
  rect(c,-30,-30,60,60,30,'#181818','#aaa')
  line(c,0,18,0,47,accent,3);line(c,-7,39,0,48,accent,3);line(c,7,39,0,48,accent,3)
  c.restore()
  text(c,portrait?'模特':'主体',cx,cy+74,18,'#ccc',400,'center')
  const az=measure(cam.position,o).az*rad,top=cam.pose==='top'
  const X=cx+Math.sin(az)*238,Y=cy+Math.cos(az)*238
  c.save();c.translate(X,Y);c.rotate(-az)
  rect(c,-18,-40,36,36,3,'#222','#aaa');rect(c,-20,-25,40,8,2,'#222','#aaa')
  rect(c,-35,-8,70,35,6,'#222','#aaa');rect(c,-16,2,30,15,2,'#191919','#aaa')
  rect(c,21,-3,8,8,4,'#777')
  c.restore()
  const angle=measure(cam.position,cam.target).el
  const label=portrait?[(angle<-4?'蹲低':angle>4?'俯拍':'平拍')+' '+cam.position[1].toFixed(2)+'m',cam.focalLength+'mm'].join(' · '):
    (top?'顶拍':'相机')+(s.secondCamera?' '+(s.activeCamera+1):'')
  const labelX=Math.max(112,Math.min(488,X))
  text(c,label,labelX,Y+61,19,'#bcbcbc',400,'center')
  const taken=[[cx-54,cy-58,cx+54,cy+80],[X-43,Y-45,X+43,Y+68]]
  if(portrait)taken.push([labelX-103,Y+38,labelX+103,Y+70])
  const labels:{u:number;v:number;name:string;color:string;letter?:string}[]=[]
  for(const {key,position:[px,,pz]} of boards){
    const u=cx+px*scale,v=cy+(pz-o[2])*scale,color=key==='reflector'?'#fff':'#080808'
    c.save();c.translate(u,v);c.rotate(Math.atan2(cy-v,cx-u))
    rect(c,-6,-32,12,64,3,color,'#bcbcbc')
    line(c,8,0,27,0,accent,2);line(c,21,-5,27,0,accent,2);line(c,21,5,27,0,accent,2)
    c.restore()
    taken.push([u-32,v-32,u+32,v+32])
    labels.push({u,v,name:boardNames[key],color})
  }
  for(const {key,position:[px,,pz],angle} of panels){
    const u=cx+px*scale,v=cy+(pz-o[2])*scale
    c.save();c.translate(u,v);c.rotate(angle)
    for(const y of [-25,4])rect(c,-4,y,8,21,2,'#27282b',accent)
    c.restore()
    taken.push([u-25,v-25,u+25,v+25])
    labels.push({u,v,name:goboNames[key],color:accent})
  }
  for(const {u,v,color,i,modifier} of lights){
    taken.push([u-39,v-39,u+39,v+39])
    labels.push({u,v,color,letter:'ABCD'[i],name:mods[modifier]})
  }
  // Find a free label box near each anchor, including stacked and overhead lights.
  for(const {u,v,name,color,letter} of labels){
    let x=0,y=0,best=Infinity
    for(let j=92;j<=638;j+=12)for(let i=82;i<=518;i+=12){
      const cost=(i-u)**2+(j-v)**2
      if(cost>=best||taken.some(([l,t,r,b])=>i+65>l&&i-65<r&&j+24>t&&j-24<b))continue
      x=i;y=j;best=cost
    }
    taken.push([x-65,y-24,x+65,y+24])
    line(c,u,v,x,y,'#aaa')
    rect(c,x-61,y-20,122,40,20,'#222326','#494a4d')
    if(letter){
      rect(c,x-57,y-16,32,32,16,accent)
      text(c,letter,x-41,y+7,20,'#171717',700,'center')
    }
    rect(c,x+(letter?-19:-50),y-5,10,10,5,color,'#888')
    text(c,name,x+(letter?-2:-31),y+7,18,'#eee',500,'left',letter?56:83)
  }
  c.restore()
}
function cardBase(photo:HTMLCanvasElement){
  const out=document.createElement('canvas');out.width=1200;out.height=1600
  const c=out.getContext('2d')!
  c.fillStyle='#151618';c.fillRect(0,0,1200,1600)
  // Preserve the entire frame, using a subdued extension for portrait margins.
  const fit=Math.min(1200/photo.width,800/photo.height),cover=Math.max(1200/photo.width,800/photo.height)
  c.save();c.beginPath();c.rect(0,0,1200,800);c.clip()
  c.filter='blur(42px) brightness(48%)'
  c.drawImage(photo,600-photo.width*cover/2,400-photo.height*cover/2,photo.width*cover,photo.height*cover)
  c.restore()
  c.drawImage(photo,600-photo.width*fit/2,400-photo.height*fit/2,photo.width*fit,photo.height*fit)
  line(c,0,928,1200,928,'#414141');line(c,600,928,600,1600,'#393939')
  return {out,c}
}
export async function card(photo:HTMLCanvasElement,s:Studio){
  const {out,c}=cardBase(photo)
  const cam=takingCamera(s),meter=lightMeter(s)
  text(c,title(s),42,856,38,'#fff',650,'left',720)
  const subject=s.subjectMode==='model'?modelPoses[s.posture.id].name:s.assets?'导入模型':'大卫胸像'
  text(c,[subject,s.ratio,focalLabel(cam),'f/'+cam.aperture,'ISO '+cam.iso].join('   ·   '),44,898,22,'#bfc1c5')
  rect(c,792,835,366,58,29,'#382a20','#795032')
  text(c,'光比  '+meter.label,975,873,26,accent,550,'center',332)
  diagram(c,s)
  const led=s.category==='led'
  text(c,led?'常亮灯参数':'闪光灯参数',640,978,23,'#eee',550)
  text(c,'SQUARE STUDIO',1158,978,17,'#aaa',500,'right')
  let y=1020
  s.lights.forEach((l,i)=>{
    if(!lit(s,i))return
    rect(c,640,y-24,36,36,18,accent)
    text(c,'ABCD'[i],658,y+2,22,'#151515',650,'center')
    const pos=measure(l.position,focus(s))
    const output=led?leds[l.led].watts+' W'+(usesKelvin(l,s.category)?'  ·  '+l.kelvin+' K':''):'GN '+models[l.model].gn+'  ·  '+l.zoomMm+' mm'
    const gel=l.gel==='none'?'':'  ·  '+gelName(l)
    text(c,mods[l.modifier]+'  ·  '+output+gel,692,y,21,'#eee',500,'left',345)
    text(c,led?Math.round(l.brightness)+'%':power(l.evSteps),1158,y,22,accent,550,'right',112)
    text(c,'方位 '+Math.round(pos.az)+'°     仰角 '+Math.round(pos.el)+'°     灯距 '+pos.dist.toFixed(2)+' m',692,y+30,19,'#bcbec1')
    y+=54
  })
  const code=await recipeQr(s).catch(()=>null)
  const x=1158-(code?.width??250)
  if(code){
    c.drawImage(code,x,1552-code.width)
    text(c,'扫码在网页复现同款布光',x+code.width/2,1582,18,'#eee',500,'center',code.width)
  }else{
    text(c,s.assets?'含本地模型':'配方过长，无法生成网页码',1158,1496,18,'#ccc',400,'right')
    text(c,'请用完整 JSON 复现布光',1158,1532,19,'#eee',500,'right')
  }
  const tip=!s.lights.some((_,i)=>lit(s,i))?'灯组已关闭，仅保留影棚环境光。':
    !meter.lights.length?'没有正面光源，观察轮廓和背景的明暗变化。':
    getPreset(s)?.tip??('主光为 '+'ABCD'[meter.lights[0].i]+' 组。'+(s.boards.reflector.on?'白反光板越靠近主体，暗部越亮。':'移动灯位，观察明暗交界的变化。'))
  const panels=activeGobos(s)
  y=panels.length?y+18:1300
  text(c,'布光要点',640,y,21,accent,550)
  // Use the full row above the QR code, then wrap in the narrower left column.
  const width=()=>y<1542-(code?.width??100)?518:x-665
  const dense=panels.length>=3
  // Reserve a name and up to two hint lines per panel, plus the scene tip.
  const step=Math.min(panels.length?26:30,Math.floor((1550-y-4)/(4+3*panels.length)))
  const size=Math.min(dense?15:19,step-1)
  function paragraph(value:string){
    c.font=size+'px '+font
    let run=''
    for(const char of value){
      if(c.measureText(run+char).width>width()){text(c,run,640,y,size,'#cbcbcb');run='';y+=step}
      run+=char
    }
    text(c,run,640,y,size,'#cbcbcb')
    y+=step
  }
  y+=panels.length?step+4:40
  paragraph(tip)
  for(const k of panels){
    if(!dense)y+=7
    text(c,goboNames[k],640,y,size,accent,550)
    y+=step
    paragraph(goboTips[k])
  }
  text(c,'光比为估算值，请按现场测光调整',640,1574,16,'#999',400,'left',x-665)
  return out
}
