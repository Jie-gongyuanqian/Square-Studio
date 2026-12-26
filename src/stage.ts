import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { makeProps,objectPose,transformObject,keyLight,goboAxis,allObjectNames,boardStart,goboStart,makeBlock,placeBlock,transformBlock,blockStart,secondPick,cameraPick } from './props'
import { beamLayer,lampColor } from './beams'
import {
  activeGobos,axisMin,axisMax,clamp,dims,stageSize,direct,focus,frameOffset,fov,gelName,lightMeter,lit,measure,optics,polar,
  rad,ratios,readAngles,sceneObject,sensorHeight,setDepth,takingCamera,type BlockMode,type LampMode,type Studio,type Vec,walls
} from './state'
import { maskParts,maskMap } from './mask'
import { depthMap } from './depth'
import { builtIn, loadBuiltIn, loadModel, fit, romanColumn } from './subjects'
import { lines, rig } from './rigs'

const V=(p:Vec)=>new T.Vector3(...p)
const mix=T.MathUtils.lerp
const cubic=(t:number)=>t<.5?4*t*t*t:1-(-2*t+2)**3/2
const frameAspect=.75
// Compress the diagram's empty stand-to-subject distances, preserving angles.
// The lights, taking camera, inspector and exported coordinates stay in metres.
const diagramScale=.635
function displayDistance(s:Studio,dir:T.Vector3){
  return s.trueScale?1:.46*(1-.43*Math.max(0,dir.y)**2)
}
function marker(s:Studio,pos:T.Vector3,camera=false,inverse=false){
  const o=V(focus(s))
  const dir=pos.clone().sub(o).normalize()
  const k=s.trueScale?1:camera?displayDistance(s,dir):diagramScale
  return pos.clone().sub(o).multiplyScalar(inverse?1/k:k).add(o)
}

