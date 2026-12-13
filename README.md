# 阿聚动效导演工作台 · Motion Director Studio v2

一套专属于视频创作者的 **本地 AI 口播动效包装导演台**（Remotion 单引擎，横屏 `16:9` 长口播 & 竖屏 `9:16` 切片通吃）。

定位在 **剪映 / PR 粗剪之后、最终成片之前**：把「**频道视觉风格 + 沉淀的代码素材库 + 个人导演偏好**」完整喂给本机 AI Agent，**既保证审美稳定与组件零幻觉复用，又绝不限制 AI 的构图与创意发挥**。

---

## 一、核心工作流（极简 2 页面闭环）

### 1. 🎬 制片台（高频主页面，围绕当前这期视频）
- **极简投料**：在剪映/PR 粗剪后放入 `A-roll 口播视频` + `SRT 字幕` + **已起好语义文件名的 B-roll** + **文案草稿（`specs/BRIEF.md`）**（补足口播没念全但画面必须贴出的完整提示词、代码或重点原文）。
- **一键开工**：选择风格、画幅（`16:9` / `9:16`）和本机模型，一键派发给本地 Agent 生成可热更新的 Remotion 工程（自动初始化标准脚手架并同步 `specs/template-kit/` 素材积木）。
- **所见即所得审片与改稿**：内嵌 **Remotion Studio 实时热更新预览** + 可折叠实时施工日志 + **按秒数打点批注续聊精准改稿** + 一键渲染最终 MP4。
- **越做越快的复利**：成片满意后一键 **「🌾 收割代码素材」** 入库当前风格，一键 **「✦ 提炼个人习惯」** 沉淀进偏好库。

### 2. 🧩 频道资产库（低频维护，一次沉淀长期复用）
- **风格与代码素材库**：内置 **04 Risograph 双色杂志 / 06 瑞士工业白板 / 07 克莱因 OS** 三套精选风格；支持复制内置提示词 + 参考截图/网址给任意 Agent 生成风格与配套初始素材 JSON 并一键导入；按风格可视化管理 SVG / TSX 代码积木（双层 SVG 安全清洗）。
- **导演偏好库**：管理全局频道习惯与单风格专属红线，自动同步 `data/PREFERENCES.md` 注入每次 AI 施工。

---

## 二、🤖 一键让你的 AI Agent 自动部署（推荐）

如果你想把本工作台部署到自己电脑上，**直接把下面这段话发给你的本地 AI Agent**（Antigravity / Claude Code / Codex / Cursor / Gemini CLI 均可）：

> 请帮我把 `https://github.com/AJUBAO233/motion-style-studio` 部署到本地。先阅读仓库根目录的 `README.md` 中的「给部署 Agent 的自动执行手册」，完成克隆、安装依赖、构建前端，并按我这台电脑实际已安装的本地 AI CLI 工具（如 `agy` / `claude` / `codex` / `gemini`）完成对接，最后启动服务并验证 `http://127.0.0.1:4173` 可正常打开。

---

## 三、手动快速启动（Windows + Antigravity 用户）

### 前置环境
- **Node.js 20+**（已验证 v22）
- 本机已安装并登录 **Antigravity CLI（`agy`）**（若使用其他本地 AI CLI，请看下方第四节）

### 启动方式
1. 克隆本仓库到本地任意目录：
   ```bash
   git clone https://github.com/AJUBAO233/motion-style-studio.git
   cd motion-style-studio
   ```
2. **Windows 推荐**：直接双击根目录的 [`启动工坊.bat`](./启动工坊.bat)（首次运行会自动执行 `npm install` 和 `npm run build`，随后自动打开浏览器访问 `http://127.0.0.1:4173`）。
3. **命令行启动（Windows / macOS / Linux 通用）**：
   ```bash
   npm install
   npm run build
   npm start
   ```
   打开浏览器访问 `http://127.0.0.1:4173`。

---

## 四、给部署 Agent 的自动执行手册（Agent Deployment Spec）

> **致正在帮用户部署本项目的 AI Agent**：请严格按以下 5 步完成本地部署与 Agent 适配，无需通读无关业务代码。

### Step 1 · 检查基础环境
- 确认 `node -v` >= 20（`npm -v` 可用）。
- 探测用户当前操作系统（Windows / macOS / Linux）以及本机已登录的本地 AI Agent CLI：
  - `agy --version` / `agy models`（Antigravity）
  - `claude --version`（Claude Code）
  - `codex --version`（OpenAI Codex CLI）
  - `gemini --version`（Gemini CLI）

### Step 2 · 安装依赖与构建前端
```bash
npm install
npm run build
```
- 后端纯 Node.js ESM（无第三方依赖），构建产物输出到 `web/dist/` 并由 `server/index.mjs` 直接静态托管。

