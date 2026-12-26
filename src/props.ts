import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { solid } from './subjects'
import {
  allObjectNames,axisMin,axisMax,blockSize,boardKeys,boardPosition,clamp,dims,focus,goboKeys,lightMeter,lit,objectNames,
  propRotation,rad,sceneObject,stageSize,propNames,setBoard,switchCamera,
  type Studio,type Board,type Gobo,type BlockMode,type BlockShape,type WhiteboxBlock
} from './state'
export { allObjectNames,objectNames,sceneObject }

// Extend stock scenery to the floor. Free blocks retain their original dimensions.
const rise=dims.medium.base/dims.medium.height
export const handleHeights=[rise+.7,rise+.6,rise+.25,...boardKeys.map(()=>0),...goboKeys.map(()=>0)]
export const boardStart=propNames.length
export const goboStart=objectNames.length
export const secondPick=6+allObjectNames.length,blockStart=secondPick+1
export const cameraPick=(id:number)=>id===4||id===secondPick
export function selectPanel(s:Studio,id:number){
  if(cameraPick(id)&&switchCamera(s,id===4?0:1))return 'camera'
  if(id>=0&&id<4&&s.lights[id].active)return 'light'
}
export function toggleObject(s:Studio,i:number,on:boolean){
  const key=boardKeys[i-boardStart]
  if(key)setBoard(s,key,on)
  else sceneObject(s,i).on=on
}
export function resetObject(s:Studio,i:number){
  const p=sceneObject(s,i)
  p.offset=[0,0,0];delete p.rotation
  if(i>=goboStart)delete s.gobos[goboKeys[i-goboStart]].axis
}
export function clearObjects(s:Studio){
  allObjectNames.forEach((_,i)=>toggleObject(s,i,false))
  s.blocks=[]
}
function board(key:Board){
  const g=new T.Group(),white=key==='reflector'
  const frame=new T.MeshStandardMaterial({color:0x424347,roughness:.83})
  const surface=new T.MeshStandardMaterial({color:white?0xffffff:0x080809,roughness:1})
  const rim=white?new T.MeshStandardMaterial({color:0xdedede,emissive:0x545454,roughness:.85}):frame
  const panel=solid(new RoundedBoxGeometry(.68,.96,.025,3,.009),rim)
  const face=solid(new T.BoxGeometry(.66,.94,.004),surface)
  face.position.z=.014
  const back=face.clone()
  back.material=white?new T.MeshStandardMaterial({color:0x38393d,emissive:0x303135,roughness:1}):surface
  back.position.z=-.014
  const post=solid(new T.CylinderGeometry(.011,.011,1,12),frame)
  const foot=solid(new RoundedBoxGeometry(.34,.025,.21,2,.009),frame)
  g.add(panel,face,back,post,foot)
  // The panel pivots around its centre while the telescoping stand stays grounded.
  g.userData.place=(height:number)=>{
    const yaw=new T.Euler().setFromQuaternion(g.quaternion,'YXZ').y
    post.quaternion.copy(g.quaternion).invert().multiply(new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0)))
    foot.quaternion.copy(post.quaternion)
    post.scale.y=height;post.position.set(0,-height/2,-.03).applyQuaternion(post.quaternion)
    foot.position.set(0,.013-height,0).applyQuaternion(post.quaternion)
  }
  return g
}

