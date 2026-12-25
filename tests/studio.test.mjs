import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom'
})
after(() => server.close())
const { initial, apply, presets, models, power, measure, focus, setPose, setDepth, configure, optics, sensorHeight, fov, focalLabel, tint, direct, aim, dims } =
  await server.ssrLoadModule('/src/state.ts')
const { square, legacy, uri, readScene, sceneFile } = await server.ssrLoadModule('/src/protocol.ts')

const { encodeRecipe,decodeRecipe }=await server.ssrLoadModule('/src/share.ts')
const { setCategory,setBrightness,leds,ratios,lit }=await server.ssrLoadModule('/src/state.ts')
const { normalizeDepth }=await server.ssrLoadModule('/src/depth.ts')
const { templates }=await server.ssrLoadModule('/src/prompts.ts')

test('SquareV1 default, OFF mask, and V24 role translation', () => {
  const s = initial()
  assert.deepEqual(square(s), {v:1, active:3, type:'SXSS', roles:[1,2,0,0], preset:[3,3,40,50,60,60,0]})
  s.lights[0].on = false
  assert.deepEqual(square(s).preset, [3,2,40,50,60,60,0])
  assert.deepEqual(legacy(s).roles, [1,3,0,0])
  assert.deepEqual(legacy(s).live, [2,40,50,60,60])
  assert.equal(power(37), '1/16+0.3')
})
test('30 lighting plans, angles, full scene round trip and URI budget', () => {
  assert.equal(presets.filter(p => p.product).length, 14)
  assert.equal(presets.filter(p => !p.product).length, 16)
  assert.equal(new Set(presets.map(p=>p.id)).size,30)
  for(const product of [false,true]){
    assert.deepEqual([1,2,3,4].map(n=>presets.filter(p=>p.product===product&&p.lamps.length===n).length),
      product?[4,5,3,2]:[5,6,3,2])
  }
  for (const p of presets) {
    assert.ok(p.tip.trim().length>10)

    const s = initial()
    s.subjectSize = p.product ? 'small' : 'medium'
    apply(s,p)
    assert.equal(legacy(s).n, p.lamps.length)
    p.lamps.forEach(([az,el], i) => {
      const actual = measure(s.lights[i].position,focus(s))
      assert.ok(Math.abs(actual.az-az)<.001 && Math.abs(actual.el-el)<.001)
    })
    for (const pose of ['level','high','low','top']) {
      setPose(s,pose)
      setDepth(s,.1)
      assert.deepEqual(readScene(JSON.stringify(sceneFile(s))),s)
    }
    for(const l of s.lights) { l.model=1; l.evSteps=100; l.on=l.active=true }
    assert.ok(Buffer.byteLength(uri(s))<100)
    assert.equal(new URL(uri(s)).searchParams.get('p'),square(s).preset.join(','))
  }
})
test('hardware limit, disabled group retention, and HSS backup', () => {
  const s=initial()
  s.hss=true
  s.lights[1].evSteps=96
  const cfg=legacy(s)
  assert.equal(cfg.pre_hss_power[1],97)
  assert.equal(cfg.live[2],40)
  assert.equal(s.lights[1].evSteps,96)
  s.lights[1].on=false
  assert.equal(legacy(s).live[2],97)
  for (const [model,m] of models.entries()) {
    s.lights[0].model=model
    s.lights[0].evSteps=m.max+1
    assert.throws(()=>readScene(JSON.stringify(sceneFile(s))))
  }
})
const roundTrip=s=>readScene(JSON.stringify(sceneFile(s)))
test('bound GN, flash zoom, modifiers and per-profile power limits',()=>{
  assert.deepEqual(models.map(m=>[m.gn,m.minZoom,m.maxZoom,m.max,m.code]),[
    [28,28,105,80,'S'],[18,28,28,100,'X'],[60,20,200,80,'S'],[36,24,105,70,'L'],[52,24,105,80,'S']
  ])
  const s=initial(),l=s.lights[0]
  for(const [i,m] of models.entries()){
    configure(l,i)
    assert.equal(optics(l).strength,(m.gn/28)**1.45/16)
    assert.deepEqual(roundTrip(s),s)
  }
  configure(l,2)
  l.modifier='bare';l.zoomMm=20
  const wide=optics(l)
  l.zoomMm=200
  assert.ok(optics(l).angle<wide.angle/4&&optics(l).strength>wide.strength*2)
  l.modifier='softbox'
  const diffuse=optics(l)
  l.zoomMm=20
  assert.deepEqual(optics(l),diffuse)
  configure(l,1)
  assert.equal(l.zoomMm,28)
  l.evSteps=100;configure(l,3)
  assert.equal(l.evSteps,70)
  assert.equal(legacy(s).basic,1)
})
test('camera sensor height, equivalent focal length, and continuous exposure',()=>{
  const s=initial(),c=s.camera
  assert.equal(sensorHeight(c),24)
  assert.equal(focalLabel(c),'85mm')
  const ff=fov(c.focalLength,sensorHeight(c))
  c.sensorFormat='APS-C'
  assert.equal(sensorHeight(c),16)
  assert.equal(focalLabel(c),'85mm (等效 128mm)')
  const crop=fov(c.focalLength,sensorHeight(c))
  assert.ok(crop<ff)
  assert.equal(crop,fov(127.5,24))
  for(const [focalLength,aperture,iso] of [[24,1.4,100],[71,3.7,770],[135,16,1600]]){
    Object.assign(c,{focalLength,aperture,iso})
    assert.deepEqual(roundTrip(s),s)
  }
  for(const [k,v] of Object.entries({sensorFormat:'crop',focalLength:136,aperture:1,iso:1601})){
    const copy=structuredClone(s);copy.camera[k]=v;assert.throws(()=>roundTrip(copy))
  }
})
test('gel palette and manual aim survive JSON without affecting hardware payloads',()=>{
  const s=initial(),l=s.lights[0],device=square(s),v24=legacy(s),link=uri(s)
  assert.equal(new Set(Object.values(tint)).size,11)
  for(const [gel,gelHex] of Object.entries({...tint,custom:'#8273af'})){
    Object.assign(l,{gel,gelHex,zoomMm:77})
    direct(l,92,-200)
    assert.deepEqual([l.pitch,l.yaw,l.autoAim],[85,-180,false])
    direct(l,-22.6,47.5)
    const oldTarget=l.target
    setDepth(s,.21)
    assert.deepEqual(l.target,oldTarget)
    assert.ok(Math.abs(measure(l.target,l.position).el+22.6)<1e-6)
    assert.deepEqual(roundTrip(s),s)
    assert.deepEqual(square(s),device);assert.deepEqual(legacy(s),v24);assert.equal(uri(s),link)
    aim(s,l);assert.deepEqual(l.target,focus(s));assert.ok(l.autoAim)
  }
  for(const [k,v] of Object.entries({gelHex:'#fff',gel:'unknown',pitch:-86,yaw:181,zoomMm:106})){
    const copy=structuredClone(s);copy.lights[0][k]=v;assert.throws(()=>roundTrip(copy))
  }
})
test('V1 migration preserves model IDs, targets and QR commands',()=>{
  const old=initial()
  old.lights[3].model=3
  delete old.camera.sensorFormat
  for(const l of old.lights)for(const key of ['zoomMm','pitch','yaw','gelHex'])delete l[key]
  const restored=roundTrip(old)
  assert.equal(restored.camera.sensorFormat,'FF')
  assert.deepEqual(restored.lights.map(l=>l.zoomMm),[28,28,28,28])
  assert.equal(restored.lights[1].gelHex,tint.cto)
  assert.ok(Math.abs(restored.lights[0].pitch+38)<1e-6)
  assert.equal(uri(restored),uri(old));assert.equal(legacy(restored).basic,8)
  assert.deepEqual(roundTrip(restored),restored)
})
test('physical setup, default framing and preset power ratios',()=>{
  assert.equal(dims.large.base,0)
  assert.equal(dims.large.height,1.7)
  assert.equal(dims.medium.height,.5)
  for(const size of ['medium','large','small']){
    const s=initial();s.subjectSize=size
    for(const p of presets.filter(p=>p.product===(size==='small'))){
      apply(s,p)
      assert.ok(dims[size].cam*24/s.camera.focalLength>dims[size].height)
      p.lamps.forEach((_,i)=>{
        const l=s.lights[i]
        assert.ok(l.position[1]>0)
        if(l.role===4)assert.equal(l.target[2],-1.68*dims[size].scale)
        else assert.deepEqual(l.target,focus(s))
      })
      const diff={'Ratio-1-4':20,'Ratio-1-2':10,Clamshell:15,White:-10,'P-Fill':20}[p.code]
      if(diff!==undefined)assert.equal(s.lights[1].evSteps-s.lights[0].evSteps,diff)
    }
  }
})
test('real Xbot idle geometry has relaxed arms, two shadow-casting finishes and grounded feet',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {Box3,Vector3}=await import('three')
  const {prepareBuiltIn}=await server.ssrLoadModule('/src/subjects.ts')
  const bytes=await readFile(new URL('../public/models/fullbody_mannequin.glb',import.meta.url))
  const asset=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  assert.ok(asset.animations.some(a=>a.name==='idle'))
  const figure=prepareBuiltIn('large',asset)
  const box=new Box3().setFromObject(figure,true),size=box.getSize(new Vector3())
  assert.ok(Math.abs(box.min.y)<1e-6&&Math.abs(size.y-1.70)<1e-6)
  assert.ok(size.x<.7&&size.x>.4,'arms should be down')
  const finishes=[]
  figure.traverse(m=>{
    if(!m.isMesh)return
    assert.ok(m.castShadow&&m.receiveShadow&&!m.isSkinnedMesh)
    finishes.push([m.material.color.getHexString(),m.material.roughness])
  })
  assert.deepEqual([...new Set(finishes.map(f=>f.join('/')))].sort(),['7b7f86/0.52','dbd8d2/0.68'])
  const head=figure.getObjectByName('SculptedHead')
  assert.ok(head.parent.name.endsWith('Head'))
  const skin=head.children[0]
  assert.ok(skin.geometry.attributes.position.count>20000)
  const bounds=new Box3().setFromObject(head,true)
  assert.ok(bounds.min.y>1.4&&bounds.min.y<1.5&&bounds.max.y>1.69)
  const position=skin.geometry.attributes.position
  let bridge=0,cheek=0
  for(let i=0;i<position.count;i++){
    if(Math.abs(position.getY(i)-.27)>.003)continue
    if(Math.abs(position.getX(i))<.006)bridge=Math.max(bridge,position.getZ(i))
    if(Math.abs(Math.abs(position.getX(i))-.045)<.004)cheek=Math.max(cheek,position.getZ(i))
  }
  assert.ok(cheek>.08&&bridge-cheek>.02)

})
test('marble mesh is centred at the base, 50 cm tall and facing +Z',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {Box3,Vector3,Group,BufferGeometry,BufferAttribute,Mesh,MeshStandardMaterial}=await import('three')
  const {prepareBuiltIn}=await server.ssrLoadModule('/src/subjects.ts')
  const dir=new URL('../public/models/marble_bust/',import.meta.url)
  const file=JSON.parse(await readFile(new URL('marble_bust_01_1k.gltf',dir)))
  const bin=await readFile(new URL(file.buffers[0].uri,dir))
  const pos=file.accessors[file.meshes[0].primitives[0].attributes.POSITION]
  const offset=file.bufferViews[pos.bufferView].byteOffset+(pos.byteOffset??0)
  const attr=new BufferAttribute(new Float32Array(bin.buffer,bin.byteOffset+offset,pos.count*3),3)
  const mesh=new Mesh(new BufferGeometry().setAttribute('position',attr),new MeshStandardMaterial())
  mesh.position.fromArray(file.nodes[0].translation)
  const scene=new Group().add(mesh)
  const bust=prepareBuiltIn('medium',{scene,animations:[]})
  const box=new Box3().setFromObject(bust,true),center=box.getCenter(new Vector3())
  assert.ok(Math.abs(box.min.y)<1e-6&&Math.abs(box.max.y-.5)<1e-6)
  assert.ok(Math.hypot(center.x,center.z)<1e-6)
  assert.ok(mesh.castShadow&&mesh.receiveShadow)
  // The most prominent vertex of the face should project close to the central axis.
  const tip=new Vector3(0,0,-1),v=new Vector3()
  const child=bust.children[0].children[0]
  for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i).applyMatrix4(child.matrixWorld)
    if(v.y>.27&&v.y<.39&&v.z>tip.z)tip.copy(v)
  }
  assert.ok(tip.z>.11&&Math.abs(tip.x)<.025,JSON.stringify(tip))
})

