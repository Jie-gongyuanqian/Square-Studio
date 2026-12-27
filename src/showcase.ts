import { apply, initial, orbitLamp, presets, rad, setBrightness, tint, type Studio } from './state'
import type { AgentCommand } from './agent'
import type { MaskMode } from './mask'

export const scenes = [
  ['Rembrandt','伦勃朗扫光'],
  ['Blinds','百叶窗电影'],
  ['Slit','一线天眼神'],
  ['Key-Rim','3D 光束影棚']
].map(([code,name])=>({preset:presets.find(p=>p.code===code)!,name}))
export const interval=4500
const sessionKey='square.showcase.seen'

export function firstVisit(hash:string,storage:()=>Storage=()=>sessionStorage){
  if(hash.startsWith('#r='))return false
  try{
    const session=storage()
    if(session.getItem(sessionKey))return false
    session.setItem(sessionKey,'1')
  }catch{ /* Storage may be disabled even for a first visit. */ }
  return true
}

function setup(scene:Studio,index:number){
  const {preset}=scenes[index]
  // Give the opening portrait its own soft rim without changing the studio preset.
  apply(scene,index===0?{...preset,wall:'black',lamps:[preset.lamps[0],[136,21,'grid',62,'cto',2]]}:preset)
  const [key,rim]=scene.lights
  if(index===0){key.kelvin=4850;setBrightness(key,21)}
  if(index===1)key.kelvin=4150
  if(index===3){
    key.modifier='bare'
    key.gel='ctb';key.gelHex=tint.ctb
    orbitLamp(scene,key,{az:-67,el:31,dist:1.14})
    orbitLamp(scene,rim,{az:118,el:22,dist:1.18})
    setBrightness(key,24);setBrightness(rim,32)
    scene.beams=true
  }
}

// Only lighting is committed. Camera motion and poster composition belong to playback.
export function sample(scene:Studio,index:number,t:number){
  const ease=(1-Math.cos(Math.PI*t))*.5
  switch(index){
    case 0:
      orbitLamp(scene,scene.lights[0],{az:-75+43*ease,el:35,dist:1.5})
      return {yaw:(-8+11*t)*rad,zoom:1+.062*ease,wide:false}
    case 1:
      scene.gobos.blinds.offset[1]=.047-.094*t
      return {yaw:(4-10*t)*rad,zoom:1.08-.07*ease,wide:false}
    case 2:{
      const slide=Math.min(1,t/.72)
      scene.gobos.slit.offset[1]=-.054*(1-slide*slide*(3-2*slide))
      return {yaw:(-4+6*ease)*rad,zoom:1.09+.085*ease,wide:false}
    }
    default:
      return {yaw:(-18+32*t)*rad,zoom:1+.035*Math.sin(t*Math.PI),wide:true}
  }
}

export function createShowcase(show:(scene:Studio,index:number,first:boolean)=>void,exit:(scene?:Studio,demo?:boolean)=>void){
  let scene:Studio|undefined,index=0,elapsed=0,last:number|undefined
  function select(next:number,first=false){
    if(!scene)return
    index=(next+scenes.length)%scenes.length
    setup(scene,index)
    elapsed=0
    last=undefined
    sample(scene,index,0)
    show(scene,index,first)
  }
  function open(){
    if(scene)return
    scene=initial()
    select(0,true)
  }
  function tick(now:number,paused:boolean,reduced=false){
    if(!scene)return
    if(!paused&&!reduced&&last!==undefined)elapsed+=now-last
    last=paused||reduced?undefined:now
    if(elapsed>=interval){
      const rest=elapsed%interval
      select(index+Math.floor(elapsed/interval))
      elapsed=rest;last=now
    }
    const progress=reduced?(index===2?1:.55):elapsed/interval
    return {...sample(scene,index,progress),progress}
  }
  function close(commit=false,demo=false){
    if(!scene)return
    const current=scene
    scene=undefined
    exit(commit?current:undefined,demo)
  }
  function key(key:string){
    if(!scene)return false
    if(key==='ArrowLeft')select(index-1)
    else if(key==='ArrowRight')select(index+1)
    else if(key==='Escape'||key==='Enter')close(key==='Enter')
    else return false
    return true
  }
  return {open,tick,close,key,select,active:()=>!!scene,step:(delta:number)=>select(index+delta)}
}

// The local bridge also reads getState on connection. Only explicit calls should take over.
export function agentActions<State,Kit>(leave:()=>void,run:(payload:AgentCommand)=>Promise<State>,capture:(mode?:MaskMode)=>Promise<Kit>){
  function command(payload:AgentCommand){
    leave()
    return run(payload)
  }
  return {
    command,
    applyPreset:(preset:string,options?:{instant?:boolean})=>command({preset,...options}),
    captureAiKit(mode?:MaskMode){
      leave()
      return capture(mode)
    }
  }
}