// r174's stock PCFSoft path ignores shadow.radius. Use a radius-dependent
// disk for broad light sources, keeping its interpolated PCF for hard light.
const original=T.ShaderChunk.shadowmap_pars_fragment
T.ShaderChunk.shadowmap_pars_fragment=original.replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',`
  #elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    if(shadowRadius>1.25){
      float sum=0.;
      float phi=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int k=0;k<16;k++){
        float r=sqrt((float(k)+.5)/16.)*shadowRadius;
        sum+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(phi),sin(phi))*r/shadowMapSize,shadowCoord.z);
        phi+=2.39996323;
      }
      return mix(1.,sum/16.,shadowIntensity);
    }`)
function sweep(){
  const pts:number[]=[],index:number[]=[]
  function row(y:number,z:number){
    const i=pts.length/3
    pts.push(-1.68,y,z,1.68,y,z)
    if(i)index.push(i-2,i-1,i,i,i-1,i+1)
  }
  row(0,2.4)
  for(let i=0;i<=32;i++){
    const a=i*Math.PI/64
    row(.52*(1-Math.cos(a)),-1.16-.52*Math.sin(a))
  }
  row(4,-1.68)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(index);g.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({roughness:.93,side:T.FrontSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;')
    shader.fragmentShader='varying vec3 localPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float falloff=dot(localPos.xy-vec2(-.22,1.16),localPos.xy-vec2(-.22,1.16));
      float center=exp(-falloff*1.28-localPos.z*localPos.z*.07);
      float ground=exp(-dot(localPos.xz,localPos.xz)*.95);
      totalEmissiveRadiance*=.46+1.15*center+.48*ground;
      totalEmissiveRadiance*=vec3(1.05,1.02,1.);
    `)
  }
  const wall=new T.Mesh(g,mat)
  wall.receiveShadow=true
  return wall
}
function coordinates(){
  const g=new T.Group(),ticks:number[]=[],rings:number[]=[],major:number[]=[]
  function at(a:number,r:number){return [Math.sin(a*rad)*r,.003,Math.cos(a*rad)*r]}
  for(let i=0;i<360;i++){
    for(const r of [.40,.755])rings.push(...at(i,r),...at(i+1,r))
    if(i%5===0)ticks.push(...at(i,.755),...at(i,.755-(i%45===0?.042:i%15===0?.026:.013)))
    if(i%45===0)major.push(...at(i,.263),...at(i,.755))
  }
  lines(g,rings,0xc2c4c6,.42);lines(g,ticks,0xc2c4c6,.48);lines(g,major,0xbdbdbd,.25)
  return g
}
function geometry(s:Studio){
  const d=stageSize(s),c=takingCamera(s)
  const meter=lightMeter(s)
  const key=keyLight(s,meter.lights),gobos=activeGobos(s),projecting=key>=0&&gobos.length>0
  // Keep the stock projection crisp, then widen the PCF disk as the panel approaches the lamp.
  const travel=Math.max(axisMin,...gobos.map(k=>goboAxis(s,k)))
  const shadowRadius=1+9*((travel-axisMin)/(axisMax-axisMin))**8
  const props=allObjectNames.map((_,i)=>objectPose(s,i,key))
  // Give the black sweep enough diffuse response to separate lit panes from its ambient floor.
  const wall=new T.Color(walls[s.backdrop])
  if(projecting&&s.backdrop==='black')wall.multiplyScalar(9)
  const baseLuminance=d.dist**2*16*1.95
  // SpotLight already divides intensity by distance squared. Convert the desired
  // illuminance at the subject back to source intensity exactly once.
  const distanceSq=props[boardStart].pos.distanceToSquared(V(focus(s)))
  return {
    rotation:s.rotation*rad,offset:new T.Vector2(...frameOffset(s,c)),
    props,bounce:baseLuminance*meter.bounce*Math.max(.01,distanceSq),key:meter.lights[0]?.i??0,
    wall,z:s.subjectZ,origin:focus(s),sensor:sensorHeight(c),
    camera:V(c.position),look:V(c.target),focal:c.focalLength,exposure:(c.iso/100)*(2.8/c.aperture)**2,
    lamps:s.lights.map((l,i)=>{
      const {angle,penumbra,radius,strength:output}=optics(l,s.category)
      const strength=lit(s,i)?output:0
      // Reference exposure is calibrated per stage. The narrower grid concentrates
      // its energy in the centre of the spot. Device power values stay unmodified.
      const color=lampColor(l,s.category)
      // Suppress unshadowed softbox fill only for the projecting lamp.
      const projector=projecting&&i===key
      return {pos:V(l.position),aim:V(l.target),color,angle,penumbra:projector?Math.min(.18,penumbra):penumbra,radius:projector?shadowRadius:radius,
        intensity:baseLuminance*strength,wrap:l.modifier==='softbox'?(projector?.06:.32):0,
        mod:['bare','softbox','grid'].indexOf(l.modifier),enabled:l.active,amount:strength?clamp((strength*22)**.26,.24,1.15):0}
    })
  }
}
type Frame=ReturnType<typeof geometry>
function blend(a:Frame,b:Frame,ms:number,intro:boolean):Frame{
  const t=cubic(clamp(ms/540,0,1))
  const lerp=(x:number,y:number)=>mix(x,y,t)
  const look=a.look.clone().lerp(b.look,t)
  const v1=a.camera.clone().sub(a.look),v2=b.camera.clone().sub(b.look)
  const distance=lerp(v1.length(),v2.length())
  const rotation=new T.Quaternion().setFromUnitVectors(v1.normalize(),v2.normalize())
  const camera=v1.applyQuaternion(new T.Quaternion().slerp(rotation,t)).multiplyScalar(distance).add(look)
  return {
    rotation:lerp(a.rotation,b.rotation),offset:a.offset.clone().lerp(b.offset,t),
    bounce:lerp(a.bounce,b.bounce),key:b.key,
    props:b.props.map((p,i)=>({pos:a.props[i].pos.clone().lerp(p.pos,t),size:lerp(a.props[i].size,p.size),
      rotation:a.props[i].rotation.clone().slerp(p.rotation,t),pivot:lerp(a.props[i].pivot,p.pivot)})),
    origin:a.origin.map((v,i)=>lerp(v,b.origin[i])) as Vec,sensor:lerp(a.sensor,b.sensor),wall:a.wall.clone().lerp(b.wall,t),z:lerp(a.z,b.z),camera,look,focal:lerp(a.focal,b.focal),exposure:lerp(a.exposure,b.exposure),
    lamps:b.lamps.map((l,i)=>{
      const m=a.lamps[i],enter=!m.enabled&&l.enabled,exit=m.enabled&&!l.enabled
      if(!m.enabled&&!l.enabled)return l
      const delay=intro?[80,160,230,300][i]:i*64
      const k=cubic(clamp((ms-delay)/(intro?560:540),0,1))
      const src=enter?l:m,dst=exit?m:l
      const p=measure(src.pos.toArray(),enter?b.origin:a.origin)
      const q=measure(dst.pos.toArray(),exit?a.origin:b.origin)
      const side=q.az<0?-1:1
      if(enter){p.dist*=2.25;p.az=side*96;p.el=Math.max(6,q.el*.45)}
      if(exit){q.dist*=2.25;q.az+=side*25;q.el=Math.max(6,p.el*.45)}
      const az=p.az+((q.az-p.az+540)%360-180)*k
      const origin=a.origin.map((v,j)=>mix(v,b.origin[j],k)) as Vec
      const pos=V(polar(origin,az,mix(p.el,q.el,k),mix(p.dist,q.dist,k)))
      return {pos,aim:src.aim.clone().lerp(dst.aim,k),color:src.color.clone().lerp(dst.color,k),
        angle:mix(src.angle,dst.angle,k),penumbra:mix(src.penumbra,dst.penumbra,k),radius:mix(src.radius,dst.radius,k),
        intensity:mix(m.intensity,l.intensity,k),wrap:mix(src.wrap,dst.wrap,k),mod:k<.5?src.mod:dst.mod,
        enabled:k<1||l.enabled,amount:mix(m.amount,l.amount,k)}
    })
  }
}

