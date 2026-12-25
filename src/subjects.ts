import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { dims, type Asset, type Size } from './state'

const plaster=new T.MeshStandardMaterial({color:0xdcdad5,roughness:.78,metalness:.04})
plaster.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor.rgb+=(grain-.5)*.019;
  `)
}
const ceramic=new T.MeshStandardMaterial({color:0xd8d3c7,roughness:.56})
const steel=new T.MeshStandardMaterial({color:0xb8a892,roughness:.24,metalness:.68})
export function solid(g:T.BufferGeometry,m:T.Material=plaster){
  const mesh=new T.Mesh(g,m)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
function oval(parent:T.Object3D,x:number,y:number,z:number,a:number,b:number,c:number,m=plaster) {
  const mesh=solid(new T.SphereGeometry(1,40,28),m)
  mesh.scale.set(a,b,c);mesh.position.set(x,y,z);parent.add(mesh)
  return mesh
}
// Each horizontal section specifies height, half width, front and rear depth.
// Monotone cubic tangents keep the jaw and the crown smooth without overshoot.
function section(rows:number[][],y:number,col:number) {
  let i=0
  while(i<rows.length-2&&rows[i+1][0]<y)i++
  const slope=(j:number)=>(rows[j+1][col]-rows[j][col])/(rows[j+1][0]-rows[j][0])
  const tangent=(j:number)=>{
    if(!j)return slope(0)
    if(j===rows.length-1)return slope(j-1)
    const a=slope(j-1),b=slope(j)
    return a*b<=0?0:2*a*b/(a+b)
  }
  const span=rows[i+1][0]-rows[i][0],t=(y-rows[i][0])/span
  return rows[i][col]*(1-3*t*t+2*t*t*t)+rows[i+1][col]*(3*t*t-2*t*t*t)+
    span*t*(1-t)*((1-t)*tangent(i)-t*tangent(i+1))
}
const bell=(x:number)=>Math.exp(-x*x)
const noseSections=[
  [165,0,16],[236,0,16],[246,4,19],[254,13,17],[264,25,15],[270,28,14],
  [279,25,14],[304,15,13],[324,8,15],[338,3,19],[358,0,24],[450,0,24]]
function sculpture(rows:number[][],face=false){
  const n=face?152:96,h=face?158:60
  const v:number[]=[],idx:number[]=[]
  for(let j=0;j<=h;j++){
    const y=T.MathUtils.lerp(rows[0][0],rows.at(-1)![0],.5-.5*Math.cos(Math.PI*j/h))
    const [w,f,b]=[1,2,3].map(k=>section(rows,y,k))
    const nose=face?section(noseSections,y,1):0, spread=face?section(noseSections,y,2):0
    for(let k=0;k<n;k++){
      const a=2*Math.PI*k/n,co=Math.cos(a),si=Math.sin(a)
      const x=w*si,u=Math.abs(x)
      const flat=face?.105*bell((y-297)/102):.09
      let z=(f+b)*.5+(f-b)*.5*co*(1+flat*si*si)
      let Y=y
      if(co>0 && face){
        const brow=325+6*bell((u-39)/23)
        const eyelid=303+3*bell((u-47)/18)
        const bridge=nose*Math.exp(-Math.pow(u/spread,1.95))
        // Continuous relief. No eyeballs, nostril holes or separate lip geometry.
        z+=Math.min(1,co*2.7)*(
          bridge+7*bell((u-16)/8)*bell((y-258)/8)
          +6.5*bell((y-brow)/11)*bell((u-39)/36)
          -7.4*bell((y-307)/18)*bell((u-43)/26)
          +6*bell((y-eyelid)/7)*bell((u-44)/22)
          -2.4*bell((y-eyelid+6)/2.25)*bell((u-44)/18)
          +7.4*bell((y-277)/23)*bell((u-62)/25)
          -2.8*bell((y-248)/22)*bell((u-66)/19)
          +5.8*bell((y-227)/18)*bell(x/36)
          -3.1*bell((y-222-3.6*(x/31)**2)/2.6)*Math.exp(-((x/29)**4))
          +4.4*bell((y-192)/13)*bell(x/24)
          -2.8*bell((y-206)/7)*bell(x/23)
        )
      }
      if(face)Y+=18*(1-co)*.5*bell((y-185)/47)*Math.min(1,(y-165)/16)
      else {
        Y-=9*co*bell((y-76)/28)*si*si
        if(co>0)z+=(3*bell((y-65-u*.12)/9)-4*bell(x/17)*bell((y-76)/18))*co
      }
      v.push(x/1000,Y/1000,z/1000)
      if(j<h){
        const l=j*n+k,r=j*n+(k+1)%n
        idx.push(l,r,l+n,r,r+n,l+n)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals()
  return solid(g)
}
function bust(){
  const group=new T.Group()
  group.add(sculpture([
    [165,0,66,66],[168,23,88,26],[177,44,102,-11],[195,64,105,-48],
    [226,82,101,-81],[267,96,101,-108],[303,100,100,-119],[339,101,104,-121],
    [373,98,102,-116],[401,89,93,-103],[426,69,73,-84],[443,41,42,-54],[450,0,-6,-6]
  ],true))
  group.add(sculpture([
    [0,117,91,-95],[4,121,94,-98],[35,139,101,-105],[68,152,97,-105],
    [79,153,91,-100],[91,143,81,-95],[108,108,65,-86],[131,80,53,-82],
    [159,70,49,-79],[198,68,52,-77],[246,66,52,-76]
  ]))
  for(const side of [-1,1]){
    const ear=oval(group,side*.097,.278,-.004,.013,.032,.018)
    ear.rotation.x=-.26;ear.rotation.z=-side*.13
  }
  return group
}
function stillLife(){
  const group=new T.Group()
  const glass=new T.MeshPhysicalMaterial({color:0xe2ded2,roughness:.42,metalness:.04,clearcoat:.48,clearcoatRoughness:.19,
    sheen:.54,sheenColor:new T.Color(0xdcd4ca),sheenRoughness:.55})
  // Approximate scattering through an etched bottle with light entering from the back.
  // Keep it in the direct lighting loop so exposure and gel changes remain live.
  glass.onBeforeCompile=shader=>{
    const getLight='getSpotLightInfo( spotLight, geometryPosition, directLight );'
    const lighting=T.ShaderChunk.lights_fragment_begin.replace(getLight,getLight+`
      { float throughBottle=pow(max(0.,-dot(geometryNormal,directLight.direction)),.65);
      float edge=pow(1.-abs(dot(geometryNormal,geometryViewDir)),1.5);
      reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*throughBottle*(.012+.18*edge); }
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lighting)
  }
  const stone=new T.MeshStandardMaterial({color:0x97897c,roughness:.72})
  function box(w:number,h:number,d:number,r:number,x:number,y:number,z:number,mat:T.Material){
    const o=solid(new RoundedBoxGeometry(w,h,d,5,r),mat)
    o.position.set(x,y,z);group.add(o);return o
  }
  function cylinder(r:number,h:number,y:number,m:T.Material,x=0,z=0){
    const o=solid(new T.CylinderGeometry(r,r,h,64),m);o.position.set(x,y,z);group.add(o)
  }
  cylinder(.083,.019,.0095,stone,.011,-.008)
  cylinder(.071,.036,.037,ceramic,.006,-.003)
  const wedge=new T.CylinderGeometry(.044,.044,.038,64)
  const vertices=wedge.attributes.position
  for(let i=0;i<vertices.count;i++){
    if(vertices.getY(i)>0)vertices.setY(i,.019+.29*vertices.getX(i))
  }
  wedge.computeVertexNormals()
  const plinth=solid(wedge,stone)
  plinth.position.set(.116,.019,-.022);group.add(plinth)
  // These display blocks belong to the base, even though they turn with the bottle.
  for(const block of group.children)block.userData.maskRegion='base'
  box(.111,.128,.068,.014,0,.119,0,glass)
  cylinder(.023,.007,.185,steel)
  cylinder(.015,.008,.191,steel)
  cylinder(.029,.024,.206,new T.MeshStandardMaterial({color:0x514c45,metalness:.55,roughness:.3}))
  cylinder(.0294,.002,.217,steel)
  const paper=ceramic.clone()
  paper.onBeforeCompile=glass.onBeforeCompile
  box(.068,.052,.001,.0004,0,.12,.034,paper)
  const label=document.createElement('canvas');label.width=512;label.height=384
  const c=label.getContext('2d')!
  c.fillStyle='#38332d';c.textAlign='center';c.font='48px Georgia';c.fillText('O B J E T',256,155)
  c.font='22px sans-serif';c.fillText('N °   0 1',256,212);c.font='17px sans-serif';c.fillText('E A U   D E   P A R F U M',256,319)
  const text=new T.CanvasTexture(label)
  const plaque=solid(new T.PlaneGeometry(.066,.05),new T.MeshStandardMaterial({map:text,transparent:true,depthWrite:false}))
  plaque.position.set(0,.12,.0346);plaque.castShadow=false;group.add(plaque)
  oval(group,-.087,.041,.066,.041,.041,.041).userData.maskRegion='foreground'
  group.scale.setScalar(.2/.218)
  return group
}
function mannequin(){
  const group=new T.Group()
  const head=bust();head.remove(head.children[1]);head.scale.setScalar(.85);head.position.y=1.3175;group.add(head)
  group.add(sculpture([[790,103,54,-59],[847,145,82,-89],[923,151,91,-96],[1055,106,68,-73],
    [1147,125,79,-86],[1230,154,103,-91],[1300,173,92,-91],[1350,186,72,-87],
    [1376,157,68,-79],[1412,75,54,-62],[1431,56,42,-51],[1518,49,42,-49]]))
  function limb(a:Vec3,b:Vec3,r1:number,r2:number){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start)
    const obj=solid(new T.CylinderGeometry(r2,r1,axis.length(),32))
    obj.position.lerpVectors(start,end,.5);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
    group.add(obj)
    oval(group,...a,r1,r1,r1);oval(group,...b,r2,r2,r2)
  }
  for(const j of [-1,1]){
    const knee:Vec3=[.096*j,.485,j*.034],ankle:Vec3=[j*.128,.105,j*.056]
    limb([j*.081,.846,0],knee,.083,.054)
    limb(knee,[j*.105,.36,j*.04-.017],.051,.056)
    limb([j*.105,.36,j*.04-.017],ankle,.056,.031)
    oval(group,j*.131,.048,.045+j*.056,.046,.048,.108).rotation.y=j*.1
    const elbow:Vec3=[j*.225,1.032,-.045]
    limb([j*.17,1.30,0],elbow,.055,.036)
    limb(elbow,[j*.218,.78,.044],.04,.024)
    oval(group,j*.216,.716,.057,.027,.089,.041).rotation.x=-.16
  }
  return group
}
type Vec3=[number,number,number]
export function builtIn(size:Size){
  const group={medium:bust,small:stillLife,large:mannequin}[size]()
  if(size==='medium')group.scale.setScalar(.5/.45)
  return group
}

