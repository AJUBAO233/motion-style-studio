/**
 * server/index.mjs — 阿聚动效导演工作台 v2 轻量本地服务入口
 * 职责：组装 5 个领域服务与路由 + 托管前端构建产物 web/dist + 提供 206 视频流与 Windows 原生选目录。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { sendJson, readJsonBody, serveFileWithRange } from './utils/http.mjs';
import { pickLocalFolderWindows } from './utils/winFolderPicker.mjs';
import { createStyleStore } from './services/styleStore.mjs';
import { createPrefStore } from './services/prefStore.mjs';
import { createProjectStore } from './services/projectStore.mjs';
import { createAgyRunner } from './services/agyRunner.mjs';
import { createRemotionManager } from './services/remotionManager.mjs';

import { createProjectsRouter } from './routes/projects.mjs';
import { createStylesRouter } from './routes/styles.mjs';
import { createPreferencesRouter } from './routes/preferences.mjs';
import { createAgentRouter } from './routes/agent.mjs';
import { createPreviewRouter } from './routes/preview.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'web', 'dist');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const styleStore = createStyleStore(ROOT_DIR);
const prefStore = createPrefStore(ROOT_DIR);
const projectStore = createProjectStore(ROOT_DIR, styleStore);
const agy = createAgyRunner();
const remotion = createRemotionManager(ROOT_DIR);
const renderStreams = new Map();

const routers = [
  createProjectsRouter({ projectStore, remotion }),
  createStylesRouter({ styleStore }),
  createPreferencesRouter({ prefStore }),
  createAgentRouter({ projectStore, styleStore, prefStore, agy, remotion, renderStreams }),
  createPreviewRouter({ projectStore, remotion, renderStreams })
];

function serveStaticSpa(req, res, pathname) {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(
      '<h3>前端尚未构建</h3><p>请在项目根目录运行 <code>npm run build</code>，然后刷新本页面。</p>'
    );
    return;
  }

  const cleanPath = pathname === '/' ? '/index.html' : pathname;
  const candidate = path.resolve(DIST_DIR, '.' + cleanPath);
  if (candidate.startsWith(DIST_DIR + path.sep) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    const cache = cleanPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    serveFileWithRange(req, res, candidate, cache);
    return;
  }
  serveFileWithRange(req, res, path.join(DIST_DIR, 'index.html'), 'no-cache');
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || HOST}`);
  const pathname = decodeURIComponent(urlObj.pathname);
  const method = req.method || 'GET';

  try {
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        version: '2.0.0',
        engine: 'remotion',
        rootDir: ROOT_DIR,
        lastProjectParentDir: projectStore.getLastProjectParentDir(),
        port: PORT,
        nodeVersion: process.version
      });
    }

    if (method === 'POST' && pathname === '/api/fs/pick-folder') {
      const body = await readJsonBody(req);
      const picked = await pickLocalFolderWindows({
        initialPath: body.initialPath || projectStore.getLastProjectParentDir(),
        title: body.title || '选择视频工程存放文件夹'
      });
      return sendJson(res, 200, picked);
    }

    if (method === 'POST' && pathname === '/api/fs/open-folder') {
      const body = await readJsonBody(req);
      const rawDir = String(body.dirPath || '').trim();
      if (!rawDir) throw new Error('请提供要打开的文件夹路径');
      const target = path.resolve(rawDir);
      if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
        throw new Error(`文件夹不存在：${target}`);
      }
      if (process.platform === 'win32') {
        spawn('explorer.exe', [target], { detached: true, stdio: 'ignore' }).unref();
      }
      return sendJson(res, 200, { ok: true, path: target });
    }

    if (pathname.startsWith('/api/')) {
      for (const route of routers) {
        const handled = await route(req, res, { method, pathname, urlObj });
        if (handled !== false) return;
      }
      return sendJson(res, 404, { error: `接口不存在：${method} ${pathname}` });
    }

    return serveStaticSpa(req, res, pathname);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!res.headersSent) {
      return sendJson(res, 400, { error: msg });
    }
    res.end();
  }
});

function gracefulShutdown() {
  agy.stopAll();
  remotion.stopAll();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

server.listen(PORT, HOST, () => {
  console.log(`[Motion Director Studio v2] 本地工作台已启动: http://${HOST}:${PORT}`);
});
