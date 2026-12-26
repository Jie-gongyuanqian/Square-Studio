import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { createServer } from 'vite'

function close(x,y){assert.ok(Math.abs(x-y)<1e-9,x+' ≠ '+y)}

const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom'
})
after(() => server.close())
const { initial, apply, frameOffset, addSecondCamera, presets, models, power, measure, focus, setPose, setDepth, configure, optics, sensorHeight, fov, focalLabel, tint, direct, aim, dims } =
  await server.ssrLoadModule('/src/state.ts')
const { square, legacy, uri, readScene, sceneFile } = await server.ssrLoadModule('/src/protocol.ts')

const { encodeRecipe,decodeRecipe }=await server.ssrLoadModule('/src/share.ts')
const { setCategory,setBrightness,leds,ratios,lit }=await server.ssrLoadModule('/src/state.ts')
const { normalizeDepth }=await server.ssrLoadModule('/src/depth.ts')
const { templates }=await server.ssrLoadModule('/src/prompts.ts')
const { createShowcase,firstVisit,agentActions }=await server.ssrLoadModule('/src/showcase.ts')

test('landing only opens once per session and never intercepts a shared recipe',()=>{
  const session=new Map()
  const storage=()=>({getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)})
  assert.equal(firstVisit(encodeRecipe(initial()),storage),false)
  assert.equal(firstVisit('#r=invalid',storage),false)
  assert.equal(session.size,0)
  assert.equal(firstVisit('',storage),true)
  assert.equal(firstVisit('',storage),false)
  assert.equal(firstVisit('',()=>{throw Error('storage blocked')}),true)
})

test('showcase cycles through the four live recipes every 3.2 seconds and wraps',()=>{
  const seen=[]
  const reel=createShowcase((s,i,first)=>seen.push([s.presetId,i,first]),()=>{})
  reel.open()
  reel.tick(0,false)
  for(let i=0;i<4;i++){
    reel.tick(3200*i+3199,false)
    assert.equal(seen.length,i+1)
    reel.tick(3200*(i+1),false)
  }
  assert.deepEqual(seen,[['rembrandt',0,true],['blinds',1,false],['slit',2,false],
    ['portrait-key-cto-rim',3,false],['rembrandt',0,false]])
})

test('manual directions, held frame and direct navigation reset the countdown without stale ticks',()=>{
  let index
  const reel=createShowcase((_,i)=>index=i,()=>{})
  reel.open()
  reel.key('ArrowLeft')
  assert.equal(index,3)
  reel.step(1)
  assert.equal(index,0)
  reel.tick(100,false)
  reel.tick(3200,false)
  reel.select(2)
  assert.equal(reel.tick(3500,false),0)
  close(reel.tick(5100,false),.5)
  close(reel.tick(14000,true),.5)
  close(reel.tick(20000,false),.5)
  reel.tick(21600,false)
  assert.equal(index,3)
})

test('start and Enter commit the exact displayed lighting, Escape preserves an existing edit',()=>{
  const original=initial()
  original.rotation=34
  let studio=original
  const reel=createShowcase(()=>{},scene=>{if(scene)studio=scene})
  reel.open()
  reel.key('ArrowRight')
  assert.equal(reel.key('Escape'),true)
  assert.equal(studio,original)
  assert.equal(studio.rotation,34)
  for(const [i,id] of ['rembrandt','blinds','slit','portrait-key-cto-rim'].entries()){
    reel.open()
    reel.select(i)
    if(i===2)reel.key('Enter')
    else reel.close(true)
    assert.equal(reel.active(),false)
    const expected=initial()
    apply(expected,presets.find(p=>p.id===id))
    assert.deepEqual(studio,expected)
    assert.equal(reel.key('ArrowRight'),false)
  }
})

test('Agent command, preset and AI capture leave the reel synchronously before accessing the editor',async()=>{
  const exits=[]
  const reel=createShowcase(()=>{},s=>exits.push(s))
  async function access(payload){
    assert.equal(reel.active(),false)
    return payload
  }
  const api=agentActions(reel.close,access,access)
  reel.open()
  assert.deepEqual(await api.command({subjectYaw:10}),{subjectYaw:10})
  reel.open()
  assert.deepEqual(await api.applyPreset('Slit',{instant:true}),{preset:'Slit',instant:true})
  reel.open()
  assert.equal(await api.captureAiKit('lit'),'lit')
  await api.command({})
  assert.deepEqual(exits,[undefined,undefined,undefined])
})

test('SquareV1 default, OFF mask, and V24 role translation', () => {
  const s = initial()
  assert.deepEqual(square(s), {v:1, active:3, type:'SXSS', roles:[1,2,0,0], preset:[3,3,40,50,60,60,0]})
  s.lights[0].on = false
  assert.deepEqual(square(s).preset, [3,2,40,50,60,60,0])
  assert.deepEqual(legacy(s).roles, [1,3,0,0])
  assert.deepEqual(legacy(s).live, [2,40,50,60,60])
  assert.equal(power(37), '1/16+0.3')
})
test('17 portrait and 5 gobo lighting plans, angles, full scene round trip and URI budget', () => {
  const portraits=presets.filter(p=>!p.gobo)
  assert.equal(portraits.length,17)
  assert.equal(presets.length,22)
  assert.equal(new Set(presets.map(p=>p.id)).size,22)
  assert.deepEqual([1,2,3,4].map(n=>portraits.filter(p=>p.lamps.length===n).length),[5,6,3,3])
  for (const p of presets) {
    assert.ok(p.tip.trim().length>10)

    const s = initial()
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
test('all portrait presets light the face or backdrop and frame the capital at eye level',async()=>{
  const {base,height,cam,dist}=dims.medium
  close(base,.85);close(height,.5)
  for(const p of presets){
    const s=initial()
    apply(s,p)
    const c=s.camera
    assert.deepEqual(c.target,[0,1.16,0])
    assert.equal(c.focalLength,85)
    assert.equal(c.position[1],c.target[1])
    assert.ok(c.position[2]>=cam)
    const projected=(y,z)=>.5+frameOffset(s,c)[1]+(c.target[1]-y)*85/24/(c.position[2]-z)
    assert.ok(projected(base+height,.19)>.03,p.code)
    assert.ok(projected(base-.041,.161)<.98,p.code)
    p.lamps.forEach((setup,i)=>{
      const l=s.lights[i]
      assert.ok(l.position[1]>0)
      close(measure(l.position,focus(s)).dist,dist*(setup[7]??1))
      if(l.role===4)assert.equal(l.target[2],-1.68)
      else assert.deepEqual(l.target,focus(s))
    })
    const diff={'Ratio-1-4':20,'Ratio-1-2':10,Clamshell:15,White:-10}[p.code]
    if(diff!==undefined)assert.equal(s.lights[1].evSteps-s.lights[0].evSteps,diff)
  }
})

test('50 and 35 mm views reveal progressively more fluting without cropping the crown',async()=>{
  const {PerspectiveCamera,Vector3}=await import('three')
  const s=initial(),c=addSecondCamera(s)
  const visible=(focal,y)=>{
    c.focalLength=focal
    const [x,dy]=frameOffset(s,c),aspect=ratios[s.ratio]
    const camera=new PerspectiveCamera(fov(focal,sensorHeight(c)),aspect,.005,100)
    camera.position.fromArray(c.position)
    camera.lookAt(...c.target)
    camera.setViewOffset(aspect,1,-x*aspect,-dy,aspect,1)
    camera.updateMatrixWorld()
    const point=new Vector3(0,y,0).project(camera)
    return Math.abs(point.x)<=1&&Math.abs(point.y)<=1
  }
  for(const focal of [50,35]){
    assert.ok(visible(focal,1.35))
    assert.ok(visible(focal,.60))
  }
  assert.ok(!visible(50,.25)&&visible(35,.25))
})

test('Roman column rests on the floor with a fluted shaft, warm matte stone and a level abacus',async()=>{
  const {Box3,Vector3}=await import('three')
  const {romanColumn}=await server.ssrLoadModule('/src/subjects.ts')
  const column=romanColumn(),box=new Box3().setFromObject(column,true)
  assert.ok(Math.abs(box.min.y)<1e-6&&Math.abs(box.max.y-dims.medium.base)<1e-6)
  assert.equal(column.userData.maskRegion,'base')
  let last=0
  for(const part of column.children){
    const bounds=new Box3().setFromObject(part,true),size=bounds.getSize(new Vector3())
    assert.ok(Math.abs(bounds.min.y-last)<1e-6)
    last=bounds.max.y
    assert.equal(part.userData.maskRegion,'base')
    assert.ok(part.castShadow&&part.receiveShadow)
    assert.equal(part.material.color.getHex(),0xc9c3ba)
    assert.ok(part.material.roughness>.8)
    if(['Plinth','Abacus'].includes(part.name))assert.ok(size.x>.3&&Math.abs(size.x-size.z)<1e-6)
  }
  const shaft=column.getObjectByName('FlutedShaft').geometry.attributes.position
  const radii=[]
  for(let i=0;i<shaft.count;i+=2)radii.push(Math.hypot(shaft.getX(i),shaft.getZ(i)))
  const grooves=radii.filter((v,i)=>v<radii.at(i-1)&&v<radii[(i+1)%radii.length])
  assert.equal(grooves.length,20)
  assert.ok(Math.max(...radii)-Math.min(...radii)>.005)
})

test('marble mesh is centred at the base, 50 cm tall and facing +Z',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {Box3,Vector3,Group,BufferGeometry,BufferAttribute,Mesh,MeshStandardMaterial}=await import('three')
  const {prepareBuiltIn}=await server.ssrLoadModule('/src/subjects.ts')
  const dir=new URL('../public/models/marble_bust/',import.meta.url)
  const file=JSON.parse(await readFile(new URL('david_bust.gltf',dir)))
  const bin=await readFile(new URL(file.buffers[0].uri,dir))
  const pos=file.accessors[file.meshes[0].primitives[0].attributes.POSITION]
  const offset=file.bufferViews[pos.bufferView].byteOffset+(pos.byteOffset??0)
  const attr=new BufferAttribute(new Float32Array(bin.buffer,bin.byteOffset+offset,pos.count*3),3)
  const mesh=new Mesh(new BufferGeometry().setAttribute('position',attr),new MeshStandardMaterial())
  mesh.position.fromArray(file.nodes[0].translation)
  const scene=new Group().add(mesh)
  const bust=prepareBuiltIn({scene})
  const box=new Box3().setFromObject(bust,true),center=box.getCenter(new Vector3())
  assert.ok(Math.abs(box.min.y)<1e-6&&Math.abs(box.max.y-.5)<1e-6)
  assert.ok(Math.hypot(center.x,center.z)<1e-6)
  assert.ok(mesh.castShadow&&mesh.receiveShadow)
  assert.equal(mesh.userData.maskRegion,'subject')
  bust.position.y=dims.medium.base
  const placed=new Box3().setFromObject(bust,true)
  assert.ok(Math.abs(placed.min.y-.85)<1e-6&&Math.abs(placed.max.y-1.35)<1e-6)
  bust.position.y=0;bust.updateMatrixWorld(true)
  // The most prominent vertex of the face should project close to the central axis.
  const tip=new Vector3(0,0,-1),v=new Vector3()
  const child=bust.children[0].children[0]
  for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i).applyMatrix4(child.matrixWorld)
    if(v.y>.24&&v.y<.30&&v.z>tip.z)tip.copy(v)
  }
  assert.ok(tip.z>.11&&Math.abs(tip.x)<.025,JSON.stringify(tip))
})

