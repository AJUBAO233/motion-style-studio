# AGENTS.md — 阿聚动效导演工作台（Motion Director Studio v2）速改与跨会话接力指南

> **给所有 AI Agent 的第一读物**：本项目已完成 **v2 精简重构**——定位为剪映/PR 粗剪之后的 **Remotion 单引擎 AI 口播动效包装导演台**（横屏 `16:9` 长口播 & 竖屏 `9:16` 切片通吃）。核心创作哲学：**充分告知 AI 频道风格、沉淀的代码素材库与个人偏好，但绝不限制 AI 的构图与创意发挥**。
>
> （旧版纯静态 / 4 轨时间轴 / 双引擎代码已保留在 Git 标签 `v1-legacy-backup`。）

## 1. 运行与开发方式

- **日常使用（推荐）**：双击 [启动工坊.bat](启动工坊.bat) 或运行 `npm start`（即 `node server/index.mjs`），打开 `http://127.0.0.1:4173`（后端直接托管 `web/dist/`）。
- **前端开发调试**：同时运行 `npm run dev:server` 与 `npm run dev:web`（Vite 5173 代理 `/api` 到 4173）。
- **改完前端必须构建**：运行 `npm run typecheck` 和 `npm run build` 更新 `web/dist/`。

## 2. 改什么 → 只读哪一个文件（省 Token 精准索引）

### 共享类型（前后端唯一契约）
- `shared/types.ts`：`StylePack` / `KitAsset` / `ProjectDetail` / `ReviewPin` / `PreferenceItem` / `AgentEvent` 等所有数据结构。

### 前端（`web/src/`，Vite + React 19 + TypeScript + Tailwind v4 + Zustand）
| 修改目标 | 唯一需要打开的文件 | 说明 |
| :--- | :--- | :--- |
| 改前端 API / SSE 通信 | `web/src/api/client.ts` | 强类型 REST + EventSource 封装 |
| 改全局状态与任务流 | `web/src/store/useWorkbench.ts` | Zustand 单一状态源 |
| 改前端 SVG 安全清洗 | `web/src/utils/svgSanitizer.ts` | `DOMParser` 白名单清洗 + 格式化工具 |
| 改「参考图/网址 → 风格 JSON」可复制提示词 | `web/src/utils/styleImportPrompt.ts` | 风格生成提示词模板 + 容错 JSON 提取器 |
| 改顶栏 / 两页导航 / 主题切换 | `web/src/components/TopBar.tsx` | 制片台 & 频道资产库切换、工程下拉、亮/暗主题 |
| 改新建/挂载外部工程弹窗 | `web/src/components/ProjectModals.tsx` | 调用 Windows 原生选目录弹窗 |
| 改投料区（风格/画幅/A-roll/SRT/B-roll/文案草稿/开工） | `web/src/components/studio/IntakePanel.tsx` | 自动保存 `specs/BRIEF.md`、命名 B-roll 拖入、开工派发 |
| 改 Remotion 热更新预览与 MP4 成片 | `web/src/components/studio/PreviewStage.tsx` | 启动/停止预览、渲染 MP4、成片播放/删除 |
| 改可折叠 Agent 实时施工日志 | `web/src/components/studio/AgentConsole.tsx` | SSE 增量拼接渲染 + 任务中止 |
| 改审片打点、续聊改稿与复利入口 | `web/src/components/studio/ReviewPanel.tsx` | 批注增删勾选、`--resume` 续聊、收割素材/提炼习惯 |
| 改风格视觉规范卡与轻量样例 | `web/src/components/library/StyleLibrary.tsx` | 04/06/07 内置 + 自定义风格导入/克隆 |
| 改代码素材架与代码编辑弹窗 | `web/src/components/library/KitShelf.tsx` | 按风格管理 SVG/TSX 积木、安全缩略图预览 |
| 改 AI 收割/提炼确认弹窗 | `web/src/components/library/HarvestModal.tsx` | 勾选入库素材或导演偏好 |
| 改导演偏好库 | `web/src/components/library/PrefsLibrary.tsx` | 全局/单风格开关、增删（同步 `PREFERENCES.md`） |
| 改主题 CSS 变量与通用控件类 | `web/src/index.css` | `:root` 亮色 / `[data-theme="dark"]` 暗色 |

