import { readScene } from './protocol'
import type { Studio } from './state'

const prefix='square-studio:preset:v1:'
function local(){
  try{
    if(typeof window!=='undefined')return window.localStorage
  }catch{ /* Storage can be disabled in private or embedded contexts. */ }
}

// One key per scene keeps listing cheap, even with embedded local models.
export function createPresetStore(storage=local()){
  const memory=new Map<string,string>()
  return {
    persistent:!!storage,
    saveShared(name:string,studio:Studio){
      const names=new Set(this.names())
      let candidate=name
      for(let i=2;names.has(candidate);i++){
        const suffix=' ('+i+')'
        candidate=name.slice(0,64-suffix.length)+suffix
      }
      this.save(candidate,studio)
      return candidate
    },
    names(){
      if(!storage)return [...memory.keys()]
      const names:string[]=[]
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i)
        if(key?.startsWith(prefix))names.push(key.slice(prefix.length))
      }
      return names
    },
    save(name:string,studio:Studio){
      name=name.trim()
      if(!name)throw Error('请输入预设名称')
      const text=JSON.stringify({schema:'square-studio-v1',studio})
      readScene(text)
      if(storage)storage.setItem(prefix+name,text)
      else memory.set(name,text)
    },
    load(name:string){
      const text=storage?storage.getItem(prefix+name):memory.get(name)
      if(text==null)throw Error('找不到该预设')
      return readScene(text)
    },
    remove(name:string){
      if(storage)storage.removeItem(prefix+name)
      else memory.delete(name)
    }
  }
}