test('novice LED defaults and device profile limits survive mode changes',()=>{
  const s=initial(),l=s.lights[0]
  assert.deepEqual([s.pro,s.category,s.ratio,s.guide,s.swapped],[false,'led','3:4','none',false])
  assert.ok(s.props.every(p=>!p.on))
  const before=square(s)
  setCategory(s,'strobe')
  assert.deepEqual(square(s),before)
  configure(l,2);l.zoomMm=189
  setCategory(s,'led')
  setBrightness(l,0)
  assert.equal(lit(s,0),false)
  assert.equal(square(s).preset[1],2)
  assert.equal(legacy(s).live[0],2)
  setBrightness(l,25)
  assert.equal(l.evSteps,40)
  const outputs=leds.map((led,i)=>{
    l.led=i;configure(l,led.profile)
    assert.equal(square(s).type[0],i?'S':'X')
    return optics(l,'led').strength
  })
  assert.ok(outputs.every((v,i)=>!i||v>outputs[i-1]))
  setCategory(s,'strobe')
  assert.deepEqual([l.model,l.zoomMm,l.evSteps],[2,189,40])
  assert.deepEqual(roundTrip(s),s)
})
test('real V1.1 example migrates to professional strobe with identical wire payloads',async()=>{
  const {readFile}=await import('node:fs/promises')
  const text=await readFile(new URL('../examples/key-rim.scene.json',import.meta.url),'utf8')
  const old=JSON.parse(text),s=readScene(text)
  assert.ok(s.pro&&s.category==='strobe')
  assert.deepEqual(square(s),old.squareV1)
  assert.deepEqual(legacy(s),old.v24Compat)
  assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
})
test('lossless Base64URL recipes across all plans, custom positions and optics',()=>{
  for(const [i,p] of presets.entries()){
    const s=initial()
    s.subjectSize=p.product?'small':i%2?'medium':'large'
    apply(s,p)
    if(i%2)setCategory(s,'strobe')
    s.pro=true;s.swapped=true;s.rotation=-39;s.ratio=Object.keys(ratios)[i%4]
    s.compositionOffset=[-1/6,.0371];s.props[1]={on:true,offset:[.345,.027,-.132]}
    s.orbit={position:[-1.274,3,1.93],target:[.1,.3,.5]}
    Object.assign(s.lights[0],{gel:'custom',gelHex:'#ef4d08',kelvin:3700})
    direct(s.lights[0],-23,19)
    const hash=encodeRecipe(s)
    assert.match(hash,/^#r=[a-zA-Z0-9_-]+$/)
    assert.ok(hash.length<1500)
    assert.deepEqual(decodeRecipe(hash),s)
    assert.deepEqual(square(decodeRecipe(hash)),square(s))
  }
})
test('invalid state, unsafe fragments and local model data cannot silently enter a link',()=>{
  const s=initial()
  for(const hash of ['#r=','#!','#r=!!','#r=abc','#r='+'a'.repeat(9000)])assert.throws(()=>decodeRecipe(hash))
  for(const patch of [{ratio:'2:3'},{guide:'constructor'},{rotation:100},{compositionOffset:[.6,0]},{props:[]},{pro:'yes'}])
    assert.throws(()=>decodeRecipe(encodeRecipe({...s,...patch})))
  assert.throws(()=>encodeRecipe({...s,assets:[{name:'a.stl',data:'data:;base64,eA=='}]}))
})
test('depth is linear in camera space, near white, far and clear black, rows flipped',()=>{
  const dst=new Uint8ClampedArray(16)
  normalizeDepth(Uint8Array.of(1,2,3,255,1,3,3,255,1,1,3,255,0,0,0,0),dst,2,2)
  assert.deepEqual([...dst],[255,255,255,255,0,0,0,255,128,128,128,255,0,0,0,255])
})
test('composition lessons activate props and language-specific prompts',()=>{
  const s=initial()
  s.subjectSize='small';apply(s,presets.find(p=>p.code==='P-Grid'))
  assert.ok(s.props.every(p=>p.on))
  assert.deepEqual(s.compositionOffset,[-1/6,0])
  assert.equal(s.guide,'thirds')
  s.subjectSize='large';apply(s,presets.find(p=>p.code==='Short45'))
  assert.equal(s.rotation,45)
  const [zh,en]=templates(s)
  assert.match(zh,/全身人像.*3:4.*右.*5600K/)
  assert.match(en,/full-length portrait.*right.*5600K/)
})

const { prepareCommand,summarize,findPreset }=await server.ssrLoadModule('/src/agent.ts')
const { maskColors,maskMap }=await server.ssrLoadModule('/src/mask.ts')
const { parseArgs }=await import('../scripts/studio-cli.mjs')
const edit=(s,c)=>prepareCommand(s,c).state
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,`${x} ≠ ${y}`)

