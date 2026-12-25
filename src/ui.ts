const paths:Record<string,string>={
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
export const tool=(id:string,label:string,symbol:string,extra='')=>`<button id="${id}" class="tool ${extra}" title="${label}" aria-label="${label}">${icon(symbol)}<span>${label}</span></button>`
export const opt=(list:(number|string)[],current:any,labels?:string[])=>list.map((v,i)=>`<option value="${v}" ${v===current?'selected':''}>${labels?.[i]??v}</option>`).join('')
export const shell=`
<header><h1><img src="./icon.svg" alt="">Square Studio</h1>
<nav><div class="seg" id="level"></div>${tool('share','分享链接','link')}
<div class="pop">${tool('json','导出','save','accent')}<div id="menu" hidden>
<button id="ai">${icon('focus')}AI 垫图参考 · 光影 / 深度 / 色块</button>
${tool('photo','下载纯净成片 PNG','camera')}${tool('card','导出布光卡 PNG','save')}${tool('transfer','传到设备','phone')}
<div class="pro"><button id="export">${icon('file')}导出完整 JSON</button><button id="import">${icon('file')}导入场景 JSON</button>
${tool('load','导入模型','cube')}</div></div></div></nav></header>
<section class="toolbar"><div class="tools"><div class="seg" id="sizes"></div><i></i><div class="pro" id="walls"></div><i class="pro"></i><div class="seg" id="count"></div><i></i></div>
<div id="presets"></div><div class="quick pro">${tool('replay','重播入场','replay','square')}${tool('scale','实距显示','ruler','square')}${tool('reset','重置视角','reset','square')}${tool('clean','纯净模式','clean')}</div></section>
<main>
<section id="stage">
<canvas id="world" aria-label="3D 影棚"></canvas><div id="labels"></div>
<div id="hero"><div id="orbit"></div></div>
<div id="sceneTools"><div class="floating" id="poses"></div>
<div class="floating" id="angles"></div><details class="floating" id="objects"><summary>${icon('cube',14)} 场景道具 ${icon('down',12)}</summary><div id="propList"></div></details></div>
<section id="pip">
<button id="enlarge" title="互换主副画面" aria-label="互换主副画面"><span>CAMERA VIEW</span><b>⇄</b></button>
<div id="inset"><div id="image" aria-label="拖动调整构图"></div></div>
<div id="composition"></div>
<div id="exposure"></div><div id="sensor"></div><div id="adjust" hidden></div></section>
<div id="tip"></div><div id="flashfx"></div>
</section>
<aside>
<div class="console"><div class="seg" id="category"></div><div class="pro wireless"><h2>控光台</h2><button id="address"></button></div>
<div id="steps" class="pro"></div></div>
<section id="inspector" class="floating" hidden></section>
<section id="cards"></section>
<footer><div class="seg pro"><button id="solo">SOLO</button><button id="all">ALL</button></div>
<button id="sound" title="关闭快门声">${icon('sound',16)}</button>
<button id="shots" title="查看试闪快照" hidden>${icon('compare',18)}</button>
<button id="flash" class="accent">${icon('flash',17)}试闪对比</button></footer>
</aside></main>
<input type="file" id="modelFile" multiple accept=".stl,.glb,.gltf,.bin,.jpg,.jpeg,.png,.webp" hidden>
<input type="file" id="sceneFile" accept=".json" hidden>
<dialog></dialog>
<div id="toast" role="status" hidden></div><div id="drop" hidden>${icon('cube',32)}拖入本地模型或场景 JSON</div>
`
