# 阿聚动效导演工作台 · Motion Director Studio

一套**零构建步骤、零第三方 npm 依赖**的本地口播动效包装导演工作台：把「视觉风格定制 → 多轨分镜与 B-roll 对位 → 直连本机 Antigravity (`agy`) 订阅施工与热更新审片 → 个人习惯 & 模板代码素材沉淀」串成完整闭环。

## 核心工作流（4 阶段闭环）

1. **① 风格工坊（Style Studio + 模板代码素材库）**
   - 实时预览与 0 Token 微调多套护眼视觉皮肤（`StylePack v1`），支持导入/导出双引擎指令包。
   - 每个风格模板拥有独立的 **「🧩 零幻觉代码素材库」**（`data/style-kits/<stylePackId>/`），可视化管理 SVG 表情贴纸、图标箭头、TSX/HTML 动效组件，支持手动粘贴和一键收割。
2. **② 分镜与时间轴（Timeline & B-roll Studio）**
   - 自选本机任意目录新建工程，或直接挂载已有本地视频目录（零复制大文件，HTTP 206 流式播放）。
   - 4 轨类剪映时间轴（动效分镜 / B-roll 素材与虚线占位槽 / SRT 字幕 / A-roll 口播底轨），拖拽定位、边缘调时长、实时粗合成预览。
   - **策划文档资料袋**：支持拖入 `.docx` / `.xlsx` / `.pdf` / `.md` / `.txt` / `.csv` 策划案与粗分镜表，零依赖解析正文与表格并按勾选喂给 AI。
3. **③ 施工与审片台（Director Build & Review）**
   - 直连本机 `agy.exe` 订阅（无需额外 API Key），支持 **Remotion（主力）** 与 **HyperFrames** 双引擎。
   - 创意松绑：锁定 StylePack 视觉灵魂、B-roll 时间点与个人偏好，构图与动效放开自由发挥；开工自动同步当前模板代码素材至工程 `specs/template-kit/`。
   - 内嵌实时热更新预览、帧级审片打点 + `--resume` 续聊精准改稿、一键渲染最终 MP4、一键收割本片亮点代码素材。
4. **④ 导演偏好库（Preferences Library）**
   - 从每次审片修改批注中智能提炼长期审美与节奏习惯，经创作者勾选确认后持久化至 `data/preferences.json` & `data/PREFERENCES.md`，自动注入后续每一次出分镜与开工。

## 快速启动

- **完整工作台（Windows 推荐）**：直接双击 [`启动工坊.bat`](./启动工坊.bat)，或终端运行：
  ```bash
  node server/index.mjs
  ```
  随后浏览器访问 `http://127.0.0.1:4173`。
- **离线纯静态风格预览**：直接双击 [`index.html`](./index.html) 即可离线使用阶段 ① 风格工坊。

## 环境要求

- Node.js 18+（已验证 v22，仅使用 Node 内置模块，无需 `npm install`）
- 本机已登录 Antigravity CLI（`agy`）用于阶段 ③ AI 出分镜、施工、改稿、偏好提炼与素材收割

## 跨对话框 / 跨 Agent 接力说明

项目根目录下维护了 [`AGENTS.md`](./AGENTS.md)（Antigravity / Codex / Cursor 自动读取）与 [`CLAUDE.md`](./CLAUDE.md)（Claude Code 自动读取）。切换新对话框或更换其他编程 Agent 时，只需提示：

> 「先读 `AGENTS.md`，了解当前架构和进度，然后帮我继续做 XXX。」
