# CLAUDE.md

本项目的主控架构说明、文件速改索引与不可破坏红线统一维护在 [`AGENTS.md`](./AGENTS.md)。

在修改任何代码或执行部署任务前，请先阅读：
1. [`AGENTS.md`](./AGENTS.md) — v2 架构速改地图（改什么只读哪一个文件）与六条红线
2. [`README.md`](./README.md) — v2 工作流概览与 Agent 自动部署/多 CLI 适配手册

完成前端修改后请运行 `npm run typecheck` 和 `npm run build` 更新 `web/dist/`，并同步更新 `AGENTS.md`。
