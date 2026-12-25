import * as T from 'three'

export const maskColors={
  subject:'#FF4D4F',base:'#FAAD14',foreground:'#13C2C2',rear:'#2F54EB',background:'#000000'
} as const
type Region=keyof typeof maskColors
export function maskMap(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,w:number,h:number,regions:Record<Region,T.Object3D[]>){
  // Write raw palette bytes into an unfiltered, single-sample linear target.
  const target=new T.WebGLRenderTarget(w,h,{samples:0,colorSpace:T.NoColorSpace})
  const previous=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const originals=new Map<T.Mesh,T.Mesh['material']>()
  const materials=new Map<Region,T.MeshBasicMaterial>()
  const pixels=new Uint8Array(w*h*4)
  try{
    for(const key of Object.keys(regions) as Region[]){
      const material=new T.MeshBasicMaterial({toneMapped:false,fog:false,side:T.DoubleSide,blending:T.NoBlending})
      material.color.setHex(parseInt(maskColors[key].slice(1),16),T.LinearSRGBColorSpace)
      materials.set(key,material)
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
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
  }finally{
    for(const [mesh,material] of originals)mesh.material=material
    renderer.setRenderTarget(previous);renderer.setClearColor(clear,alpha)
    materials.forEach(m=>m.dispose());target.dispose()
  }
  const out=document.createElement('canvas')
  out.width=w;out.height=h
  const ctx=out.getContext('2d')!,img=ctx.createImageData(w,h)
  for(let y=0;y<h;y++)img.data.set(pixels.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4)
  ctx.putImageData(img,0,0)
  return out
}
