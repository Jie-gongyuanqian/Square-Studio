import {gels,models,tint,type Studio,type Light} from './state'

const paths:Record<string,string>={
  play:'<path fill="currentColor" d="M6 4v16l13-8z"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  panels:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  presets:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  turn:'<path d="M8 8a5 5 0 1 1 8 0v2M3 11c-3 4 1 7 9 7s12-3 9-7M8 15l4 3-4 3"/>',
  star:'<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z"/>',
  replay:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/><path d="m10 9 5 3-5 3z"/>',
  ruler:'<path d="M3 6h18v12H3zM7 6v5m5-5v3m5-3v5"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2.4"/><path d="M11 18.5h2"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>',
  cube:'<path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/>',
  shrink:'<path d="M4 8h4V4m12 4h-4V4M8 20v-4H4m16 0h-4v4"/>',
  camera:'<path d="M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3z"/><circle cx="12" cy="13" r="4"/>',
  reset:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  clean:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 12h8m-4-4v8"/>',
  flash:'<path d="m14 2-11 12h8l-1 8 11-13h-8z"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  lamp:'<path d="M8 17h8m-7 4h6M8 14c0-2-3-2-3-6a7 7 0 0 1 14 0c0 4-3 4-3 6"/>',
  file:'<path d="M8 3H7a2 2 0 0 0-2 2v5l-2 2 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5l2 2-2 2v5a2 2 0 0 1-2 2h-1"/>',
  compare:'<path d="M12 3v18M9 5H3v14h6m6-14h6v14h-6"/>',
  focus:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  arrows:'<path d="M5 12h14M8 8l-4 4 4 4m8-8 4 4-4 4"/>',
  link:'<path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/>'
}
export const icon=(name:string,size=16)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`
export const $=<T extends HTMLElement=HTMLElement>(q:string)=>document.querySelector<T>(q)!
export const btn=(label:string,attr:string,active=false,cls='')=>`<button ${attr} class="${cls} ${active?'active':''}">${label}</button>`
export const options=(set:Record<string,string>,val:string,key:string,cls='')=>Object.entries(set).map(([k,label])=>btn(label,`data-${key}="${k}"`,k===val,cls)).join('')
export function slider(min:number,max:number,step:number,value:number,attrs:string){
  return `<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" ${attrs} style="--pc:${100*(value-min)/(max-min)}%">`
}
export const tool=(id:string,label:string,symbol:string,extra='')=>`<button id="${id}" class="tool ${extra}" title="${label}" aria-label="${label}">${icon(symbol)}<span>${label}</span></button>`
export const opt=(list:(number|string)[],current:any,labels?:string[])=>list.map((v,i)=>`<option value="${v}" ${v===current?'selected':''}>${labels?.[i]??v}</option>`).join('')
export function lampControls(s:Studio,l:Light){
  const m=models[l.model]
  const classic={none:'白',cto:'暖橙',ctb:'冷蓝',cyan:'冰青'}
  const color=s.pro?Object.entries(tint).map(([id,hex])=>{
    const name=gels[id as keyof typeof tint]
    const label=s.category==='led'?name.replace(/ \(\d+K\)$/,''):name
    return `<button data-gel="${id}" title="${label}" aria-pressed="${l.gel===id}" style="background:${hex}"></button>`
  }).join(''):Object.entries(classic).map(([id,label])=>
    `<button data-gel="${id}" aria-pressed="${l.gel===id}"><i style="background:${tint[id as keyof typeof classic]}"></i>${label}</button>`).join('')
  const fixed=m.minZoom===m.maxZoom
  const zoom=fixed?'':slider(m.minZoom,m.maxZoom,1,l.zoomMm,'aria-label="灯头焦段" data-zoom')
  const temperature=s.category==='led'?`<div class="row temp"><span>色温</span>${slider(2700,6500,50,l.kelvin,'data-temp aria-label="色温"')}<output>${l.kelvin}K</output></div>
    <div class="row gelNotice" hidden>${s.pro?'彩色滤色片生效中（仅白光可调色温）<button class="returnWhite">切回白光</button>':Object.hasOwn(classic,l.gel)?'选择白光可调色温':gels[l.gel]+' · 选择白光可调色温'}</div>`:''
  const custom=s.pro?`<label class="rainbow" title="自定义色片" data-picked="${l.gel==='custom'}" style="--gel:${l.gelHex}"><input type="color" aria-label="自定义色片" value="${l.gelHex}"></label>`:''
  return temperature+`<div class="palette">${color}${custom}</div>
    ${s.pro&&s.category==='strobe'?`<div class="row zoom"><span>灯头焦段</span>${zoom}<output>${fixed?'固定 ':''}${l.zoomMm}mm</output>${l.modifier==='softbox'?'<small>柔光箱漫射</small>':''}</div>`:''}`
}

