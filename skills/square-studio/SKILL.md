---
name: square-studio
description: 用 Square Studio 的本地 CLI 和浏览器预演人像布光与构图，生成 AI 垫图三件套、手机扫码预设或 V24 配置。Use for live Square Studio lighting, camera framing, mask and depth exports, Square App QR codes and remote.py handoff.
---

# Square Studio · 影棚助手

## 连接 / Connect

从 Square Studio 仓库根目录运行命令，确认存在 `scripts/studio-cli.mjs`。先运行 `node scripts/studio-cli.mjs state`。没有在线页面时，若缺少依赖先 `npm ci`，再 `npm run dev`，用支持 WebGL 2 的浏览器打开终端打印的本地地址并保持页面可见。也可用已构建的 `npm run preview`。多个标签页会同时接收指令，尽量只保留目标页面。

Run from the repository root. The CLI checks localhost ports 5173 and 4173 in order. For a different port, set `SQUARE_STUDIO_URL=http://127.0.0.1:5174` in the CLI environment. On a static site use the browser API or controls directly.

## 拍摄意图 / Translate the brief

1. 先读 `state`。先确定主体、可用灯数和类型，再定主光方向、明暗反差、背景、取景和交付方式。用户只想改一个参数时，只发那个字段。要重建整套布光时才使用 `preset`。可从 `src/state.ts` 查预设原名和 ID。
2. The built-in portrait is `medium`. Omit `subjectSize` for new commands. Use `led` with brightness and kelvin, or `strobe` with evSteps. Explicitly activate **and** switch on new groups. Disable unused groups for a fixed lamp count. Azimuth 0 faces the subject from the camera side, negative goes left and ±180 is behind at the default camera position.
3. 暗调先用黑墙、侧前主光和较弱的侧逆光。柔和商业照可用左右柔光箱，主辅相差 1–2 档。三分构图可从「45° 侧脸 · 短光轮廓」开始。先在影棚主屏展示灯位，再切 `cameraMain:true` 看构图、遮挡和高光。检查实际画面，不把模拟值当作实拍测光结论。

### 示例 / Example

“暗调情绪人像，只有一盏柔光灯和一盏小灯，左三分，最后同步手机。” 以下按两盏常亮灯演示。A 左前柔光塑形，B 右后暖光勾边。若用户说的是闪光灯，改用 strobe 和对应档位。

```sh
node scripts/studio-cli.mjs apply '{"preset":"主光 + 橙片轮廓","subjectSize":"medium","lightType":"led","subjectYaw":-20,"backdrop":"black","guide":"thirds","composition":"left","aspect":"3:4","pose":"level","focalLength":70,"cameraMain":false,"lights":[{"group":"A","active":true,"on":true,"modifier":"softbox","azimuth":-52,"elevation":36,"brightness":26,"kelvin":5000},{"group":"B","active":true,"on":true,"modifier":"bare","azimuth":135,"elevation":22,"brightness":18,"gel":"halfCTO"},{"group":"C","active":false},{"group":"D","active":false}],"modal":null}'
node scripts/studio-cli.mjs apply '{"cameraMain":true}'
node scripts/studio-cli.mjs state
node scripts/studio-cli.mjs apply '{"modal":"transfer"}'
```

Read back `lights[].lit`, angles, framing and `squareV1Uri`. Wait until `animating` is false for screenshots. A displayed QR code means ready to scan. Only report import success after device confirmation. 系统只导出设备支持的灯组和功率等参数，色片、色温、位置、构图留在场景中。若有自定义模型，先说明它会继续保留，完整场景需用 JSON 传递。

## 交付 / Deliver

- 试拍对比用 `{"snapCompare":true}`，局部调灯后再拍一次。用 `{"modal":null}` 关闭弹窗。Use `instant:true` for immediate placement. See `src/agent.ts` for all accepted fields.
- AI 修图用 `node scripts/studio-cli.mjs apply '{"modal":"ai-ref"}'`。点击 `download-lighting`、`download-depth`、`download-mask` 或 `triptych` 对应的 `data-agent-id`，取回下载文件。复制中英文提示词，填入新主体和背景。红色换主体，黑色换环境，保留黄底座、青前景、蓝后景，严格匹配光影和深度。
- For browser scripting, await `window.squareStudio.captureAiKit()`. Decode the Base64 part after the comma in `lightingDataUrl`, `depthDataUrl` and `maskDataUrl` to PNG files. Return `promptZh` or `promptEn` with the files. For visual control use `[data-agent-id="json"]` then `[data-agent-id="ai"]` or `[data-agent-id="transfer"]`.
- V24 用 `node scripts/studio-cli.mjs export-v24 setup.squarev24.json`。交付文件及打印的 `python tools/remote.py import setup.squarev24.json --apply` 命令，在 Godox-Square-Remote 工程中使用正确的文件路径。Import replaces device settings and all four slots. Back up first. Export alone does not authorize writing a device or firing a flash.
