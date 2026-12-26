import { stageSize,sensorHeight,focus,guides,measure,poses,ratios,takingCamera,type Studio } from './state'
import { btn,icon,opt,options,slider } from './ui'

export const params={
  focalLength:['焦距',24,135,1],aperture:['光圈',1.4,16,.1],iso:['ISO',100,1600,10]
} as const
export type Param=keyof typeof params
export const cameraButtons=(s:Studio)=>options(s.secondCamera?{'0':'机位 1','1':'机位 2'}:{'0':'机位 1'},String(s.activeCamera),'camera')

export function cameraHint(s:Studio){
  const c=takingCamera(s),mm=c.focalLength*24/sensorHeight(c)
  const view=measure(c.position,c.target).el
  const angle=view>60?'顶拍':view>4?'俯拍':view<-4?'蹲低仰拍':'平拍'
  const lens=mm<=40?'广角显腿长':mm<=60?'人眼自然':mm<=100?'虚化拍半身':'长焦拍特写'
  return {angle,lens,label:(c.sensorFormat==='APS-C'?'等效 ':'')+Math.round(mm)+'mm '+lens+' · '+angle}
}
export function cameraPanel(s:Studio){
  const c=takingCamera(s),m=measure(c.position,focus(s))
  const field=(label:string,attr:string,min:number,max:number,step:number,value:number)=>
    `<label class="lensRow">${label}${slider(min,max,step,value,`aria-label="${label}" ${attr}`)}<output></output></label>`
  const lens=(key:Param)=>{
    const [label,min,max,step]=params[key]
    return field(label,`data-expose="${key}"`,min,max,step,c[key])
  }
  return `<section>
    ${s.pro?`<div class="row"><div class="seg">${cameraButtons(s)}</div>
      ${s.secondCamera?btn('删除副机位','id="deleteCamera"'):btn('+ 添加副机位','id="newCamera"',false,'outline')}</div>`:''}
    ${s.subjectMode==='model'?'<div class="seg">'+options({full:'全身 · 35mm',half:'半身 · 85mm'},c.framing??'full','framing')+'</div>':''}
    <div class="seg" id="poses">${options(poses,c.pose??'','pose')}</div>
  </section>
  <section id="composition">
    <h2>画幅与构图</h2>
    <div class="row"><label>画幅<select id="ratio">${opt(Object.keys(ratios),s.ratio)}</select></label>
    <label>参考线<select id="guide">${opt(Object.keys(guides),s.guide,Object.values(guides))}</select></label></div>
    <div class="seg" id="positions">${[-1,0,1].map((v,i)=>btn(['左三分','居中','右三分'][i],'data-offset="'+v+'"',s.compositionOffset[0]===v/6&&!s.compositionOffset[1])).join('')}</div>
  </section>
  <section>
    <h2>镜头与曝光</h2>${s.pro?'':'<p id="cameraHint">'+cameraHint(s).label+'</p>'}${lens('focalLength')}
    <div class="chips">${[35,50,85,105].map(v=>btn(v+'mm','data-prime="'+v+'"',c.focalLength===v,'chip')).join('')}</div>
    ${lens('aperture')}${lens('iso')}
    <div id="sensor" class="seg">${options({'FF':'FF 全画幅','APS-C':'APS-C 半画幅'},c.sensorFormat,'format')}</div>
  </section>
  <section>
    <div class="row"><h2>机位微调</h2>${btn(icon('focus',14)+'对准主体','id="centerCamera"',false,'outline')}</div>
    ${field('方位角','data-orbit="az"',-180,180,.1,m.az)}
    ${field('仰角','data-orbit="el"',-90,90,.1,m.el)}
    ${field('距离','data-orbit="dist"',.05,Math.max(m.dist,stageSize(s).cam*3),.001,m.dist)}
  </section>`
}