test('novice LED defaults and device profile limits survive mode changes',()=>{
  const s=initial(),l=s.lights[0]
  assert.deepEqual([s.pro,s.category,s.ratio,s.guide,s.swapped],[false,'led','3:4','none',true])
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
test('the Short45 preset activates props and language-specific prompts',()=>{
  const s=initial()
  apply(s,presets.find(p=>p.code==='Short45'))
  assert.deepEqual(s.props.map(p=>p.on),[true,false,false])
  assert.deepEqual(s.compositionOffset,[-1/6,0])
  assert.equal(s.guide,'thirds')
  assert.equal(s.rotation,45)
  const [zh,en]=templates(s)
  assert.match(zh,/胸像人像.*3:4.*右.*5600K/)
  assert.match(en,/bust portrait.*right.*5600K/)
})

const { prepareCommand,summarize,findPreset }=await server.ssrLoadModule('/src/agent.ts')
const { maskColors,maskMap }=await server.ssrLoadModule('/src/mask.ts')
const { parseArgs }=await import('../scripts/studio-cli.mjs')
const edit=(s,c)=>prepareCommand(s,c).state

test('LED temperature affects only white, including legacy white and custom RGB gels',async()=>{
  const {lampColor}=await server.ssrLoadModule('/src/beams.ts')
  const s=initial(),l=s.lights[0]
  assert.equal(l.gelHex,'#FFFFFF')
  l.gelHex='#FFFDF9'
  assert.equal(roundTrip(s).lights[0].gelHex,'#FFFFFF')
  l.gel='custom'
  for(const [kelvin,expected] of [[2700,'ffa75b'],[5600,'ffffff'],[6500,'c4deff']]){
    l.kelvin=kelvin
    for(const hex of ['#FFFFFF','#ffffff','#FFFDF9','#8042be',tint.cto,tint.ctb]){
      l.gelHex=hex
      const rgb=hex.slice(1).toLowerCase()
      assert.equal(lampColor(l,'led').getHexString(),rgb==='ffffff'?expected:rgb)
      assert.equal(lampColor(l,'strobe').getHexString(),rgb)
      for(const prompt of templates(s))assert.equal(prompt.includes(kelvin+'K'),rgb==='ffffff')
    }
  }
})

test('orbit edits keep the measured radius, respect the floor and re-aim at portrait scale',async()=>{
  const {orbitLamp}=await server.ssrLoadModule('/src/state.ts')
  for(const category of ['led','strobe']){
    const s=initial(),d=dims.medium
    setCategory(s,category)
    apply(s,presets.find(p=>p.code==='FourPoint'))
    setDepth(s,-.94*d.scale)
    for(const l of s.lights){
      const o=focus(s),dist=measure(l.position,o).dist
      direct(l,10,22)
      for(const az of [-180,-70.6,0,97,180]){
        orbitLamp(s,l,{az})
        close(measure(l.position,o).az,az)
        for(const el of [-20,0,33.8,85]){
          orbitLamp(s,l,{el})
          const m=measure(l.position,o)
          close(m.dist,dist);close(m.az,az)
          if(el>=0)close(m.el,el)
          assert.ok(l.position[1]>=(l.modifier==='softbox'?.15:.09)*d.scale-1e-9)
          assert.ok(l.autoAim);assert.deepEqual(l.target,o)
        }
      }
      orbitLamp(s,l,{dist:d.dist*2})
      close(measure(l.position,o).dist,d.dist*2)
      orbitLamp(s,l,{dist:d.dist*.2,el:-20})
      close(measure(l.position,o).el,-20)
      const position=l.position.slice()
      direct(l,-20,60);assert.equal(l.autoAim,false)
      assert.deepEqual(l.position,position)
      aim(s,l);assert.deepEqual(l.position,position)
    }
  }
})

test('scene objects toggle independently, reset offsets and clear together without changing lights',async()=>{
  const {objectNames,sceneObject,toggleObject,resetObject,clearObjects}=await server.ssrLoadModule('/src/props.ts')
  const s=initial(),lights=structuredClone(s.lights)
  const objects=[...s.props,s.boards.reflector,s.boards.flag]
  assert.equal(objectNames.length,objects.length)
  objects.forEach((obj,i)=>{
    assert.equal(sceneObject(s,i),obj)
    toggleObject(s,i,true)
    obj.offset=[.3,.4,-.2]
    resetObject(s,i)
    assert.deepEqual(obj,{on:true,offset:[0,0,0]})
    obj.offset=[i,0,0]
    toggleObject(s,i,false)
    assert.equal(obj.on,false)
    assert.equal(objects.filter(o=>o.on).length,i)
    toggleObject(s,i,true)
    assert.deepEqual(obj.offset,[i,0,0])
  })
  assert.ok(lightMeter(s).bounce>0)
  clearObjects(s)
  assert.ok(objects.every(o=>!o.on))
  assert.equal(lightMeter(s).bounce,0)
  assert.deepEqual(s.lights,lights)
  assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
})

test('agent presets resolve by id, code and unique Chinese fragment',()=>{
  for(const p of presets)for(const name of [p.id,p.code,p.name]){
    const s=edit(initial(),{preset:name})
    assert.equal(s.presetId,p.id)
    assert.equal(s.subjectSize,'medium')
    assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
  }
  assert.equal(findPreset('主光+橙片轮廓').code,'Key-Rim')
  assert.equal(edit(initial(),{preset:'伦勃朗'}).subjectSize,'medium')
  assert.equal(findPreset('主光').code,'Key-Rim')
  assert.throws(()=>findPreset('轮廓'))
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
  close(b.azimuth,-71);close(b.elevation,32);close(b.distance,dims.medium.dist*1.1)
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

const { lightMeter,boardPosition }=await server.ssrLoadModule('/src/state.ts')
test('meter ranks effective LED and flash output, accounting for optics, distance, zero and SOLO',()=>{
  const s=edit(initial(),{preset:'Ratio-1-4'})
  assert.equal(lightMeter(s).label,'4:1 · 2.0 EV')
  const two=edit(s,{lights:[{group:'B',evSteps:50}]})
  assert.equal(lightMeter(two).label,'2:1 · 1.0 EV')
  const flash=edit(two,{lightType:'strobe',lights:[{group:'A',evSteps:45}]})
  assert.equal(lightMeter(flash).label,'1.4:1 · 0.5 EV')
  const far=edit(two,{lights:[{group:'A',distanceScale:2}]})
  assert.deepEqual(lightMeter(far).lights.map(l=>l.i),[1,0])
  close(lightMeter(far).ratio,2)
  const three=edit(far,{lights:[{group:'C',active:true,on:true,azimuth:70,modifier:'grid',brightness:25}]})
  close(lightMeter(three).ratio,3.65/(.5+.25))
  assert.deepEqual(lightMeter(three).lights.map(l=>l.i),[2,1,0])
  three.solo=2
  assert.equal(lightMeter(three).label,'单灯主光')
  setBrightness(three.lights[2],0)
  assert.equal(lightMeter(three).label,'无主光')
  assert.equal(lightMeter(three).ratio,null)
})

test('white bounce follows the main light and inverse square of board distance including migrated subject names',()=>{
  for(const subjectSize of ['small','medium','large']){
    const s=edit(initial(),{preset:'Rembrandt',props:{reflector:true},subjectSize})
    const home=boardPosition(s,'reflector')
    close(home[0]/dims.medium.height,1.04)
    const m=lightMeter(s)
    close(m.bounce,m.lights[0].illuminance/4)
    close(m.ratio,4)
    const far=edit(s,{boardOffsets:{reflector:[1.04,0,.62]}})
    close(lightMeter(far).bounce,m.bounce/4)
    const dim=edit(s,{lights:[{group:'A',evSteps:50}]})
    close(lightMeter(dim).bounce,m.bounce/2)
    const off=edit(s,{lights:[{group:'A',on:false}]})
    assert.equal(lightMeter(off).bounce,0)
    assert.equal(lightMeter(edit(s,{props:{reflector:false}})).bounce,0)
  }
  const right=edit(initial(),{preset:'Butterfly',lights:[{group:'A',azimuth:45}],props:{reflector:true}})
  assert.ok(boardPosition(right,'reflector')[0]<0)
})

test('board and beam patches round-trip without changing hardware, legacy JSON or V2 recipes',async()=>{
  const old=initial(),s=edit(old,{beams:true,props:{reflector:true,flag:true},boardOffsets:{reflector:[.25,.4,-.23],flag:[.8,.7,-.3]}})
  for(const copy of [roundTrip(s),decodeRecipe(encodeRecipe(s))]){
    assert.deepEqual(copy,s)
    assert.deepEqual(square(copy),square(old));assert.deepEqual(legacy(copy),legacy(old))
    assert.equal(uri(copy),uri(old))
  }
  const info=summarize(edit(s,{props:{flag:false}}))
  assert.equal(info.beams,true)
  assert.deepEqual(info.boards.reflector,s.boards.reflector)
  assert.deepEqual(info.boards.flag,{on:false,offset:[.8,.7,-.3]})
  assert.deepEqual(info.lightMeter,lightMeter(s))
  const {deflateSync,inflateSync}=await import('fflate')
  const fields=JSON.parse(Buffer.from(inflateSync(Buffer.from(encodeRecipe(s).slice(3),'base64url'))))
  const v2='#r='+Buffer.from(deflateSync(Buffer.from(JSON.stringify(fields.slice(0,4))))).toString('base64url')
  assert.deepEqual(decodeRecipe(v2),old)
  const {boards,beams,...previous}=old
  assert.deepEqual(roundTrip(previous),old)
  for(const patch of [{beams:1},{boards:null},{boards:{...boards,flag:{on:1,offset:[0,0,0]}}},{boards:{...boards,reflector:{on:true,offset:[11,0,0]}}}])
    assert.throws(()=>decodeRecipe(encodeRecipe({...s,...patch})))
})

test('agent rejects malformed controls without partially applying board or light edits',()=>{
  const s=initial(),copy=structuredClone(s)
  for(const input of [{beams:'on'},{props:{reflector:1}},{props:{flag:null}},{boardOffsets:{flag:[0,1]}},
    {boardOffsets:{bounce:[0,1,0]}},{boardOffsets:{reflector:[NaN,0,1]}},{boardOffsets:{flag:[0,11,0]}}]){
    assert.throws(()=>edit(s,{lights:[{group:'A',brightness:0}],...input}))
    assert.deepEqual(s,copy)
  }
})

test('control boards have separate drag targets, a matte white face and solid shadow casters',async()=>{
  const {makeProps,boardStart,handleHeights}=await server.ssrLoadModule('/src/props.ts')
  const objects=makeProps()
  assert.equal(objects.length,handleHeights.length)
  const [white,flag]=objects.slice(boardStart)
  assert.deepEqual([white.userData.pick,flag.userData.pick],[9,10])
  assert.equal(white.children[1].material.color.getHex(),0xffffff)
  assert.notEqual(white.children[2].material.color.getHex(),0xffffff)
  assert.ok(flag.children.every(m=>m.castShadow&&m.receiveShadow))
  assert.equal(flag.children[1].material.roughness,1)
  assert.ok(flag.children[1].material.color.r<.01)
})

test('cone and dashed axis are exclusive to the overview layer and respond to output, gel and modifier',async()=>{
  const T=await import('three')
  const {makeBeam,beamLayer}=await server.ssrLoadModule('/src/beams.ts')
  const {group,place}=makeBeam(),[cone,axis]=group.children
  const shot=new T.PerspectiveCamera(),overview=new T.PerspectiveCamera()
  overview.layers.enable(beamLayer)
  group.traverse(o=>{
    assert.equal(o.layers.test(shot.layers),false)
    assert.equal(o.layers.test(overview.layers),true)
    assert.equal(o.castShadow,false)
  })
  const change=(mod,amount=1,on=true)=>place(new T.Vector3(1,2,2),new T.Vector3(),mod,new T.Color(tint.ctb),amount,on)
  change(0,1,false);assert.equal(group.visible,false)
  change(0,0);assert.equal(group.visible,false)
  const widths=[0,1,2].map(i=>{change(i);return group.scale.x})
  assert.ok(group.visible&&widths[0]>widths[1]&&widths[1]>widths[2])
  assert.equal(group.scale.z,3)
  assert.ok(cone.material.transparent&&!cone.material.depthWrite&&axis.material.isLineDashedMaterial)
  assert.equal(axis.material.color.getHexString(),'58a6ff')
})

test('teaching card preserves framing, labels only lit groups and draws a web QR distinct from SquareV1',async t=>{
  const {card,qr:deviceQr}=await server.ssrLoadModule('/src/card.ts')
  const {default:QRCode}=await import('qrcode')
  const labels=[],images=[]
  const href='http://localhost:5173/studio/?from=card#old'
  const previousLocation=globalThis.location
  globalThis.location={href}
  t.after(()=>{if(previousLocation)globalThis.location=previousLocation;else delete globalThis.location})
  const ctx={
    fillText:value=>labels.push(value),measureText:value=>({width:value.length*18}),
    createLinearGradient:()=>({addColorStop(){}}),drawImage:(...args)=>images.push(args),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(img){this.qrPixels=img.data}
  }
  for(const name of ['save','restore','fillRect','clearRect','beginPath','roundRect','rect','clip','fill','stroke','arc','translate','rotate','moveTo','lineTo','closePath'])ctx[name]=()=>{}
  const original=globalThis.document
  t.after(()=>{if(original)globalThis.document=original;else delete globalThis.document})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  for(const lightType of ['led','strobe']){
    const s=edit(initial(),{preset:'FourPoint',lightType,props:{reflector:true,flag:true},lights:[{group:'B',on:false}]})
    s.camera.sensorFormat='APS-C'
    labels.length=images.length=0
    const out=await card({width:1080,height:1920},s)
    assert.deepEqual([out.width,out.height],[1200,1600])
    assert.equal(images[1][3]/images[1][4],9/16)
    for(const value of ['A','C','D','主体','相机','白反光板','黑旗板','光比  '+lightMeter(s).label])assert.ok(labels.includes(value),value)
    assert.ok(!labels.includes('B'))
    assert.match(labels.join(' '),/等效 128mm.*f\/2.8/)
    assert.match(labels.join(' '),lightType==='led'?/5600 K.*25%/:/GN 28.*1\/16/)
    const link=href.split('#')[0]+encodeRecipe(s)
    assert.deepEqual(decodeRecipe(new URL(link).hash),s)
    assert.ok(labels.includes('扫码在网页复现同款布光'))
    function checkPixels(value,level,width,scale){
      const qr=QRCode.create(value,{errorCorrectionLevel:level}).modules
      assert.equal(width,scale*(qr.size+8))
      for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)
        assert.equal(ctx.qrPixels[((y+4)*scale*width+(x+4)*scale)*4],qr.get(y,x)?17:255)
    }
    const [code,x,y]=images.at(-1)
    assert.ok(x>=828&&y>=1222&&code.width<=330)
    checkPixels(link,'L',code.width,Math.floor(330/(QRCode.create(link,{errorCorrectionLevel:'L'}).modules.size+8)))
    const device=await deviceQr(s)
    checkPixels(uri(s),'H',device.width,9)
  }
  for(const [k,tip] of Object.entries({
    blinds:'百叶窗帘 / 黑色卡纸剪平行条',window:'窗边自然光 / 纸箱挖十字窗格',
    leaves:'一盆龟背竹或绿植放灯前',slit:'两块黑卡纸或书本夹出一道窄缝',
    circle:'纸箱剪圆孔或套纸筒聚光',archWindow:'窗边自然光 / 纸箱挖十字窗格'
  })){
    const s=edit(initial(),{props:{[k]:true},goboAxes:{[k]:.44}})
    labels.length=images.length=0
    const out=await card({width:900,height:1200},s)
    assert.deepEqual([out.width,out.height],[1200,1600])
    assert.equal(labels.filter(label=>label===goboNames[k]).length,2)
    assert.ok(labels.join('').includes('在家平替：'+tip))
    assert.ok(labels.includes('扫码在网页复现同款布光'))
  }
})

const {addBlock,duplicateBlock,resetBlock,removeBlock,blockShapes,maskRoles,addLight,removeLight,count,
  switchCamera,takingCamera,removeSecondCamera}=await server.ssrLoadModule('/src/state.ts')
const {makeBlock,placeBlock,transformBlock,clearObjects}=await server.ssrLoadModule('/src/props.ts')
const {blockRegion}=await server.ssrLoadModule('/src/mask.ts')
const {createPresetStore}=await server.ssrLoadModule('/src/customPresets.ts')

test('all six block shapes can be added repeatedly and share shadow-casting plaster',async()=>{
  const {Box3}=await import('three')
  const s=initial()
  assert.deepEqual(s.blocks,[])
  assert.deepEqual(Object.keys(blockShapes),['box','cylinder','sphere','wall','arch','steps'])
  for(const shape of Object.keys(blockShapes)){
    const a=addBlock(s,shape),b=addBlock(s,shape)
    assert.notDeepEqual(a.position,b.position)
    assert.deepEqual(a.scale,[1,1,1])
    const first=makeBlock(shape),second=makeBlock(shape)
    assert.notEqual(first,second)
    assert.equal(first.children[0].geometry,second.children[0].geometry)
    assert.ok(!new Box3().setFromObject(first).isEmpty())
    first.traverse(m=>{
      if(m.isMesh)assert.ok(m.castShadow&&m.receiveShadow&&m.material.roughness>.7)
    })
  }
  assert.equal(new Set(s.blocks.map(b=>b.id)).size,12)
  assert.equal(new Set(s.blocks.map(b=>b.position.join())).size,12)
  s.props[1].on=s.boards.flag.on=true
  addSecondCamera(s)
  clearObjects(s)
  assert.deepEqual(s.blocks,[])
  assert.ok(!s.props[1].on&&!s.boards.flag.on&&s.secondCamera)
})

test('world gizmo converts metres to subject heights, XYZ radians and local scale',()=>{
  for(const z of [-.75,0,.13]){
    const s=initial(),d=dims.medium
    setDepth(s,z)
    const b=addBlock(s,'box'),g=makeBlock('box')
    g.position.set(d.height*.2,d.base+d.height*.6,s.subjectZ-d.height*.4)
    g.rotation.set(.35,.42,-.19)
    g.scale.set(2*d.height,3*d.height,.75*d.height)
    for(const mode of ['translate','rotate','scale'])transformBlock(b,g,s,mode)
    b.position.forEach((v,j)=>close(v,[.2,.6,-.4][j]))
    assert.deepEqual(b.rotation,[.35,.42,-.19])
    b.scale.forEach((v,j)=>close(v,[2,3,.75][j]))
    const restored=makeBlock('box')
    placeBlock(restored,b,s)
    close(g.position.distanceTo(restored.position),0)
    close(g.scale.distanceTo(restored.scale),0)
    assert.ok(g.quaternion.equals(restored.quaternion))
    g.scale.set(-1,0,1)
    transformBlock(b,g,s,'scale')
    assert.ok(b.scale.every(v=>v>0))
  }
})

test('duplicate, reset and deletion preserve other blocks, custom names and roles',()=>{
  const s=initial(),b=addBlock(s,'cylinder')
  assert.equal(b.name,'白模圆柱 1')
  Object.assign(b,{name:'花瓶',scale:[2.2,.5,1],rotation:[.2,1,0],position:[1,2,3],maskRole:'subject'})
  const before=structuredClone(b),copy=duplicateBlock(s,b)
  assert.notEqual(b.id,copy.id)
  assert.notDeepEqual(b.position,copy.position)
  assert.deepEqual(copy.scale,b.scale)
  assert.equal(copy.maskRole,'subject')
  copy.rotation[0]=2;copy.scale[1]=3
  assert.deepEqual(b,before)
  resetBlock(s,b)
  assert.equal(b.name,'花瓶');assert.equal(b.maskRole,'subject')
  assert.deepEqual(b.rotation,[0,0,0]);assert.deepEqual(b.scale,[1,1,1])
  assert.equal(removeBlock(s,b.id),true)
  assert.equal(removeBlock(s,b.id),false)
  assert.deepEqual(s.blocks,[copy])
  assert.notEqual(addBlock(s,'steps').id,copy.id)
})

test('semantic roles match exact renderer palette and the named bilingual prompt sections',()=>{
  const s=initial(),empty=templates(s),block=addBlock(s,'wall')
  block.name='窗框'
  const colors={subject:'#FF4D4F',base:'#FAAD14',foreground:'#13C2C2',background:'#2F54EB',void:'#000000'}
  assert.deepEqual(Object.keys(maskRoles),Object.keys(colors))
  for(const [role,color] of Object.entries(colors)){
    block.maskRole=role
    assert.equal(maskColors[blockRegion[role]],color)
    templates(s).forEach((text,i)=>assert.ok(text.includes('窗框 ('+maskRoles[role][i]+')')))
  }
  removeBlock(s,block.id)
  assert.deepEqual(templates(s),empty)
})

test('two independent cameras follow depth, active lens, pose and exposure, then return to primary',()=>{
  const s=initial(),primary=structuredClone(s.camera)
  assert.equal(s.activeCamera,0);assert.equal(s.secondCamera,null)
  assert.equal(switchCamera(s,1),false)
  const second=addSecondCamera(s)
  assert.equal(addSecondCamera(s),second)
  assert.equal(takingCamera(s),second)
  close(measure(second.position,focus(s)).az,35)
  assert.equal(second.focalLength,50)
  Object.assign(second,{aperture:8,iso:400,sensorFormat:'APS-C',focalLength:37})
  setPose(s,'high')
  assert.deepEqual(s.camera,primary)
  assert.match(templates(s)[1],/high angle.*37mm/)
  assert.equal(summarize(s).focalLength,37)
  const p=second.position.slice()
  switchCamera(s,0);setPose(s,'low')
  assert.equal(takingCamera(s),s.camera)
  assert.match(templates(s)[1],/low angle.*85mm/)
  setDepth(s,.18)
  close(second.position[2],p[2]+.18)
  second.autoAim=false
  const manual=structuredClone(second)
  setDepth(s,.24)
  assert.deepEqual(second,manual)
  switchCamera(s,1);removeSecondCamera(s)
  assert.equal(s.activeCamera,0);assert.equal(s.secondCamera,null)
  assert.equal(takingCamera(s),s.camera)
  assert.deepEqual(roundTrip(s),s)
})

test('adding lights fills free A–D slots without collisions and deletion protects the last active group',()=>{
  const s=initial()
  s.solo=1
  assert.ok(removeLight(s,1));assert.equal(s.solo,null)
  assert.equal(removeLight(s,1),false)
  s.lights[0].on=false
  assert.equal(removeLight(s,0),false)
  for(const i of [1,2,3]){
    assert.equal(addLight(s),i)
    const l=s.lights[i]
    assert.ok(lit(s,i)&&l.autoAim)
    assert.deepEqual(l.target,focus(s))
    assert.ok(s.lights.slice(0,i).every(m=>measure(m.position,l.position).dist>.1))
  }
  const full=structuredClone(s)
  assert.equal(addLight(s),-1)
  assert.deepEqual(s,full)
  assert.ok(removeLight(s,0));assert.ok(removeLight(s,2))
  assert.equal(square(s).active,10)
  assert.equal(addLight(s),0)
  assert.equal(count(s),3)
  assert.deepEqual(roundTrip(s),s)
})

test('V2.3 scenes, agent commands and optional recipe tail preserve old links and hardware',async()=>{
  const old=initial(),{blocks,secondCamera,activeCamera,...v22}=old
  const {inflateSync}=await import('fflate')
  const raw=JSON.parse(Buffer.from(inflateSync(Buffer.from(encodeRecipe(old).slice(3),'base64url'))))
  assert.equal(raw.length,6)
  assert.equal(encodeRecipe(v22),encodeRecipe(old))
  assert.deepEqual(roundTrip(v22),old)
  assert.deepEqual(decodeRecipe(encodeRecipe(old)),old)
  const source=initial()
  for(const shape of Object.keys(blockShapes))addBlock(source,shape)
  const s=edit(old,{blocks:source.blocks,secondCamera:true,activeCamera:1,focalLength:41})
  source.blocks[0].name='改名'
  assert.notEqual(s.blocks[0].name,'改名')
  assert.equal(s.camera.focalLength,85);assert.equal(s.secondCamera.focalLength,41)
  const info=summarize(s)
  assert.equal(info.activeCamera,1)
  assert.deepEqual(info.blocks,s.blocks);assert.deepEqual(info.secondCamera,s.secondCamera)
  info.blocks[0].scale[0]=9
  assert.equal(s.blocks[0].scale[0],1)
  assert.deepEqual(edit(s,{blocks:[],secondCamera:null}),old)
  const resized=edit(s,{subjectSize:'large'})
  close(measure(resized.secondCamera.position,focus(resized,true)).dist,dims.medium.cam)
  for(const restored of [roundTrip(s),decodeRecipe(encodeRecipe(s))]){
    assert.deepEqual(restored,s)
    assert.deepEqual(square(restored),square(old));assert.deepEqual(legacy(restored),legacy(old));assert.equal(uri(restored),uri(old))
  }
})

test('malformed blocks and cameras are rejected atomically in commands, scenes and links',()=>{
  const s=initial(),b=addBlock(s,'sphere'),before=structuredClone(s)
  for(const patch of [{blocks:[b,b]},{activeCamera:1},{activeCamera:2},{secondCamera:{...s.camera,iso:0}},
    ...[{shape:'constructor'},{maskRole:'rear'},{id:''},{name:' '},{position:[1,2]},{rotation:[0,0,NaN]},{scale:[0,1,1]}].map(p=>({blocks:[{...b,...p}]}))]){
    assert.throws(()=>edit(s,{...patch,lights:[{group:'A',on:false}]}))
    assert.throws(()=>roundTrip({...s,...patch}))
    assert.throws(()=>decodeRecipe(encodeRecipe({...s,...patch})))
    assert.deepEqual(s,before)
  }
})

test('custom preset snapshots survive storage recreation, replace by name and remain isolated in Node',()=>{
  const data=new Map([['unrelated','leave alone']])
  const storage={get length(){return data.size},key:i=>[...data.keys()][i],
    getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
  for(const backend of [undefined,storage]){
    const store=createPresetStore(backend)
    const s=edit(initial(),{secondCamera:true,beams:true,backdrop:'white',props:{arch:true,reflector:true},
      composition:'right',lights:[{group:'A',gel:'#abc123',kelvin:3250}]})
    s.assets=[{name:'local.stl',data:'data:;base64,eA=='}]
    s.orbit={position:[1,2,3],target:[0,.5,0]}
    addBlock(s,'steps')
    const original=structuredClone(s)
    assert.throws(()=>store.save('   ',s))
    store.save(' 测试 ',s)
    const reopened=backend?createPresetStore(backend):store
    s.blocks[0].name='新版'
    const restored=reopened.load('测试')
    assert.deepEqual(restored,original)
    restored.lights[0].brightness=1
    assert.deepEqual(reopened.load('测试'),original)
    reopened.save('测试',s)
    assert.deepEqual(store.names(),['测试'])
    assert.deepEqual(store.load('测试'),s)
    reopened.remove('测试')
    assert.deepEqual(store.names(),[])
    assert.throws(()=>store.load('测试'))
  }
  assert.deepEqual([...data],[['unrelated','leave alone']])
})

test('block colors skip occupied swatches, recycle gaps and survive recipes and agent patches',async()=>{
  const {blockPalette,blockColor}=await server.ssrLoadModule('/src/colors.ts')
  const s=initial(),first=addBlock(s,'box')
  assert.equal(first.blockColor,blockPalette[0])
  first.blockColor=blockPalette[1].toLowerCase()
  const copy=duplicateBlock(s,first)
  assert.equal(copy.blockColor,blockPalette[0])
  for(let i=0;i<20;i++)addBlock(s,'sphere')
  assert.equal(new Set(s.blocks.map(b=>blockColor(b).toUpperCase())).size,s.blocks.length)
  removeBlock(s,copy.id)
  assert.equal(addBlock(s,'wall').blockColor,copy.blockColor)
  first.blockColor='#0123Ab'
  assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
  assert.deepEqual(edit(initial(),{blocks:s.blocks}).blocks,s.blocks)
  for(const blockColor of ['#fff','red',null,123,'#000000"']){
    const blocks=[{...first,blockColor}]
    assert.throws(()=>roundTrip({...s,blocks}))
    assert.throws(()=>edit(s,{blocks}))
    assert.throws(()=>decodeRecipe(encodeRecipe({...s,blocks})))
  }
  delete first.blockColor
  assert.equal(blockColor(roundTrip(s).blocks[0]),maskColors.foreground)
})

test('lit mask keeps physical materials, flat writes exact custom bytes, both restore the scene',async()=>{
  const T=await import('three')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),previous=new T.WebGLRenderTarget()
  const block=makeBlock('box'),mesh=block.children[0],original=mesh.material,wall=new T.Mesh()
  const regions={subject:[],base:[],foreground:[],rear:[],background:[wall],'#01B7FA':[block]}
  for(const mode of ['lit','flat']){
    let target=previous
    const renderer={
      getRenderTarget:()=>target,setRenderTarget:t=>target=t,getClearColor:c=>c,getClearAlpha:()=>1,setClearColor(){},
      render(){
        assert.ok(mesh.castShadow&&mesh.receiveShadow)
        assert.ok(wall.material.isMeshBasicMaterial&&wall.material.color.getHex()===0)
        if(mode==='lit'){
          assert.equal(target,null)
          assert.ok(mesh.material.isMeshStandardMaterial&&mesh.material.roughness>=.8)
          assert.equal(mesh.material.color.getHex(),0x01b7fa)
        }else{
          assert.equal(target.samples,0)
          assert.ok(mesh.material.isMeshBasicMaterial&&!mesh.material.toneMapped)
          assert.equal(mesh.material.color.getHex(T.LinearSRGBColorSpace),0x01b7fa)
        }
        throw Error('stop after material check')
      }
    }
    assert.throws(()=>maskMap(renderer,scene,camera,2,2,regions,mode),/stop after material check/)
    assert.equal(target,previous)
    assert.equal(mesh.material,original)
  }
})

test('mask legend and both prompts follow actual colors, visible props, camera and lit rim',async()=>{
  const {maskParts}=await server.ssrLoadModule('/src/mask.ts')
  const s=initial()
  const block=addBlock(s,'wall')
  block.name='窗框';block.blockColor='#59BD84'
  s.props.forEach(p=>p.on=true)
  s.boards.flag.on=s.boards.reflector.on=true
  const {legend}=maskParts(s,'lit')
  assert.equal(new Set(legend.map(p=>p.color)).size,legend.length)
  for(const mode of ['lit','flat']){
    const [cn,en]=templates(s,mode)
    for(const part of maskParts(s,mode).legend){
      assert.ok(cn.includes(part.color+' '+part.zh))
      assert.ok(en.includes(part.color+' '+part.en))
    }
    assert.match(cn,/左前方主光.*右后方轮廓光/)
    assert.match(en,/key light from front left.*rim light from back right/)
    assert.ok(!cn.includes('后景蓝'))
  }
  addSecondCamera(s)
  assert.match(templates(s,'lit')[1],/key light from left.*rim light from right,/)
  s.lights[1].on=false
  assert.doesNotMatch(templates(s,'lit')[1],/rim light/)
})

test('named shares keep the saved scene separate from live edits and avoid overwriting local presets',async()=>{
  const {decodeShare}=await server.ssrLoadModule('/src/share.ts')
  const s=initial(),store=createPresetStore(),name='雨夜 <霓虹> 🌃'
  for(const scene of [initial(),edit(s,{secondCamera:true,activeCamera:1,composition:'right',guide:'thirds',
    props:{arch:true,reflector:true},blocks:[addBlock(s,'steps')],lights:[{group:'A',brightness:42}]})]){
    scene.orbit={position:[.12,2,3],target:[0,.3,0]}
    store.save(name,scene)
    const hash=encodeRecipe(store.load(name),name)
    assert.match(hash,/^#r=[\w-]+$/)
    const {studio,presetName}=decodeShare(hash)
    assert.equal(presetName,name)
    assert.deepEqual(studio,scene)
    assert.deepEqual(decodeRecipe(hash),scene)
    assert.equal(decodeShare(encodeRecipe(scene)).presetName,undefined)
    store.save(name,initial())
    const kept=store.saveShared(name,studio)
    assert.notEqual(kept,name)
    assert.deepEqual(store.load(name),initial())
    assert.deepEqual(store.load(kept),scene)
  }
  for(const bad of ['  ','x'.repeat(65),{}])assert.throws(()=>encodeRecipe(s,bad))
})

test('camera console tracks stage picks, preset focal length, independent orbits and removal',async()=>{
  const {cameraPanel}=await server.ssrLoadModule('/src/cameraPanel.ts')
  const {selectPanel,secondPick,blockStart}=await server.ssrLoadModule('/src/props.ts')
  const {orbitCamera}=await server.ssrLoadModule('/src/state.ts')
  const s=initial(),first=structuredClone(s.camera)
  assert.equal(selectPanel(s,secondPick),undefined)
  assert.doesNotMatch(cameraPanel(s),/添加副机位|data-camera=/)
  s.pro=true
  assert.match(cameraPanel(s),/添加副机位/)
  addSecondCamera(s)
  assert.equal(selectPanel(s,secondPick),'camera')
  takingCamera(s).focalLength=105
  orbitCamera(s,{az:17,el:30,dist:1.3})
  const pos=measure(s.secondCamera.position,focus(s))
  close(pos.az,17);close(pos.el,30);close(pos.dist,1.3)
  assert.deepEqual(s.camera,first)
  assert.match(cameraPanel(s),/data-camera="1" class=" active"/)
  assert.match(cameraPanel(s),/data-prime="105" class="chip active"/)
  assert.equal(selectPanel(s,0),'light')
  assert.equal(selectPanel(s,blockStart),undefined)
  assert.equal(selectPanel(s,4),'camera')
  assert.match(cameraPanel(s),/data-camera="0" class=" active"/)
  assert.match(cameraPanel(s),/value="85" aria-label="焦距"/)
  removeSecondCamera(s)
  assert.doesNotMatch(cameraPanel(s),/删除副机位|机位 2/)
})

test('legacy scene files, compressed links and commands normalize to portrait without changing hardware',async()=>{
  const {decodeShare}=await server.ssrLoadModule('/src/share.ts')
  for(const [size,focusY,center,dist,cam,z] of [
    ['small',.16,.157,.75,.81,.3],['medium',.425,.355,1.35,2.18,0],['large',1.06,.867,2.6,7.25,2]
  ]){
    const old=initial()
    old.subjectSize=size;old.subjectZ=z
    if(size==='small')old.presetId='p-grid'
    old.camera.position=[0,center,z+cam];old.camera.target=[0,center,z]
    for(const l of old.lights){
      l.position=[0,focusY,z+dist];l.target=[0,focusY,z]
    }
    const shared=decodeShare(encodeRecipe(old,'旧配方'))
    assert.equal(shared.presetName,'旧配方')
    for(const s of [shared.studio,roundTrip(old)]){
      assert.equal(s.subjectSize,'medium')
      assert.deepEqual(s.camera.target,focus(s))
      close(measure(s.camera.position,focus(s)).dist,dims.medium.cam)
      close(measure(s.lights[0].position,focus(s)).dist,dims.medium.dist)
      if(size==='small')assert.equal(s.presetId,null)
      assert.deepEqual(square(s),square(old))
      assert.deepEqual(legacy(s),legacy(old))
      assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
    }
    const aliased={...initial(),subjectSize:size}
    assert.deepEqual(roundTrip(aliased),initial())
    assert.deepEqual(decodeRecipe(encodeRecipe(aliased)),initial())
    const s=edit(initial(),{subjectSize:size,preset:'Loop'})
    assert.equal(s.subjectSize,'medium')
    assert.equal(s.presetId,'loop')
    assert.deepEqual(edit(s,{subjectSize:size}),s)
  }
  assert.equal(edit(initial(),{subjectSize:'small',preset:'P-Grid'}).subjectSize,'medium')
  assert.throws(()=>edit(initial(),{subjectSize:'typo'}))
  assert.throws(()=>roundTrip({...initial(),subjectSize:'typo'}))
  assert.throws(()=>roundTrip({...initial(),presetId:'unknown'}))
})

test('board faces, standing scenery and all free blocks reach the raised bust',async()=>{
  const {Box3}=await import('three')
  const {makeProps,propOrigin}=await server.ssrLoadModule('/src/props.ts')
  const s=initial(),{height,base,focus}=dims.medium
  for(const key of ['reflector','flag'])close(boardPosition(s,key)[1],focus)
  for(const [i,g] of makeProps().slice(0,3).entries()){
    g.position.copy(propOrigin(s,i));g.scale.setScalar(height)
    const box=new Box3().setFromObject(g,true)
    assert.ok(Math.abs(box.min.y)<.005&&box.max.y>base+.2)
  }
  for(const shape of Object.keys(blockShapes)){
    const block=addBlock(s,shape),group=makeBlock(shape)
    placeBlock(group,block,s)
    const bounds=new Box3().setFromObject(group,true)
    assert.ok(Math.abs(bounds.min.y-base)<.005,shape)
  }
})

test('the two header rows keep presets separate from scene, light and camera controls',async()=>{
  const {shell}=await server.ssrLoadModule('/src/ui.ts')
  const {cameraPanel}=await server.ssrLoadModule('/src/cameraPanel.ts')
  assert.doesNotMatch(shell,/id="(sizes|count)"|data-pose|静物|全身/)
  assert.match(shell,/id="presets".*id="save-preset"/)
  assert.match(shell,/data-agent-id="light-demo"/)
  assert.match(shell,/id="bottomNav"[\s\S]*data-sheet="presets"[\s\S]*data-sheet="light"[\s\S]*data-sheet="camera"[\s\S]*data-sheet="objects"/)
  assert.match(shell,/id="sceneTools"[\s\S]*id="rotation"[\s\S]*id="objects"[\s\S]*id="beams"/)
  assert.match(shell,/id="lightCount"[\s\S]*id="lightPanel"[\s\S]*id="panelAddLight"/)
  assert.equal(cameraPanel(initial()).match(/data-pose=/g).length,4)
})

const {modelPoses,posture,adjustments,validPosture}=await server.ssrLoadModule('/src/poses.ts')
const {setSubject,setFraming,stageSize}=await server.ssrLoadModule('/src/state.ts')
test('Michelle TPose, matte material and all eight posed meshes stay grounded through transitions',async()=>{
  const {readFile}=await import('node:fs/promises')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const {Box3,Vector3,PerspectiveCamera}=await import('three')
  const {prepareModel}=await server.ssrLoadModule('/src/subjects.ts')
  const data=await readFile(new URL('../public/models/pose_model.glb',import.meta.url))
  const loader=new GLTFLoader()
  loader.register(parser=>({name:'noTextures',beforeRoot(){parser.json.materials=[{}]}}))
  const gltf=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  assert.throws(()=>prepareModel({...gltf,animations:[]}),/TPose/)
  const rig=prepareModel(gltf),{root}=rig
  const bounds=()=>new Box3().setFromObject(root,true)
  close(bounds().getSize(new Vector3()).y,1.68)
  const skins=[]
  root.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)})
  assert.ok(skins.length)
  for(const mesh of skins){
    assert.ok(mesh.castShadow&&mesh.receiveShadow)
    assert.equal(mesh.material.color.getHex(),0xe3dfd8)
    close(mesh.material.roughness,.78);close(mesh.material.metalness,.03)
    assert.equal(mesh.userData.maskRegion,'subject')
  }
  const joints=skins[0].skeleton.bones
  const fingerprint=()=>joints.map(b=>b.quaternion.toArray().map(n=>n.toFixed(5))).join()
  const ids=['natural','longlegs','lookback','hair','arms','backglance','lean','shade']
  assert.deepEqual(Object.keys(modelPoses),ids)
  const prints=new Map()
  for(const id of ids){
    const p=posture(id)
    assert.ok(validPosture(p))
    rig.target(p)
    for(const time of [.25,.6,1]){
      rig.sample(time)
      assert.ok(Math.abs(bounds().min.y)<1e-6,id)
    }
    prints.set(id,fingerprint())
    for(const side of ['Left','Right']){
      const hand=root.getObjectByName('mixamorig'+side+'Hand').getWorldPosition(new Vector3())
      if(id==='natural')assert.ok(hand.y<.95)
      if(id==='arms')assert.ok(hand.y>1&&hand.z>.1)
      if(side==='Right'&&['shade','hair'].includes(id))assert.ok(hand.y>1.32)
    }
  }
  assert.equal(new Set(prints.values()).size,8)
  assert.deepEqual(Object.values(adjustments).map(v=>v.slice(1,3)),[[-90,90],[-45,45],[0,100],[-100,100]])
  for(const [key,[,min,max]] of Object.entries(adjustments)){
    const samples=[]
    for(const value of [min,max]){
      rig.target({...posture('hair'),[key]:value});rig.sample(1)
      samples.push(fingerprint())
      assert.ok(Math.abs(bounds().min.y)<1e-6)
    }
    assert.notEqual(...samples)
  }
  rig.target(posture());rig.sample(1)
  assert.equal(fingerprint(),prints.get('natural'))
  // Project the actual skinned model at full and half length.
  for(const framing of ['full','half']){
    const s=edit(initial(),{subjectMode:'model',framing}),c=s.camera,aspect=ratios[s.ratio],[x,y]=frameOffset(s,c)
    rig.target(s.posture);rig.sample(1)
    const lens=new PerspectiveCamera(fov(c.focalLength,sensorHeight(c)),aspect,.005,100)
    lens.position.fromArray(c.position);lens.lookAt(...c.target)
    lens.setViewOffset(aspect,1,-x*aspect,-y,aspect,1);lens.updateMatrixWorld()
    const box=new Box3(),v=new Vector3()
    for(const mesh of skins)for(let i=0;i<mesh.geometry.attributes.position.count;i++)
      box.expandByPoint(mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld).project(lens))
    if(framing==='half')assert.ok(box.min.y< -1)
    else assert.ok(box.min.y> -1&&box.min.y<-.8&&box.max.y<.95)
  }
})

