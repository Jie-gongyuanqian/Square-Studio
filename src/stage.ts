import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { makeProps,propOrigin } from './props'
import { maskMap } from './mask'
import { depthMap } from './depth'
import { ratios,dims, type Size, type Studio, type Vec, lit, polar, gelName, readAngles, direct, fov, sensorHeight, optics, walls, focus, measure, setDepth, clamp, rad } from './state'
import { builtIn, loadBuiltIn, fit, solid } from './subjects'
import { lines, rig } from './rigs'

const V=(p:Vec)=>new T.Vector3(...p)
const mix=T.MathUtils.lerp
const cubic=(t:number)=>t<.5?4*t*t*t:1-(-2*t+2)**3/2
const frameAspect=.75
// Compress the diagram's empty stand-to-subject distances, preserving angles.
// The lights, taking camera, inspector and exported coordinates stay in metres.
const diagramScale={medium:.635,small:.59,large:.86}
const cameraScale={medium:.46,small:.76,large:.38}
function displayDistance(s:Studio,dir:T.Vector3){
  return s.trueScale?1:cameraScale[s.subjectSize]*(1-.43*Math.max(0,dir.y)**2)
}
function marker(s:Studio,pos:T.Vector3,camera=false,inverse=false){
  const o=V(focus(s,camera))
  const dir=pos.clone().sub(o).normalize()
  const k=s.trueScale?1:camera?displayDistance(s,dir):diagramScale[s.subjectSize]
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
      float falloff=dot(localPos.xy-vec2(-.22,.45),localPos.xy-vec2(-.22,.45));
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
function pad(){
  const group=new T.Group()
  const m=new T.MeshStandardMaterial({color:0x292929,roughness:.69,metalness:.26})
  const base=solid(new T.CylinderGeometry(1,.998,.965,100),m);base.position.y=.4825
  const lid=solid(new T.CylinderGeometry(.988,1,.035,100),new T.MeshStandardMaterial({color:0x41403e,roughness:.63}))
  lid.position.y=.9825;group.add(base,lid)
  return group
}
function geometry(s:Studio){
  const d=dims[s.subjectSize]
  return {
    rotation:s.rotation*rad,offset:new T.Vector2(...s.compositionOffset),
    props:s.props.map((p,i)=>({pos:propOrigin(s,i).addScaledVector(V(p.offset),d.height),size:p.on?d.height:0})),
    wall:new T.Color(walls[s.backdrop]),z:s.subjectZ,origin:focus(s),sensor:sensorHeight(s.camera),
    camera:V(s.camera.position),look:V(s.camera.target),focal:s.camera.focalLength,
    lamps:s.lights.map((l,i)=>{
      const {angle,penumbra,radius,strength:output}=optics(l,s.category)
      const strength=lit(s,i)?output:0
      // Reference exposure is calibrated per stage. The narrower grid concentrates
      // its energy in the centre of the spot. Device power values stay unmodified.
      const baseLuminance=d.dist**2*16*2.65
      const color=new T.Color(l.gelHex)
      if(s.category==='led'){
        const warm=l.kelvin<=5600
        color.multiply(new T.Color(0xffffff).lerp(new T.Color(warm?0xffa75b:0xc4deff),Math.abs(l.kelvin-5600)/(warm?2900:900)))
      }
      return {pos:V(l.position),aim:V(l.target),color,angle,penumbra,radius,
        intensity:baseLuminance*strength,wrap:l.modifier==='softbox'?.32:0,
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
    props:b.props.map((p,i)=>({pos:a.props[i].pos.clone().lerp(p.pos,t),size:lerp(a.props[i].size,p.size)})),
    origin:a.origin.map((v,i)=>lerp(v,b.origin[i])) as Vec,sensor:b.sensor,wall:a.wall.clone().lerp(b.wall,t),z:lerp(a.z,b.z),camera,look,focal:lerp(a.focal,b.focal),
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
  private floorPad=pad()
  private holder=new T.Group()
  private props=makeProps()
  private orbitSurface=document.getElementById('orbit')!
  private mini={x:0,y:0,w:0,h:0}
  private rings=coordinates()
  private render:T.WebGLRenderer
  private overview=new T.PerspectiveCamera(30,1,.01,90)
  private shot=new T.PerspectiveCamera(20,frameAspect,.005,100)
  private orbit:OrbitControls
  private transform:TransformControls
  private handle=new T.Group()
  private lights=Array.from({length:4},()=>({spot:new T.SpotLight(),fill:new T.PointLight()}))
  private equipment=Array.from({length:5},(_,i)=>rig(i))
  private dome=new T.HemisphereLight(0xfffdf8,0xc0c7d6,.15)
  private subject?:T.Object3D
  private cache=new Map<Size,T.Object3D>()
  private current:Frame
  private from?:Frame
  private start=0
  private destination?:Frame
  private intro=false
  private landing?:T.Vector3
  private ambient=1
  private pending=new Map<Size,Promise<void>>()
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
  onpick=(id:number)=>{}
  onedit=()=>{}
  onsettled=()=>{}
  constructor(public state:Studio,private canvas:HTMLCanvasElement,private pip:HTMLElement,private layer:HTMLElement){
    const r=this.render=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    r.setPixelRatio(Math.min(2,window.devicePixelRatio))
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
    r.toneMapping=T.ACESFilmicToneMapping
    r.setClearColor(0x111214)
    this.current=geometry(state)
    this.scene.add(this.wall,this.holder,this.dome,this.editor,this.handle,...this.props)
    this.editor.add(this.guides)
    this.holder.add(this.floorPad);this.holder.userData.pick=5
    this.guides.add(this.rings)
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
      tag.dataset.agentId=i===4?'stage-camera':'stage-light-'+'ABCD'[i]
      tag.ariaLabel=i===4?'选择相机':'选择 '+'ABCD'[i]+' 组灯'
      tag.setAttribute('role','button');tag.tabIndex=0
      tag.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tag.click()}}
      tag.onclick=()=>this.onpick(i);return tag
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
    let x=0,y=0
    this.orbitSurface.addEventListener('pointerdown',e=>{x=e.clientX;y=e.clientY;this.isMoving=false},true)
    this.orbitSurface.addEventListener('pointerup',e=>{
      if(!this.isMoving&&Math.hypot(e.clientX-x,e.clientY-y)<5)this.pick(e)
    })
    this.replaceSubject()
    this.resize()
    this.resetView(state.orbit)
    new ResizeObserver(()=>this.resize()).observe(canvas.parentElement!)
    new ResizeObserver(()=>this.resize()).observe(pip)
    this.refresh()
  }
  resize(){
    const b=this.canvas.parentElement!.getBoundingClientRect(),p=this.pip.getBoundingClientRect()
    const resized=this.w!==Math.round(b.width)||this.h!==Math.round(b.height)
    this.w=Math.round(b.width);this.h=Math.round(b.height)

    if(!this.w||!this.h)return
    this.box={x:Math.round(p.left-b.left),y:Math.round(b.bottom-p.bottom),w:Math.round(p.width),h:Math.round(p.height)}
    const x=this.box.x-9,y=this.h-this.box.y+67
    this.layer.style.clipPath='polygon(0 0,'+x+'px 0,'+x+'px '+y+'px,100% '+y+'px,100% 100%,0 100%)'
    if(resized)this.render.setSize(this.w,this.h,false)
    const m=this.orbitSurface.getBoundingClientRect()
    this.mini={x:Math.round(m.left-b.left),y:Math.round(b.bottom-m.bottom),w:Math.round(m.width),h:Math.round(m.height)}
    this.overview.aspect=m.width/Math.max(1,m.height)
    this.overview.updateProjectionMatrix()
    if(resized&&this.framed)this.resetView()
    this.invalidate()
  }
  resetView(saved?:Studio['orbit']){
    this.landing=undefined
    const s=dims[this.state.subjectSize].scale
    const mobile=this.w<610
    const real=this.state.trueScale
    const dist=real?Math.max(4.58,6.12/this.overview.aspect):Math.max(3.46,4.51/this.overview.aspect)
    this.framed=!saved
    this.orbit.minDistance=.5*s;this.orbit.maxDistance=13*s
    const center=mobile?.89:real?.53:.398
    this.orbit.target.set((mobile?.025:.079)*s,center*s,0)
    const yaw=this.state.subjectSize==='small'?.18:.234
    this.overview.position.set(yaw*dist*s,(center+.205*dist)*s,.96*dist*s)
    if(saved){this.overview.position.fromArray(saved.position);this.orbit.target.fromArray(saved.target)}
    this.orbit.update();this.invalidate()
  }
  orbitData(){
    const view=this.landing?this.landing.clone().add(this.orbit.target):this.overview.position
    return {position:view.toArray(),target:this.orbit.target.toArray()}
  }
  async ready(){await this.pending.get(this.state.subjectSize)}
  replaceSubject(model?:T.Object3D,refresh=true){
    this.shadowDirty=true
    if(this.subject)this.holder.remove(this.subject)
    const size=this.state.subjectSize,d=dims[size]
    if(!model&&!this.cache.has(size)){
      const placeholder=builtIn(size)
      this.cache.set(size,placeholder)
      if(size!=='small')this.pending.set(size,loadBuiltIn(size).then(asset=>{
        this.cache.set(size,asset)
        if(this.subject!==placeholder)return
        this.holder.remove(placeholder)
        this.subject=asset;asset.position.y=d.base
        this.holder.add(asset)
        this.shadowDirty=true;this.applyFrame();this.invalidate()
      }).catch(error=>console.warn('内置模型加载失败，保留程序化模型',error)))
    }
    this.subject=model?fit(model,size):this.cache.get(size)!
    this.subject.position.y=d.base
    this.holder.add(this.subject)
    const radius={small:.172,medium:.22,large:.354}[size]
    this.floorPad.visible=d.base>0
    this.floorPad.scale.set(radius,d.base||1,radius)
    this.wall.scale.set(d.scale*.67,d.scale,d.scale);this.rings.scale.setScalar(d.scale*(size==='large'?1:.8))
    this.scene.fog=new T.FogExp2(0x111214,.045/d.scale)
    if(refresh)this.refresh()
  }
  private pick(e:PointerEvent){
    const b=this.orbitSurface.getBoundingClientRect()
    this.ray.setFromCamera(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height),this.overview)
    for(const hit of this.ray.intersectObjects([this.holder,...this.props,...this.equipment.map(s=>s.root)])){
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
  select(id:number){this.selected=id;this.updateHandle();this.invalidate()}
  private updateHandle(){
    if(this.transform.dragging)return
    const id=this.selected,s=this.state
    if(id<0||!s.helpers){this.transform.detach();return}
    this.transform.showX=this.transform.showY=id!==5
    if(id>=6){
      const i=id-6
      this.handle.position.copy(this.props[i].position)
      this.handle.position.y+=dims[s.subjectSize].height*[.85,.7,.25][i]
      this.handle.quaternion.identity();this.transform.setMode('translate')
    }else if(id===5){
      this.handle.position.copy(V(focus(s,true)));this.handle.quaternion.identity()
      this.transform.setMode('translate')
    }else{
      const q=id===4?s.camera:s.lights[id]
      this.handle.position.copy(marker(s,V(q.position),id===4));this.handle.lookAt(V(q.target).sub(V(q.position)).add(this.handle.position))
      this.transform.setMode(q.autoAim?'translate':'rotate')
    }
    this.transform.attach(this.handle)
  }
  private drag(){
    const s=this.state,id=this.selected,d=dims[s.subjectSize]
    if(id<0)return
    if(id>=6){
      const i=id-6
      const delta=this.handle.position.clone().sub(propOrigin(s,i)).divideScalar(d.height)
      delta.y=Math.max(0,delta.y-[.85,.7,.25][i])
      s.props[i].offset=delta.clampScalar(-10,10).toArray()
    }else if(id===5)setDepth(s,clamp(this.handle.position.z,-d.scale*1.02,d.scale*.85))
    else{
      const q=id===4?s.camera:s.lights[id]
      if(q.autoAim){
        const pos=marker(s,this.handle.position,id===4,true)
        pos.y=Math.max(.05*d.scale,pos.y);pos.z=Math.max(-1.65*d.scale,pos.z)
        q.position=pos.toArray();q.target=focus(s,id===4)
      }else{
        const distance=V(q.position).distanceTo(V(q.target))
        q.target=V(q.position).addScaledVector(this.handle.getWorldDirection(new T.Vector3()),distance).toArray()
      }
      if(id===4)s.camera.pose=null
      else {
        const lamp=s.lights[id]
        readAngles(lamp)
        if(!lamp.autoAim)direct(lamp,lamp.pitch,lamp.yaw)
      }
    }
    s.presetId=null;this.refresh();this.onedit()
  }
  replay(saved?:Studio['orbit']){
    this.resetView(saved)
    this.landing=this.overview.position.clone().sub(this.orbit.target)
    this.destination=geometry(this.state)
    this.from=geometry(this.state)
    for(const l of this.from.lamps){l.enabled=false;l.amount=l.intensity=0}
    this.intro=true;this.start=0;this.invalidate()
  }
  refresh(animate=false){
    if(this.landing)this.overview.position.copy(this.landing).add(this.orbit.target)
    this.landing=undefined;this.intro=false;this.ambient=1
    this.destination=geometry(this.state)
    if(animate){this.from=this.current;this.start=performance.now()}
    else {this.from=undefined;this.current=this.destination}
    this.applyFrame();this.updateHandle();this.invalidate()
  }
  private applyFrame(){
    const f=this.current,s=this.state,d=dims[s.subjectSize],scale=d.scale
    this.wall.material.color.copy(f.wall)
    if(this.holder.position.z!==f.z)this.shadowDirty=true
    this.holder.position.z=this.rings.position.z=f.z
    if(this.holder.rotation.y!==f.rotation)this.shadowDirty=true
    this.holder.rotation.y=f.rotation
    this.props.forEach((g,i)=>{
      const {pos,size}=f.props[i]
      if(!g.position.equals(pos)||g.scale.x!==size)this.shadowDirty=true
      g.visible=size>0;g.position.copy(pos);g.scale.setScalar(size)
    })
    this.guides.visible=s.helpers
    this.shot.fov=fov(f.focal,f.sensor)
    this.shot.position.copy(f.camera);this.shot.lookAt(f.look);this.projectShot()
    const displayCam=marker(s,f.camera,true)
    const k=displayDistance(s,f.camera.clone().sub(V(focus(s,true))).normalize())
    this.equipment[4].place(displayCam,displayCam.clone().add(f.look.clone().sub(f.camera).multiplyScalar(k)),scale*(s.subjectSize==='small'?.67:.84),0,f.wall,0,0,s.helpers,2*Math.atan(Math.tan(this.shot.fov*rad*.5)/k),ratios[s.ratio],f.offset)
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
      r.place(pos,pos.clone().add(l.aim.clone().sub(l.pos).multiplyScalar(s.trueScale?1:diagramScale[s.subjectSize])),scale*.85,l.mod,l.color,l.amount,l.angle,s.helpers,0,0)
    })
  }
  private projectShot(){
    const o=this.current.offset
    // An off-axis frustum keeps verticals parallel and shifts by exact fractions of the frame.
    this.shot.setViewOffset(ratios[this.state.ratio],1,-o.x*ratios[this.state.ratio],-o.y,ratios[this.state.ratio],1)
  }
  private annotate(){
    const s=this.state,scale=dims[s.subjectSize].scale
    this.layer.hidden=!s.helpers||s.swapped
    if(this.layer.hidden)return
    const project=(pos:T.Vector3)=>{
      const p=pos.clone().project(this.overview)
      return {x:(p.x+1)*this.w/2,y:(1-p.y)*this.h/2,visible:Math.abs(p.z)<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1}
    }
    const ob=V(focus(s))
    this.labels.forEach((tag,i)=>{
      const cam=i===4,l=s.lights[i],r=this.equipment[i],p=project(r.head.position)
      tag.hidden=!p.visible||!r.root.visible
      if(tag.hidden)return
      const a=cam?'':Math.abs(Math.round(measure(r.head.position.toArray(),ob.toArray()).az))
      const isMobile=this.w<610
      const txt=isMobile&&i!==this.selected&&!cam?'ABCD'[i]+' · '+a+'°':cam?'相机  ·  '+Math.round(this.current.focal)+'mm':'ABCD'[i]+'  ·  '+({bare:'裸灯',softbox:'柔光箱',grid:'蜂巢'}[l.modifier])+(l.gel==='none'?'':' + '+gelName(l))+'   '+a+'°'
      if(tag.textContent!==txt)tag.textContent=txt
      const right=p.x>this.w*.58
      const offset=cam?36:clamp(this.h*scale/this.overview.position.distanceTo(r.head.position)*.34,35,100)
      tag.classList.toggle('right',right||(cam&&p.x>125))
      const top=Math.max(p.x<250?84:34,p.y-offset)
      tag.style.left=Math.min(p.x,top<this.h-this.box.y+67?this.box.x-22:this.w-12)+'px'
      tag.style.top=top+'px'
      tag.classList.toggle('selected',i===this.selected)
    })
    this.degrees.forEach((tag,i)=>{
      const a=[0,-45,-90,135,45,-135,90][i]*rad
      const p=project(new T.Vector3(.815*this.rings.scale.x*Math.sin(a),.007,.815*this.rings.scale.x*Math.cos(a)+this.current.z))
      tag.hidden=!p.visible;tag.style.left=p.x+'px';tag.style.top=p.y+'px'
    })
  }
  invalidate(){
    if(this.scheduled)return
    this.scheduled=true
    requestAnimationFrame(()=>{this.scheduled=false;this.draw()})
  }
  private setPhoto(on:boolean){
    const c=this.state.camera
    this.editor.visible=!on
    this.render.toneMappingExposure=on?(c.iso/100)*(2.8/c.aperture)**2:1.04
    this.wall.material.emissive.setScalar((on?.016:.029)*this.ambient)
    this.dome.intensity=(on?.288:.36)*this.ambient
    if(this.scene.fog instanceof T.FogExp2)this.scene.fog.density=on?0:.045/dims[this.state.subjectSize].scale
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
      this.current=done?this.destination!:blend(this.from,this.destination!,ms,this.intro)
      this.applyFrame()
      if(done){this.from=undefined;this.landing=undefined;this.intro=false;this.onsettled()}
      else this.invalidate()
    }
    this.orbit.update()
    const r=this.render,b=this.box
    const viewport=(box:typeof b,photo:boolean)=>{
      if(!box.w||!box.h)return
      r.setViewport(box.x,box.y,box.w,box.h);r.setScissor(box.x,box.y,box.w,box.h);r.setScissorTest(true)
      this.setPhoto(photo);r.render(this.scene,photo?this.shot:this.overview)
    }
    if(this.state.swapped){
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
  capture(width:number,height:number,pass:'lighting'|'depth'|'mask'='lighting'){
    if(this.from)this.refresh()
    const r=this.render,ratio=r.getPixelRatio(),out=document.createElement('canvas')
    out.width=width;out.height=height
    try{
      r.setPixelRatio(1);r.setSize(width,height,false);r.setScissorTest(false);r.setViewport(0,0,width,height)
      this.projectShot();this.setPhoto(true)
      if(pass==='mask')return maskMap(r,this.scene,this.shot,width,height,{
        subject:[this.subject!],base:[this.floorPad],foreground:[this.props[1]],
        rear:[this.props[0],this.props[2]],background:[this.wall]
      })
      if(pass==='depth')return depthMap(r,this.scene,this.shot,width,height)
      r.render(this.scene,this.shot)
      out.getContext('2d')!.drawImage(this.canvas,0,0)
    }finally{
      r.setPixelRatio(ratio);r.setSize(this.w,this.h,false);this.draw()
    }
    return out
  }
}
function meshFloor(){
  const g=new T.Mesh(new T.PlaneGeometry(65,65),new T.MeshBasicMaterial({color:0x131416,toneMapped:false}))
  g.rotation.x=-Math.PI/2;g.position.y=-.005
  return g
}