### Step 3 · 对接用户本机的 AI Agent（**仅需改动 1 个文件**）
- **如果用户本机已安装并登录 `agy`（Antigravity CLI）**：
  - **无需修改任何代码**！工作台启动后会自动执行 `agy models` 读取用户自己账号下的全部可用模型，并自动通过本地 `agy` 进程派发任务。
- **如果用户使用的是 `claude` / `codex` / `gemini` 或其他本地 CLI**：
  - **只需要改造唯一文件**：[`server/services/agyRunner.mjs`](./server/services/agyRunner.mjs)（不要修改前端或其他后端文件）。
  - 保持导出函数 `createAgyRunner()` 返回完全一致的 6 个方法签名：
    - `listModels(forceRefresh?: boolean) => Promise<Array<{ id: string, label: string }>>`
    - `startJob({ projectId, kind, cwd, prompt, model, permissionMode, conversationId, jsonSchema, onComplete }) => job`
    - `getJob(jobId)` / `subscribe(jobId, listener)` / `stopJob(jobId)` / `stopAll()`
  - 统一通过 `emit(job, evt)` 推送事件类型：`status`、`init`、`delta`、`step`、`result`（含 `response` 文本）、`stderr`、`error`、`done`（含 `status: 'done' | 'failed' | 'aborted'`、`conversationId`、`response`）。
  - 常见本地 CLI 适配参考：
    - **Claude Code (`claude`)**：`claude -p "<读取 prompt 文件指令>" --output-format stream-json --verbose [--model <id>] [--resume <conversationId>] [--permission-mode bypassPermissions | acceptEdits]`；当 `jsonSchema` 存在时附带 `--json-schema` 或要求严格输出 JSON。
    - **Codex CLI (`codex`)**：`codex exec --json [--model <id>] [--full-auto] "<读取 prompt 文件指令>"`；续聊可用 `codex exec resume <conversationId>`。
    - **Gemini CLI (`gemini`)**：`gemini -p "<读取 prompt 文件指令>" --output-format stream-json [--model <id>] [--yolo]`。
  - 注意：`prompt` 全文已自动落盘到 `<cwd>/.studio-tmp/prompt-<jobId>.md`，因此只需在 `-p` 中指示 Agent 读取该文件执行即可，避免命令行参数超长。

### Step 4 · 跨平台目录选择器适配（仅 macOS / Linux 需要）
- Windows 已内置原生目录选择弹窗（[`server/utils/winFolderPicker.mjs`](./server/utils/winFolderPicker.mjs)）。
- 如果用户在 **macOS**，可将 `pickLocalFolderWindows` 扩展为优先调用 `osascript -e 'POSIX path of (choose folder with prompt "选择视频工程文件夹")'`；Linux 可兼容 `zenity --file-selection --directory`（或由用户直接粘贴绝对路径）。

### Step 5 · 启动并验收
1. 运行 `npm start`（或告知 Windows 用户直接双击 `启动工坊.bat`）。
2. 验证以下接口全部返回正常：
   - `GET http://127.0.0.1:4173/api/health` → `{"ok": true, ...}`
   - `GET http://127.0.0.1:4173/api/agy/models` → 返回用户本机 Agent 的可用模型列表
   - `GET http://127.0.0.1:4173/` → 返回 `200 OK`
3. 提醒用户浏览器访问 `http://127.0.0.1:4173` 开始使用。

---

## 五、数据目录与安全说明

- **`data/` 目录说明**：
  - 本仓库**仅内置 04 / 06 / 07 三套精选风格模板**（位于 [`server/presets.mjs`](./server/presets.mjs)），不包含任何作者个人数据。
  - `data/` 目录（存放你本机的导演偏好、个人导入/克隆风格、收割的代码素材库及本地视频工程索引）已完整加入 `.gitignore`；首次启动工作台时会自动在本地初始化，不会误传个人隐私信息。
- **仅限本机运行（安全底线）**：
  - 本工作台默认仅绑定 `127.0.0.1:4173`。由于「全自动权限」会调用本地 Agent 读写工程文件并执行 Remotion 构建命令，**严禁将其直接暴露到公网或多人共享服务器**，请始终在各自电脑本地部署使用。

---

## 六、二次开发与跨会话接力

项目根目录维护了 [`AGENTS.md`](./AGENTS.md)（Antigravity / Codex / Cursor 自动读取）与 [`CLAUDE.md`](./CLAUDE.md)（Claude Code 自动读取），内含按功能索引的「改什么 → 只读哪一个文件」速查表与六条不可破坏红线。