test('model scale adapts two cameras, lamps and scenery, then restores the bust',async()=>{
  const s=initial(),device=square(s)
  setSubject(s,'model')
  assert.equal(s.subjectSize,'medium')
  assert.equal(s.camera.focalLength,35)
  assert.deepEqual(focus(s),[0,1.05,0])
  const primary=structuredClone(s.camera)
  addSecondCamera(s);setFraming(s,'half')
  assert.equal(takingCamera(s).focalLength,85)
  assert.deepEqual(s.camera,primary)
  close(measure(s.lights[0].position,focus(s)).dist,stageSize(s).dist)
  assert.deepEqual(s.lights[0].target,takingCamera(s).target)
  switchCamera(s,0)
  close(measure(s.lights[0].position,focus(s)).dist,dims.full.dist)
  assert.deepEqual(s.lights[0].target,primary.target)
  const b=addBlock(s,'wall'),g=makeBlock('wall')
  placeBlock(g,b,s)
  const {Box3}=await import('three')
  assert.ok(Math.abs(new Box3().setFromObject(g,true).min.y)<.001)
  const {maskParts}=await server.ssrLoadModule('/src/mask.ts')
  assert.ok(!maskParts(s).legend.some(p=>p.zh.includes('罗马柱')))
  assert.match(templates(s)[0],/拍照模特.*自然微侧站/)
  setSubject(s,'bust')
  assert.equal(s.camera.focalLength,85)
  assert.deepEqual(focus(s),[0,1.16,0])
  assert.deepEqual(square(s),device)
})

