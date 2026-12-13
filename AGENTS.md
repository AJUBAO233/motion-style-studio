# AGENTS.md — 阿聚动效导演工作台（Motion Director Studio）速改与跨会话接力指南

> **给所有 AI Agent（Antigravity / Claude Code / Codex / Cursor）的第一读物**：本项目已从纯静态风格工坊升级为 **4 阶段本地闭环口播动效导演工作台**，但依然坚持 **前端零构建步骤 + 后端纯 Node.js 内置模块（零第三方 npm 依赖）**。

## 1. 运行方式

- **完整工作台模式（推荐）**：双击 [启动工坊.bat](启动工坊.bat) 或运行 `node server/index.mjs`，打开 `http://127.0.0.1:4173`（解锁多轨时间轴、B-roll 对位、直连本机 `agy.exe` 订阅施工、实时热更新预览、模板代码素材库与偏好沉淀）。
- **纯静态兜底模式**：直接双击 `index.html`（`file://`），仅阶段 ①「风格工坊」离线可用，不发任何失败的本地请求。

## 2. 改什么 → 只读哪一个文件（省 Token 索引）

### 前端（`src/`，传统 `<script src>` 全局挂载，改完按 F5 即生效）
| 修改目标 | 唯一需要打开的文件 | 说明 |
| :--- | :--- | :--- |
| 改/加内置预设方案 | `src/presets.js` | `window.MSS_PRESETS` 数组（受保护内置预设，含克莱因 OS 等） |
| 改 AI 造方案提示词 / 双引擎导出指令 | `src/prompts.js` | `window.MSS_PROMPTS`（入口复刻/二创 + 出口 Remotion/HyperFrames） |
| 改阶段 ① 演播室动效预览场景 / 视觉规范卡 | `src/scenes.js` | `window.MSS_SCENES`（SVG 舞台渲染、16:9 & 9:16 适配、规范卡） |
| 改 StylePack 字段校验 / SVG 安全清洗 | `src/schema.js` | `window.MSS_SCHEMA`（JSON 提取、默认值补全、DOMParser 白名单清洗） |
| 改阶段 ① 风格工坊交互逻辑 | `src/app.js` | 本地预设管理、轻微调抽屉、`window.MSS_STUDIO_BRIDGE`、`mss:stylepack-changed` |
| 改阶段 ① 模板代码素材架 & 收割确认弹窗 | `src/kit.js` | `window.MSS_KIT`（按 StylePack 管理 SVG/TSX/HTML 积木、双层清洗、一键收割） |
| 改前端 REST/SSE 通信与共享工作台状态 | `src/api.js` | `window.MSS_API` & `window.MSS_WORKBENCH`（`file://` 自动降级） |
| 改阶段 ② 工程管理 / 素材池 / 文档袋 / 4 轨时间轴 | `src/timeline.js` | `window.MSS_TIMELINE`（新建/挂载选目录、拖入文档、B-roll 拖拽缩放、粗合成预览） |
| 改阶段 ③ 施工台 / 实时预览 / 审片打点改稿 | `src/director.js` | `window.MSS_DIRECTOR`（`agy` SSE 日志、权限开关、打点续聊、成片渲染与删除） |
| 改阶段 ④ 导演偏好库 & 智能提炼确认弹窗 | `src/preferences.js` | `window.MSS_PREFERENCES`（全局 / 单模板偏好启停与增删） |
| 改风格工坊外壳样式 / 亮暗主题变量 | `src/studio.css` | CSS 变量定义（`:root` 亮色默认，`[data-ui-theme="dark"]` 暗色） |
| 改阶段 ②/③/④ 与素材架样式 | `src/workbench.css` | 时间轴、文档投放区、审片台、代码素材卡片与弹窗样式 |
| 改页面骨架、4 阶段视图、弹窗与脚本加载顺序 | `index.html` | 顺序：`schema → presets → prompts → scenes → app → api → timeline → director → preferences → kit` |

### 后端（`server/`，纯 Node ESM，零 npm 依赖，改完重启 `node server/index.mjs`）
| 修改目标 | 唯一需要打开的文件 | 说明 |
| :--- | :--- | :--- |
| 改 HTTP 路由、206 视频流、上传/删除、原生选目录 | `server/index.mjs` | 本地服务（默认 `127.0.0.1:4173`）、Windows PowerShell 选目录弹窗、SSE 路由 |
| 改工程扫描、SRT 解析、Storyboard 读写、偏好同步 | `server/projectStore.mjs` | 读写 `data/workspace-index.json`、`data/preferences.json`、自动同步 `data/PREFERENCES.md` |
| 改模板代码素材库存储、SVG 服务端清洗与工程同步 | `server/kitStore.mjs` | 管理 `data/style-kits/<stylePackId>/`，开工前同步至 `<project>/specs/template-kit/` |
| 改 Word / Excel / 文本策划文档零依赖解析 | `server/docReader.mjs` | 纯 Node `zlib` 解析 `.docx`（段落+表格）与 `.xlsx`（多 Sheet），支持 `.md/.txt/.csv` |
| 改发给 AI 的 5 大结构化 Prompt 与 JSON Schema | `server/promptBuilder.mjs` | `storyboard` / `build` / `revise` / `distill` / `harvest` 提示词组装 |
| 改本机 `agy.exe` 调度、流式解析、续聊与权限参数 | `server/agyRunner.mjs` | 调用 `agy`（`--dangerously-skip-permissions` / `--mode accept-edits` / `--resume`） |
| 改 Remotion Studio / HyperFrames 预览与 MP4 渲染 | `server/previewManager.mjs` | 自动选空闲端口拉起热更新预览进程、渲染输出至 `<project>/out/` |

