import { $ } from './ui'
import { labelControls } from './controls'

export type Sheet='presets'|'light'|'camera'|'objects'|'demo'|'pose'
export const phone=matchMedia('(max-width:767px)')
const titles={presets:'人像布光预设',light:'灯光',camera:'相机',objects:'物件',demo:'逐灯布光演示',pose:'主体转角与姿势'}

export function showSheet(tab?:Sheet){
  const nav=$('#bottomNav'),content=$('#sheetContent'),player=$('#demo')
  const open=phone.matches&&tab
  $('#app').dataset.drawer=open||''
  $('#fold span').textContent=open?titles[open]:''
  for(const button of nav.querySelectorAll('button')){
    const current=button.id==='light-demo'?'demo':button.dataset.sheet
    button.setAttribute('aria-expanded',String(current===open))
    button.setAttribute('aria-controls','consolePanel')
  }
  const target=open==='demo'&&!document.body.classList.contains('theater')?content:$('#workspace')
  if(player.parentElement!==target)target.append(player)
  content.scrollTop=0
}

// Reparent the live controls at the breakpoint. Sliders, focus targets and agent
// IDs stay unique, and the desktop toolbar can be restored on rotation.
export function mountLayout(resize:()=>void){
  const app=$('#app'),toggle=$('#sidebar')
  const nav=$('#bottomNav'),content=$('#sheetContent'),entry=$('#light-demo'),player=$('#demo')
  const slots=['.toolbar','#level','#inspector','#propList','#angles','#light-demo'].map(selector=>{
    const el=$(selector),home=document.createComment(selector)
    el.before(home)
    return {el,home}
  })
  function reflow(){
    for(const {el,home} of slots){
      if(phone.matches)(el===entry?nav:content).append(el)
      else home.after(el)
    }
    $('#light-demo span').textContent=phone.matches?'演示':'逐灯演示'
    entry.setAttribute('aria-controls','demo')
    entry.setAttribute('aria-expanded',String(!player.hidden))
    showSheet(player.hidden?undefined:'demo')
    resize()
  }
  $('#rotation summary').onclick=e=>{
    if(!phone.matches)return
    e.preventDefault()
    showSheet(app.dataset.drawer==='pose'?undefined:'pose')
  }
  phone.addEventListener('change',reflow)
  labelControls(nav)
  labelControls($('#consolePanel'))
  reflow()

  toggle.onclick=()=>{
    const hidden=app.classList.toggle('sidebarClosed')
    toggle.setAttribute('aria-expanded',String(!hidden))
    toggle.ariaLabel=toggle.title=hidden?'展开右侧栏':'收起右侧栏'
    resize()
  }
  const fold=$('#fold')
  let start=0
  fold.onpointerdown=e=>{start=e.clientY;fold.setPointerCapture(e.pointerId)}
  fold.onpointerup=e=>{if(e.clientY-start>28)showSheet()}
  fold.onclick=()=>showSheet()
}