// A tapered rachis and paired, curved leaflets. Batch the silhouettes into one mesh.
function foliage(){
  const shapes:T.Shape[]=[]
  function frond(x:number,y:number,length:number,angle:number){
    const origin=new T.Vector2(),base=new T.Vector2(x,y)
    const point=(u:number,v:number)=>new T.Vector2(u,v).multiplyScalar(length).rotateAround(origin,angle*rad).add(base)
    const stem=new T.Shape([point(-.012,0),point(.012,0),point(0,1)])
    shapes.push(stem)
    for(let j=0;j<8;j++)for(const side of [-1,1]){
      const t=.1+j*.105+(side===1?.036:0),w=side*(.16+.16*Math.sin(t*Math.PI))*(1-t*.55)
      const tip=point(w,t+.24-.08*t),leaf=new T.Shape()
      leaf.moveTo(...point(0,t).toArray())
      leaf.bezierCurveTo(...point(.35*w,t+.045).toArray(),...point(.82*w,t+.102).toArray(),tip.x,tip.y)
      leaf.quadraticCurveTo(...point(.52*w,t+.178).toArray(),...point(0,t+.028).toArray())
      shapes.push(leaf)
    }
  }
  frond(-.31,-.26,.59,-23)
  frond(.39,-.28,.46,53)
  frond(.39,.42,.46,139)
  frond(-.5,.25,.43,-105)
  frond(-.22,.39,.57,-18)
  return new T.ShapeGeometry(shapes,5)
}
function aperture(arch:boolean){
  const plate=new T.Shape([new T.Vector2(-.56,-.58),new T.Vector2(-.56,.58),
    new T.Vector2(.56,.58),new T.Vector2(.56,-.58)])
  const hole=new T.Path()
  if(arch){
    hole.moveTo(-.115,-.22);hole.lineTo(.115,-.22);hole.lineTo(.115,.008)
    hole.absarc(0,.008,.115,0,Math.PI,false);hole.closePath()
  }else hole.absarc(0,0,.076,0,2*Math.PI,false)
  plate.holes.push(hole)
  return new T.ExtrudeGeometry(plate,{depth:.009,curveSegments:48,bevelEnabled:false}).translate(0,0,-.0045)
}
function gobo(key:Gobo){
  const group=new T.Group(),blinds=key==='blinds'
  const finish=new T.MeshStandardMaterial({color:0x27282b,roughness:.91})
  if(key==='leaves'){
    finish.side=T.DoubleSide
    group.add(solid(foliage(),finish))
    return group
  }
  if(key==='slit'){
    const panel=new T.BoxGeometry(1.12,.55,.008)
    for(const side of [-1,1]){
      const mesh=solid(panel,finish)
      mesh.position.y=side*(.55+.026)/2
      group.add(mesh)
    }
    return group
  }
  if(key==='circle'||key==='archWindow'){
    group.add(solid(aperture(key==='archWindow'),finish))
    if(key==='archWindow'){
      const post=solid(new T.BoxGeometry(.013,.343,.012),finish)
      post.position.y=-.0485
      group.add(post)
      for(const y of [-.106,.008]){
        const bar=solid(new T.BoxGeometry(.23,.013,.012),finish)
        bar.position.y=y;group.add(bar)
      }
    }
    return group
  }
  // Span the off-axis rays to the sweep as well as the central portrait rays.
  const w=blinds?1.52:1.02,h=blinds?.32:1.23,rim=.022
  const cx=blinds?0:-.016,cy=blinds?0:h/6-.084
  function rail(width:number,height:number,depth:number,x:number,y:number){
    const mesh=solid(new RoundedBoxGeometry(width,height,depth,2,.002),finish)
    mesh.position.set(cx+x,cy+y,0);group.add(mesh)
  }
  for(const side of [-1,1]){
    rail(w+2*rim,rim,.026,0,side*(h+rim)/2)
    rail(rim,h,.026,side*(w+rim)/2,0)
  }
  if(blinds){
    for(let i=1;i<=8;i++)rail(w,.015,.007,0,h*(i/9-.5))
  }else{
    rail(.021,h,.018,0,0)
    for(const y of [-h/6,h/6])rail(w,.019,.015,0,y)
  }
  return group
}

