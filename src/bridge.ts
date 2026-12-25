import type { AgentCommand } from './agent'

type Api={getState:()=>object,command:(payload:AgentCommand)=>Promise<unknown>}

export async function connectBridge(api:Api){
  if(!['localhost','127.0.0.1'].includes(location.hostname)||!window.EventSource)return
  // Plain static hosts (even on localhost) have no marker. Never probe a missing route.
  const head=await fetch(location.pathname,{method:'HEAD'}).catch(()=>null)
  if(head?.headers.get('X-Square-Agent')!=='1')return
  const events=new EventSource('/__agent/events')
  let seq=0,error:string|null=null,timer=0
  let pending=Promise.resolve()
  function publish(){
    const body=JSON.stringify({...api.getState(),seq,error})
    return fetch('/__agent/state',{method:'POST',headers:{'Content-Type':'application/json'},body}).then(()=>{},()=>{})
  }
  function changed(){
    clearTimeout(timer)
    timer=window.setTimeout(()=>{pending=pending.then(publish)},100)
  }
  events.addEventListener('ready',e=>{
    const hello=JSON.parse(e.data)
    pending=pending.then(async()=>{
      // A server restart resets the counter. A page reload resumes at the last acknowledgement.
      if(seq>hello.seq||seq===0)seq=hello.ack
      await publish()
    })
  })
  events.onmessage=e=>{
    const entry=JSON.parse(e.data)
    pending=pending.then(async()=>{
      if(entry.seq<=seq)return
      try{await api.command(entry.payload);error=null}
      catch(err){error=err instanceof Error?err.message:String(err)}
      seq=entry.seq
      await publish()
    })
  }
  for(const event of ['click','input','change','pointerup','wheel','keyup','hashchange','square-change'])
    window.addEventListener(event,changed,true)
  window.addEventListener('pagehide',()=>events.close(),{once:true})
}
