import * as T from 'three'
import { blockColor,maskColors,type Region } from './colors'
import { allObjectNames,sceneObject,type Studio } from './state'

export { maskColors,blockRegion } from './colors'
export type MaskMode='lit'|'flat'
type Regions=Record<Region,T.Object3D[]> & Record<string,T.Object3D[]>

// Geometry, legend and prompts use the same assignments. Flat keeps the original
// foreground/rear classes for stock objects and the old roles for uncolored blocks.
export function maskParts(s:Studio,mode:MaskMode){
  const english=['arch and column','foreground frame','stepped plinth','reflector','flag','Venetian blinds','French window frame',
    'palm fronds','slit panel','circular aperture','arched window']
  const colors=mode==='lit'?[maskColors.rear,'#39C557','#C4DD50','#76D6FF','#DE70CF','#FF9248','#906AFF',
    '#53E5AC','#FFD685','#F76D86','#6DA1FF']:
    allObjectNames.map((_,i)=>i===0||i===2?maskColors.rear:maskColors.foreground)
  const props=allObjectNames.flatMap((zh,index)=>
    sceneObject(s,index).on?[{index,color:colors[index],zh,en:english[index]}]:[])
  const blocks=s.blocks.map((b,index)=>({index,color:blockColor(b),zh:b.name,en:b.name}))
  const legend=[
    {color:maskColors.subject,zh:'主体',en:'subject'},
    ...(s.subjectMode==='model'?[]:[{color:maskColors.base,zh:'罗马柱底座',en:'Roman column base'}]),
    ...props,...blocks,{color:maskColors.background,zh:'背景 / 地面',en:'background / floor'}
  ]
  return {props,blocks,legend}
}

export function maskMap(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,w:number,h:number,regions:Regions,mode:MaskMode='flat'){
  // Lit uses the photo framebuffer for identical exposure, tone mapping and sRGB.
  // Flat writes raw palette bytes to a single-sample linear target.
  const flat=mode==='flat'
  const target=flat?new T.WebGLRenderTarget(w,h,{samples:0,colorSpace:T.NoColorSpace}):null
  const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const originals=new Map<T.Mesh,T.Mesh['material']>()
  const materials=new Map<string,T.Material>()
  try{
    for(const key of Object.keys(regions)){
      const color=maskColors[key as Region]??key
      if(flat||color==='#000000'){
        const material=new T.MeshBasicMaterial({toneMapped:false,fog:false,side:T.DoubleSide,blending:T.NoBlending})
        material.color.setHex(parseInt(color.slice(1),16),T.LinearSRGBColorSpace)
        materials.set(key,material)
      }else{
        materials.set(key,new T.MeshStandardMaterial({color,roughness:.85,metalness:0,fog:false,side:T.DoubleSide}))
      }
    }
    for(const [key,material] of materials){
      for(const root of regions[key])root.traverse(obj=>{
        if(!(obj instanceof T.Mesh))return
        originals.set(obj,obj.material)
        obj.material=materials.get(obj.userData.maskRegion)??material
      })
    }
    renderer.setRenderTarget(target);renderer.setClearColor(0,1)
    renderer.render(scene,camera)
    const out=document.createElement('canvas')
    out.width=w;out.height=h
    const ctx=out.getContext('2d')!
    if(target){
      const pixels=new Uint8Array(w*h*4),img=ctx.createImageData(w,h)
      renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
      for(let y=0;y<h;y++)img.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
      ctx.putImageData(img,0,0)
    }else ctx.drawImage(renderer.domElement,0,0)
    return out
  }finally{
    for(const [mesh,material] of originals)mesh.material=material
    renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha)
    materials.forEach(m=>m.dispose());target?.dispose()
  }
}
