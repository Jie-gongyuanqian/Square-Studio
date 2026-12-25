import * as T from 'three'

// gl_FragCoord.w is 1 / clip.w, and clip.w = -view.z for our perspective camera.
// Pack linear metres into 24 bits before readback. No tone curve, MSAA or sRGB conversion.
export function depthMap(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,w:number,h:number){
  const target=new T.WebGLRenderTarget(w,h)
  const material=new T.MeshDepthMaterial({side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=`
      void main(){
        float z=floor(131072.0/gl_FragCoord.w+0.5);
        gl_FragColor=vec4(floor(z/65536.),mod(floor(z/256.),256.),mod(z,256.),255.)/255.;
      }`
  }
  const prev=renderer.getRenderTarget(),override=scene.overrideMaterial
  const clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  const pixels=new Uint8Array(w*h*4)
  try{
    renderer.setRenderTarget(target);renderer.setClearColor(0,0)
    scene.overrideMaterial=material
    renderer.render(scene,camera)
    renderer.readRenderTargetPixels(target,0,0,w,h,pixels)
  }finally{
    scene.overrideMaterial=override;renderer.setRenderTarget(prev);renderer.setClearColor(clear,alpha)
    target.dispose();material.dispose()
  }
  const out=document.createElement('canvas')
  out.width=w;out.height=h
  const ctx=out.getContext('2d')!,img=ctx.createImageData(w,h)
  normalizeDepth(pixels,img.data,w,h)
  ctx.putImageData(img,0,0)
  return out
}
export function normalizeDepth(pixels:Uint8Array,out:Uint8ClampedArray,w:number,h:number){
  const z=(i:number)=>pixels[i]*65536+pixels[i+1]*256+pixels[i+2]
  let near=Infinity,far=0
  for(let i=0;i<pixels.length;i+=4){
    const d=z(i)
    if(d){near=Math.min(near,d);far=Math.max(far,d)}
  }
  const scale=255/Math.max(1,far-near)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const d=z(((h-y-1)*w+x)*4),j=(y*w+x)*4
    out[j]=out[j+1]=out[j+2]=d?255-(d-near)*scale:0
    out[j+3]=255
  }
}