test('model pose, sliders and framing survive saved presets, named links, scene files and agent patches',async()=>{
  const {decodeShare}=await server.ssrLoadModule('/src/share.ts')
  const saved=createPresetStore()
  for(const modelPose of Object.keys(modelPoses)){
    const s=edit(initial(),{subjectMode:'model',modelPose,adjustments:{body:-76,head:45,lift:84,lean:99},framing:'half'})
    const name='拍照 · '+modelPose
    saved.save(name,s)
    assert.deepEqual(saved.load(name),s)
    assert.deepEqual(roundTrip(s),s)
    assert.deepEqual(decodeShare(encodeRecipe(s,name)),{studio:s,presetName:name})
    assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
    assert.deepEqual(summarize(s).posture,s.posture)
  }
  const s=edit(initial(),{subjectMode:'model',pose:'low',modelPose:'hair'})
  assert.equal(s.camera.pose,'low');assert.equal(s.posture.id,'hair')
  for(const patch of [{subjectMode:'small'},{adjustments:{lift:101}},{adjustments:{lean:-101}},
    {adjustments:{head:46}},{adjustments:{body:91}},{modelPose:'constructor'},{framing:'invalid'}])
    assert.throws(()=>edit(s,patch))
  for(const patch of [{posture:null},{posture:{...s.posture,head:90}},{subjectMode:'bad'}]){
    assert.throws(()=>roundTrip({...s,...patch}))
    assert.throws(()=>decodeRecipe(encodeRecipe({...s,...patch})))
  }
})

