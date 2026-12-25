# Square Studio V2.1 — AI Agent 操控接口、Codex Skill 与 AI 语义色块三件套

> 目标：不做沉重功能堆砌，专注把现有 Square Studio V2.0 升级为 **「AI 可直接操控的 3D 影棚 + AI 修图三件套导出 + Square App / ESP32 同步闭环」**，兼容 **Codex CLI 实时指令驱动** 与 **Codex SkyDriver / Computer Use 视觉操控**。

---

## 1. 网页端 AI 操控接口（`window.squareStudio` + 本地实时桥接）

### 1.1 全局声明式 API（`window.squareStudio`）
在前端入口挂载 `window.squareStudio`，供自动化脚本、浏览器插件与本地实时桥接统一调用，所有场景变更默认带平滑运镜动画（也支持 `instant: true` 瞬间到位）：
- `getState()`：返回当前完整状态摘要（模式、主体、朝向、画幅、九宫格、构图位、道具、相机、全部灯具的方位/仰角/距离/功率/附件/色片/色温、当前 SquareV1 URI 与 `remote.py` 导入命令）。
- `applyPreset(presetId: string)`：按 ID 或中文名称模糊匹配套用任意预设（如 `"伦勃朗光"`、`"主光 + 橙片轮廓"`、`"九宫格三分"`）。
- `command(payload: AgentCommand)`：声明式局部更新任意维度（未传字段保持不变！）：
  ```ts
  interface AgentCommand {
    uiMode?: 'novice' | 'pro'
    lightType?: 'led' | 'strobe'
    subjectSize?: 'small' | 'medium' | 'large'
    subjectYaw?: number          // -90 ~ +90
    backdrop?: 'white' | 'gray' | 'black'
    aspect?: '3:4' | '9:16' | '16:9' | '1:1'
    guide?: 'none' | 'thirds' | 'diagonal' | 'center'
    composition?: 'left' | 'center' | 'right'
    cameraMain?: boolean         // true=相机取景放大到主屏, false=3D影棚主屏
    pose?: 'level' | 'high' | 'low' | 'top'
    focalLength?: number
    props?: { arch?: boolean; frame?: boolean; plinth?: boolean }
    lights?: Array<{
      group: 'A' | 'B' | 'C' | 'D'
      active?: boolean
      on?: boolean
      azimuth?: number           // -180 ~ +180 (围绕主体水平角)
      elevation?: number         // -20 ~ +85 (仰角)
      distanceScale?: number     // 相对基准灯距倍率，默认 1.0
      modifier?: 'bare' | 'softbox' | 'grid'
      gel?: string               // 色片名或 HEX
      kelvin?: number            // 常亮灯色温 2700~6500
      brightness?: number        // 常亮灯亮度 0~100
      evSteps?: number           // 闪光灯档位 0~100 (0=1/1, 40=1/16, 50=1/32)
      aimBackdrop?: boolean      // true=朝向后方无影墙
    }>
    modal?: 'transfer' | 'ai-ref' | 'compare' | null
    replayIntro?: boolean
    snapCompare?: boolean        // 触发一次试闪/定格快照
  }
  ```
- `getShareUrl()` / `getSquareV1Uri()` / `getRemoteImportJson()`：直接返回可分享链接、SquareV1 二维码 URI、V24 兼容 JSON。
- `captureAiKit()`：异步返回 `{ lightingDataUrl, depthDataUrl, maskDataUrl, promptZh, promptEn }`。

### 1.2 本地实时指令桥接（零外部依赖，静态部署安全降级）
- 在 `vite.config.ts` 中为 `dev` 和 `preview` 服务器注册一个极简本地同源插件路由 `/__agent`（以及提供一个独立的轻量脚本 `scripts/studio-bridge.mjs` 可选备用）：
  - `POST /__agent/cmd`：接收 CLI / Codex 发来的 JSON 指令（存入内存队列，分配递增 `seq`），立即返回 `{ ok: true, seq }`；
  - `GET /__agent/poll?since=<seq>`：前端浏览器仅在 `localhost / 127.0.0.1` 环境下每秒轮询（或 `GET /__agent/events` 使用原生 **SSE `text/event-stream`** 毫秒级实时推送！**优先用 SSE 零延迟推送**），收到指令立刻调用 `window.squareStudio.command(...)` 并把最新状态回传给 `POST /__agent/state`；
  - `GET /__agent/state`：CLI / Codex 读取浏览器里当前影棚的实时状态、SquareV1 二维码 URI 与分享链接！
  - **纯静态部署安全**：当页面部署到 GitHub Pages / Cloudflare Pages（非本地环境）时，自动跳过 `/__agent` 连接，零控制台报错！