export const shell=`
<header><h1><button id="show-intro" title="重看 Square Studio 光影开场"><img src="./icon.svg" alt=""><span>Square Studio</span></button></h1>
<nav><div class="seg pro" id="subjects" role="group" aria-label="切换主体"></div>
<button id="sidebar" title="收起右侧栏" aria-expanded="true" aria-controls="consolePanel">${icon("panels",19)}</button>
<div class="seg" id="level"></div>${tool('share','分享','link')}
<div class="pop">${tool('json','导出','save')}<div id="menu" hidden>
${tool('photo','保存当前成片','camera')}${tool('card','导出教学布光卡（带扫码复现）','save')}
<div class="row"><button id="flash"></button><button id="shots" title="查看快照" hidden>${icon('compare',18)}</button>
<button id="sound" title="关闭快门声">${icon('sound',16)}</button></div>
<hr>
${tool('ai','AI 垫图参考','focus')}${tool('transfer','传到设备','phone')}
<div class="files"><button id="export">${icon('file')}导出完整 JSON</button><button id="import">${icon('file')}导入场景 JSON</button>
${tool('load','导入模型','cube')}<button id="restore" hidden>${icon('reset')}恢复大卫胸像</button></div></div></div></nav></header>
<section class="toolbar" aria-label="人像布光预设"><div id="groups" role="group" aria-label="预设分组"></div>
<div id="presets"></div>${tool('save-preset','存为预设','star')}
<button id="light-demo" data-agent-id="light-demo" aria-controls="demo" aria-expanded="false">${icon('play')}<span>逐灯演示</span></button></section>
<div id="sharedPreset" hidden><span></span><button id="keepPreset">保存到我的预设</button><button id="dismissPreset" aria-label="关闭分享提示">${icon('close')}</button></div>
<main>
<div id="workspace"><section id="stage">
<canvas id="world" aria-label="实时成片与 3D 影棚"></canvas><div id="labels"></div>
<div id="hero"><div id="orbit"></div></div>
<div id="sceneTools" class="floating" role="group" aria-label="场景工具">
  <details id="rotation"><summary title="主体转角">${icon('turn')}<span id="yaw"></span>${icon('down',12)}</summary><div id="angles"></div></details>
  <details id="objects"><summary>${icon('plus',15)}添加物件<b id="propCount"></b></summary><div id="propList"></div></details>
  <button id="beams" aria-pressed="false">${icon('lamp',15)}光束</button>
</div>
<section id="pip">
<div id="viewHead"><button id="enlarge" title="互换主副画面" aria-label="互换主副画面"><span>CAMERA VIEW</span><b>⇄</b></button>
<div id="cameras" class="seg" hidden></div></div>
<div id="inset"><div id="image" aria-label="拖动调整灯位，按住 Shift 拖动调整构图">
<div id="cue" hidden><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line y1="61" vector-effect="non-scaling-stroke"/></svg><i></i><span></span></div>
<div id="dragHint"></div></div></div>
<div id="lensHint"></div><div id="exposure"></div></section>
<div id="tip"></div><div id="flashfx"></div>
<section id="inspector" class="floating" aria-label="选中操控" hidden></section>
</section>
<section id="demo" aria-label="逐灯布光演示" hidden>
  <div id="demoInfo" aria-live="polite"><span></span><strong></strong><p></p></div>
  <button id="theater" aria-pressed="false">${icon('phone',15)}9:16 剧场</button>
  <button id="demoClose" aria-label="关闭演示">${icon('close',18)}</button>
  <div id="demoModes" class="seg"><button data-demo-mode="stack">逐灯叠加</button><button data-demo-mode="single">单灯独看</button></div>
  <div id="demoSteps" role="group" aria-label="演示步骤"></div>
  <div id="playback">
    <button id="demoPrev">上一步</button>
    <button id="demoPlay"></button>
    <button id="demoNext">下一步</button>
  </div>
</section></div>
<aside id="consolePanel">
<button id="fold" aria-label="收起抽屉"><span></span>${icon('down',20)}</button>
<div id="sheetContent">
<div id="panels" class="seg" role="group" aria-label="控制面板">
  <button data-panel="light" aria-controls="lightPanel" aria-pressed="true" class="active">${icon('lamp')}<span id="lightCount">灯光</span></button>
  <button data-panel="camera" aria-controls="cameraPanel" aria-pressed="false">${icon('camera')}相机</button>
</div>
<section id="cameraPanel" aria-label="相机参数" hidden></section>
<section id="lightPanel" aria-label="灯光参数">
<div class="console"><div class="lightActions"><output id="meter"></output><div class="seg pro" id="category"></div>
<button id="panelAddLight">${icon('plus',15)}添加灯光</button></div><div class="pro wireless"><h2>控光台</h2><button id="address"></button></div>
<div id="steps" class="pro"></div></div>
<section id="cards"></section>
<footer class="pro"><div class="seg"><button id="solo">SOLO</button><button id="all">ALL</button></div></footer>
</section>
<div class="quick pro"><div id="walls" role="group" aria-label="无影墙"></div>
${tool('replay','重播入场','replay','square')}${tool('scale','实距显示','ruler','square')}${tool('reset','重置视角','reset','square')}${tool('clean','纯净模式','clean')}</div>
</div></aside></main>
<nav id="bottomNav" aria-label="影棚控制">
  <button data-sheet="presets">${icon('presets',19)}预设</button>
  <button data-sheet="light">${icon('lamp',20)}灯光</button>
  <button data-sheet="camera">${icon('camera',20)}相机</button>
  <button data-sheet="objects">${icon('cube',20)}物件</button>
</nav>
<input type="file" id="modelFile" multiple accept=".stl,.glb,.gltf,.bin,.jpg,.jpeg,.png,.webp" hidden>
<input type="file" id="sceneFile" accept=".json" hidden>
<dialog></dialog>
<div id="toast" role="status" hidden></div><div id="drop" hidden>${icon('cube',32)}拖入本地模型或场景 JSON</div>
`
