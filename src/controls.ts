import { objectKeys } from './state'

// Reuse the same action keys as the click/input handlers, including rebuilt lamp cards.
const labels:Record<string,string>={
  address:'设置无线频道和识别码',solo:'选中灯组独亮',all:'全部灯组联调',hss:'切换高速同步',
  json:'打开导出与导入菜单',transfer:'传到设备，显示手机扫码二维码',ai:'打开 AI 垫图三件套',
  theater:'9:16 剧场',morePresets:'更多同组预设',
  goboAxis:'沿光线前后滑（影边清晰 ↔ 朦胧）',
  en:'复制英文提示词',depth:'调整主体距墙距离',guide:'构图参考线',ratio:'画幅比例',
  'pick--1':'关闭调节面板','open-mac':'打开 Square Light','compare-slider':'左右滑动对比',
  'save-radio':'保存无线设置',ch:'无线频道',id:'无线识别码',objects:'添加物件',rotation:'主体转角',
  'download-lighting':'下载光影图 PNG','download-depth':'下载深度图 PNG','download-mask':'下载色块图 PNG'
}
const actions=['subject','posture','tune','demoMode','demoStep','sheet','framing','level','category','turn','wall','preset','pose','pick','step','offset','format','adjust','expose','modifier','gel','mode','ev','detail','temp','zoom','xyz','polar','angle','prop','motion','shape','camera','blockMode','mask','dimension','custom','forget','panel','prime','orbit','sharePreset','maskMode']
export function labelControls(root:ParentNode){
  for(const el of root.querySelectorAll<HTMLElement>('button,summary,select,a,input:not([type=file])')){
    const i=el.closest<HTMLElement>('.card')?.dataset.index
    const lamp=i===undefined?'':'ABCD'[+i]
    const action=actions.find(k=>el.dataset[k]!==undefined)
    const value=action?el.dataset[action]:''
    let key=el.id||el.getAttribute('name')||el.className
    if(action)key=action+(value?'-'+value:'')
    if(el.dataset.group)key='group-'+el.dataset.group
    if(action==='prop')key='prop-'+objectKeys[Number(value)]
    if(action==='blockMode')el.setAttribute('aria-pressed',String(el.classList.contains('active')))
    if(el.dataset.propAngle)key='prop-angle-'+el.dataset.propAngle
    if(action==='offset')key='composition-'+['left','center','right'][Number(value)+1]
    if(action==='angle')key+='-'+el.getAttribute('type')
    if(el.matches('details summary'))key=el.parentElement!.id
    if(key==='panel-light')el.ariaLabel=el.textContent
    if(el.matches('.power input'))key='power'
    if(el.matches('input[type=color]'))key='custom-gel'
    if(el.matches('.compare input'))key='compare-slider'
    if(el.matches('a'))key='open-mac'
    if(el.matches('form button')&&!el.id)key='save-radio'
    if(action==='camera'&&el.closest('#cameraPanel'))key='panel-'+key
    if(el.closest('#inspector[data-index]'))key='inspector-'+key
    el.dataset.agentId=(lamp?'light-'+lamp+'-':'')+key
    let name=labels[key]||el.title||el.ariaLabel||el.closest('label')?.textContent||el.textContent||''
    if(action==='xyz')name='坐标 '+'XYZ'[Number(value)]+'（米）'
    if(action==='preset')name='套用预设 '+el.textContent
    if(['flash','addCamera','addLight'].includes(el.id))name=el.textContent!
    if(action==='step')name='调整步进为 '+Number(value)/10+' EV'
    if(lamp&&!name.startsWith(lamp+' 组'))name=lamp+' 组 '+name
    el.ariaLabel=name.trim()
  }
}
