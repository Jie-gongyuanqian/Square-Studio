import { apply, initial, presets, type Studio } from './state'
import type { AgentCommand } from './agent'
import type { MaskMode } from './mask'

export const scenes = [
  ['Rembrandt','光影，雕刻立体'],
  ['Blinds','一道窗影，满屏故事'],
  ['Slit','一束窄光，锁定眼神'],
  ['Key-Rim','主光塑形，轮廓分离']
].map(([code,line])=>({preset:presets.find(p=>p.code===code)!,line}))
export const interval=3200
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

// Keep a separate studio during playback. Only an explicit start commits it.
export function createShowcase(show:(scene:Studio,index:number,first:boolean)=>void,exit:(scene?:Studio)=>void){
  let scene:Studio|undefined,index=0,elapsed=0,last:number|undefined
  function select(next:number,first=false){
    if(!scene)return
    index=(next+scenes.length)%scenes.length
    apply(scene,scenes[index].preset)
    elapsed=0
    last=undefined
    show(scene,index,first)
  }
  function open(){
    if(scene)return
    scene=initial()
    select(0,true)
  }
  function tick(now:number,paused:boolean){
    if(!scene)return 0
    if(!paused&&last!==undefined)elapsed+=now-last
    last=paused?undefined:now
    if(elapsed>=interval){
      select(index+1)
      last=now
    }
    return elapsed/interval
  }
  function close(commit=false){
    if(!scene)return
    const current=scene
    scene=undefined
    exit(commit?current:undefined)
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

// The bridge also reads getState on connection. Only actions take over the studio.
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