test('agent presets resolve across subject categories by id, code and unique Chinese fragment',()=>{
  for(const p of presets)for(const name of [p.id,p.code,p.name]){
    const s=edit(initial(),{preset:name})
    assert.equal(s.presetId,p.id)
    assert.equal(s.subjectSize==='small',p.product)
    assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
  }
  assert.equal(findPreset('主光+橙片轮廓').code,'Key-Rim')
  const product=edit(initial(),{preset:'九宫格三分'})
  assert.equal(product.guide,'thirds')
  assert.equal(edit(product,{preset:'伦勃朗'}).subjectSize,'medium')
  assert.throws(()=>findPreset('主光'))
  assert.throws(()=>findPreset('不存在'))
})

test('agent partial updates preserve omitted fields, sibling props, lamp angles and manual aiming',()=>{
  const s=initial(),before=structuredClone(s)
  const next=edit(s,{uiMode:'pro',subjectYaw:-27,aspect:'16:9',guide:'diagonal',composition:'right',
    cameraMain:true,pose:'high',focalLength:55,props:{arch:true,frame:true},
    lights:[{group:'B',azimuth:122,elevation:32,distanceScale:1.1,gel:'#ff8899',brightness:0,kelvin:2700,aimBackdrop:true}]})
  assert.deepEqual(s,before)
  assert.deepEqual(next.lights[0],s.lights[0])
  const partial=edit(next,{props:{frame:false},lights:[{group:'B',azimuth:-71}]})
  const info=summarize(partial),b=info.lights[1]
  assert.deepEqual(info.props,{arch:true,frame:false,plinth:false})
  assert.deepEqual([info.subjectYaw,info.cameraMain,info.pose,info.focalLength,info.composition,info.guide],[-27,true,'high',55,'right','diagonal'])
  close(b.azimuth,-71);close(b.elevation,32);close(b.distance,1.35*1.1)
  assert.deepEqual([b.gel,b.gelHex,b.kelvin,b.lit,b.aimBackdrop],['custom','#ff8899',2700,false,true])
  assert.equal(b.target[2],-1.68)
  const resized=edit(partial,{subjectSize:'large',lights:[{group:'B',aimBackdrop:false,gel:'CTO'}]})
  const moved=summarize(resized).lights[1]
  close(moved.distanceScale,1.1);close(moved.elevation,32)
  assert.equal(moved.gel,'cto');assert.deepEqual(moved.target,focus(resized))
  assert.deepEqual(resized.props,partial.props)
  assert.deepEqual(decodeRecipe(encodeRecipe(resized)),resized)
  info.camera.position[1]=100;info.lights[0].position[0]=123
  assert.deepEqual(next.camera,partial.camera)
  assert.deepEqual(partial.lights[0],s.lights[0])
})