### 持久化资产（`data/`）
- `data/preferences.json` & `data/PREFERENCES.md`：创作者长期沉淀的导演习惯（**纳入 Git 随项目同步**）。
- `data/style-kits/<stylePackId>/`：按单个风格模板独立打包的零幻觉代码素材库（`kit.json` + `files/*.svg|tsx|html`，**纳入 Git 随项目同步**）。
- `data/workspace-index.json`：本机工程路径索引（**已 `.gitignore`，不进 Git**）。

## 3. 核心数据结构速查

- **StylePack v1**（`specs/DESIGN_TOKENS.json`）：含 `id / name / tagline / moodTags / colors / typography / surface / chrome / motion / svgSlots / dna`。
- **工程分镜**（`<project>/specs/storyboard.json`）：含 `aRollPath / srtPath / fps / durationSec / subtitles[] / scenes[] / brollTrack[] / reviewPins[] / scriptNotes / disabledScriptFiles[]`。
- **模板素材同步包**（`<project>/specs/template-kit/manifest.json`）：每次出分镜/开工前自动由 `kitStore.syncKitToProject` 生成，只同步该模板下 `enabled: true` 的素材。

## 4. 不可破坏的六条红线

1. **禁止前端改用 ES Module（`<script type="module">`）或在 `file://` 下强依赖 `fetch()`**：前端必须保持传统 `<script src="src/...">` 挂到 `window.MSS_*`，保证双击 `index.html` 仍可离线预览阶段 ①。
2. **禁止移除双层 SVG 安全清洗**：`src/schema.js`（前端 `DOMParser` 白名单）与 `server/kitStore.mjs`（服务端正则清洗）均必须拦截 `<script>` / `on*=` / `<foreignObject>` / `<iframe>` / `javascript:` / 外部 URL。
3. **禁止破坏内置预设保护与 `filterUnits="userSpaceOnUse"`**：内置预设不可删除（仅克隆/另存）；SVG 荧光笔/手绘滤镜在近水平路径上必须用 `filterUnits="userSpaceOnUse"`。
4. **禁止将新工程默认塞进本工具目录**：新建工程必须由用户指定本机存放父目录（`parentDir`），严禁静默写回本仓库内 `projects/`。
5. **Windows 无头 `agy` 禁止传 `--mode auto`**：当前 Windows 版本不支持 `--mode auto` 沙箱会自动降级拒批终端命令；必须按阶段 ③ 权限选择器传 `--dangerously-skip-permissions`（全自动）或 `--mode accept-edits`（仅改文件）。
6. **禁止给 AI 套回刚性三态/坐标死框框**：创作策略已确立为「风格灵魂锁定 + 构图玩法全放飞 + 模板素材优先 `import` 复用但有必要允许自由重画」，偏好约束只从用户亲手沉淀的习惯中生长。

## 5. 当前进度与跨会话接力（每次大改动后请同步更新此区）

### 已完成（2026-12-13）
- [x] 4 阶段闭环工作台（① 风格工坊 → ② 分镜与时间轴 → ③ 施工与审片台 → ④ 导演偏好库），零第三方依赖。
- [x] 新建工程支持 Windows 原生文件夹选择器自选外部路径（挂载目录同样支持浏览选择）。
- [x] 阶段 ② 左侧素材池支持 A-roll / SRT / B-roll 独立展示与一键删除（同步清理 `storyboard.json` 引用）；阶段 ③ 已渲染成片支持删除。
- [x] 阶段 ②「脚本 / 文档」多文件拖拽资料袋：直存工程根目录，零依赖解析 `.docx`（段落+Word 表格）、`.xlsx`（多 Sheet）、`.md / .txt / .csv` 以及 `.pdf` 预览与 AI 直读路径注入，支持单文件勾选启用/预览/删除 + 快捷补充框。
- [x] Windows 无头 `agy.exe` 权限兼容修复 + 阶段 ③ 可视化权限模式开关。
- [x] 创意松绑：移除刚性 `Mode A/B/C` 与角落坐标死约束，保留用户提炼习惯、停用旧系统预置束缚。
- [x] 按风格模板独立打包的「零幻觉代码素材库」：阶段 ① 可视化陈列架 + 手动粘贴/编辑预览 + 阶段 ③ 一键 `harvest` 从工程代码收割候选确认入库 + 开工自动同步 `specs/template-kit/`（已为克莱因 OS 收割首批 6 件真实素材）。

### 待办 / 可选演进方向（按需推进）
- [ ] **无口播章节 / 核心原理插片（Ripple Insert 自动撑开顺延）**：在不回剪映切黑场的前提下，在两句字幕间插入 1.5–3s 无口播章节卡或原理动效，时间轴预览与 Remotion/HyperFrames 渲染自动切分 A-roll 并顺延后续口播与字幕。
- [ ] **审片时定点收藏单秒素材**：在阶段 ③ 打点批注旁加「⭐ 收藏这一秒元素」快捷入口。
- [ ] **窄屏响应式微调**：目前主容器按 `1440px` 居中布局，1366px 笔记本屏幕下可进一步优化横向自适应与模型下拉框单行高度。