export function fit(source:T.Object3D,size:Size){
  const g=new T.Group(),copy=source.clone(true)
  g.add(copy)
  const box=new T.Box3().setFromObject(g,true),center=box.getCenter(new T.Vector3())
  const spans=box.getSize(new T.Vector3()),h=spans.y||Math.max(spans.x,spans.z)
  if(!Number.isFinite(h)||h<=0)throw Error('模型没有有效的几何体')
  copy.position.sub(new T.Vector3(center.x,box.min.y,center.z))
  g.scale.setScalar(dims[size].height/h)
  return g
}
export async function fileAssets(files:File[]):Promise<Asset[]> {
  const main=files.find(f=>/\.(stl|glb|gltf)$/i.test(f.name))
  if(!main)throw Error('请选择 STL、GLB 或 GLTF 模型')
  const bundle=/\.stl$/i.test(main.name)?[main]:[main,...files.filter(f=>/\.(bin|jpe?g|webp|png|avif)$/i.test(f.name))]
  return Promise.all(bundle.map(file=>new Promise<Asset>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve({name:file.name,data:reader.result as string})
    reader.onerror=()=>reject(Error('文件读取失败'))
    reader.readAsDataURL(file)
  })))
}
export async function parseAssets(files:Asset[]){
  const main=files.find(f=>/\.(stl|gltf|glb)$/i.test(f.name))
  if(!main)throw Error('请选择 STL、GLB 或 GLTF 模型')
  if(files.some(f=>typeof f.name!=='string'||!/^data:[^,]*;base64,/i.test(f.data)))throw Error('缺少本地模型数据')
  const buffer=await (await fetch(main.data)).arrayBuffer()
  if(/\.stl$/i.test(main.name)){
    const {STLLoader}=await import('three/addons/loaders/STLLoader.js')
    const g=new STLLoader().parse(buffer)
    g.rotateX(-Math.PI/2);g.computeVertexNormals()
    return solid(g)
  }
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
    if(/^(data:|blob:)/i.test(url))return url
    const asset=files.find(f=>f.name===decodeURIComponent(url.split('/').pop()!))
    if(!asset)throw Error('请把 GLTF、BIN 和贴图一起拖入')
    return asset.data
  })
  const {scene}=await new GLTFLoader(manager).parseAsync(buffer,'')
  const lights:T.Object3D[]=[]
  scene.traverse(o=>{
    if((o as T.Light).isLight)lights.push(o)
    if((o as T.Mesh).isMesh)o.castShadow=o.receiveShadow=true
  })
  lights.forEach(l=>l.removeFromParent())
  return scene
}

