import { $,icon } from './ui'
import { createShowcase,firstVisit,interval,scenes } from './showcase'
import type { Stage } from './stage'
import type { Studio } from './state'
import './landing.css'

export function mountLanding(stage:Stage,prepare:()=>void,restore:(scene?:Studio)=>void){
  const app=$('#app'),world=$('#world'),logo=$('#show-intro')
  const root=document.createElement('section')
  root.id='showcase'
  root.hidden=true
  root.ariaLabel='Square Studio 光影开场'
  root.innerHTML=`
    <div class="intro-copy">
      <h2>Square Studio</h2>
      <p>浏览器里的 3D 实时人像影棚</p>
      <div class="intro-cues">${scenes.map(({preset,line})=>
        `<div><strong>${preset.name}</strong><span>${line}</span></div>`).join('')}</div>
      <div class="intro-scrub">
        <button class="intro-prev" aria-label="上一幕">${icon('down',23)}</button>
        <div class="intro-dots">${scenes.map(({preset},i)=>
          `<button aria-label="第 ${i+1} 幕 · ${preset.name}"><i></i></button>`).join('')}</div>
        <button class="intro-next" aria-label="下一幕">${icon('down',23)}</button>
      </div>
      <button data-agent-id="enter-studio" id="enter-studio">开始布光
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 12h16m-7-7 7 7-7 7"/>
        </svg>
      </button>
    </div>`
  app.after(root)
  const copy=$('.intro-copy'),enter=$('#enter-studio')
  const dots=[...root.querySelectorAll<HTMLButtonElement>('.intro-dots button')]
  const cues=[...root.querySelectorAll<HTMLElement>('.intro-cues div')]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let ready=false,held=false,hover=false,startX=0,startY=0,space=1
  let fade:Animation|undefined
  let target=0,pan=0,time=0,last=0
  const observer=new ResizeObserver(()=>{
    space=Math.max(1,copy.offsetTop)
    stage.resize()
  })
  function frame(){
    const now=performance.now()
    const dt=Math.min(60,now-last)
    last=now
    const paused=!ready||held||hover||!!fade||document.hidden||reduced.matches
    const progress=reel.tick(now,paused)
    if(!paused)time+=dt/interval
    pan+=(target-pan)*(1-Math.exp(-dt/300))
    copy.style.setProperty('--progress',String(progress))
    // Arc towards the orange rim on the second and fourth beats.
    return {space,moving:!paused||(!reduced.matches&&Math.abs(target-pan)>.001),
      yaw:reduced.matches?0:.065-.136*Math.sin(time*Math.PI)+pan*.07,
      zoom:reduced.matches?1:1+.048*Math.sin(time*2.3-.6)}
  }
  const reel=createShowcase((scene,index,first)=>{
    if(first){
      prepare()
      app.inert=true
      root.hidden=false
      root.prepend(world)
      stage.showcase={scene,frame}
      stage.replaceSubject(undefined,false)
      stage.resize()
      space=Math.max(1,copy.offsetTop)
      observer.observe(root);observer.observe(copy)
      void stage.ready().then(()=>{
        if(stage.showcase?.scene!==scene)return
        ready=true
        root.classList.add('ready')
        stage.invalidate()
      })
    }
    dots.forEach((dot,i)=>{
      dot.setAttribute('aria-current',String(i===index))
      cues[i].ariaHidden=String(i!==index)
    })
    stage.refresh(!first&&!reduced.matches)
  },scene=>{
    fade?.cancel()
    fade=undefined
    observer.disconnect()
    $('#stage').prepend(world)
    stage.showcase=undefined
    app.inert=false
    root.hidden=true
    root.classList.remove('ready')
    held=hover=ready=false
    time=target=pan=0
    restore(scene)
    stage.resize()
    if(scene&&!reduced.matches)app.animate([{opacity:0},{opacity:1}],
      {duration:480,easing:'cubic-bezier(.2,.8,.3,1)'})
  })
  logo.onclick=()=>reel.open()
  dots.forEach((dot,i)=>dot.onclick=()=>reel.select(i))
  $('.intro-prev').onclick=()=>reel.step(-1)
  $('.intro-next').onclick=()=>reel.step(1)
  function start(){
    if(!reel.active()||fade)return
    if(reduced.matches){reel.close(true);return}
    fade=root.animate([{opacity:1},{opacity:0}],{duration:220,easing:'ease-in',fill:'forwards'})
    fade.onfinish=()=>reel.close(true)
    stage.invalidate()
  }
  enter.onclick=start
  function wake(){
    if(reel.active())stage.invalidate()
  }
  document.addEventListener('visibilitychange',()=>{
    reel.tick(performance.now(),true)
    wake()
  })
  reduced.addEventListener('change',wake)
  root.onpointermove=e=>{
    target=e.clientX/root.clientWidth*2-1
    hover=e.pointerType==='mouse'&&!!(e.target as Element).closest('button')
    wake()
  }
  root.onpointerleave=()=>{target=0;hover=false;wake()}
  root.onpointerdown=e=>{
    if(!e.isPrimary)return
    held=true;startX=e.clientX;startY=e.clientY
    if(!(e.target as Element).closest('button'))root.setPointerCapture(e.pointerId)
  }
  root.onpointerup=e=>{
    if(!held||!e.isPrimary)return
    held=false;wake()
    const dx=e.clientX-startX,dy=e.clientY-startY
    if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy))reel.step(dx<0?1:-1)
    // A quick tap after a swipe can arrive without a synthesized click.
    else if(e.pointerType==='touch'&&enter.contains(e.target as Node)&&Math.hypot(dx,dy)<10)start()
  }
  root.onpointercancel=()=>{held=false;wake()}
  if(firstVisit(location.hash))reel.open()
  return reel
}
