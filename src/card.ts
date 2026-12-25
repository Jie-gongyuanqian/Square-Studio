import QRCode from 'qrcode'
import { leds,clamp,dims,focus,getPreset,lit,measure,models,mods,power,gelName,optics,focalLabel,title,type Studio } from './state'
import { uri } from './protocol'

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
  const c=photo.getContext('2d')!,w=photo.width,h=photo.height,cam=s.camera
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
function diagram(c:Ctx,s:Studio){
  c.save();c.translate(0,928);c.beginPath();c.rect(0,0,600,672);c.clip()
  for(let x=0;x<=600;x+=48)line(c,x,0,x,672,'#232323')
  for(let y=0;y<672;y+=48)line(c,0,y,600,y,'#232323')
  c.lineWidth=2;c.strokeStyle='#777';c.fillStyle='#2a2a2a'
  c.beginPath();c.moveTo(62,94);c.quadraticCurveTo(300,-5,538,94);c.lineTo(531,110);c.quadraticCurveTo(300,13,69,110);c.closePath();c.fill();c.stroke()
  const o=focus(s),cx=300,cy=321
  const enabled=s.lights.map((l,i)=>({...l,i})).filter(l=>lit(s,l.i))
  const cam=s.camera
  const span=Math.max(dims[s.subjectSize].dist*.8,...enabled.map(l=>Math.hypot(l.position[0],l.position[2]-o[2])))
  const scale=178/span
  const lights=enabled.map(l=>{
    const [x,,z]=l.position,[tx,,tz]=l.target
    const a=Math.atan2(tz-z,tx-x)
    const u=cx+x*scale,v=cy+(z-o[2])*scale
    const color=l.gelHex,isSoft=l.modifier==='softbox'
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
  c.save();c.translate(cx,cy)
  if(s.subjectSize==='small'){
    rect(c,-30,-18,60,36,8,'#161616','#aaa');rect(c,-12,-12,24,24,12,'#252525','#aaa')
  }else{
    rect(c,-37,-8,74,16,8,'#191919','#aaa')
    c.beginPath();c.moveTo(-7,27);c.lineTo(0,39);c.lineTo(7,27);c.stroke()
    rect(c,-30,-30,60,60,30,'#181818','#aaa')
  }
  const subject=s.assets?'导入模型':{small:'静物',medium:'胸像',large:'全身'}[s.subjectSize]
  text(c,subject,0,67,19,'#aaa',400,'center')
  c.restore()
  const az=measure(cam.position,o).az*Math.PI/180,top=cam.pose==='top'
  const X=cx+Math.sin(az)*192,Y=top?551:cy+Math.cos(az)*222
  c.save();c.translate(X,Y);c.rotate(-az)
  rect(c,-18,-40,36,36,3,'#222','#aaa');rect(c,-20,-25,40,8,2,'#222','#aaa')
  rect(c,-35,-8,70,35,6,'#222','#aaa');rect(c,-16,2,30,15,2,'#191919','#aaa')
  rect(c,21,-3,8,8,4,'#777')
  c.restore()
  text(c,(top?'顶拍':'相机')+'  '+focalLabel(cam),X,Y+61,19,'#bcbcbc',400,'center')
  const taken=[[cx,cy-35,cx+48,cy+76],[X-52,Y-49,X+52,Y+68]]
  for(const light of lights){
    const {i,modifier,gel,position,u,v,color}=light
    const name='ABCD'[i]+' · '+mods[modifier]+(gel==='none'?'':' + '+gelName(light))
    const angle=Math.abs(Math.round(measure(position,o).az))+'°'
    const w=136,h=55
    const left=u<cx,above=v<cy
    const choices=[[0,above?-78:76],[left?-99:99,0],[0,above?82:-80],[-100,0],[100,0],[0,-123],[0,121]]
    let x=u,y=v
    for(const [dx,dy] of choices){
      x=clamp(u+dx,82,518);y=clamp(v+dy,38,632)
      if(!taken.some(([a,b,r,t])=>x+w/2>a&&x-w/2<r&&y+h/2>b&&y-h/2<t)&&
        !lights.some(l=>Math.abs(l.u-x)<86&&Math.abs(l.v-y)<53))break
    }
    taken.push([x-w/2,y-h/2,x+w/2,y+h/2])
    c.save();c.shadowColor='#000';c.shadowBlur=6
    text(c,name,x,y,19,color,500,'center',154);text(c,angle,x,y+25,18,color,400,'center')
    c.restore()
  }
  c.restore()
}
export async function card(photo:HTMLCanvasElement,s:Studio){
  const out=document.createElement('canvas');out.width=1200;out.height=1600
  const c=out.getContext('2d')!
  c.fillStyle='#141414';c.fillRect(0,0,1200,1600)
  const k=Math.min(1200/photo.width,928/photo.height)
  c.drawImage(watermark(photo,s),(1200-photo.width*k)/2,(928-photo.height*k)/2,photo.width*k,photo.height*k)
  diagram(c,s);line(c,0,928,1200,928,'#414141');line(c,600,928,600,1600,'#393939')
  let y=989
  s.lights.forEach((l,i)=>{
    if(!l.active)return
    const on=lit(s,i)
    rect(c,646,y-26,43,34,17,on?'#ff7a00':'#555')
    text(c,'ABCD'[i],668,y,22,'#151515',650,'center')
    const m=mods[l.modifier]+(l.gel==='none'?'':' + '+gelName(l))
    const model=models[l.model],pos=measure(l.position,focus(s))
    const led=s.category==='led'
    text(c,(led?leds[l.led].name:model.short)+'  ·  '+m,704,y,22,on?'#f4f4f4':'#888',500,'left',320)
    text(c,on?(led?Math.round(l.brightness)+'%':power(l.evSteps)):'OFF',1154,y,22,on?'#ffab64':'#888',500,'right',116)
    text(c,(led?leds[l.led].watts+'W    '+l.kelvin+'K':'GN '+model.gn+'    '+l.zoomMm+'mm')+'    方位 '+Math.round(pos.az)+'°    仰角 '+Math.round(pos.el)+'°    '+pos.dist.toFixed(2)+' m',704,y+30,18,'#aaa',400,'left',450)
    y+=80
  })
  let tip=getPreset(s)?.tip
  if(!tip){
    const first=s.lights.findIndex((_,i)=>lit(s,i))
    if(first<0)tip='灯组已关闭，仅保留影棚环境光'
    else{
      const m=measure(s.lights[first].position,focus(s))
      tip='ABCD'[first]+' 组方位 '+Math.round(m.az)+'°，仰角 '+Math.round(m.el)+'°，距主体 '+m.dist.toFixed(2)+' m'
    }
  }
  // Keep the notes clear of the QR quiet zone, including four-light cards.
  line(c,646,y-18,1154,y-18,'#373737')
  text(c,'拍摄参数',646,1492,18,'#999')
  text(c,s.camera.sensorFormat+'   '+s.camera.focalLength+'mm',646,1526,21,'#ddd',500)
  text(c,'f/'+s.camera.aperture+'   ISO '+s.camera.iso,646,1557,21,'#ddd',500)
  y+=18
  c.font='20px '+font
  let run=''
  for(const char of tip){
    if(c.measureText(run+char).width>(y>1280?235:510)){text(c,run,646,y,20,'#b5b5b5');run='';y+=33}
    run+=char
  }
  text(c,run,646,y,20,'#b5b5b5')
  text(c,'功率仅供参考，请按现场测光调整',646,y+36,16,'#888',400,'left',235)
  const code=await qr(s,4),sz=code.width,x=1154-sz,top=1528-sz
  rect(c,x-3,top-3,sz+6,sz+6,12,'#fff')
  c.drawImage(code,x,top)
  text(c,'Square App 扫码导入预设',x+sz/2,1566,17,'#aaa',400,'center')
  return out
}
