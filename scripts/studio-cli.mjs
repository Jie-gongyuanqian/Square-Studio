#!/usr/bin/env node
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const usage='node scripts/studio-cli.mjs state | preset "伦勃朗光" | apply \'{"guide":"thirds"}\' | export-v24 setup.squarev24.json'
export function parseArgs([action,arg,...rest]){
  if(rest.length)throw Error(usage)
  if(action==='state'&&arg===undefined)return {action}
  if(action==='export-v24')return {action,file:arg??'setup.squarev24.json'}
  if(action==='preset'&&arg?.trim())return {action,payload:{preset:arg}}
  if(action==='apply'&&arg){
    const payload=JSON.parse(arg)
    if(payload&&typeof payload==='object'&&!Array.isArray(payload))return {action,payload}
  }
  throw Error(usage)
}
async function request(base,path,body){
  const response=await fetch(base+'/__agent/'+path,{
    method:body?'POST':'GET',signal:AbortSignal.timeout(3000),redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  const data=await response.json()
  if(!response.ok)throw Error(data.error??'HTTP '+response.status)
  return data
}
async function connect(){
  const url=process.env.SQUARE_STUDIO_URL
  const bases=url?[url]:['http://localhost:5173','http://localhost:4173']
  for(const base of bases){
    const {origin,hostname,protocol}=new URL(base)
    if(!['127.0.0.1','localhost'].includes(hostname)||!['http:','https:'].includes(protocol))throw Error('仅支持本机影棚')
    const state=await request(origin,'state').catch(()=>null)
    if(state?.connected)return {origin,state}
  }
  throw Error('找不到已连接的影棚。请运行 npm run dev 或 preview，并在浏览器打开影棚。自定义端口请设置 SQUARE_STUDIO_URL。')
}
export async function main(argv){
  const {action,payload,file}=parseArgs(argv)
  const {origin,state}=await connect()
  if(action==='state')return console.log(JSON.stringify(state,null,2))
  if(action==='export-v24'){
    if(state.remoteImportJson?.v!==24)throw Error('未收到有效的 V24 配置')
    await writeFile(file,JSON.stringify(state.remoteImportJson,null,2)+'\n')
    const path=/^[\w./-]+$/.test(file)?file:"'"+file.replaceAll("'","'\\''")+"'"
    console.log('已导出配置。导入会覆盖设备设置和预设槽，请先备份。')
    return console.log('python tools/remote.py import '+path+' --apply')
  }
  const {seq}=await request(origin,'cmd',payload)
  const end=Date.now()+30000
  do{
    await delay(60)
    const result=await request(origin,'state')
    if(!result.connected)throw Error('浏览器已断开')
    if(result.seq===seq){
      if(result.error)throw Error(result.error)
      return console.log(JSON.stringify({ok:true,seq,presetId:result.presetId,modal:result.modal,squareV1Uri:result.squareV1Uri}))
    }
    if(result.seq>seq)throw Error('后续指令已执行，请用 state 确认最终状态')
  }while(Date.now()<end)
  throw Error('浏览器尚未确认指令 '+seq+'，请用 state 核对')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  main(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1})
}