test('novice camera hints follow equivalent focal length and actual tilt, with technical pro controls',async()=>{
  const {cameraPanel,cameraHint}=await server.ssrLoadModule('/src/cameraPanel.ts')
  const s=edit(initial(),{subjectMode:'model',pose:'low'})
  assert.match(cameraPanel(s),/35mm 广角显腿长 · 蹲低仰拍/)
  setFraming(s,'half');setPose(s,'level')
  assert.match(cameraHint(s).label,/85mm 虚化拍半身 · 平拍/)
  s.camera.focalLength=50
  assert.match(cameraHint(s).label,/人眼自然/)
  s.camera.sensorFormat='APS-C'
  assert.match(cameraHint(s).label,/75mm/)
  s.pro=true
  assert.doesNotMatch(cameraPanel(s),/人眼自然|虚化拍半身|蹲低仰拍/)
})

test('all plans survive subject changes, including manual wall lights and extreme stage depth',()=>{
  for(const preset of presets){
    const s=initial()
    apply(s,preset)
    const device=square(s)
    setSubject(s,'model')
    setFraming(s,'half')
    setDepth(s,-1.35)
    assert.deepEqual(roundTrip(s),s)
    for(const lamp of s.lights.filter(l=>l.role===4))close(lamp.target[2],-1.68*dims.half.scale)
    setSubject(s,'bust')
    assert.deepEqual(decodeRecipe(encodeRecipe(s)),s)
    assert.deepEqual(square(s),device)
    assert.equal(s.presetId,preset.id)
    for(const lamp of s.lights.filter(l=>l.role===4))close(lamp.target[2],-1.68)
  }
})