function archGeometry(lift=0){
  const spring=1.03+lift
  const arch=new T.Shape()
  arch.moveTo(-.52,0);arch.lineTo(-.52,spring)
  arch.absarc(0,spring,.52,Math.PI,0,true)
  arch.lineTo(.52,0);arch.lineTo(.32,0);arch.lineTo(.32,spring)
  arch.absarc(0,spring,.32,0,Math.PI,false)
  arch.lineTo(-.32,0);arch.closePath()
  return new T.ExtrudeGeometry(arch,{depth:.16,curveSegments:48,bevelSegments:3,bevelThickness:.008,bevelSize:.008})
}
// All copies share the six immutable geometries and the studio plaster finish.
const prototypes=new Map<BlockShape,T.Group>()
export function makeBlock(shape:BlockShape){
  const cached=prototypes.get(shape)
  if(cached)return cached.clone()
  const g=new T.Group(),[w,h,d]=blockSize[shape]
  switch(shape){
    case 'arch':g.add(solid(archGeometry().center()));break
    case 'cylinder':g.add(solid(new T.CylinderGeometry(w/2,w/2,h,64)));break
    case 'sphere':g.add(solid(new T.SphereGeometry(w/2,48,32)));break
    case 'steps':
      for(let i=1;i<=3;i++){
        const step=solid(new RoundedBoxGeometry(w,i*h/3,d/3,2,.006))
        step.position.set(0,(i-3)*h/6,(2-i)*d/3);g.add(step)
      }
      break
    default:g.add(solid(new RoundedBoxGeometry(w,h,d,3,.008)))
  }
  prototypes.set(shape,g)
  return g.clone()
}
export function placeBlock(g:T.Group,b:WhiteboxBlock,s:Studio){
  const {height,base}=stageSize(s)
  g.position.fromArray(b.position).multiplyScalar(height)
  g.position.y+=base;g.position.z+=s.subjectZ
  g.rotation.set(...b.rotation)
  g.scale.fromArray(b.scale).multiplyScalar(height)
}
export function transformBlock(b:WhiteboxBlock,handle:T.Object3D,s:Studio,mode:BlockMode){
  const {height,base}=stageSize(s)
  if(mode==='translate'){
    const {x,y,z}=handle.position
    b.position=new T.Vector3(x,y-base,z-s.subjectZ).divideScalar(height).clampScalar(-100,100).toArray()
  }else if(mode==='rotate'){
    const {x,y,z}=handle.rotation
    b.rotation=[x,y,z]
  }else b.scale=handle.scale.clone().divideScalar(height).clampScalar(.01,100).toArray()
}
export const handleHeight=(s:Studio,i:number)=>handleHeights[i]-(s.subjectMode==='model'&&i<boardStart?rise:0)
export function makeProps(rise=dims.medium.base/dims.medium.height){
  const groups=[new T.Group(),new T.Group(),new T.Group(),...boardKeys.map(board),...goboKeys.map(gobo)]
  groups.forEach((g,i)=>g.userData.pick=6+i)
  const [back,front,steps]=groups
  const matte=(color:number)=>new T.MeshStandardMaterial({color,roughness:.82})
  const chalk=matte(0xbeb4a6),sand=matte(0x887768),dark=matte(0x252329)
  back.add(solid(archGeometry(rise),chalk))
  const column=solid(new T.CylinderGeometry(.135,.14,rise+.72,64),sand)
  column.position.set(.39,(rise+.72)/2,.26);back.add(column)
  function block(g:T.Group,w:number,h:number,d:number,x:number,z:number,m:T.Material){
    const o=solid(new RoundedBoxGeometry(w,h+rise,d,3,.009),m)
    o.position.set(x,(rise+h)/2,z);g.add(o)
  }
  for(let i=0;i<3;i++)block(front,.06,1.8,.12,i*.104,0,dark)
  block(steps,.34,.43,.39,0,0,chalk)
  block(steps,.42,.25,.43,-.15,.4,sand)
  return groups
}
// Offsets are in subject heights, independent of the view and the diagram scale.
export function keyLight(s:Studio,candidates=lightMeter(s).lights){
  return candidates.find(({i})=>s.lights[i].role===1)?.i??candidates[0]?.i??
    s.lights.findIndex((_,i)=>lit(s,i))
}
export function goboAxis(s:Studio,k:Gobo){
  return s.gobos[k].axis??(k==='blinds'?.65:k==='leaves'?.48:.59)
}
export function slideGobo(s:Studio,k:Gobo,value:number){
  const p=s.gobos[k]
  p.axis=clamp(value,axisMin,axisMax)
  p.offset=[0,0,0]
  if(p.rotation)p.rotation=[0,0,p.rotation[2]]
}
export function propOrigin(s:Studio,i:number,key=keyLight(s)){
  if(i>=goboStart){
    const light=s.lights[key]??s.lights.find(l=>l.active)!
    return new T.Vector3(...focus(s)).lerp(new T.Vector3(...light.position),goboAxis(s,goboKeys[i-goboStart]))
  }
  if(i>=boardStart)return new T.Vector3(...boardPosition(s,boardKeys[i-boardStart],[0,0,0]))
  const [x,z]=[[.43,-.86],[.38,.66],[.58,-.05]][i]
  return new T.Vector3(x,0,z).multiplyScalar(stageSize(s).height).add(new T.Vector3(0,0,s.subjectZ))
}