test('agent rejects invalid input atomically and retains valid SquareV1 and V24 power limits',()=>{
  const s=initial(),copy=structuredClone(s)
  for(const input of [null,[],{uiMode:'basic'},{aspect:'2:3'},{subjectYaw:91},{modal:'import'},{props:{arch:1}},
    {instant:1},{focalLength:0},{unknown:1},{guide:'constructor'},{lights:[{on:true}]},{lights:[{group:'E'}]},
    {lights:[{group:'A'},{group:'A'}]},{lights:[{group:'A',active:false},{group:'B',active:false}]},
    ...[{gel:'custom'},{kelvin:6501},{elevation:-21},{distanceScale:0},{evSteps:5.5},{azimuth:NaN}].map(p=>({lights:[{group:'A',on:false},{group:'B',...p}]}))]){
    assert.throws(()=>edit(s,input))
    assert.deepEqual(s,copy)
  }
  const scene=edit(s,{lightType:'strobe',lights:[{group:'A',evSteps:100},{group:'B',evSteps:96},{group:'C',active:true,on:true,evSteps:40}]})
  const info=summarize(scene)
  assert.deepEqual(square(scene).preset,[7,7,80,96,40,60,0])
  assert.equal(new URL(info.squareV1Uri).searchParams.get('p'),'7,7,80,96,40,60,0')
  assert.deepEqual(info.remoteImportJson,legacy(scene))
  assert.equal(info.remoteImportJson.live[2],97)
  assert.deepEqual(roundTrip(scene),scene)
})