const {demoSteps,demoView}=await server.ssrLoadModule('/src/demo.ts')
const litGroups=s=>s.lights.flatMap((_,i)=>lit(s,i)?['ABCD'[i]]:[]).join('')

test('demo builds key first, then enabled groups, white bounce and the complete setup',()=>{
  const s=edit(initial(),{preset:'FourPoint',props:{reflector:true,flag:true},
    boardOffsets:{reflector:[.25,-.1,.5]},lights:[{group:'B',on:false}]})
  s.lights[0].role=2
  s.lights[2].role=1
  s.lights[2].position[2]*=-1
  const before=structuredClone(s)
  for(const mode of ['stack','single']){
    const steps=demoSteps(s,mode)
    const views=steps.map(step=>demoView(s,step))
    assert.deepEqual(steps.map(step=>step.label),mode==='stack'?['底光','C','+A','+D','白板','完整']:['底光','C','A','D','白板','完整'])
    assert.match(steps[1].title,/C 组主光.*左45° 冷蓝 蜂巢/)
    assert.ok(steps.every(step=>step.hint.length>8))
    assert.deepEqual(views.map(litGroups),mode==='stack'?['','C','AC','ACD','ACD','ACD']:['','C','A','D','C','ACD'])
    const preview=summarize(s,views[1])
    assert.deepEqual(preview.lights.filter(l=>l.lit).map(l=>l.group),['C'])
    assert.deepEqual(preview.lights.map(l=>l.on),s.lights.map(l=>l.on))
    assert.equal(preview.lightMeter.bounce,0)
    assert.deepEqual(views.map(v=>v.boards.reflector.on),[false,false,false,false,true,true])
    assert.ok(views.every(v=>v.boards.flag.on))
    assert.ok(lightMeter(views.at(-2)).bounce>0)
    assert.deepEqual(views.at(-1),before)
    assert.deepEqual(s,before)
  }
})

test('leaving at any step restores switches, inactive slots, SOLO and board offsets without touching shares or devices',()=>{
  const s=edit(initial(),{preset:'ThreePoint',lights:[{group:'A',on:false},{group:'D',on:true}],
    props:{reflector:true},boardOffsets:{reflector:[-.2,.1,.2]}})
  s.solo=0
  const before=structuredClone(s),link=encodeRecipe(s)
  for(const mode of ['stack','single']){
    const steps=demoSteps(s,mode)
    assert.deepEqual(steps[0].lights,[])
    assert.deepEqual(steps[1].lights,[1])
    for(const step of steps){
      const preview=demoView(s,step)
      assert.equal(preview.solo,null)
      assert.equal(preview.lights[3].on,false)
      assert.equal(encodeRecipe(s),link)
      assert.deepEqual(square(s),square(before))
      assert.deepEqual(legacy(s),legacy(before))
      assert.deepEqual(demoView(s),before)
      assert.equal(litGroups(demoView(s)),'A')
    }
  }
})

test('demo follows preset changes and handles no available output, zero LEDs and a passive board',()=>{
  const s=initial()
  for(const p of presets){
    apply(s,p)
    const steps=demoSteps(s)
    assert.equal(steps.length,p.lamps.length+2+Number(!!p.gobo)+Number(!!p.gobo?.reflector))
    assert.equal(steps.at(-1).title,'完整成片')
    assert.ok(steps.slice(1,-1).every(step=>step.cue&&step.cue.length<=14))
    assert.deepEqual(demoView(s,steps.at(-1)),s)
  }
  apply(s,findPreset('Butterfly'))
  setBrightness(s.lights[0],0)
  assert.equal(demoSteps(s).length,1)
  s.boards.reflector.on=true
  assert.deepEqual(demoSteps(s).map(step=>step.label),['白板','完整'])
  assert.equal(lightMeter(demoView(s,demoSteps(s)[0])).bounce,0)
  setCategory(s,'strobe')
  assert.deepEqual(demoSteps(s)[1].lights,[0])
})

