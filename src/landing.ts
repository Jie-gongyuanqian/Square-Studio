import { $,icon } from './ui'
import { createShowcase,firstVisit,scenes } from './showcase'
import type { Stage } from './stage'
import type { Studio } from './state'
import './landing.css'

const features=[
  ['脸上直接划光','手指或鼠标在脸上轻轻一划，实时改变主光方向和高度。',
    '<path d="M4 14c-2-6 3-11 8-11s9 4 8 10m-1 4c-1 2-4 4-7 4M3 20l6-6m-3 0h3v3M13 6l1.6 3.4L18 11l-3.4 1.6L13 16l-1.6-3.4L8 11l3.4-1.6Z"/>'],
  ['逐灯剧场拆解','逐步看清主光、补光与轮廓光，支持 9:16 纯净录屏。',
    '<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M6 3h12M10 10l5 3.5-5 3.5Z"/>'],
  ['电影造影 & 扫码卡','一键投出百叶窗、树影或一线天，导出带二维码的灯位图。',
    '<path d="M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4M7 14l7-7m-7 3 3-3m0 10 7-7m-3 7 3-3"/>']
]

export function mountLanding(stage:Stage,prepare:()=>void,restore:(scene?:Studio,demo?:boolean)=>void){
  const app=$('#app'),world=$('#world'),logo=$('#show-intro')
  const root=document.createElement('section')
  root.id='showcase'
  root.hidden=true
  root.tabIndex=-1
  root.ariaLabel='Square Studio 光影开场'
  root.innerHTML=`
    <canvas class="outgoing" hidden aria-hidden="true"></canvas>
    <div class="intro-copy">
      <div class="intro-kicker" lang="en">OPEN SOURCE · 3D REAL-TIME LIGHTING STUDIO</div>
      <h2>Square Studio</h2>
      <p class="intro-tagline">光影，触手可及。</p>
      <p class="intro-lead">无需安装、打开即用的 3D 实时人像布光影棚</p>
      <ul class="intro-features">${features.map(([title,detail,path])=>`
        <li><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>
          <div><strong>${title}</strong><span>${detail}</span></div></li>`).join('')}</ul>
      <div class="intro-actions">
        <button data-agent-id="enter-studio" id="enter-studio">进入 3D 影棚 <span>→</span></button>
        <button data-agent-id="intro-demo" id="intro-demo">${icon('play',15)}<span><b>直接看</b>逐灯演示</span></button>
      </div>
      <div class="intro-chapters" role="group" aria-label="选择光影开场幕">
        ${scenes.map(({name},i)=>`<button class="chapter" aria-label="0${i+1} ${name}"><i></i>
          <span><em>0${i+1}</em> ${name}</span></button>`).join('')}
        <button id="intro-pause"></button>
      </div>
    </div>`
  app.after(root)
  const copy=$('.intro-copy'),outgoing=$<HTMLCanvasElement>('.outgoing'),pause=$('#intro-pause')
  const chapters=[...root.querySelectorAll<HTMLButtonElement>('.chapter')]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const pointer=matchMedia('(hover:hover) and (pointer:fine)')
  let ready=false,paused=false,held=false,startX=0,startY=0
  let space=1,center=.5,pan=0,target=0,last=0
  let fade:Animation|undefined,blend:Animation|undefined
  function layout(){
    const mode=getComputedStyle(copy).getPropertyValue('--layout').trim()
    const edge=(copy.offsetLeft+copy.offsetWidth)/root.clientWidth
    space=mode==='stack'?Math.max(1,copy.offsetTop):root.clientHeight
    center=mode==='stack'?.5:mode==='landscape'?.78:Math.min(.745,.51+edge*.5)
    stage.resize()
  }
  const observer=new ResizeObserver(layout)
  function frame(){
    const now=performance.now()
    const moving=ready&&!held&&!paused&&!fade&&!document.hidden&&!reduced.matches
    const shot=reel.tick(now,!moving,reduced.matches)!
    if(moving)pan+=(target-pan)*(1-Math.exp(-Math.min(60,now-last)/400))
    last=now
    chapters[current].style.setProperty('--progress',String(shot.progress))
    return {...shot,yaw:shot.yaw+(reduced.matches?0:pan*.035),space,center,moving}
  }
  let current=0
  const reel=createShowcase((scene,index,first)=>{
    if(first){
      prepare()
      app.inert=true
      root.hidden=false
      root.prepend(world)
      stage.showcase={scene,frame}
      stage.replaceSubject(undefined,false)
      layout()
      observer.observe(root);observer.observe(copy)
      root.focus({preventScroll:true})
      void stage.ready().then(()=>{
        if(stage.showcase?.scene!==scene)return
        ready=true
        root.classList.add('ready')
        stage.invalidate()
      })
    }else if(ready&&!reduced.matches){
      blend?.cancel()
      stage.dissolve(outgoing)
      outgoing.hidden=false
      blend=outgoing.animate([{opacity:1},{opacity:0}],{duration:520,easing:'ease-in-out'})
      blend.onfinish=()=>outgoing.hidden=true
    }
    root.classList.toggle('wide',index===3)
    current=index
    chapters.forEach((button,i)=>button.setAttribute('aria-current',String(i===index)))
    stage.refresh()
  },(scene,demo)=>{
    fade?.cancel();blend?.cancel()
    fade=blend=undefined
    outgoing.hidden=true
    outgoing.width=0
    observer.disconnect()
    $('#stage').prepend(world)
    stage.showcase=undefined
    app.inert=false
    root.hidden=true
    root.classList.remove('ready')
    held=paused=ready=false
    target=pan=0
    updatePause()
    restore(scene,demo)
    stage.resize()
    if(scene&&!reduced.matches)app.animate([{opacity:0},{opacity:1}],{duration:360,easing:'ease-out'})
    const focusTarget=demo?$('#demoPlay'):logo
    focusTarget.focus({preventScroll:true})
  })
  function start(demo:boolean){
    if(!reel.active()||fade)return
    const enter=()=>reel.close(true,demo)
    if(reduced.matches){enter();return}
    fade=root.animate([{opacity:1},{opacity:0}],{duration:240,easing:'ease-in',fill:'forwards'})
    fade.onfinish=enter
    stage.invalidate()
  }
  logo.onclick=()=>reel.open()
  chapters.forEach((button,i)=>button.onclick=()=>reel.select(i))
  $('#enter-studio').onclick=()=>start(false)
  $('#intro-demo').onclick=()=>start(true)
  function wake(){
    if(reel.active())stage.invalidate()
  }
  function updatePause(){
    pause.ariaLabel=paused?'继续播放':'暂停开场'
    pause.innerHTML=icon(paused?'play':'pause',14)
    wake()
  }
  pause.onclick=()=>{paused=!paused;updatePause()}
  reduced.addEventListener('change',wake)
  updatePause()
  document.addEventListener('visibilitychange',()=>{
    reel.tick(performance.now(),true,reduced.matches)
    wake()
  })
  root.onpointermove=e=>{
    if(pointer.matches&&e.pointerType==='mouse')target=e.clientX/root.clientWidth*2-1
  }
  root.onpointerleave=()=>{target=0}
  root.onpointerdown=e=>{
    if(!e.isPrimary||(e.target as Element).closest('button'))return
    held=true;startX=e.clientX;startY=e.clientY
    root.setPointerCapture(e.pointerId)
  }
  root.onpointerup=e=>{
    if(!held||!e.isPrimary)return
    held=false;wake()
    const dx=e.clientX-startX,dy=e.clientY-startY
    if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy))reel.step(dx<0?1:-1)
  }
  root.onpointercancel=()=>{held=false;wake()}
  if(firstVisit(location.hash))reel.open()
  return reel
}
