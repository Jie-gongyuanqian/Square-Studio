import { demoSteps,demoView,type DemoMode } from './demo'
import type { Studio } from './state'
import { $,btn,icon } from './ui'
import { labelControls } from './controls'
import { phone,showSheet } from './layout'

export function createPlayer(scene:Studio,refresh:(animate:boolean,layout?:boolean)=>void){
  const panel=$('#demo'),entry=$('#light-demo'),play=$('#demoPlay'),steps=$('#demoSteps')
  let mode:DemoMode='stack',index=0,timer=0
  let sequence=demoSteps(scene)
  const active=()=>!panel.hidden
  const theater=()=>document.body.classList.contains('theater')
  const view=()=>demoView(scene,active()?sequence[index]:undefined,theater())
  const last=()=>index===sequence.length-1

  function schedule(playing:boolean){
    clearTimeout(timer)
    timer=playing&&!last()?window.setTimeout(()=>seek(index+1,true),index===0?1800:3200):0
    play.innerHTML=icon(timer?'pause':'play')+(timer?'暂停':'播放')
    play.ariaLabel=timer?'暂停':'播放'
    play.toggleAttribute('disabled',sequence.length===1)
  }
  function render(){
    const step=sequence[index]
    $('#demoInfo span').textContent='步骤 '+(index+1)+'/'+sequence.length
    $('#demoInfo strong').textContent=step.title
    $('#demoInfo p').textContent=step.hint
    const cue=$('#cue')
    cue.hidden=!step.cue
    $('#cue span').textContent=step.cue??''
    if(step.cue)cue.animate([{opacity:0},{opacity:1}],{duration:480})
    $('#demoPrev').toggleAttribute('disabled',index===0)
    $('#demoNext').toggleAttribute('disabled',last())
    steps.innerHTML=sequence.map((item,i)=>btn(item.label,
      'data-demo-step="'+i+'" aria-current="'+(i===index?'step':'false')+'"',i===index)).join('')
    for(const button of panel.querySelectorAll<HTMLElement>('[data-demo-mode]')){
      const current=button.dataset.demoMode===mode
      button.classList.toggle('active',current)
      button.setAttribute('aria-pressed',String(current))
    }
    labelControls(panel)
  }
  function seek(step:number,playing=false){
    index=step
    schedule(playing)
    render()
    refresh(true)
  }
  // Edits can remove a step (including by dimming an LED to zero).
  function sync(reset=false){
    if(!active())return
    const next=demoSteps(scene,mode)
    if(!reset&&JSON.stringify(next)===JSON.stringify(sequence))return
    sequence=next
    index=reset?0:Math.min(index,sequence.length-1)
    schedule(reset||!!timer)
    render()
  }
  function setTheater(open:boolean){
    document.body.classList.toggle('theater',open)
    $('#theater').setAttribute('aria-pressed',String(open))
    if(phone.matches)showSheet(open?undefined:'demo')
  }
  function close(){
    if(!active())return
    schedule(false)
    if(theater())setTheater(false)
    panel.hidden=true
    $('#cue').hidden=true
    entry.setAttribute('aria-expanded','false')
    document.body.classList.remove('demonstrating')
    if(phone.matches&&$('#app').dataset.drawer==='demo')showSheet()
    refresh(false,true)
  }
  entry.onclick=()=>{
    if(phone.matches&&$('#app').dataset.drawer==='demo'){showSheet();return}
    if(phone.matches)showSheet('demo')
    if(active()){
      if(!phone.matches)close()
      return
    }
    panel.hidden=false
    document.body.classList.add('demonstrating')
    entry.setAttribute('aria-expanded','true')
    mode='stack'
    sync(true)
    refresh(true)
  }
  $('#demoClose').onclick=close
  $('#theater').onclick=()=>{
    setTheater(true)
    index=0
    schedule(true)
    render()
    refresh(true,true)
    play.focus({preventScroll:true})
  }
  $('#demoPrev').onclick=()=>seek(index-1)
  $('#demoNext').onclick=()=>seek(index+1)
  play.onclick=()=>last()?seek(0,true):schedule(!timer)
  panel.addEventListener('click',event=>{
    const data=(event.target as HTMLElement).closest('button')?.dataset
    if(data?.demoStep)seek(+data.demoStep)
    if(data?.demoMode){
      mode=data.demoMode as DemoMode
      sequence=demoSteps(scene,mode)
      seek(index,!!timer)
    }
  })
  const status=()=>active()?{
    mode,step:index+1,total:sequence.length,playing:!!timer,reflector:sequence[index].reflector,theater:theater()
  }:null
  const point=()=>active()&&scene.subjectMode==='bust'&&!scene.assets?sequence[index].point:undefined
  return {active,view,sync,close,status,theater,point,pause:()=>{if(timer)schedule(false)}}
}
