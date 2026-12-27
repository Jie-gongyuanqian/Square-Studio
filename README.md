# Square Studio V4.1

**浏览器里零安装的 3D 实时人像布光影棚** —— 直接在脸上划出光线、逐灯拆解教学、百叶窗/一线天/树影等 6 款电影级造影道具、1200×1600 扫码复现布光卡，支持电脑 / iPad / 手机触控。

👉 **[在线立即体验（无需安装，打开即用）](https://jie-gongyuanqian.github.io/Square-Studio/)**

![Square Studio 四幕实时开场 · 伦勃朗扫光](./examples/landing-v41.png)

<table>
  <tr>
    <td width="34%" align="center">
      <img src="./examples/demo-preview.gif" alt="Square Studio 光影演示动图" width="100%" />
      <br /><sub>划光 · 百叶窗 · 一线天 · 3D 光束环绕</sub>
    </td>
    <td width="66%" align="center">
      <img src="./examples/studio-v4.png" alt="Square Studio V4 桌面首屏" width="100%" />
      <br /><sub>成片主视觉 + 右上角 3D 影棚实时联动</sub>
    </td>
  </tr>
</table>

<details open>
<summary><b>30 种实机 60fps 光影与造影效果一览（点击展开 / 收起）</b></summary>
<br />
<p align="center">
  <img src="./examples/lighting-showcase.jpg" alt="Square Studio 30 镜光影效果索引" width="100%" />
</p>
</details>

---

在浏览器里练习人像布光。打开影棚，大卫胸像的实时成片占主画面，右上角小窗同步显示灯架、光束和机位。点小窗或 ⇄ 可放大 3D 影棚，再点一次回到成片。

## 一分钟上手

首次打开会看到大卫胸像上的四幕实时光影。主光从 −75° 扫到 −32°，接着百叶窗斜影划过脸颊，一线天窄光停在双眼，最后镜头拉开，环绕罗马柱与冷暖双灯。每幕约 4.5 秒，直接由 Three.js 渲染，无需加载视频。

- 点进度条、按左右方向键或横向滑动切幕，点暂停可停在喜欢的光位。系统开启「减少动态效果」时，开场只在手动切幕时更新，关闭运镜和鼠标视差。
- 点「进入 3D 影棚」或按 Enter 可接着编辑当前灯位和造影板。点「直接看逐灯演示」会用当前光影立即开始逐灯叠加。手机上按钮简写为「逐灯演示」。
- 按 Esc 返回原场景。同一标签页刷新会跳过开场，点顶栏 Logo 可重看。

1. **直接拖光**　在成片上左右滑动改变 A 主光的方位角，上下滑动调整仰角，灯距不变，灯头自动对准主体。画面下方会显示方向和角度。新手提示在首次拖光后淡出。点灯组字母可改选其他灯。
2. **调整色彩**　新手灯卡提供亮度、附件和白、暖橙、冷蓝、冰青四种选择。选白光后可调 2700–6500 K 色温。切换到专业模式可使用完整色片盘、自定义颜色和闪光灯参数。
3. **换个方案**　在「1灯入门」「2灯轮廓」「3灯精修」「4灯大片」中选一组，每组先展示 3–4 套，其余从「更多」打开。「存为预设」把当前场景存到本机，在「我的预设」中可以套用、分享或删除。
4. **调整构图**　在成片主画面按住 Shift 拖动，或在「相机」里选左三分、居中、右三分。构图偏移不会移动灯架。手机上用构图按钮调整留白。

## 逐灯演示与 9:16 剧场

选「3灯精修 → 经典三点布光」，点「逐灯演示」，手机点底部「演示」。先看关闭灯组时的底光，再看 A 主光塑造颧骨、B 辅光提亮暗面、C 轮廓光勾出发丝。成片上每次只出现一条重点提示。

- **逐灯叠加**先亮主光，未标注主光时从第一个亮灯组开始。其余按 A–D 顺序加入，跳过未启用、已关闭和亮度为零的常亮灯。白反光板开启时，另有一步演示反射补光。
- **单灯独看**只亮当前灯。白板需要光源，这一步保留第一盏灯。两种模式均在「完整成片」自动停止。
- **9:16 剧场**从底光重新播放，隐藏周围控台和参考线。上方显示原画幅成片，下方是 3D 灯位和字幕。将录屏范围对准居中的竖屏区域即可。布局使用 CSS，步骤由脚本和现有 WebGL 场景实时渲染，无需下载视频。
- 可暂停、前后步进或重播。点 × 或按 Esc 退出，恢复主副视图、开关、SOLO 和白板。演示只临时改变预览。主动换预设或改灯会保留编辑，直接拖光会结束演示。保存预设、分享和传到设备使用实际设置，成片与布光卡记录当前预览。

## 手机与 iPad

- **手机竖屏**　底部「预设、灯光、相机、物件、演示」打开半屏抽屉。再点同一项、点抽屉顶栏或向下拖动顶栏即可收起。演示抽屉收起后仍可播放、暂停和退出。在「灯光」中切换新手和专业模式。
- **iPad**　横屏点顶栏最右侧的分栏图标收起或展开右侧控台。竖屏下方为双列控台，可独立上下滚动。
- **3D 影棚**　拖动空白处环绕，双指捏合或滚轮缩放，右键拖动平移。点灯具或字母标签可精调灯位或移除灯组。左上角可以改变主体转角、切换光束、添加物件。

## 大卫胸像

用 17 套人像预设练习棚拍。影棚按米建模，默认按实距显示设备。高 0.50 m 的大卫胸像直接落在 0.85 m 的暖灰石柱上。柱身有 20 道圆弧竖槽，上下分别接外展柱头与带圆环线脚的方形柱础。

全画幅主机位用 85 mm 平拍，默认距离 2.36 m。镜头和灯具瞄准 1.16 m 高的面部，取景向下移轴，保留卷发和柱头。副机位默认用 50 mm，切到 35 mm 可以看见更多柱身。所有图像都由浏览器本地的 Three.js 渲染，需支持 WebGL 2。无需账号、外部 CDN 或渲染服务器。

[桌面影棚](./examples/studio-v4.png) · [手机竖屏剧场](./examples/theater-v4.png) · [人像预设试拍](./examples/portrait-presets.png)

## 布光练习

- 面部光比只统计方位角绝对值不超过 100° 且未瞄准背景墙的亮灯。按距离和附件折算照度，以最强前灯为主光，其他合格前灯与白板反射照度相加作为辅光。「主光 + 橙片轮廓」显示「单灯主光 + 轮廓」，「1:4 商业光比」和「1:2 柔和人像」分别显示 4:1 和 2:1。
- 白板在默认位置提供约为主光 25% 的补光，拉远后按距离平方衰减。读数为估算，未模拟全部遮挡，实拍请以测光为准。「光束」只在 3D 总览显示。
- 在「添加物件」启用白反光板或黑旗板，板心默认与面部同高。拖动三轴手柄移动。试着把白板靠近暗面，或把黑旗移入主光与主体之间。导出布光卡可保留光比、板位和灯具参数。

## 用自然语言或脚本布光

[项目 Skill](./skills/square-studio/SKILL.md) 包含中英文工作流和双灯暗调人像示例。可在 Codex 中指定该文件使用。CLI 和备用服务器只用 Node 内置模块。先在仓库根目录运行 `npm ci` 和 `npm run dev`，用浏览器打开终端显示的本地地址，保持目标页面可见。另开终端运行以下命令。

```sh
node scripts/studio-cli.mjs state
node scripts/studio-cli.mjs preset "伦勃朗光"
node scripts/studio-cli.mjs apply '{"preset":"主光 + 橙片轮廓","lightType":"strobe","composition":"left","props":{"arch":true,"frame":true,"plinth":true},"lights":[{"group":"A","azimuth":-63,"elevation":37,"distanceScale":1.1,"evSteps":40},{"group":"B","gel":"#FF8800","evSteps":50}]}'
node scripts/studio-cli.mjs apply '{"cameraMain":true,"modal":"ai-ref"}'
node scripts/studio-cli.mjs apply '{"modal":"transfer"}'
node scripts/studio-cli.mjs export-v24 setup.squarev24.json
```

CLI 依次检查 localhost 的 5173 和 4173 端口。自定义地址用 `SQUARE_STUDIO_URL=http://127.0.0.1:5174 node scripts/studio-cli.mjs state`。没有在线页面会报错退出。命令收到浏览器确认后返回，动画此时可能还在进行。导出仅保存 JSON 和打印接收端导入命令。使用构建结果时可选 `npm run preview`，或用 `node scripts/studio-bridge.mjs` 独立托管 `dist/`，默认地址为 `http://127.0.0.1:4173/`，可用 `PORT` 调整。

### 浏览器 API

```js
const studio = window.squareStudio
await studio.applyPreset('主光 + 橙片轮廓')
await studio.command({subjectYaw: 30, guide: 'thirds', composition: 'left', instant: true})
await studio.command({beams: true, props: {reflector: true, flag: false}, boardOffsets: {reflector: [0, 0.1, 0]}})
await studio.command({props: {blinds: true, window: false}, propRotations: {blinds: [0, 0, Math.PI / 6]}})
await studio.command({pose:'low', focalLength:85})
const state = studio.getState()
const link = studio.getShareUrl()
const squareV1 = studio.getSquareV1Uri()
const v24 = studio.getRemoteImportJson()
const {lightingDataUrl, depthDataUrl, maskDataUrl, promptZh, promptEn} = await studio.captureAiKit()
```

- `getState()` 返回独立快照，含 `lights` 四组的坐标、角度、距离、功率、附件、色片、色温、亮灯情况及相机、构图、道具、弹窗、`animating`、`shareUrl`、`squareV1Uri`、`remoteImportJson` 和 `remoteCommand`。演示时 `demo` 显示模式、当前步骤、总步数、播放状态、白板状态和剧场开关 `theater`，`lit` 与光比跟随预览，`on` 保留原始开关。自定义模型时 `shareUrl` 为 null，直接调用 `getShareUrl()` 会提示改用完整场景 JSON。
- 从 `state.boards` 读取两块控光板的开关与偏移，`state.lightMeter.label` 读取光比。设置 `boardOffsets` 时，按 XYZ 顺序传入相对默认板位的偏移量，每轴范围为 −10 到 10，单位为主体高度。控光板与光束设置随场景和配方链接保存。
- `state.gobos` 记录 `blinds` 和 `window`。用 `goboOffsets` 调整光路上的默认位置，单位和范围同 `boardOffsets`。`propRotations` 可读写七件道具相对默认朝向的角度，按 [俯仰、水平转向、倾斜] 传入弧度，缺省为零。
- `applyPreset` 接受 ID、代号、中文全名或唯一片段。可传第二参数 `{instant:true}`。预设会重建灯光、构图和道具。`command` 可用 `preset` 先应用预设，再覆盖指定字段。未指定预设时仅修改所传字段，灯按组、道具按名合并。默认平滑过渡，`captureAiKit()` 等待模型加载和动画完成。
- 完整类型见 [AgentCommand](./src/agent.ts)。`subjectYaw` 为 −90° 至 90°，`focalLength` 为 24–135 mm。灯光方位以 +Z 为 0°，默认机位画面左负右正，范围 ±180°，仰角 −20° 至 85°。`distanceScale` 相对基准灯距 1.50 m。常亮灯用 `brightness` 0–100 和 `kelvin` 2700–6500，闪光灯用整数 `evSteps` 0–100（40 为 1/16，按型号限制）。色片接受 `cto`、`ctb`、`暖橙` 等名称或六位 HEX。启用备用灯需要同时设置 `active:true,on:true`。至少保留一个灯组，可全部关灯。
- `#r=` 分享链接跳过开场。显式调用 `window.squareStudio` 的方法会先退出开场，保留原影棚。桥接服务的后台状态同步不会打断播放。视觉自动化可点 `data-agent-id="enter-studio"` 采用当前幕，点 `intro-demo` 进入演示，点 `show-intro` 重看。
- `modal` 取 `transfer`、`ai-ref`、`compare` 或 null。用 `snapCompare:true` 记录快照，`replayIntro:true` 重播影棚灯具入场。视觉自动化可用中文无障碍名称或 `data-agent-id`，例如 `group-2`、`theater`、`light-demo`、`demoPlay`、`level-pro`、`panelAddLight`、`preset-short45`、`composition-left`、`prop-frame`、`enlarge`、`json`、`transfer`、`download-mask`。
- 本地 Vite 插件与备用服务器共用同源桥接。向 `POST /__agent/cmd` 发送 JSON 对象，立即收到 `{ok:true,seq}`。浏览器通过 `GET /__agent/events` 接收 SSE，执行后向 `POST /__agent/state` 回报。`GET /__agent/state` 提供最新状态、连接情况、已确认序号和错误信息。内存保留最近 100 条指令，多个本地标签页会同时收到指令，状态以最后回报为准。建议只打开一个目标影棚。服务仅允许回环访问，浏览器只在 localhost 或 127.0.0.1 检查站点响应头。普通静态站点无需桥接，仍可用全局 API 和视觉操作。

## 专业控制

- 「相机」可添加副机位。两台相机分别记住镜头、曝光和位置，共用画幅、参考线和构图。「添加物件」可放入自由白模，选中后用 W、E、R 切换移动、旋转和缩放，点色点更换颜色。
- 新手模式在「添加物件 → 控光 / 光影道具」勾选百叶窗栅格或法式窗框，即可在默认主光下看到投影。选中道具按 W 移动、E 旋转，可在 3D 影棚拖动三轴，或用旋转滑条调整光条方向。按 Delete 或 Backspace 移除。

- 专业模式展开灯型、角色、EV 步进、HSS、频道和 ID、SOLO 独亮、ALL 联调、灯位与朝向精调、主体 −90° 至 +90° 旋转。控台底部可换无影墙、切换实距与紧凑示意、重置视角、重播入场或隐藏辅助线。点取景窗下方的焦距、光圈或 ISO 可调参数。FF 和 APS-C 分别按 24 和 16 mm 的传感器高度算垂直视角。
- 选择「灯位与朝向精调」可改 XYZ、方位、仰角和距离。偏航 0° 指向 −Z，正值朝 +X，正俯仰朝上。手动转向后可点「对准主体」恢复跟随。选中主体可调距墙距离。
- 在「导出」菜单导入模型或读写完整场景 JSON，也可直接拖入。STL 按 Z 向上处理。GLTF 的外置 BIN 和贴图需要与主文件一起选中。模型按 0.50 m 高度居中缩放到柱头上。点「导出 → 恢复大卫胸像」返回内置模型。
- 大卫胸像来自本地 SMK 馆藏《米开朗基罗大卫头像》（KAS2232，Public Domain）。资源加载失败时保留程序化胸像。

## 导出与分享

- 「导出」前三项为保存当前成片、导出教学布光卡、定格对比（闪光灯模式为试闪对比）。拍第一张后调灯再拍，拖动分界线比较最近两张。快照仅保留在本页内存中，更换画幅后重新开始对比。
- **教学布光卡**为 1200 × 1600 PNG。右下角的二维码使用当前网页完整地址和 `#r=` 配方，扫码可在网页复现同款布光。本地测试使用当前 localhost 或回环地址，跨设备分享请从可访问的站点导出。含本地模型或超出二维码容量时，卡片会提示使用完整 JSON。
- 「AI 垫图参考」「传到设备」「导入 / 导出 JSON」在分隔线下方。SquareV1 二维码保留在「传到设备」中。

| 画幅 | 单张 PNG |
| --- | --- |
| 3:4 | 1440 × 1920 |
| 9:16 | 1080 × 1920 |
| 16:9 | 1920 × 1080 |
| 1:1 | 1920 × 1920 |

- **AI 垫图参考**并排预览同一机位的纯净光影、线性深度和语义色块图。可以单独下载 `lighting.png`、`depth.png`、`mask.png`，也可以导出横向三联图 `lighting-depth-mask.png`。复制中英文提示词，填写新主体和背景，按光影图保持主光方向、阴影和色温，按深度图保留遮挡。
- 弹窗默认显示「光影色块」，保留当前打光的明暗和投影，图例标注的是受光前的底色。切到「纯平色块」可按精确色值抠图。单张、三联图和中英文提示词跟随选择。脚本调用 `captureAiKit()` 仍返回纯平色块，传入 `'lit'` 可导出光影色块。
- 纯平模式下，珊瑚红 `#FF4D4F` 为主体，明黄 `#FAAD14` 为整根罗马柱（含柱础与柱头），青绿 `#13C2C2` 为控光板、前景遮挡框、百叶窗栅格和法式窗框，宝蓝 `#2F54EB` 为后景拱门、几何柱和阶梯，纯黑 `#000000` 为无影墙、地面及空白。白模使用各自的颜色，旧场景沿用原来的分区配色。
- **我的预设**中每个名称旁的链接按钮会复制保存时的完整预设。打开链接后，点顶部「保存到我的预设」即可收藏。同名时自动加序号，保留已有预设。
- 深度通道从透视投影取得线性相机空间距离，先以 24 位打包，再按本帧可见几何体的最近与最远深度映射至 0–255。近白远黑，背景空像素为黑。可用于 ControlNet Depth、Flux Depth 或作为重绘参考。不同画面分别归一化，灰度不能直接当作绝对米数。
- **分享链接**将当前灯组、相机、观察视角、构图、道具偏移和界面模式按固定字段序列化，经 DEFLATE 和 Base64URL 写入 `#r=...`。打开后先解码，再播放约 0.92 秒的入场动画。实际首屏耗时取决于网络、模型加载和 GPU。链接中的内容可被收到链接的人读取。使用公网地址分享，本机 localhost 地址只适合本机测试。HTTPS 或 localhost 可授权剪贴板，受限时可手动复制。
- **自定义模型**和贴图体积大，使用完整 JSON 传递，链接不会嵌入本地文件。分享 JSON 前请确认模型和贴图可公开。布光卡保持 1200 × 1600，照片按原比例适配；试闪与定格照附带拍摄参数。

## 灯具与设备兼容

常亮灯有 30、100、150、300 W 四档，依次映射 X、S、S、S，色温范围 2700–6500 K。亮度按平方曲线换算模拟输出，设备档位按最接近的 0.1 EV 折算并限制在对应模板范围，0% 关闭输出。闪光灯 GN 18、28、60、52、36 分别对应 X、S、S、S、L，最低档分别为 1/1024、1/256、1/256、1/256、1/128。闪光强度使用 `(GN / 28)^1.45` 作视觉压缩，结合变焦、附件和平方反比衰减。模拟用于比较光比，实拍需测光。

- 场景外层沿用 `square-studio-v1` 和 V1.1 灯型编号。旧场景按专业模式和闪光灯恢复。场景 JSON 含 `studio`、`squareV1` 和 `v24Compat`，构图、道具、色片和色温保存在模拟器场景中。
- 历史分享链接、场景 JSON、本机预设和 Agent 指令中的 `subjectMode:'model'` 会静默回退到大卫胸像。旧身体姿势和微调字段会被忽略。相机的 `pose` 仍支持 `level`、`high`、`low` 和 `top`。
- 旧版 `#r=` 链接、场景 JSON、本机预设和 Agent 指令中的 `subjectSize: "small" / "large"` 会回退到 `medium`。旧场景按新高度、灯距和机距换算，已下架的预设保留灯组并显示为自由布光。Agent 用已下架的 P- 系列代号时套用默认人像双灯。SquareV1 和 V24 的字段及灯组编号保持不变。
- 「导出 → 传到设备」提供 SquareV1 二维码、Square Light 深链和 V24 配置文件。设备预设忽略临时 SOLO，布光卡二维码匹配拍照时的实际亮灯组。V24 按设备顺序转换角色，X 组取最近可用档位，开启 HSS 后亮灯的 X 组最低为 1/16。
- **执行设备导入前先备份。** `python tools/remote.py import setup.squarev24.json --apply` 是接收端工程的命令，会替换设备配置和四个预设槽。当前布光存入第一槽，其余采用出厂值。网页试闪仅在浏览器内模拟。

## 本地开发与部署

使用 Node.js 22 和 npm。

```sh
npm ci
npm test
npm run build
npm run preview
```

开发时运行 `npm run dev`。Vite 使用相对路径，生产目录 `dist/` 可以放在域名根目录或子目录。通过 HTTP 打开，直接双击 HTML 可能被浏览器拦截模块和模型加载。

- **GitHub Pages**　在仓库 Settings → Pages → Build and deployment 中选择 GitHub Actions。推送源码和锁文件到 main，或在 Actions 手动运行部署工作流。`.github/workflows/deploy.yml` 安装依赖、测试、构建并发布 dist。
- **Cloudflare Pages**　连接仓库，生产分支选择 main，构建命令填 `npm run build`，输出目录填 `dist`。亦可在 Direct Upload 中上传已构建的静态包。
- **普通静态服务器**　将 ZIP 解压到站点目录，使 index.html、assets 和 models 在同一级。可用以下命令本地检查。

```sh
python3 -m http.server 8080 --directory dist
```

打开 http://localhost:8080/ 。重新生成静态包时，在项目根目录执行构建，再将 dist 内的文件打包，保持 index.html 位于 ZIP 根目录。