// Yaw around world up, then pitch, then roll around the panel's local normal.
function homeAngles(s:Studio,i:number,pos:T.Vector3){
  if(i<boardStart)return new T.Euler(0,[-.16,-.38,-.25][i],0,'YXZ')
  const dir=new T.Vector3(...focus(s)).sub(pos)
  const pitch=i>=goboStart?-Math.atan2(dir.y,Math.hypot(dir.x,dir.z)):0
  const k=goboKeys[i-goboStart]
  const roll=k==='blinds'?22:k==='window'?7:k==='leaves'?-65:0
  const angles=new T.Euler(pitch,Math.atan2(dir.x,dir.z),roll*rad,'YXZ')
  if(k==='slit'&&s.subjectMode==='bust'&&!s.assets){
    // Project David's eye line into the panel plane, even for a high side key.
    const horizontal=new T.Vector3(-1,0,0).applyQuaternion(new T.Quaternion().setFromEuler(angles).invert())
    angles.z=Math.atan2(horizontal.y,horizontal.x)
  }
  return angles
}
export function objectPose(s:Studio,i:number,key=keyLight(s)){
  const p=sceneObject(s,i),height=stageSize(s).height
  const board=boardKeys[i-boardStart]
  const origin=propOrigin(s,i,key)
  const pos=board?new T.Vector3(...boardPosition(s,board)):origin.clone().addScaledVector(new T.Vector3(...p.offset),height)
  const base=homeAngles(s,i,board?pos:origin),[x,y,z]=propRotation(p)
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(base.x+x,base.y+y,base.z+z,'YXZ'))
  let pivot=handleHeight(s,i)*height
  pos.y+=pivot
  if(goboKeys[i-goboStart]==='slit'&&s.subjectMode==='bust'&&!s.assets){
    // The eyes sit slightly above and in front of the orbit focus. Offset the
    // gap in panel space, leaving the handle and its travel on the light axis.
    const eyes=new T.Vector3(0,.013,.104).applyQuaternion(new T.Quaternion().setFromEuler(base).invert())
    const distance=origin.distanceTo(new T.Vector3(...focus(s)))/goboAxis(s,'slit')
    pivot=-eyes.y*(1-goboAxis(s,'slit'))*distance/Math.max(.15,distance+eyes.z)
  }
  // Size projection frames with the lighting rig so they stay outside the model shot.
  const size=i>=goboStart?dims.medium.height*stageSize(s).scale:height
  return {pos,rotation,pivot,size:p.on?size:0}
}
export function transformObject(s:Studio,i:number,handle:T.Object3D,mode:'translate'|'rotate'){
  const p=sceneObject(s,i),d=stageSize(s),origin=propOrigin(s,i)
  const board=boardKeys[i-boardStart]
  if(mode==='rotate'){
    const base=homeAngles(s,i,board?handle.position:origin)
    const angles=new T.Euler().setFromQuaternion(handle.quaternion,'YXZ')
    const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
    p.rotation=[angles.x-base.x,wrap(angles.y-base.y),wrap(angles.z-base.z)]
  }else{
    const delta=handle.position.clone().sub(origin).divideScalar(d.height)
    const floor=board ? .51-d.focus/d.height : i>=goboStart ? -origin.y/d.height : 0
    delta.y=Math.max(floor,delta.y-handleHeight(s,i))
    p.offset=delta.clampScalar(-10,10).toArray()
  }
}
