import * as T from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createPoseRig } from './poses'
import { dims, type Asset } from './state'

const plaster=new T.MeshStandardMaterial({color:0xdcdad5,roughness:.78,metalness:.04})
plaster.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <dithering_fragment>',`
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor.rgb+=(grain-.5)*.019;
  `)
}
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
export function builtIn(){
  const group=bust()
  group.scale.setScalar(dims.medium.height/.45)
  return group
}

export function fit(source:T.Object3D){
  const g=new T.Group(),copy=source.clone(true)
  g.add(copy)
  const box=new T.Box3().setFromObject(g,true),center=box.getCenter(new T.Vector3())
  const spans=box.getSize(new T.Vector3()),h=spans.y||Math.max(spans.x,spans.z)
  if(!Number.isFinite(h)||h<=0)throw Error('模型没有有效的几何体')
  copy.position.sub(new T.Vector3(center.x,box.min.y,center.z))
  g.scale.setScalar(dims.medium.height/h)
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

// A shallow circular cut across each facet, separated by a narrow flat fillet.
// Share the seam vertices so grazing light stays continuous around the shaft.
function flutedShaft(bottom:number,top:number){
  const flutes=20,samples=12,radius=.113,depth=.006
  const half=Math.PI/flutes,width=radius*Math.sin(half)*.88
  const arc=(width*width+depth*depth)/(2*depth)
  const points:number[]=[],indices:number[]=[]
  const count=flutes*(samples+1)
  for(let i=0;i<flutes;i++){
    const a=2*i*half,cos=Math.cos(a),sin=Math.sin(a)
    for(let j=0;j<=samples;j++){
      const u=width*(2*j/samples-1)
      const r=radius*Math.cos(half)+arc-depth-Math.sqrt(arc*arc-u*u)
      const x=u*cos+r*sin,z=r*cos-u*sin
      const k=points.length/3,next=(k+2)%(2*count)
      points.push(x,bottom,z,x*.93,top,z*.93)
      indices.push(k,next,k+1,next,next+1,k+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function romanColumn(){
  const column=new T.Group(),height=dims.medium.base
  column.name='RomanColumn'
  column.userData.maskRegion='base'
  const stone=new T.MeshStandardMaterial({color:0xc9c3ba,roughness:.88})
  stone.onBeforeCompile=plaster.onBeforeCompile
  function part(name:string,geometry:T.BufferGeometry,y=0){
    const mesh=solid(geometry,stone)
    mesh.name=name
    mesh.position.y=y
    mesh.userData.maskRegion='base'
    column.add(mesh)
  }
  const moulding=(profile:number[][])=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),96)
  part('Plinth',new RoundedBoxGeometry(.36,.066,.36,4,.006),.033)
  part('Torus',moulding([
    [0,.066],[.156,.066],[.156,.076],[.146,.078],[.151,.081],[.154,.087],
    [.153,.093],[.149,.098],[.141,.101],[.128,.103],[.122,.108],[.121,.115],
    [.127,.119],[.128,.124],[.125,.129],[.116,.132],[.116,.14],[0,.14]
  ]))
  part('FlutedShaft',flutedShaft(.14,height-.118))
  part('Echinus',moulding([
    [0,0],[.11,0],[.113,.003],[.113,.008],[.106,.012],[.106,.029],
    [.114,.031],[.114,.036],[.11,.039],[.117,.042],[.124,.046],[.134,.054],
    [.142,.064],[.145,.072],[.145,.077],[0,.077]
  ]),height-.118)
  part('Abacus',new RoundedBoxGeometry(.322,.041,.322,4,.004),height-.0205)
  return column
}

export async function loadBuiltIn(){
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  return prepareBuiltIn(await new GLTFLoader().loadAsync('./models/marble_bust/david_bust.gltf'))
}
export function prepareBuiltIn({scene}:GLTF){
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    o.userData.maskRegion='subject'
    o.castShadow=o.receiveShadow=true
    o.material.roughness=.84
    o.material.shadowSide=T.BackSide
    o.material.onBeforeCompile=plaster.onBeforeCompile
  })
  return fit(scene)
}

export function prepareModel({scene,animations}:GLTF){
  const stone=new T.MeshStandardMaterial({color:0xe3dfd8,roughness:.78,metalness:.03})
  stone.onBeforeCompile=plaster.onBeforeCompile
  scene.traverse(mesh=>{
    if(!(mesh instanceof T.SkinnedMesh))return
    mesh.material=stone
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData.maskRegion='subject'
  })
  return createPoseRig(scene,animations)
}
export async function loadModel(){
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const loader=new GLTFLoader()
  // Skip the original texture atlas. Only the skinned geometry is needed.
  loader.register(parser=>({name:'plaster',beforeRoot(){parser.json.materials=[{}];return null}}))
  return prepareModel(await loader.loadAsync('./models/pose_model.glb'))
}