// Bake the chosen frame once. Static meshes can share the same shadow passes
// as the bust, with no skeleton updates or bind-pose bounds on later frames.
function freezePose(root:T.Object3D){
  root.updateMatrixWorld(true)
  const parts:T.SkinnedMesh[]=[]
  root.traverse(o=>{if(o instanceof T.SkinnedMesh)parts.push(o)})
  for(const part of parts){
    const geo=part.geometry.clone(),{position,normal}=geo.attributes
    const point=new T.Vector3(),end=new T.Vector3()
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i)
      end.fromBufferAttribute(normal,i).add(point)
      part.applyBoneTransform(i,point)
      part.applyBoneTransform(i,end).sub(point).normalize()
      position.setXYZ(i,point.x,point.y,point.z)
      normal.setXYZ(i,end.x,end.y,end.z)
    }
    // The surface has a disconnected, rigid Head island. Remove only its
    // triangles, leaving the separate graphite neck and the idle pose intact.
    const head=part.skeleton.bones.find(b=>/Head$/.test(b.name))
    const joint=/joint/i.test((part.material as T.Material).name)
    const finish=new T.MeshStandardMaterial({color:joint?0x7b7f86:0xdbd8d2,roughness:joint?.52:.68})
    if(head&&!joint&&geo.index){
      const id=part.skeleton.bones.indexOf(head)
      const indices=Array.from(geo.index.array).filter(i=>geo.attributes.skinIndex.getX(i)!==id)
      geo.setIndex(indices)
      // Head coordinates are centimetres. Sink the skull base around the neck joint.
      const face=bust()
      face.remove(face.children[1])
      face.name='SculptedHead'
      face.scale.set(86,93,98)
      face.position.set(0,-21,1.4)
      face.traverse(o=>{if(o instanceof T.Mesh)o.material=finish})
      head.add(face)
    }
    geo.deleteAttribute('skinIndex');geo.deleteAttribute('skinWeight')
    geo.computeBoundingBox();geo.computeBoundingSphere()
    const mesh=solid(geo,finish)
    mesh.applyMatrix4(part.matrix)
    part.parent!.add(mesh);part.removeFromParent()
  }
}
export async function loadBuiltIn(size:'medium'|'large'){
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const asset=await new GLTFLoader().loadAsync(size==='medium'
    ?'./models/marble_bust/marble_bust_01_1k.gltf':'./models/fullbody_mannequin.glb')
  return prepareBuiltIn(size,asset)
}
export function prepareBuiltIn(size:'medium'|'large',{scene,animations}:GLTF){
  if(size==='large'){
    const idle=animations.find(a=>a.name.toLowerCase()==='idle')
    if(idle){
      const mixer=new T.AnimationMixer(scene)
      mixer.clipAction(idle).play()
      mixer.setTime(idle.duration*.25)
    }
    freezePose(scene)
  }else{
    scene.rotation.y=14*Math.PI/180
    scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      o.castShadow=o.receiveShadow=true
      o.material.roughness=.87
      o.material.normalScale.setScalar(.83)
      o.material.shadowSide=T.BackSide
    })
  }
  return fit(scene,size)
}