### 后端（`server/`，纯 Node.js ESM，零后端第三方依赖）
| 修改目标 | 唯一需要打开的文件 | 说明 |
| :--- | :--- | :--- |
| 改 HTTP 入口与静态托管 | `server/index.mjs` | 125 行薄入口：托管 `web/dist/` + 挂载 5 个路由 |
| 改内置精选风格（仅 04/06/07） | `server/presets.mjs` | `preset-riso-zine`、`preset-swiss-braun`、`preset-klein-os-128bpm` |
| 改工程扫描 / 投料 / BRIEF / Pins | `server/services/projectStore.mjs` | 扫描 `assets/aroll`、`subtitles`、`broll`、`BRIEF.md`、`out/` |
| 改风格持久化与代码素材库 | `server/services/styleStore.mjs` | `data/styles.json` + `data/style-kits/` + 服务端 SVG 清洗 + `syncKitToProject` |
| 改偏好库与 `PREFERENCES.md` 同步 | `server/services/prefStore.mjs` | `data/preferences.json` ↔ `data/PREFERENCES.md` |
| 改本机 `agy.exe` 无头调度 | `server/services/agyRunner.mjs` | 模型枚举、`stream-json`、`--resume`、权限参数 |
| 改发给 AI 的 5 类结构化 Prompt | `server/services/promptBuilder.mjs` | `plan` / `build` / `revise` / `distill` / `harvest`（Remotion 单引擎） |
| 改 Remotion 预览、渲染与脚手架 | `server/services/remotionManager.mjs` | 自动初始化 `server/templates/remotion-starter/`、启停预览、渲染 MP4 |
| 改 REST/SSE 路由分发 | `server/routes/{projects,styles,preferences,agent,preview}.mjs` | 5 个薄领域路由模块 |

### 本地持久化资产（`data/`，已整目录 `.gitignore`，首次启动自动初始化，不上传个人数据）
- `data/preferences.json` & `data/PREFERENCES.md`：创作者本机沉淀的导演习惯。
- `data/style-kits/<stylePackId>/`：按风格打包的本机代码素材库（`kit.json` + `files/*.svg|tsx`）。
- `data/styles.json`：用户克隆或导入的本机自定义风格。
- `data/workspace-index.json`：本机工程路径索引。

## 3. 不可破坏的六条红线

1. **创作自由优先**：永远不要给 AI 套回刚性 `Mode A/B/C` 或死板坐标框框；把风格灵魂、`specs/template-kit/` 代码素材库、`specs/BRIEF.md` 文案草稿和已命名 B-roll 清楚喂给 AI，优先复用积木但放开构图与新组件创意。
2. **双层 SVG 安全清洗**：`web/src/utils/svgSanitizer.ts` 与 `server/services/styleStore.mjs` 必须持续拦截 `<script>` / `on*=` / `<foreignObject>` / `<iframe>` / `javascript:` / 外部 URL。
3. **内置预设保护 & `filterUnits="userSpaceOnUse"`**：04 / 06 / 07 内置模板不可删除（仅克隆）；近水平 SVG 荧光笔/手绘滤镜必须带 `filterUnits="userSpaceOnUse"`。
4. **新建工程必须走外部目录**：必须由用户指定 `parentDir`，严禁静默写进本仓库 `projects/`。
5. **Windows 无头 `agy` 禁用 `--mode auto`**：只允许按用户选择传 `--dangerously-skip-permissions`（全自动）或 `--mode accept-edits`（仅改文件）。
6. **保持一键双击启动**：`启动工坊.bat` 必须能直接拉起 `node server/index.mjs` 并打开 `http://127.0.0.1:4173`，修改前端后记得 `npm run build`。

## 4. 变更记录

- **v2.0.0（2026-12-13）**：完成大瘦身与模块化重构——移除 4 轨时间轴、纯静态双轨提示词模式、HyperFrames 双引擎、1600 行假演播室及手工 Office 解析器；收敛为 **制片台 + 频道资产库** 两页式界面、**Remotion 单引擎**、**`BRIEF.md` 文案草稿 + 已命名 B-roll 投料区**、内置仅保留 **04 / 06 / 07** 三套风格；前端升级为 Vite + React + TypeScript + Tailwind + Zustand，后端按领域拆分为 `routes/` + `services/` + `utils/`，既有 `data/` 资产 100% 无损继承。