test('mask palette is exact and flat, restores scene and render target even on GPU failure',async()=>{
  const T=await import('three')
  assert.deepEqual(maskColors,{subject:'#FF4D4F',base:'#FAAD14',foreground:'#13C2C2',rear:'#2F54EB',background:'#000000'})
  const scene=new T.Scene(),previous=new T.WebGLRenderTarget(),original=new T.MeshStandardMaterial()
  const regions=Object.fromEntries(Object.keys(maskColors).map(k=>[k,[new T.Mesh(undefined,original)]]))
  let target=previous
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,getClearColor:c=>c,getClearAlpha:()=>1,setClearColor:()=>{},
    render(){
      assert.equal(target.samples,0)
      for(const [name,[mesh]] of Object.entries(regions)){
        assert.ok(mesh.material.isMeshBasicMaterial&&!mesh.material.toneMapped)
        assert.equal(mesh.material.color.getHex(T.LinearSRGBColorSpace),parseInt(maskColors[name].slice(1),16))
      }
      throw Error('simulated GPU failure')
    }
  }
  assert.throws(()=>maskMap(renderer,scene,new T.PerspectiveCamera(),2,2,regions),/simulated GPU failure/)
  assert.equal(target,previous)
  for(const [mesh] of Object.values(regions))assert.equal(mesh.material,original)
  for(const prompt of templates(initial()))for(const hex of Object.values(maskColors))assert.ok(prompt.includes(hex))
})