test('V3 portrait links and scene files retain pose and cameras while retiring course selection',async()=>{
  const {deflateSync,inflateSync}=await import('fflate')
  const s=edit(initial(),{subjectMode:'model',modelPose:'shade',secondCamera:true,framing:'half'})
  const fields=JSON.parse(Buffer.from(inflateSync(Buffer.from(encodeRecipe(s).slice(3),'base64url'))))
  fields[8][2]=5
  const old='#r='+Buffer.from(deflateSync(Buffer.from(JSON.stringify(fields)))).toString('base64url')
  assert.deepEqual(decodeRecipe(old),s)
  assert.deepEqual(roundTrip({...s,lesson:5}),s)
  assert.ok(!('score' in summarize(s)))
})

test('V4 face meter excludes rims, wall targets and unlit lights, and adds bounce to frontal fill',()=>{
  for(const lightType of ['led','strobe']){
    const s=edit(initial(),{lightType})
    assert.equal(lightMeter(s).label,'单灯主光 + 轮廓')
    assert.equal(lightMeter(s).ratio,null)
    assert.equal(lightMeter(edit(s,{preset:'White'})).label,'单灯主光')
    for(const [preset,expected] of [['Ratio-1-4',4],['Ratio-1-2',2]]){
      const two=edit(s,{preset})
      close(lightMeter(two).ratio,expected)
      close(lightMeter(edit(two,{props:{reflector:true}})).ratio,1/(1/expected+.25))
      for(const azimuth of [-100,100,100.01,-101]){
        const patch={group:'B',azimuth}
        const result=lightMeter(edit(two,{lights:[patch]}))
        assert.equal(result.lights.length,Math.abs(azimuth)<=100?2:1)
        assert.equal(lightMeter(edit(two,{lights:[{...patch,aimBackdrop:true}]})).label,'单灯主光')
      }
    }
    s.solo=1
    assert.equal(lightMeter(s).label,'无主光')
    s.solo=0
    assert.equal(lightMeter(s).label,'单灯主光')
  }
})

test('dragging the photograph orbits the chosen lamp at fixed range and locks aim',async()=>{
  const {dragLight}=await server.ssrLoadModule('/src/state.ts')
  const s=initial(),before=structuredClone(s)
  assert.ok(s.swapped&&s.beams&&summarize(s).cameraMain)
  for(const i of [0,1]){
    const l=s.lights[i],start=measure(l.position,focus(s))
    direct(l,20,35)
    for(const [x,y] of [[.12,-.1],[-.17,.25],[.65,-.8]]){
      const label=dragLight(s,i,start,x,y)
      const {az,el,dist}=measure(l.position,focus(s))
      close(dist,start.dist)
      close(el,Math.min(85,start.el-y*105))
      close(az,(start.az+x*180+540)%360-180)
      assert.ok(label.startsWith('AB'[i])&&label.includes('仰角'))
      assert.deepEqual(l.target,focus(s));assert.ok(l.autoAim)
    }
    if(!i)assert.deepEqual(s.lights[1],before.lights[1])
  }
  assert.deepEqual(s.compositionOffset,before.compositionOffset)
  assert.equal(s.presetId,null)
})

test('theater previews force the photo to the front only during playback and are lossless',()=>{
  const s=edit(initial(),{preset:'Beauty',cameraMain:false,props:{reflector:true}})
  s.solo=2
  const original=structuredClone(s)
  for(const mode of ['single','stack']){
    for(const step of demoSteps(s,mode)){
      assert.equal(demoView(s,step,true).swapped,true)
      assert.equal(demoView(s,step,false).swapped,false)
      assert.equal(demoView(s,step,true).solo,null)
      assert.deepEqual(demoView(s),original)
    }
  }
})

