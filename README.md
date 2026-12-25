# Square Studio V2.1

在浏览器里摆灯、练构图、拍对比照，也可以把同一机位的光影图、深度图和语义色块图交给图像工具重绘。Three.js 在本地完成渲染，模型、纹理和二维码库随站点分发，无需后端、账号或外部 CDN。浏览器需支持 WebGL 2。

[静态部署包](./Square-Studio-V2-static.zip) · [新手首屏](./examples/studio-novice.png) · [九宫格商业静物](./examples/studio-composed.png) · [线性深度 PNG](./examples/ai-depth.png) · [语义色块 PNG](./examples/ai-mask.png) · [全身人台](./examples/fullbody-v2.png)

## 一分钟上手

1. 默认进入新手模式、常亮灯、胸像和双灯。切到「静物」，点「九宫格三分 · 商业静物」，再点右上角 ⇄ 放大取景画面。切回人像可试「45° 侧脸 · 短光轮廓」。共 14 套静物和 16 套人像预设，按主体和灯数筛选，横向滚动可查看更多。
2. 拖动取景画面微调留白，或点左三分、居中、右三分。可选九宫格、对角线、中心十字或关闭参考线。主体可一键转到 0°、30°、45°、75°。相机画面与导出使用同一个偏轴透视投影。
3. 拖动影棚空白处环绕，滚轮缩放，右键拖动平移。点灯具、组标或相机后拖动彩色轴。展开「场景道具」分别勾选拱门与几何柱、前景框或阶梯。点击道具后拖动三轴手柄，位置按主体高度换算。道具参与光照、遮挡、投影和深度渲染。
4. 每组可开关、换附件和色片。常亮灯调亮度、色温，闪光灯调分数功率。拍第一张后调灯再拍，拖动中线比较最近两张，同一画幅下可分别保存。快照只在本页内存中保留，切换输出比例后重新开始对比。

## 用自然语言或脚本布光

[项目 Skill](./skills/square-studio/SKILL.md) 包含中英文工作流和双灯暗调人像示例。可在 Codex 中指定该文件使用。CLI 和备用服务器只用 Node 内置模块。先在仓库根目录运行 `npm ci` 和 `npm run dev`，用浏览器打开终端显示的本地地址，保持目标页面可见。另开终端运行以下命令。

```sh
node scripts/studio-cli.mjs state
node scripts/studio-cli.mjs preset "伦勃朗光"
node scripts/studio-cli.mjs apply '{"preset":"九宫格三分","lightType":"strobe","composition":"left","props":{"arch":true,"frame":true,"plinth":true},"lights":[{"group":"A","azimuth":-63,"elevation":37,"distanceScale":1.1,"evSteps":40},{"group":"B","gel":"#FF8800","evSteps":50}]}'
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
const state = studio.getState()
const link = studio.getShareUrl()
const squareV1 = studio.getSquareV1Uri()
const v24 = studio.getRemoteImportJson()
const {lightingDataUrl, depthDataUrl, maskDataUrl, promptZh, promptEn} = await studio.captureAiKit()
```

- `getState()` 返回独立快照，含 `lights` 四组的坐标、角度、距离、功率、附件、色片、色温、亮灯情况及相机、构图、道具、弹窗、`animating`、`shareUrl`、`squareV1Uri`、`remoteImportJson` 和 `remoteCommand`。自定义模型时 `shareUrl` 为 null，直接调用 `getShareUrl()` 会提示改用完整场景 JSON。
- `applyPreset` 接受 ID、代号、中文全名或唯一片段。可传第二参数 `{instant:true}`。预设会按主体类型重建灯光、构图和道具。`command` 可用 `preset` 先应用预设，再覆盖指定字段。未指定预设时仅修改所传字段，灯按组、道具按名合并。默认平滑过渡，`captureAiKit()` 等待模型加载和动画完成。
- 完整类型见 [AgentCommand](./src/agent.ts)。`subjectYaw` 为 −90° 至 90°，`focalLength` 为 24–135 mm。灯光方位以 +Z 为 0°，默认机位画面左负右正，范围 ±180°，仰角 −20° 至 85°。`distanceScale` 相对基准灯距 0.75 / 1.35 / 2.6 m。常亮灯用 `brightness` 0–100 和 `kelvin` 2700–6500，闪光灯用整数 `evSteps` 0–100（40 为 1/16，按型号限制）。色片接受 `cto`、`ctb`、`暖橙` 等名称或六位 HEX。启用备用灯需要同时设置 `active:true,on:true`。至少保留一个灯组，可全部关灯。
- `modal` 取 `transfer`、`ai-ref`、`compare` 或 null。用 `snapCompare:true` 记录快照，`replayIntro:true` 重播入场。视觉自动化可用中文无障碍名称或 `data-agent-id`，例如 `level-pro`、`size-small`、`preset-p-grid`、`composition-left`、`prop-frame`、`enlarge`、`json`、`transfer`、`download-mask`。
- 本地 Vite 插件与备用服务器共用同源桥接。向 `POST /__agent/cmd` 发送 JSON 对象，立即收到 `{ok:true,seq}`。浏览器通过 `GET /__agent/events` 接收 SSE，执行后向 `POST /__agent/state` 回报。`GET /__agent/state` 提供最新状态、连接情况、已确认序号和错误信息。内存保留最近 100 条指令，多个本地标签页会同时收到指令，状态以最后回报为准。建议只打开一个目标影棚。服务仅允许回环访问，浏览器只在 localhost 或 127.0.0.1 检查站点响应头。普通静态站点无需桥接，仍可用全局 API 和视觉操作。