test('CLI encodes preset names and object payloads without evaluating input',()=>{
  assert.deepEqual(parseArgs(['state']),{action:'state'})
  assert.deepEqual(parseArgs(['preset','主光 + 橙片轮廓']).payload,{preset:'主光 + 橙片轮廓'})
  const patch={instant:true,modal:null,lights:[{group:'A',on:false}]}
  assert.deepEqual(parseArgs(['apply',JSON.stringify(patch)]).payload,patch)
  assert.equal(parseArgs(['export-v24']).file,'setup.squarev24.json')
  assert.equal(parseArgs(['export-v24','目录/灯 光.json']).file,'目录/灯 光.json')
  for(const args of [['apply','[]'],['apply','null'],['apply','bad'],['preset'],['state','extra'],['other']])assert.throws(()=>parseArgs(args))
})

test('Vite bridge queues, delivers SSE in order, round-trips state and blocks cross-origin writes',async t=>{
  const {createServer}=await import('node:http')
  const http=createServer(server.middlewares)
  await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+http.address().port+'/__agent/'
  const abort=new AbortController()
  t.after(()=>{abort.abort();http.closeAllConnections();http.close()})
  const post=(path,data,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)})
  assert.equal((await post('cmd',{}, {Origin:'https://example.org'})).status,403)
  assert.equal((await post('cmd',[])).status,400)
  assert.equal((await post('cmd',{}, {'Content-Type':'text/plain'})).status,415)
  const first={guide:'thirds'},second={modal:'transfer'}
  assert.deepEqual(await (await post('cmd',first)).json(),{ok:true,seq:1})
  const stream=await fetch(base+'events',{signal:AbortSignal.any([abort.signal,AbortSignal.timeout(3000)])})
  assert.match(stream.headers.get('content-type'),/text\/event-stream/)
  assert.deepEqual(await (await post('cmd',second)).json(),{ok:true,seq:2})
  const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader()
  let events=''
  while(!events.includes('id: 2\n')||!events.endsWith('\n\n'))events+=(await reader.read()).value
  assert.deepEqual(events.split('\n').filter(line=>line.startsWith('data: ')).map(line=>JSON.parse(line.slice(6))),[{ack:0,seq:1},{seq:1,payload:first},{seq:2,payload:second}])
  const state={seq:2,...summarize(initial())}
  await post('state',state)
  assert.deepEqual(await (await fetch(base+'state')).json(),{...state,connected:true})
})