test('novice controls offer four gels and white balance, pro restores custom gels and hardware',async()=>{
  const {shell,lampControls}=await server.ssrLoadModule('/src/ui.ts')
  const s=initial(),lamp=s.lights[0]
  const render=()=>lampControls(s,lamp)
  assert.match(shell,/class="seg pro" id="subjects"/)
  assert.match(shell,/id="photo"[\s\S]*id="card"[\s\S]*id="flash"[\s\S]*<hr>[\s\S]*id="ai"[\s\S]*id="transfer"[\s\S]*id="export"/)
  assert.match(render(),/data-temp/)
  assert.deepEqual([...render().matchAll(/data-gel="([^"]+)"/g)].map(m=>m[1]),['none','cto','ctb','cyan'])
  assert.doesNotMatch(render(),/type="color"|data-zoom/)
  s.pro=true
  assert.equal(render().match(/data-gel=/g).length,11)
  assert.match(render(),/type="color"/)
  setCategory(s,'strobe')
  assert.match(render(),/data-zoom/)
  assert.doesNotMatch(render(),/data-temp/)
})

test('the card keeps origin, path and query and replaces the previous fragment for every preset',async()=>{
  const {cardUrl}=await server.ssrLoadModule('/src/card.ts')
  for(const p of presets){
    const s=initial()
    apply(s,p)
    const base='https://example.org/square/?source=card'
    const url=cardUrl(s,base+'#r=previous')
    assert.ok(url.startsWith(base+'#r='))
    assert.deepEqual(decodeRecipe(new URL(url).hash),s)
  }
})

test('open gobos intercept some but not all key rays to the face and sweep',async()=>{
  const {Raycaster,Vector3}=await import('three')
  const {makeProps,objectPose,goboStart,secondPick}=await server.ssrLoadModule('/src/props.ts')
  const s=edit(initial(),{props:{blinds:true,window:true}})
  const light=new Vector3(...s.lights[0].position),groups=makeProps()
  assert.equal(groups.length,11)
  for(const [j,g] of groups.slice(goboStart,goboStart+2).entries()){
    const i=j+goboStart,p=objectPose(s,i)
    assert.equal(g.userData.pick,6+i)
    assert.ok(g.userData.pick<secondPick)
    assert.equal(g.children.length,j===0?12:7)
    assert.ok(g.children.every(m=>m.castShadow&&m.receiveShadow&&m.material.roughness>.8))
    g.position.copy(p.pos);g.quaternion.copy(p.rotation);g.scale.setScalar(p.size)
    g.updateMatrixWorld()
    const ray=new Raycaster()
    function blocked(x,y,z){
      const dir=new Vector3(x,y,z).sub(light)
      ray.far=dir.length();ray.set(light,dir.normalize())
      return ray.intersectObject(g).length>0
    }
    for(const [z,w,h] of [[.11,.075,.09],[-1.68,.4,.35]]){
      const samples=[]
      for(let u=-10;u<=10;u++)for(let v=-10;v<=10;v++)samples.push(blocked(u*w/10,1.16+v*h/10,z))
      assert.ok(samples.some(Boolean)&&!samples.every(Boolean))
    }
  }
})

test('gobo origins follow the current key, depth and subject and face the focus point',async()=>{
  const {Vector3}=await import('three')
  const {goboStart,objectPose,keyLight}=await server.ssrLoadModule('/src/props.ts')
  const s=initial()
  assert.ok(Object.values(s.gobos).every(p=>!p.on))
  for(const p of Object.values(s.gobos))p.on=true
  for(const mode of ['bust','model']){
    setSubject(s,mode);setDepth(s,.35)
    for(const i of [goboStart,goboStart+1]){
      const p=objectPose(s,i),target=new Vector3(...focus(s)),lamp=new Vector3(...s.lights[keyLight(s)].position)
      assert.ok(p.size>0&&p.pos.distanceTo(target)>0&&p.pos.distanceTo(lamp)>0)
      close(p.pos.distanceTo(target)+p.pos.distanceTo(lamp),target.distanceTo(lamp))
      close(new Vector3(0,0,1).applyQuaternion(p.rotation).dot(target.sub(p.pos).normalize()),1)
    }
  }
  const moved=edit(s,{lights:[{group:'A',on:false},{group:'B',azimuth:58}]})
  assert.equal(keyLight(moved),1)
  assert.ok(objectPose(moved,goboStart).pos.x>0)
})

test('all object pivots support independent world translation, three-axis rotation and reset',async()=>{
  const {Object3D,Vector3}=await import('three')
  const {allObjectNames,objectPose,transformObject,sceneObject,toggleObject,resetObject}=await server.ssrLoadModule('/src/props.ts')
  const s=initial(),handle=new Object3D()
  for(const i of allObjectNames.keys()){
    toggleObject(s,i,true)
    const home=objectPose(s,i)
    handle.position.copy(home.pos).add(new Vector3(.07,.15,-.08))
    transformObject(s,i,handle,'translate')
    handle.rotation.set(.31,-.47,.29)
    transformObject(s,i,handle,'rotate')
    const pose=objectPose(s,i)
    close(pose.pos.distanceTo(handle.position),0)
    close(Math.abs(pose.rotation.dot(handle.quaternion)),1)
    assert.ok(sceneObject(s,i).rotation.every(Number.isFinite))
    resetObject(s,i)
    assert.deepEqual(objectPose(s,i),home)
  }
  clearObjects(s)
  assert.ok(allObjectNames.every((_,i)=>!sceneObject(s,i).on))
})

test('gobo and rotation commands survive named recipes, saved presets and JSON without changing device output',async()=>{
  const {objectKeys}=await server.ssrLoadModule('/src/state.ts')
  const {decodeShare}=await server.ssrLoadModule('/src/share.ts')
  const propRotations=Object.fromEntries(objectKeys.map((key,i)=>[key,[.13,i*.22,-.71]]))
  const original=initial(),store=createPresetStore()
  const s=edit(original,{props:{blinds:true,window:true,flag:true},propRotations,goboOffsets:{window:[.07,-.2,0]}})
  store.save('窗影',s)
  const hash=encodeRecipe(s,'窗影')
  assert.equal(decodeShare(hash).presetName,'窗影')
  for(const copy of [roundTrip(s),decodeRecipe(hash),store.load('窗影')]){
    assert.deepEqual(copy,s)
    const info=summarize(copy)
    assert.ok(info.props.blinds&&info.props.window)
    assert.deepEqual(info.propRotations,propRotations)
    assert.deepEqual(info.gobos.window.offset,[.07,-.2,0])
    assert.deepEqual(square(copy),square(original))
    assert.deepEqual(legacy(copy),legacy(original))
  }
  const off=edit(s,{props:{window:false,blinds:false}})
  assert.deepEqual(decodeRecipe(encodeRecipe(off)),off)
  const {gobos,...old}=original
  assert.deepEqual(roundTrip(old),original)
  assert.equal(encodeRecipe(old),encodeRecipe(original))
  assert.ok(Object.values(summarize(decodeRecipe(encodeRecipe(original))).propRotations).every(r=>r.every(n=>n===0)))
  for(const patch of [{props:{window:1}},{propRotations:{blinds:[0,1]}},{propRotations:{arch:[NaN,0,0]}},
    {propRotations:{unknown:[0,0,0]}},{goboOffsets:{window:[0,11,0]}}])assert.throws(()=>edit(original,patch))
  for(const p of [s.props[0],s.boards.flag,s.gobos.blinds]){
    const previous=p.rotation
    p.rotation=[1,null,3]
    assert.throws(()=>roundTrip(s))
    assert.throws(()=>decodeRecipe(encodeRecipe(s)))
    p.rotation=previous
  }
  assert.deepEqual(original,initial())
})

test('gobo masks and bilingual prompts track visibility and preserve board assignments',async()=>{
  const {maskParts}=await server.ssrLoadModule('/src/mask.ts')
  const s=edit(initial(),{props:{flag:true,window:true,blinds:true}})
  const parts=maskParts(s,'lit').props
  assert.deepEqual(parts.map(p=>p.zh),['黑旗板','百叶窗栅格','法式窗框'])
  assert.equal(new Set(parts.map(p=>p.color)).size,3)
  assert.ok(maskParts(s,'flat').props.every(p=>p.color===maskColors.foreground))
  assert.match(templates(s,'lit')[0],/百叶窗条纹与六格窗影/)
  assert.match(templates(s,'flat')[1],/Venetian blind stripes and six-pane window shadows/)
  assert.doesNotMatch(templates(edit(s,{props:{window:false}}),'lit')[1],/window/)
})

const {goboKeys,goboNames,goboTips,activeGobos,rad,axisMin,axisMax}=await server.ssrLoadModule('/src/state.ts')
const {makeProps,objectPose,goboStart,slideGobo,goboAxis,resetObject}=await server.ssrLoadModule('/src/props.ts')
const films=presets.filter(p=>p.gobo)
const panelIndex=k=>goboStart+goboKeys.indexOf(k)

test('six matte panels slide along the live key, retain local roll and reset independently',async()=>{
  const {Vector3}=await import('three')
  const groups=makeProps()
  assert.deepEqual(goboKeys,['blinds','window','leaves','slit','circle','archWindow'])
  for(const k of goboKeys){
    const s=initial(),i=panelIndex(k),g=groups[i]
    assert.equal(g.userData.pick,6+i)
    assert.ok(g.children.length&&g.children.every(m=>m.castShadow&&m.receiveShadow&&m.material.roughness>.8))
    s.gobos[k].on=true
    const home=objectPose(s,i),start=goboAxis(s,k)
    assert.ok(start>axisMin&&start<axisMax)
    const check=t=>{
      const p=objectPose(s,i),target=new Vector3(...focus(s)),lamp=new Vector3(...s.lights[0].position)
      close(p.pos.distanceTo(target.clone().lerp(lamp,t)),0)
      close(new Vector3(0,0,1).applyQuaternion(p.rotation).dot(target.sub(p.pos).normalize()),1)
      assert.ok(p.size>0)
    }
    check(start)
    s.gobos[k].offset=[.4,-.1,.2]
    s.gobos[k].rotation=[.3,.8,-.27]
    for(const t of [axisMin,.34,.61,axisMax]){
      slideGobo(s,k,t)
      check(t)
      assert.deepEqual(s.gobos[k].rotation,[0,0,-.27])
    }
    resetObject(s,i)
    assert.deepEqual(objectPose(s,i),home)
    slideGobo(s,k,.42)
    setDepth(s,.31)
    s.lights[0].position=[.7,1.9,1.15]
    check(.42)
    assert.deepEqual(activeGobos(s),[k])
  }
})

test('new panels cast real partial shadows and the slit exposes both eyes across its travel',async()=>{
  const {Raycaster,Vector3}=await import('three')
  const groups=makeProps()
  function occlusion(s,k){
    const i=panelIndex(k),g=groups[i],p=objectPose(s,i)
    g.position.set(0,-p.pivot,0).applyQuaternion(p.rotation).add(p.pos)
    g.quaternion.copy(p.rotation);g.scale.setScalar(p.size);g.updateMatrixWorld()
    const lamp=new Vector3(...s.lights[0].position),ray=new Raycaster()
    return (x,y,z=.104)=>{
      const dir=new Vector3(x,focus(s)[1]+y,z).sub(lamp)
      ray.far=dir.length();ray.set(lamp,dir.normalize())
      return ray.intersectObject(g).length>0
    }
  }
  for(const k of goboKeys.slice(2)){
    const s=edit(initial(),{props:{[k]:true}}),blocked=occlusion(s,k)
    const samples=[]
    for(let u=-10;u<=10;u++)for(let v=-10;v<=10;v++)samples.push(blocked(u*.008,v*.01))
    assert.ok(samples.some(Boolean)&&!samples.every(Boolean),k)
  }
  for(const preset of ['Key-Rim','一线天眼神光']){
    const s=edit(initial(),{preset,props:{slit:true}})
    for(const t of [axisMin,goboAxis(s,'slit'),.72]){
      slideGobo(s,'slit',t)
      const blocked=occlusion(s,'slit')
      for(const x of [-.046,.038]){
        assert.equal(blocked(x,.013),false,preset+' '+x+' '+t)
        assert.equal(blocked(x,-.08),true)
      }
    }
  }
  const sunset=edit(initial(),{preset:'Sunset'})
  const spot=occlusion(sunset,'circle')
  assert.ok(!spot(0,0)&&spot(0,-.12)&&spot(0,.14))
})

test('film recipes isolate the placement after the bare key in both modes and restore the scene',()=>{
  const expected={'百叶窗电影感':'blinds','午后法式窗影':'window','斑驳树影人像':'leaves','一线天眼神光':'slit','日落圆斑氛围':'circle'}
  assert.deepEqual(Object.fromEntries(films.map(p=>[p.name,p.gobo.key])),expected)
  const s=initial()
  for(const plan of films){
    apply(s,plan)
    const k=expected[plan.name]
    assert.deepEqual(activeGobos(s),[k])
    assert.deepEqual(s.gobos[k].rotation,[0,0,plan.gobo.roll*rad])
    close(goboAxis(s,k),plan.gobo.axis)
    assert.equal(s.boards.reflector.on,k==='window')
    assert.equal(s.lights[0].modifier,'bare')
    assert.equal(s.lights[0].role,1)
    if(k==='blinds'||k==='slit')assert.equal(s.backdrop,'black')
    if(k==='leaves')assert.equal(s.lights[1].modifier,'softbox')
    if(k==='circle'||k==='blinds')assert.equal(s.lights[1].gel,k==='circle'?'ctb':'cto')
    assert.deepEqual(edit(initial(),{preset:plan.name}),s)
    const before=structuredClone(s)
    for(const mode of ['stack','single']){
      const steps=demoSteps(s,mode)
      assert.equal(steps[2].title,'放上'+goboNames[k])
      assert.equal(steps[2].hint,goboTips[k])
      assert.deepEqual(steps[1].lights,steps[2].lights)
      assert.deepEqual(activeGobos(demoView(s,steps[1])),[])
      assert.deepEqual(activeGobos(demoView(s,steps[2])),[k])
      assert.deepEqual(demoView(s,steps.at(-1)),before)
      for(const step of steps){
        demoView(s,step,true)
        assert.deepEqual(demoView(s),before)
      }
    }
  }
  apply(s,findPreset('Loop'))
  assert.deepEqual(activeGobos(s),[])
  assert.ok(!s.boards.reflector.on)
})

test('all gobo controls round trip via Agent, JSON, local presets and links including V4.0.1',async()=>{
  const {maskParts}=await server.ssrLoadModule('/src/mask.ts')
  const entries=fn=>Object.fromEntries(goboKeys.map((k,i)=>[k,fn(i)]))
  const patch={props:entries(()=>true),propRotations:entries(i=>[.1,.2,i/8]),goboOffsets:entries(i=>[i/9,0,.03]),goboAxes:entries(i=>.33+i/10)}
  const s=edit(initial(),patch),store=createPresetStore()
  store.save('造影',s)
  for(const copy of [store.load('造影'),decodeRecipe(encodeRecipe(s,'造影')),roundTrip(s)]){
    assert.deepEqual(copy,s)
    const info=summarize(copy)
    for(const k of goboKeys){
      assert.equal(info.props[k],true)
      assert.deepEqual(info.propRotations[k],patch.propRotations[k])
      assert.deepEqual(info.gobos[k].offset,patch.goboOffsets[k])
      close(info.gobos[k].axis,patch.goboAxes[k])
    }
  }
  const steps=demoSteps(s)
  for(const [i,k] of goboKeys.entries()){
    assert.deepEqual(activeGobos(demoView(s,steps[i+2])),goboKeys.slice(0,i+1))
    assert.equal(steps[i+2].hint,goboTips[k])
  }
  assert.deepEqual(demoView(s,steps.at(-1)),s)
  assert.equal(new Set(maskParts(s,'lit').props.map(p=>p.color)).size,6)
  assert.ok(maskParts(s,'flat').props.every(p=>p.color===maskColors.foreground))
  assert.match(templates(s,'lit')[0],/斑驳树影.*眼部狭缝光带.*圆形光斑.*拱形窗影/)
  assert.match(templates(s,'flat')[1],/dappled leaf shadows.*narrow band.*circular spotlight.*arched window shadows/)
  const old=edit(initial(),{props:{window:true},propRotations:{blinds:[.1,.2,.3]}})
  const legacyScene={...old,gobos:{blinds:old.gobos.blinds,window:old.gobos.window}}
  assert.deepEqual(roundTrip(legacyScene),old)
  assert.deepEqual(decodeRecipe(encodeRecipe(legacyScene)),old)
  assert.throws(()=>edit(s,{goboAxes:{slit:1}}))
  assert.throws(()=>edit(s,{goboOffsets:{unknown:[0,0,0]}}))
  s.gobos.slit.axis=-.1
  assert.throws(()=>roundTrip(s))
  assert.throws(()=>decodeRecipe(encodeRecipe(s)))
})