export class Stage {
  private scene=new T.Scene()
  private editor=new T.Group()
  private guides=new T.Group()
  private wall=sweep()
  private column=romanColumn()
  private holder=new T.Group()
  private bustProps=makeProps()
  private modelProps=makeProps(0)
  private props=this.bustProps
  private mannequin?:Awaited<ReturnType<typeof loadModel>>
  private loading?:Promise<void>
  private poseKey=''
  private posing=false
  private placeholder=new T.Group()
  private blocks:T.Group[]=[]
  private blockMode:BlockMode='translate'
  private orbitSurface=document.getElementById('orbit')!
  private tools=document.getElementById('sceneTools')!
  private inspector=document.getElementById('inspector')!
  private inset=document.getElementById('pip')!
  private tip=document.getElementById('tip')!
  private mini={x:0,y:0,w:0,h:0}
  private rings=coordinates()
  private orbitRing=new T.LineLoop(
    new T.BufferGeometry().setFromPoints(new T.EllipseCurve(0,0,1,1).getPoints(128)).rotateX(Math.PI/2),
    new T.LineBasicMaterial({color:0xff983f,transparent:true,opacity:.52,depthWrite:false}))
  private lampMode:LampMode='orbit'
  private render:T.WebGLRenderer
  private overview=new T.PerspectiveCamera(30,1,.01,90)
  private shot=new T.PerspectiveCamera(20,frameAspect,.005,100)
  private orbit:OrbitControls
  private transform:TransformControls
  private handle=new T.Group()
  private lights=Array.from({length:4},()=>({spot:new T.SpotLight(),fill:new T.PointLight()}))
  private bounce=new T.SpotLight(0xffffff,0,0,1.35,1,2)
  private equipment=[0,1,2,3,4,secondPick].map(rig)
  private dome=new T.HemisphereLight(0xfffdf8,0xc0c7d6,.15)
  private subject?:T.Object3D
  private david=builtIn()
  private current:Frame
  private from?:Frame
  private start=0
  private destination?:Frame
  private intro=false
  private landing?:T.Vector3
  private ambient=1
  private pending:Promise<void>
  private scheduled=false
  private w=1
  private h=1
  private selected=-1
  private isMoving=false
  private ray=new T.Raycaster()
  private labels:HTMLElement[]
  private degrees:HTMLElement[]
  private box={x:0,y:0,w:0,h:0}
  private shadowDirty=true
  private framed=true
  preview=()=>this.state
  cuePoint:()=>Vec|undefined=()=>undefined
  onpick=(id:number)=>{}
  onedit=()=>{}
  onsettled=()=>{}
  showcase?:{scene:Studio,frame:()=>{yaw:number,zoom:number,space:number,moving:boolean}}
  get state(){return this.showcase?.scene??this.studio}