## 专业控制

- 专业模式展开灯型、角色、EV 步进、HSS、频道和 ID、SOLO 独亮、ALL 联调、灯位与朝向精调、主体 −90° 至 +90° 旋转、无影墙、实距显示和入场重播。点取景窗下方的焦距、光圈或 ISO 可调参数。FF 和 APS-C 分别按 24 和 16 mm 的传感器高度算垂直视角。
- 选择「灯位与朝向精调」可改 XYZ、方位、仰角和距离。偏航 0° 指向 −Z，正值朝 +X，正俯仰朝上。手动转向后可点「对准主体」恢复跟随。选中主体可调距墙距离。
- 在「导出」菜单导入模型或读写完整场景 JSON，也可直接拖入。STL 按 Z 向上处理。GLTF 的外置 BIN 和贴图需要与主文件一起选中。模型按当前主体高度居中缩放，点「恢复素模」返回内置模型。
- 内置静物、胸像、全身高度分别为 0.20、0.50、1.70 m。胸像为本地 Poly Haven Marble Bust 01。全身沿用本地 Xbot 的 idle 四分之一帧，在 mixamorigHead 骨骼下替换独立头壳，连续曲面塑造眉弓、鼻梁、颧骨、眼窝、唇面与下颌，沿用身体的哑光材质，保留原颈部和站姿。资源加载失败时保留程序化占位模型。

## 导出与分享

| 画幅 | 单张 PNG |
| --- | --- |
| 3:4 | 1440 × 1920 |
| 9:16 | 1080 × 1920 |
| 16:9 | 1920 × 1080 |
| 1:1 | 1920 × 1920 |

- **AI 垫图参考**并排预览同一机位的纯净光影、线性深度和语义色块图。可以单独下载 `lighting.png`、`depth.png`、`mask.png`，也可以导出横向三联图 `lighting-depth-mask.png`。复制中英文提示词，填写新主体和背景，按光影图保持主光方向、阴影和色温，按深度图保留遮挡。
- 色块渲染使用无光照材质和无多重采样的独立目标。珊瑚红 `#FF4D4F` 为主体，明黄 `#FAAD14` 为展台和底座，青绿 `#13C2C2` 为前景遮挡框和静物前方的球体，宝蓝 `#2F54EB` 为后景拱门、几何柱和阶梯，纯黑 `#000000` 为无影墙、地面及空白。画面只会出现可见类别，全身人台直接站在地面上。自定义模型按主体整体处理。
- 深度通道从透视投影取得线性相机空间距离，先以 24 位打包，再按本帧可见几何体的最近与最远深度映射至 0–255。近白远黑，背景空像素为黑。可用于 ControlNet Depth、Flux Depth 或作为重绘参考。不同画面分别归一化，灰度不能直接当作绝对米数。
- **分享链接**将当前灯组、相机、观察视角、构图、道具偏移和界面模式按固定字段序列化，经 DEFLATE 和 Base64URL 写入 `#r=...`。打开后先解码，再播放约 0.92 秒的入场动画。实际首屏耗时取决于网络、模型加载和 GPU。链接中的内容可被收到链接的人读取。使用公网地址分享，本机 localhost 地址只适合本机测试。HTTPS 或 localhost 可授权剪贴板，受限时可手动复制。
- **自定义模型**和贴图体积大，使用完整 JSON 传递，链接不会嵌入本地文件。分享 JSON 前请确认模型和贴图可公开。布光卡保持 1200 × 1600，照片按原比例适配；试闪与定格照附带拍摄参数。

## 灯具与设备兼容

常亮灯有 30、100、150、300 W 四档，依次映射 X、S、S、S，色温范围 2700–6500 K。亮度按平方曲线换算模拟输出，设备档位按最接近的 0.1 EV 折算并限制在对应模板范围，0% 关闭输出。闪光灯 GN 18、28、60、52、36 分别对应 X、S、S、S、L，最低档分别为 1/1024、1/256、1/256、1/256、1/128。闪光强度使用 `(GN / 28)^1.45` 作视觉压缩，结合变焦、附件和平方反比衰减。模拟用于比较光比，实拍需测光。

- 场景外层沿用 `square-studio-v1` 和 V1.1 灯型编号。旧场景按专业模式和闪光灯恢复。场景 JSON 含 `studio`、`squareV1` 和 `v24Compat`，构图、道具、色片和色温保存在模拟器场景中。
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
