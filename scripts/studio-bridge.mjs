// @ts-check
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { realpath,stat } from 'node:fs/promises'
import { extname,resolve,sep } from 'node:path'
import { pathToFileURL,fileURLToPath } from 'node:url'

/** @returns {import('vite').Connect.NextHandleFunction} */
export function agentBridge(){
  /** @type {Set<import("node:http").ServerResponse>} */
  const clients=new Set()
  /** @type {{seq:number,payload:object}[]} */
  const queue=[]
  let seq=0,ack=0
  /** @type {Record<string,unknown>|null} */
  let state=null
  /** @param {typeof queue[number]} entry */
  const event=(entry)=>'id: '+entry.seq+'\ndata: '+JSON.stringify(entry)+'\n\n'
  return async(req,res,next)=>{
    const path=req.url?.split('?')[0]
    if(!path?.startsWith('/__agent/')){
      if(req.method==='HEAD')res.setHeader('X-Square-Agent','1')
      return next()
    }
    res.setHeader('Cache-Control','no-store')
    /** @param {number} status @param {unknown} value */
    const json=(status,value)=>{
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(value))
    }
    const host=req.headers.host??'',origin=req.headers.origin
    const scheme='encrypted' in req.socket&&req.socket.encrypted?'https':'http'
    if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)||
       !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||
       (origin&&origin!==scheme+'://'+host)||
       (req.headers['sec-fetch-site']&&!['same-origin','none'].includes(req.headers['sec-fetch-site']))){
      return json(403,{error:'仅允许本机同源请求'})
    }
    if(req.method==='GET'&&path==='/__agent/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
      res.write('event: ready\ndata: '+JSON.stringify({ack,seq})+'\n\n')
      const since=Number(req.headers['last-event-id']??ack)
      for(const entry of queue)if(entry.seq>(since>seq?ack:since))res.write(event(entry))
      clients.add(res)
      const heartbeat=setInterval(()=>res.write(': keepalive\n\n'),15000)
      res.on('close',()=>{clearInterval(heartbeat);clients.delete(res);if(!clients.size)state=null})
      return
    }
    if(req.method==='GET'&&path==='/__agent/state'){
      return json(200,{...state,connected:!!clients.size&&!!state,seq:ack})
    }
    if(req.method!=='POST'||!['/__agent/cmd','/__agent/state'].includes(path))return json(404,{error:'未知路由'})
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(415,{error:'需要 application/json'})
    try{
      let raw=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        raw+=chunk
        if(raw.length>65536)return json(413,{error:'请求过大'})
      }
      const body=JSON.parse(raw)
      if(!body||typeof body!=='object'||Array.isArray(body))throw Error()
      if(path==='/__agent/state'){
        if(Number.isSafeInteger(body.seq)&&body.seq>=ack&&body.seq<=seq)ack=body.seq
        state=body
        return json(200,{ok:true})
      }
      const entry={seq:++seq,payload:body}
      queue.push(entry)
      if(queue.length>100)queue.shift()
      for(const client of clients)client.write(event(entry))
      return json(200,{ok:true,seq})
    }catch{return json(400,{error:'需要 JSON 对象'})}
  }
}

// Optional standalone host. Serve the built site only, never the source tree.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=await realpath(fileURLToPath(new URL('../dist/',import.meta.url)))
  const port=Number(process.env.PORT??4173)
  const bridge=agentBridge()
  /** @type {Record<string,string>} */
  const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml',
    '.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png'}
  createServer((req,res)=>bridge(req,res,async()=>{
    try{
      if(!['GET','HEAD'].includes(req.method??''))throw Error()
      const path=decodeURIComponent((req.url??'/').split('?')[0])
      const file=await realpath(resolve(root,'.'+(path==='/'?'/index.html':path)))
      if(!file.startsWith(root+sep)||!(await stat(file)).isFile())throw Error()
      res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream')
      if(req.method==='HEAD')return res.end()
      createReadStream(file).on('error',()=>res.destroy()).pipe(res)
    }catch{res.writeHead(404);res.end()}
  })).listen(port,'127.0.0.1',()=>console.log('Square Studio  http://127.0.0.1:'+port+'/'))
}