  constructor(private studio:Studio,private canvas:HTMLCanvasElement,private pip:HTMLElement,private layer:HTMLElement){
    const state=this.studio
    const r=this.render=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    r.setPixelRatio(Math.min(2,window.devicePixelRatio))
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
    r.toneMapping=T.ACESFilmicToneMapping
    r.setClearColor(0x0b0c0e)
    this.current=geometry(state)
    // An aligned panel can cross the viewfinder, especially with a frontal key.
    // Skip only its camera draw, keeping the separate Three shadow pass and
    // overview picking intact. Manually displaced objects can still enter the shot.
    for(const set of [this.bustProps,this.modelProps])set.forEach((group,i)=>{
      if(i<goboStart)return
      for(const mesh of group.children){
        mesh.onBeforeRender=(_r,_s,camera,geo)=>{
          if(camera===this.shot&&sceneObject(this.state,i).offset.every(n=>n===0))geo.setDrawRange(0,0)
        }
        mesh.onAfterRender=(_r,_s,_c,geo)=>geo.setDrawRange(0,Infinity)
      }
    })
    this.overview.layers.enable(beamLayer)
    this.scene.add(this.wall,this.holder,this.dome,this.editor,this.handle,this.bounce,this.bounce.target,...this.props)
    this.editor.add(this.guides)
    this.holder.add(this.column);this.holder.userData.pick=5
    this.guides.add(this.rings,this.orbitRing)
    const grid=new T.GridHelper(32,128,0x383839,0x343435)
    grid.material.transparent=true;grid.material.opacity=.5;grid.position.y=-.003
    this.guides.add(grid)
    const ground=meshFloor()
    this.editor.add(ground)
    this.scene.fog=new T.FogExp2(0x111214,.05)
    this.equipment.forEach(({root})=>this.editor.add(root))
    this.lights.forEach(({spot,fill})=>{
      spot.castShadow=true;spot.shadow.mapSize.set(2048,2048)
      spot.decay=fill.decay=2;spot.shadow.camera.near=.025;spot.shadow.camera.far=24
      spot.shadow.bias=-.000014;spot.shadow.autoUpdate=false
      this.scene.add(spot,spot.target,fill)
    })
    const addLabel=(cls:string)=>{
      const tag=document.createElement('div');tag.className=cls;this.layer.append(tag);return tag
    }
    this.labels=this.equipment.map((_,i)=>{
      const tag=addLabel('annotation')
      tag.dataset.agentId=i===5?'stage-camera-2':i===4?'stage-camera':'stage-light-'+'ABCD'[i]
      tag.ariaLabel=i>=4?'选择相机 '+(i-3):'选择 '+'ABCD'[i]+' 组灯'
      tag.setAttribute('role','button');tag.tabIndex=0
      tag.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tag.click()}}
      tag.onclick=()=>this.onpick(this.equipment[i].root.userData.pick);return tag
    })
    this.degrees=[0,-45,-90,135,45,-135,90].map(a=>{
      const tag=addLabel('degree');tag.textContent=Math.abs(a)+'°';return tag
    })
    this.orbit=new OrbitControls(this.overview,this.orbitSurface)
    this.orbit.enableDamping=true;this.orbit.dampingFactor=.14;this.orbit.maxPolarAngle=Math.PI*.493
    this.orbit.addEventListener('change',()=>this.invalidate())
    this.orbit.addEventListener('start',()=>{this.framed=false;this.landing=undefined})
    this.transform=new TransformControls(this.overview,this.orbitSurface)
    this.transform.setSize(.68)
    this.guides.add(this.transform.getHelper())
    this.transform.addEventListener('dragging-changed',e=>{
      this.orbit.enabled=!e.value
      if(e.value)this.isMoving=true
      else this.updateHandle()
    })
    this.transform.addEventListener('change',()=>this.invalidate())
    this.transform.addEventListener('objectChange',()=>this.drag())
    let x=0,y=0,framed=false
    this.orbitSurface.addEventListener('pointerdown',e=>{
      framed=this.framed
      x=e.clientX;y=e.clientY;this.isMoving=!e.isPrimary
    },true)
    this.orbitSurface.addEventListener('pointerup',e=>{
      if(!this.isMoving&&Math.hypot(e.clientX-x,e.clientY-y)<5){
        this.framed=framed
        this.pick(e)
      }
    })
    this.pending=loadBuiltIn().then(asset=>{
      const visible=this.subject===this.david
      this.david=asset
      if(visible){this.replaceSubject(undefined,false);this.invalidate()}
    }).catch(error=>console.warn('内置模型加载失败，保留程序化模型',error))
    this.replaceSubject()
    this.resize()
    this.resetView(state.orbit)
    new ResizeObserver(()=>this.resize()).observe(canvas.parentElement!)
    new ResizeObserver(()=>this.resize()).observe(pip)
    this.refresh()
  }
  resize(){
    const b=this.canvas.parentElement!.getBoundingClientRect()
    const resized=this.w!==Math.round(b.width)||this.h!==Math.round(b.height)
    this.w=Math.round(b.width);this.h=Math.round(b.height)

    if(!this.w||!this.h)return
    if(resized)this.render.setSize(this.w,this.h,false)
    if(this.showcase){this.invalidate();return}
    const p=this.pip.getBoundingClientRect()
    this.box={x:Math.round(p.left-b.left),y:Math.round(b.bottom-p.bottom),w:Math.round(p.width),h:Math.round(p.height)}
    const m=this.orbitSurface.getBoundingClientRect()
    this.mini={x:Math.round(m.left-b.left),y:Math.round(b.bottom-m.bottom),w:Math.round(m.width),h:Math.round(m.height)}
    this.overview.aspect=m.width&&m.height?m.width/m.height:this.w/this.h
    this.overview.updateProjectionMatrix()
    if((resized||this.framedAspect!==this.overview.aspect)&&this.framed)this.resetView()
    this.invalidate()
  }
  private framedAspect=1
  resetView(saved?:Studio['orbit']){
    this.landing=undefined
    const s=stageSize(this.state).scale
    const real=this.state.trueScale
    // Leave space for the viewfinder when the controls shorten the stage.
    const inset=this.preview().swapped
    const narrow=!inset&&this.w<880
    const aspect=this.framedAspect=this.overview.aspect
    const distance=real?Math.max(narrow?7.6:6.22,6.58/aspect):Math.max(narrow?5.6:4.6,5.15/aspect)
    const dist=(this.state.subjectMode==='model'?1.29:1)*distance
    this.framed=!saved
    this.orbit.minDistance=.5*s;this.orbit.maxDistance=13*s
    const sheet=!inset&&this.w<580&&this.h<490
    const center=(real?1.08:.98)+(sheet?.32*s:0)
    this.orbit.target.set((this.state.subjectMode==='model'?.38:.22)+(sheet?.14*s:0),center,0)
    const side=inset?.32:narrow?.29:.41
    this.overview.position.set(-side*dist,center+.095*dist,Math.sqrt(1-side**2)*dist)
    if(saved){this.overview.position.fromArray(saved.position);this.orbit.target.fromArray(saved.target)}
    this.orbit.update();this.invalidate()
  }
  orbitData(){
    const view=this.landing?this.landing.clone().add(this.orbit.target):this.overview.position
    return {position:view.toArray(),target:this.orbit.target.toArray()}
  }
  async ready(){
    await this.pending
    if(this.state.subjectMode==='model')await this.loading
  }
  replaceSubject(model?:T.Object3D,refresh=true){
    this.shadowDirty=true
    this.subject?.removeFromParent()
    const portrait=this.state.subjectMode==='model'
    this.column.visible=!portrait
    this.wall.scale.set(1.95,1,1).multiplyScalar(stageSize(this.state).scale)
    this.rings.scale.setScalar(stageSize(this.state).scale)
    const props=portrait?this.modelProps:this.bustProps
    if(this.props!==props){
      this.scene.remove(...this.props);this.props=props;this.scene.add(...props)
    }
    if(portrait&&!this.loading){
      this.loading=loadModel().then(rig=>{
        this.mannequin=rig
        if(this.state.subjectMode==='model')this.replaceSubject()
      }).catch(()=>{
        this.loading=undefined
        if(this.state.subjectMode==='model')this.onModelError()
      })
    }
    this.subject=portrait?(this.mannequin?.root??this.placeholder):model?fit(model):this.david
    if(!portrait)this.subject.position.y=dims.medium.base
    this.poseKey='';this.posing=false
    this.subject.rotation.y=this.current.rotation
    this.holder.add(this.subject)
    if(refresh)this.refresh()
  }
  onModelError=()=>{}
  private updatePose(animate:boolean){
    if(!this.mannequin||this.subject!==this.mannequin.root)return
    const key=JSON.stringify(this.state.posture)
    if(key===this.poseKey&&!this.posing)return
    this.mannequin.target(this.state.posture)
    this.posing=animate&&!!this.poseKey
    this.poseKey=key
    if(!this.posing)this.mannequin.sample(1)
    this.shadowDirty=true
  }
  private pick(e:PointerEvent){
    const b=this.orbitSurface.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height),this.overview)
    for(const hit of this.ray.intersectObjects([this.holder,...this.props,...this.blocks,...this.equipment.map(s=>s.root)])){
      let o:T.Object3D|null=hit.object,id=-1
      while(o){
        if(!o.visible||o.userData.ignore){id=-1;break}
        if(o.userData.pick!==undefined)id=o.userData.pick
        o=o.parent
      }
      if(id>=0){this.onpick(id);return}
    }
    this.onpick(-1)
  }
  select(id:number,mode:LampMode='orbit',blockMode:BlockMode='translate'){
    this.selected=id;this.lampMode=mode;this.blockMode=blockMode;this.updateHandle();this.invalidate()
  }
  private updateHandle(){
    if(this.transform.dragging)return
    const id=this.selected,s=this.state
    this.orbitRing.visible=s.helpers&&id>=0&&(id<4||cameraPick(id))&&this.lampMode==='orbit'
    if(this.orbitRing.visible){
      const p=marker(s,V(cameraPick(id)?takingCamera(s).position:s.lights[id].position),cameraPick(id))
      this.orbitRing.position.set(0,p.y,s.subjectZ)
      this.orbitRing.scale.setScalar(Math.hypot(p.x,p.z-s.subjectZ))
    }
    if(id<0||!s.helpers||this.orbitRing.visible){this.transform.detach();return}
    this.transform.showX=this.transform.showY=id!==5
    this.handle.scale.setScalar(1)
    if(id>=blockStart){
      placeBlock(this.handle,s.blocks[id-blockStart],s)
      this.transform.setMode(this.blockMode)
    }else if(id>=6&&!cameraPick(id)){
      const p=this.current.props[id-6]
      this.handle.position.copy(p.pos);this.handle.quaternion.copy(p.rotation)
      this.transform.setMode(this.blockMode==='rotate'?'rotate':'translate')
    }else if(id===5){
      this.handle.position.copy(V(focus(s)));this.handle.quaternion.identity()
      this.transform.setMode('translate')
    }else{
      const q=cameraPick(id)?takingCamera(s):s.lights[id]
      this.handle.position.copy(marker(s,V(q.position),cameraPick(id)));this.handle.lookAt(V(q.target).sub(V(q.position)).add(this.handle.position))
      this.transform.setMode(q.autoAim?'translate':'rotate')
    }
    this.transform.attach(this.handle)
  }
  private drag(){
    const s=this.state,id=this.selected,d=stageSize(s)
    if(id<0)return
    if(id>=blockStart){
      transformBlock(s.blocks[id-blockStart],this.handle,s,this.blockMode)
    }else if(id>=6&&!cameraPick(id)){
      transformObject(s,id-6,this.handle,this.blockMode==='rotate'?'rotate':'translate')
    }else if(id===5)setDepth(s,clamp(this.handle.position.z,-d.scale*1.02,d.scale*.85))
    else{
      const q=cameraPick(id)?takingCamera(s):s.lights[id]
      if(q.autoAim){
        const pos=marker(s,this.handle.position,cameraPick(id),true)
        pos.y=Math.max(.05*d.scale,pos.y);pos.z=Math.max(-1.65*d.scale,pos.z)
        q.position=pos.toArray();q.target=focus(s)
      }else{
        const distance=V(q.position).distanceTo(V(q.target))
        q.target=V(q.position).addScaledVector(this.handle.getWorldDirection(new T.Vector3()),distance).toArray()
      }
      if(cameraPick(id))takingCamera(s).pose=null
      else {
        const lamp=s.lights[id]
        readAngles(lamp)
        if(!lamp.autoAim)direct(lamp,lamp.pitch,lamp.yaw)
      }
    }
    s.presetId=null;this.refresh();this.onedit()
  }
  replay(saved?:Studio['orbit']){
    this.updatePose(false)
    this.syncBlocks()
    this.resetView(saved)
    this.landing=this.overview.position.clone().sub(this.orbit.target)
    this.destination=geometry(this.preview())
    this.from=geometry(this.preview())
    this.from.bounce=0
    for(const l of this.from.lamps){l.enabled=false;l.amount=l.intensity=0}
    this.intro=true;this.start=0;this.invalidate()
  }
  refresh(animate=false){
    this.updatePose(animate)
    this.syncBlocks()
    if(this.landing)this.overview.position.copy(this.landing).add(this.orbit.target)
    this.landing=undefined;this.intro=false;this.ambient=1
    this.destination=geometry(this.showcase?.scene??this.preview())
    if(animate){this.from=this.current;this.start=performance.now()}
    else {this.from=undefined;this.current=this.destination}
    this.applyFrame();this.updateHandle();this.invalidate()
  }
  private syncBlocks(){
    const s=this.state
    while(this.blocks.length>s.blocks.length){
      this.scene.remove(this.blocks.pop()!);this.shadowDirty=true
    }
    s.blocks.forEach((b,i)=>{
      let g=this.blocks[i]
      if(g?.userData.shape!==b.shape){
        if(g)this.scene.remove(g)
        g=this.blocks[i]=makeBlock(b.shape)
        g.userData={shape:b.shape,pick:blockStart+i}
        this.scene.add(g);this.shadowDirty=true
      }
      const previous=g.matrix.clone()
      placeBlock(g,b,s);g.updateMatrix()
      if(!previous.equals(g.matrix))this.shadowDirty=true
    })
  }
  private applyFrame(){
    const f=this.current,s=this.state,d=stageSize(s),scale=d.scale
    this.wall.material.color.copy(f.wall)
    if(this.holder.position.z!==f.z)this.shadowDirty=true
    this.holder.position.z=this.rings.position.z=f.z
    if(this.subject!.rotation.y!==f.rotation)this.shadowDirty=true
    this.subject!.rotation.y=f.rotation
    this.props.forEach((g,i)=>{
      const {pos,size,rotation,pivot}=f.props[i]
      const origin=new T.Vector3(0,-pivot,0).applyQuaternion(rotation).add(pos)
      if(g.scale.x!==size||size&&(!g.position.equals(origin)||!g.quaternion.equals(rotation)))this.shadowDirty=true
      g.visible=size>0;g.position.copy(origin);g.scale.setScalar(size);g.quaternion.copy(rotation)
      if(i>=boardStart&&i<goboStart&&g.visible)g.userData.place(pos.y/size)
    })
    this.bounce.position.copy(f.props[boardStart].pos)
    this.bounce.target.position.fromArray(f.origin)
    this.bounce.color.copy(f.lamps[f.key].color)
    this.bounce.intensity=f.lamps[f.key].intensity>0?f.bounce:0
    this.guides.visible=s.helpers
    this.shot.fov=fov(f.focal,f.sensor)
    this.shot.position.copy(f.camera);this.shot.lookAt(f.look);this.projectShot()
    // Animate the viewfinder between cameras without moving either physical rig.
    for(const [index,c] of [s.camera,s.secondCamera].entries()){
      const r=this.equipment[4+index]
      r.root.visible=!!c&&(s.pro||index===s.activeCamera)
      if(!c)continue
      const pos=V(c.position),display=marker(s,pos,true)
      const k=displayDistance(s,pos.clone().sub(V(focus(s))).normalize())
      const angle=2*Math.atan(sensorHeight(c)/(2*c.focalLength*k))
      r.place(display,display.clone().addScaledVector(V(c.target).sub(pos),k),scale,
        0,f.wall,0,false,s.helpers&&s.activeCamera===index,angle,ratios[s.ratio],f.offset)
    }
    f.lamps.forEach((l,i)=>{
      const {spot,fill}=this.lights[i]
      const dirty=!spot.position.equals(l.pos)||!spot.target.position.equals(l.aim)||spot.angle!==l.angle||!spot.shadow.map||this.shadowDirty||(!spot.intensity&&l.intensity>0)
      spot.position.copy(l.pos);spot.target.position.copy(l.aim)
      spot.color.copy(l.color);spot.angle=l.angle;spot.penumbra=l.penumbra;spot.intensity=l.intensity
      spot.shadow.radius=l.radius;spot.shadow.normalBias=.00037*scale
      spot.shadow.focus=l.angle>.8?.83:1
      spot.shadow.needsUpdate=l.intensity>0&&(spot.shadow.needsUpdate||dirty)
      if(spot.shadow.needsUpdate)this.render.shadowMap.needsUpdate=true
      fill.position.copy(l.pos).lerp(l.aim,.32)
      fill.position.x=mix(fill.position.x,l.aim.x,.85)
      fill.position.y=mix(fill.position.y,l.aim.y,.89)
      // Keep wrap light outside the subject for grazing and overhead softboxes.
      const separation=fill.position.distanceTo(l.aim),minimum=l.pos.distanceTo(l.aim)*.39
      if(separation<minimum&&separation>0)fill.position.sub(l.aim).setLength(minimum).add(l.aim)
      fill.color.copy(l.color);fill.intensity=l.intensity*l.wrap*.084
      fill.distance=d.dist*1.12
      const r=this.equipment[i]
      r.root.visible=l.enabled
      if(!l.enabled)return
      const pos=marker(s,l.pos)
      r.place(pos,pos.clone().add(l.aim.clone().sub(l.pos).multiplyScalar(s.trueScale?1:diagramScale)),scale,l.mod,l.color,l.amount,s.beams&&l.amount>0,s.helpers,0,0)
    })
  }
  private projectShot(){
    const o=this.current.offset
    // An off-axis frustum keeps verticals parallel and shifts by exact fractions of the frame.
    this.shot.setViewOffset(ratios[this.state.ratio],1,-o.x*ratios[this.state.ratio],-o.y,ratios[this.state.ratio],1)
  }
  private annotate(){
    const s=this.state,scale=stageSize(s).scale
    const cue=document.getElementById('cue')!
    if(!cue.hidden){
      const point=this.cuePoint()
      const p=point?V(point).applyAxisAngle(new T.Vector3(0,1,0),this.current.rotation)
        .add(V(this.current.origin)).project(this.shot):null
      const visible=p&&Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1
      cue.classList.toggle('marked',!!visible)
      if(visible){
        const x=50*(1+p.x),y=50*(1-p.y)
        const line=cue.querySelector('line')!
        cue.classList.toggle('right',x>=50)
        line.setAttribute('x1',x>=50?'80':'20')
        line.setAttribute('x2',String(x));line.setAttribute('y2',String(y))
        cue.style.setProperty('--x',x+'%');cue.style.setProperty('--y',y+'%')
      }
    }
    this.layer.hidden=!s.helpers||this.preview().swapped
    if(this.layer.hidden)return
    const project=(pos:T.Vector3)=>{
      const p=pos.clone().project(this.overview)
      return {x:(p.x+1)*this.w/2,y:(1-p.y)*this.h/2,visible:Math.abs(p.z)<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1}
    }
    const ob=V(focus(s))
    const small=this.w<580
    const boxes=[this.tools,this.inset,this.inspector,this.tip]
      .filter(el=>el.offsetParent===this.layer.offsetParent)
      .map(el=>[el.offsetLeft,el.offsetTop,el.offsetLeft+el.offsetWidth,el.offsetTop+el.offsetHeight])
    const face=project(ob)
    const radius=clamp(this.h*scale/this.overview.position.distanceTo(ob)*.52,24,90)
    boxes.push([face.x-radius,face.y-radius*1.6,face.x+radius,face.y+radius])
    const free=(x:number,y:number,w:number,h:number)=>x>3&&x+w<this.w-3&&y>3&&y+h<this.h-3&&
      boxes.every(([left,top,right,bottom])=>x+w+3<left||x>right+3||y+h+3<top||y>bottom+3)
    const compact=this.w<880||s.lights.filter(l=>l.active).length>2
    this.labels.forEach((tag,i)=>{
      const cam=i>=4,l=s.lights[i],r=this.equipment[i],p=project(r.head.position)
      tag.hidden=!p.visible||!r.root.visible
      if(tag.hidden)return
      const a=cam?'':Math.abs(Math.round(measure(r.head.position.toArray(),ob.toArray()).az))
      const txt=small?(cam?(s.pro?'机位 '+(i-3):'相机'):'ABCD'[i]):cam?'相机'+(s.pro&&s.secondCamera?' '+(i-3):'')+' · '+Math.round((i===4?s.camera:s.secondCamera!).focalLength)+'mm':
        compact?'ABCD'[i]+' · '+a+'°':'ABCD'[i]+'  ·  '+({bare:'裸灯',softbox:'柔光箱',grid:'蜂巢'}[l.modifier])+(l.gel==='none'?'':' + '+gelName(l))+'   '+a+'°'
      if(tag.textContent!==txt)tag.textContent=txt
      // Try the two sides of the anchor first, then stack nearby labels
      // vertically. Never leave an invisible hit target under a panel.
      const w=tag.offsetWidth,h=tag.offsetHeight,side=p.x>this.w/2?1:-1
      const offset=small?12:cam?32:clamp(this.h*scale/this.overview.position.distanceTo(r.head.position)*.34,35,100)
      let placed=false
      for(const row of [0,1,-1,2,-2,3]){
        for(const dir of [side,-side]){
          const x=clamp(p.x+dir*(w/2+12)-w/2,5,this.w-w-5)
          const y=clamp(p.y-offset-h+row*(h+5),5,this.h-h-5)
          if(!free(x,y,w,h))continue
          boxes.push([x,y,x+w,y+h])
          tag.style.left=x+'px'
          tag.style.top=y+'px'
          const dx=p.x-x-w/2,dy=p.y-y-h/2
          const gap=small&&!cam?12:Math.min(w/2/Math.max(.01,Math.abs(dx)),10/Math.max(.01,Math.abs(dy)))*Math.hypot(dx,dy)
          tag.style.setProperty('--angle',Math.atan2(dy,dx)+'rad')
          tag.style.setProperty('--gap',gap+'px')
          tag.style.setProperty('--length',Math.max(0,Math.hypot(dx,dy)-gap-5)+'px')
          placed=true
          break
        }
        if(placed)break
      }
      tag.hidden=!placed
      tag.classList.toggle('selected',r.root.userData.pick===this.selected||!!s.secondCamera&&i===4+s.activeCamera)
    })
    this.degrees.forEach((tag,i)=>{
      const a=[0,-45,-90,135,45,-135,90][i]*rad
      const p=project(new T.Vector3(.815*this.rings.scale.x*Math.sin(a),.007,.815*this.rings.scale.x*Math.cos(a)+this.current.z))
      tag.hidden=!p.visible||!free(p.x-14,p.y-7,28,14)
      if(!tag.hidden)boxes.push([p.x-14,p.y-7,p.x+14,p.y+7])
      tag.style.left=p.x+'px';tag.style.top=p.y+'px'
    })
  }
  invalidate(){
    if(this.scheduled)return
    this.scheduled=true
    requestAnimationFrame(()=>{this.scheduled=false;this.draw()})
  }
  private setPhoto(on:boolean){
    this.editor.visible=!on
    this.render.toneMappingExposure=on?this.current.exposure:1.04
    const ambient=on?this.ambient*Math.min(1,this.current.lamps.reduce((sum,l)=>sum+l.amount,0)*5):this.ambient
    this.wall.material.emissive.setScalar((on?.016:.029)*ambient)
    this.dome.intensity=(on?.288:.36)*ambient
    if(this.scene.fog instanceof T.FogExp2)this.scene.fog.density=on?0:.045/stageSize(this.state).scale
  }
  private drawShowcase(){
    const {yaw,zoom,space,moving}=this.showcase!.frame()
    const {camera,look}=this.current
    const shot=this.shot
    shot.position.copy(camera).sub(look).applyAxisAngle(new T.Vector3(0,1,0),yaw).add(look)
    shot.lookAt(look)
    // Frame the crown and chin in the space above the copy. Let the shoulders
    // fall into the gradient. Never change the physical camera or its recipe.
    const span=Math.max(.4*this.h/space,.345*this.h/this.w)/zoom
    shot.fov=fov(camera.distanceTo(look),span)
    const top=(dims.medium.base+dims.medium.height-look.y)/span+(this.w<this.h?.09:.064)
    // The centre of David's head is a little left of the plinth.
    shot.setViewOffset(this.w,this.h,-.022*this.h/span,(.5-top)*this.h,this.w,this.h)
    const r=this.render
    r.setScissorTest(false);r.setViewport(0,0,this.w,this.h)
    this.setPhoto(true)
    this.dome.intensity=.12
    r.render(this.scene,shot)
    this.shadowDirty=false
    if(moving)this.invalidate()
  }
  private draw(){
    if(this.from){
      const now=performance.now()
      if(!this.start)this.start=now
      const ms=now-this.start,done=ms>=(this.intro?920:740)
      if(this.intro){
        const k=1-clamp(ms/920,0,1)
        this.ambient=1-.74*k*k
        if(this.landing){
          const offset=this.landing.clone().applyAxisAngle(new T.Vector3(0,1,0),-.65*k*k)
          offset.y+=offset.length()*.38*k*k
          this.overview.position.copy(offset.multiplyScalar(1+1.2*k*k*k)).add(this.orbit.target)
        }
      }
      if(this.posing){
        this.mannequin!.sample(cubic(clamp(ms/540,0,1)))
        this.shadowDirty=true
        this.posing=ms<540
      }
      this.current=done?this.destination!:blend(this.from,this.destination!,ms,this.intro)
      this.applyFrame()
      if(done){this.from=undefined;this.landing=undefined;this.intro=false;this.updateHandle();this.onsettled()}
      else this.invalidate()
    }
    if(this.showcase){this.drawShowcase();return}
    this.orbit.update()
    const r=this.render,b=this.box
    const viewport=(box:typeof b,photo:boolean)=>{
      if(!box.w||!box.h)return
      r.setViewport(box.x,box.y,box.w,box.h);r.setScissor(box.x,box.y,box.w,box.h);r.setScissorTest(true)
      this.setPhoto(photo);r.render(this.scene,photo?this.shot:this.overview)
    }
    if(this.preview().swapped){
      r.setScissorTest(false);r.clear()
      viewport(b,true);viewport(this.mini,false)
    }else{
      viewport(this.mini,false);viewport(b,true)
    }
    this.annotate();r.setScissorTest(false);this.setPhoto(false)
    this.shadowDirty=false
  }
  get animating(){return !!this.from}
  async settled(){
    await this.ready()
    while(this.from)await new Promise(requestAnimationFrame)
  }
  capture(width:number,height:number,pass:'lighting'|'depth'|'mask'|'lit-mask'='lighting'){
    if(this.from)this.refresh()
    const r=this.render,ratio=r.getPixelRatio()
    try{
      r.setPixelRatio(1);r.setSize(width,height,false);r.setScissorTest(false);r.setViewport(0,0,width,height)
      this.projectShot();this.setPhoto(true)
      if(pass==='mask'||pass==='lit-mask'){
        const mode=pass==='mask'?'flat':'lit'
        const regions:Parameters<typeof maskMap>[5]={
          subject:[this.subject!],base:[this.column],foreground:[],rear:[],background:[this.wall]
        }
        const {props,blocks}=maskParts(this.preview(),mode)
        for(const {color,index} of props)(regions[color]??=[]).push(this.props[index])
        for(const {color,index} of blocks)(regions[color]??=[]).push(this.blocks[index])
        return maskMap(r,this.scene,this.shot,width,height,regions,mode)
      }
      if(pass==='depth')return depthMap(r,this.scene,this.shot,width,height)
      r.render(this.scene,this.shot)
      const out=document.createElement('canvas')
      out.width=width;out.height=height
      out.getContext('2d')!.drawImage(this.canvas,0,0)
      return out
    }finally{
      r.setPixelRatio(ratio);r.setSize(this.w,this.h,false);this.draw()
    }
  }
}
function meshFloor(){
  const g=new T.Mesh(new T.PlaneGeometry(65,65),new T.MeshBasicMaterial({color:0x131416,toneMapped:false}))
  g.rotation.x=-Math.PI/2;g.position.y=-.005
  return g
}