### 1.3 SkyDriver / Computer Use 视觉操控友好化
- 为顶部模式切换、主体切换、预设胶囊、构图按钮、主副屏互换、场景道具、导出菜单、传到设备二维码按钮等全部关键交互元素补齐语义化 `data-agent-id` 和清晰中文 `aria-label`，确保 Codex SkyDriver 看图点击时 100% 精准。

---

## 2. 开箱即用的 Codex Skill + CLI 工具（让 AI 一句话指挥影棚）
1. **`scripts/studio-cli.mjs`**（纯 Node.js 零外部依赖 CLI）：
   - `node scripts/studio-cli.mjs state`：查看当前浏览器影棚状态与 SquareV1 URI；
   - `node scripts/studio-cli.mjs preset "伦勃朗光"`：让浏览器 3D 影棚丝滑切换到指定预设；
   - `node scripts/studio-cli.mjs apply '<json>'`：把完整或局部 `AgentCommand` JSON 实时推给浏览器，3D 影棚立刻动画摆灯、切构图、开道具、弹二维码；
   - `node scripts/studio-cli.mjs export-v24 setup.squarev24.json`：把当前浏览器影棚的布光参数直接落盘为兼容 `Godox-Square-Remote` `tools/remote.py import` 的 V24 JSON 文件，并打印导入命令！
2. **`skills/square-studio/SKILL.md`**：
   - 标准 Agent Skill 说明文档（中英清晰），教 Codex / Claude / 任何 AI Agent 如何把用户的自然语言拍摄需求（例如 *“我想拍暗调情绪人像，手里只有一盏柔光灯和一盏小灯，左三分构图，搞定后同步到手机 App”*）翻译成 `studio-cli.mjs apply` 指令实时驱动 3D 影棚、展示效果、打开手机扫码弹窗或输出 AI 垫图三件套与 `remote.py` 命令！

---

## 3. 「AI 垫图参考」升级为三件套（新增「语义色块分割图 Mask Map」）
在现有「AI 垫图参考」弹窗中，升级为 **三图并排预览 + 一键分别下载 / 三联对比图下载**：
1. **纯净光影图（`lighting.png`）**：已打好完整 3D 光影与冷暖氛围的纯净成片；
2. **真 3D 线性深度图（`depth.png`）**：256 级平滑灰度深度图（近白远黑）；
3. **新增 · 语义色块分割图（`mask.png`）**：
   - 使用 Three.js 原生临时替换为无光照 `MeshBasicMaterial` 纯色渲染（零抗锯齿色溢、边缘干净锐利！）：
     * **主体（胸像 / 静物 / 全身）**：珊瑚红 `#FF4D4F`
     * **主展台 / 底座**：明黄 `#FAAD14`
     * **前景遮挡道具**：青绿 `#13C2C2`
     * **后景拱门 / 阶梯道具**：宝蓝 `#2F54EB`
     * **无影墙与地面背景**：纯黑 `#000000`
   - 弹窗内清晰标注色块图例（红=主体、青=前景、蓝=后景、黑=背景），并自动更新中英双语 AI 修图/替换提示词模板（明确指导 AI 依据色块替换人物与背景环境，同时严格保留光影图中的主光方向、阴影与色温氛围！）。

---

## 4. 验收要求
1. 更新 `tests/studio.test.mjs` 覆盖 `AgentCommand` 解析与灯位极坐标转换、色块图颜色映射、CLI 命令打包与 `SquareV1` 兼容测试，全部通过；
2. 跑通 `npm run build`（`dist/` 与 `Square-Studio-V2-static.zip` 同步更新，保证纯静态打开无报错）；
3. 实际测试通过 `scripts/studio-cli.mjs apply` 向运行中的预览服务发送指令，验证浏览器实时响应动画摆灯，并导出实测的 `examples/ai-mask.png` 语义色块图验证红/黄/青/蓝/黑分区清晰准确！
