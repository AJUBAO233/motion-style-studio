/**
 * server/index.mjs — 阿聚动效导演工作台本地轻量服务
 * 零第三方依赖，提供：静态资源托管、HTTP 206 大视频流、工程管理、agy 订阅直连 SSE、预览与渲染进程管理、偏好库持久化。
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { createProjectStore } from './projectStore.mjs';
import { createKitStore, sanitizeSvgServer } from './kitStore.mjs';
import { createAgyRunner } from './agyRunner.mjs';
import { createPreviewManager } from './previewManager.mjs';
import {
  buildStoryboardPrompt,
  buildProductionPrompt,
  buildRevisionPrompt,
  buildDistillPreferencesPrompt,
  DISTILL_JSON_SCHEMA,
  buildHarvestAssetsPrompt,
  HARVEST_JSON_SCHEMA
} from './promptBuilder.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const store = createProjectStore(ROOT_DIR);
const kits = createKitStore(ROOT_DIR);
const agy = createAgyRunner();
const previews = createPreviewManager();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.srt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 10 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('请求体超过限制'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(new Error('JSON 格式解析失败'));
      }
    });
    req.on('error', reject);
  });
}

function serveFileWithRange(req, res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('File Not Found');
    return;
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const range = req.headers.range;

  if (range) {
    const match = range.match(/bytes=(\d*)-(\d*)/);
    if (!match) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    if (start > end || start >= stat.size) {
      res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Length': stat.size,
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(filePath).pipe(res);
}

function initSse(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive'
  });
  res.write(': connected\n\n');
  return (evt) => {
    res.write(`data: ${JSON.stringify(evt)}\n\n`);
  };
}

function extractDistilledJson(rawText) {
  if (!rawText || typeof rawText !== 'string') return { candidates: [] };
  let cleaned = rawText.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first !== -1 && last > first) {
    cleaned = cleaned.slice(first, last + 1);
  }
  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed.candidates) ? parsed : { candidates: [] };
  } catch {
    return { candidates: [] };
  }
}

// 渲染 SSE 任务流保存
const renderStreams = new Map();

function pickLocalFolderWindows({ initialPath, title } = {}) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      return reject(new Error('当前仅支持 Windows 原生文件夹选择弹窗，请直接粘贴路径'));
    }
    const psScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      'Add-Type -AssemblyName System.Windows.Forms',
      '$owner = New-Object System.Windows.Forms.Form',
      '$owner.TopMost = $true',
      '$owner.WindowState = [System.Windows.Forms.FormWindowState]::Minimized',
      '$owner.ShowInTaskbar = $false',
      '$dlg = New-Object System.Windows.Forms.FolderBrowserDialog',
      '$dlg.ShowNewFolderButton = $true',
      'if ($env:MSS_PICK_TITLE) { $dlg.Description = $env:MSS_PICK_TITLE }',
      'if ($env:MSS_PICK_INIT -and (Test-Path -LiteralPath $env:MSS_PICK_INIT)) { $dlg.SelectedPath = $env:MSS_PICK_INIT }',
      '$result = $dlg.ShowDialog($owner)',
      '$owner.Dispose()',
      'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }'
    ].join('; ');

    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', psScript], {
      windowsHide: true,
      env: {
        ...process.env,
        MSS_PICK_TITLE: String(title || '选择视频工程存放文件夹'),
        MSS_PICK_INIT: initialPath && fs.existsSync(initialPath) ? path.resolve(initialPath) : ''
      }
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code !== 0 && !stdout.trim()) {
        return reject(new Error(stderr.trim() || '无法打开系统文件夹选择器'));
      }
      const picked = stdout.trim();
      if (!picked) return resolve({ cancelled: true, path: '' });
      return resolve({ cancelled: false, path: picked });
    });
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || HOST}`);
  const pathname = decodeURIComponent(urlObj.pathname);
  const method = req.method || 'GET';

  try {
    /* ==================== HEALTH & META ==================== */
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, {
        ok: true,
        mode: 'local-workbench',
        rootDir: ROOT_DIR,
        lastProjectParentDir: store.getLastProjectParentDir(),
        port: PORT,
        nodeVersion: process.version
      });
    }

    if (method === 'POST' && pathname === '/api/fs/pick-folder') {
      const body = await readJsonBody(req);
      const picked = await pickLocalFolderWindows({
        initialPath: body.initialPath || store.getLastProjectParentDir(),
        title: body.title || '选择视频工程存放文件夹'
      });
      return sendJson(res, 200, picked);
    }

    if (method === 'GET' && pathname === '/api/agy/models') {
      const refresh = urlObj.searchParams.get('refresh') === '1';
      const models = await agy.listModels(refresh);
      return sendJson(res, 200, { models });
    }

    /* ==================== PROJECTS CRUD ==================== */
    if (method === 'GET' && pathname === '/api/projects') {
      const list = store.loadIndex().map((p) => ({
        ...p,
        exists: fs.existsSync(p.dirPath),
        preview: previews.getStatus(p.id)
      }));
      return sendJson(res, 200, {
        projects: list,
        lastProjectParentDir: store.getLastProjectParentDir()
      });
    }

    if (method === 'POST' && pathname === '/api/projects') {
      const body = await readJsonBody(req);
      const detail = store.createProject({
        name: body.name || '新一期口播视频',
        parentDir: body.parentDir,
        engine: body.engine || 'remotion',
        stylePack: body.stylePack || null
      });
      return sendJson(res, 201, detail);
    }

    if (method === 'POST' && pathname === '/api/projects/mount') {
      const body = await readJsonBody(req);
      const detail = store.mountProject({
        dirPath: body.dirPath,
        name: body.name,
        engine: body.engine
      });
      return sendJson(res, 200, detail);
    }

    const projMatch = pathname.match(/^\/api\/projects\/([^/]+)$/);
    if (projMatch) {
      const projectId = projMatch[1];
      if (method === 'GET') {
        const detail = store.loadProjectDetail(projectId);
        if (!detail) return sendJson(res, 404, { error: '工程不存在' });
        return sendJson(res, 200, { ...detail, preview: previews.getStatus(projectId) });
      }
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const updated = store.updateProjectEntry(projectId, {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.engine !== undefined ? { engine: body.engine } : {}),
          ...(body.conversationId !== undefined ? { conversationId: body.conversationId } : {})
        });
        if (!updated) return sendJson(res, 404, { error: '工程不存在' });
        return sendJson(res, 200, { entry: updated });
      }
      if (method === 'DELETE') {
        previews.stopPreview(projectId);
        store.removeProjectFromIndex(projectId);
        return sendJson(res, 200, { ok: true });
      }
    }

    const sbMatch = pathname.match(/^\/api\/projects\/([^/]+)\/storyboard$/);
    if (sbMatch && method === 'PUT') {
      const projectId = sbMatch[1];
      const body = await readJsonBody(req, 20 * 1024 * 1024);
      const saved = store.saveStoryboard(projectId, body.storyboard || body);
      return sendJson(res, 200, { ok: true, storyboard: saved });
    }

    const styleMatch = pathname.match(/^\/api\/projects\/([^/]+)\/style$/);
    if (styleMatch && method === 'PUT') {
      const projectId = styleMatch[1];
      const body = await readJsonBody(req);
      const saved = store.saveStylePack(projectId, body.stylePack || body);
      return sendJson(res, 200, { ok: true, stylePack: saved });
    }

    /* ==================== FILE UPLOAD (STREAM TO DISK) ==================== */
    const uploadMatch = pathname.match(/^\/api\/projects\/([^/]+)\/upload$/);
    if (uploadMatch && method === 'POST') {
      const projectId = uploadMatch[1];
      const entry = store.getProjectEntry(projectId);
      if (!entry) return sendJson(res, 404, { error: '工程不存在' });

      const rawName = urlObj.searchParams.get('filename') || 'upload.bin';
      const safeName = path.basename(rawName).replace(/[<>:"/\\|?*]+/g, '_');
      const category = urlObj.searchParams.get('category') || 'broll';
      const targetSubDir = category === 'srt' || category === 'script' ? '' : 'media';
      const destDir = targetSubDir ? path.join(entry.dirPath, targetSubDir) : entry.dirPath;
      fs.mkdirSync(destDir, { recursive: true });
      const destPath = path.join(destDir, safeName);

      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(destPath);
        req.pipe(ws);
        ws.on('finish', resolve);
        ws.on('error', reject);
        req.on('error', reject);
      });

      const relPath = path.relative(entry.dirPath, destPath).replace(/\\/g, '/');

      // 若是 SRT 或 A-roll，同步更新 storyboard
      const detail = store.loadProjectDetail(projectId);
      if (detail && detail.storyboard) {
        if (category === 'srt' && safeName.toLowerCase().endsWith('.srt')) {
          const srtText = fs.readFileSync(destPath, 'utf8');
          detail.storyboard.subtitles = store.parseSrt(srtText);
          detail.storyboard.srtPath = relPath;
          const maxSub = detail.storyboard.subtitles.reduce((m, s) => Math.max(m, s.endSec), 0);
          if (maxSub > 0) detail.storyboard.durationSec = Number(Math.max(detail.storyboard.durationSec || 0, maxSub).toFixed(2));
          store.saveStoryboard(projectId, detail.storyboard);
        } else if (category === 'aroll') {
          detail.storyboard.aRollPath = relPath;
          store.saveStoryboard(projectId, detail.storyboard);
        } else if (category === 'script') {
          // 拖入/导入的脚本与策划文档直接保存在工程根目录，默认启用，不覆盖快捷补充框
          if (Array.isArray(detail.storyboard.disabledScriptFiles)) {
            detail.storyboard.disabledScriptFiles = detail.storyboard.disabledScriptFiles.filter((p) => p !== relPath);
            store.saveStoryboard(projectId, detail.storyboard);
          }
        }
      }

      const refreshed = store.loadProjectDetail(projectId);
      return sendJson(res, 200, { ok: true, relPath, detail: refreshed });
    }

    /* ==================== FILE DELETE & SRT ACTIVATE ==================== */
    const fileDelMatch = pathname.match(/^\/api\/projects\/([^/]+)\/files$/);
    if (fileDelMatch && method === 'DELETE') {
      const projectId = fileDelMatch[1];
      const relPath = urlObj.searchParams.get('path') || '';
      const refreshed = store.deleteProjectFile(projectId, relPath);
      return sendJson(res, 200, { ok: true, detail: refreshed });
    }

    const docReadMatch = pathname.match(/^\/api\/projects\/([^/]+)\/doc$/);
    if (docReadMatch && method === 'GET') {
      const projectId = docReadMatch[1];
      const relPath = urlObj.searchParams.get('path') || '';
      const doc = store.readProjectDocument(projectId, relPath, 20000);
      return sendJson(res, 200, { ok: true, doc });
    }

    const srtActMatch = pathname.match(/^\/api\/projects\/([^/]+)\/srt\/activate$/);
    if (srtActMatch && method === 'POST') {
      const projectId = srtActMatch[1];
      const body = await readJsonBody(req);
      const refreshed = store.activateSrtFile(projectId, body.path || '');
      return sendJson(res, 200, { ok: true, detail: refreshed });
    }

    /* ==================== MEDIA STREAMING (HTTP 206) ==================== */
    const mediaMatch = pathname.match(/^\/api\/media\/([^/]+)$/);
    if (mediaMatch && method === 'GET') {
      const projectId = mediaMatch[1];
      const relPath = urlObj.searchParams.get('path') || '';
      const entry = store.getProjectEntry(projectId);
      if (!entry) {
        res.writeHead(404);
        res.end('Project Not Found');
        return;
      }
      const absPath = store.resolveInsideProject(entry.dirPath, relPath);
      return serveFileWithRange(req, res, absPath);
    }

    /* ==================== STYLE TEMPLATE CODE ASSET KITS ==================== */
    const kitBaseMatch = pathname.match(/^\/api\/kits\/([^/]+)$/);
    if (kitBaseMatch && method === 'GET') {
      const stylePackId = kitBaseMatch[1];
      return sendJson(res, 200, { ok: true, kit: kits.listKit(stylePackId) });
    }

    const kitAssetsMatch = pathname.match(/^\/api\/kits\/([^/]+)\/assets$/);
    if (kitAssetsMatch && method === 'POST') {
      const stylePackId = kitAssetsMatch[1];
      const body = await readJsonBody(req, 15 * 1024 * 1024);
      const items = Array.isArray(body.assets) ? body.assets : [body.asset || body];
      const resData = kits.addAssets(stylePackId, body.stylePackName || '', items);
      return sendJson(res, 201, { ok: true, ...resData });
    }

    const kitAssetItemMatch = pathname.match(/^\/api\/kits\/([^/]+)\/assets\/([^/]+)$/);
    if (kitAssetItemMatch) {
      const stylePackId = kitAssetItemMatch[1];
      const assetId = kitAssetItemMatch[2];
      if (method === 'PATCH') {
        const body = await readJsonBody(req, 5 * 1024 * 1024);
        const kit = kits.updateAsset(stylePackId, assetId, body);
        return sendJson(res, 200, { ok: true, kit });
      }
      if (method === 'DELETE') {
        const kit = kits.deleteAsset(stylePackId, assetId);
        return sendJson(res, 200, { ok: true, kit });
      }
    }

    /* ==================== AGY CLI JOBS (STORYBOARD / BUILD / REVISE / DISTILL / HARVEST) ==================== */
    if (method === 'POST' && pathname === '/api/agy/run') {
      const body = await readJsonBody(req);
      const { projectId, kind, model, engine, permissionMode, userInstruction, stylePack, useResume, pinIds } = body;
      const detail = store.loadProjectDetail(projectId);
      if (!detail || !detail.exists) {
        return sendJson(res, 404, { error: '视频工程目录不存在，请先检查或重新挂载。' });
      }

      const activeStyle = stylePack || detail.stylePack;
      if (stylePack) {
        store.saveStylePack(projectId, stylePack);
      }
      const activeStyleId = activeStyle?.id || detail.entry.stylePackId || '';
      const activeEngine = engine || detail.entry.engine || 'remotion';
      store.updateProjectEntry(projectId, { engine: activeEngine });

      const activePrefs = store.getActivePreferencesFor(activeStyleId);

      // 出分镜与开工前，自动将当前风格模板已启用的代码素材同步至工程 specs/template-kit/
      let syncedKit = null;
      if ((kind === 'storyboard' || kind === 'build') && activeStyleId) {
        syncedKit = kits.syncKitToProject(activeStyleId, detail.entry.dirPath);
      }

      let prompt = '';
      let conversationId = '';
      let jsonSchema = null;

      if (kind === 'storyboard') {
        prompt = buildStoryboardPrompt({
          detail,
          stylePack: activeStyle,
          preferences: activePrefs,
          templateKit: syncedKit ? syncedKit.manifest : null,
          userInstruction
        });
      } else if (kind === 'build') {
        prompt = buildProductionPrompt({
          detail,
          stylePack: activeStyle,
          preferences: activePrefs,
          templateKit: syncedKit ? syncedKit.manifest : null,
          engine: activeEngine,
          extraNote: userInstruction
        });
      } else if (kind === 'revise') {
        const allPins = detail.storyboard?.reviewPins || [];
        const selectedPins =
          Array.isArray(pinIds) && pinIds.length > 0
            ? allPins.filter((p) => pinIds.includes(p.id))
            : allPins.filter((p) => p.status !== 'resolved');
        prompt = buildRevisionPrompt({
          detail,
          pins: selectedPins,
          stylePack: activeStyle,
          preferences: activePrefs,
          engine: activeEngine,
          extraNote: userInstruction
        });
        if (useResume !== false && detail.entry.conversationId) {
          conversationId = detail.entry.conversationId;
        }
      } else if (kind === 'distill') {
        const allPins = detail.storyboard?.reviewPins || [];
        prompt = buildDistillPreferencesPrompt({
          projectName: detail.entry.name,
          stylePack: activeStyle,
          pins: allPins,
          existingPreferences: store.getPreferences()
        });
        jsonSchema = DISTILL_JSON_SCHEMA;
      } else if (kind === 'harvest') {
        const curKit = activeStyleId ? kits.listKit(activeStyleId) : { assets: [] };
        prompt = buildHarvestAssetsPrompt({
          detail,
          stylePack: activeStyle,
          existingAssetNames: (curKit.assets || []).map((a) => a.name),
          userFocus: userInstruction
        });
        jsonSchema = HARVEST_JSON_SCHEMA;
      } else {
        return sendJson(res, 400, { error: `未知任务类型：${kind}` });
      }

      const job = agy.startJob({
        projectId,
        kind,
        cwd: detail.entry.dirPath,
        prompt,
        model: model || '',
        permissionMode: permissionMode === 'accept-edits' ? 'accept-edits' : 'full',
        conversationId,
        jsonSchema,
        onComplete: (doneJob) => {
          if (doneJob.conversationId && (kind === 'build' || kind === 'revise' || kind === 'storyboard')) {
            store.updateProjectEntry(projectId, { conversationId: doneJob.conversationId });
          }
          // 改稿成功后把本轮处理的批注自动标为 resolved
          if (kind === 'revise' && doneJob.status === 'done') {
            try {
              const fresh = store.loadProjectDetail(projectId);
              if (fresh && fresh.storyboard && Array.isArray(fresh.storyboard.reviewPins)) {
                const targetSet = Array.isArray(pinIds) && pinIds.length > 0 ? new Set(pinIds) : null;
                fresh.storyboard.reviewPins = fresh.storyboard.reviewPins.map((p) => {
                  if (!targetSet || targetSet.has(p.id)) {
                    return { ...p, status: 'resolved', resolvedAt: new Date().toISOString() };
                  }
                  return p;
                });
                store.saveStoryboard(projectId, fresh.storyboard);
              }
            } catch {}
          }
        }
      });

      return sendJson(res, 200, { jobId: job.id, status: job.status });
    }

    const jobStreamMatch = pathname.match(/^\/api\/agy\/jobs\/([^/]+)\/stream$/);
    if (jobStreamMatch && method === 'GET') {
      const jobId = jobStreamMatch[1];
      const job = agy.getJob(jobId);
      if (!job) return sendJson(res, 404, { error: '任务不存在' });

      const send = initSse(res);
      const unsub = agy.subscribe(jobId, (evt) => {
        send(evt);
        if (evt.type === 'done') {
          if (job.kind === 'distill') {
            const distilled = extractDistilledJson(evt.response || '');
            send({ type: 'distilled', candidates: distilled.candidates || [] });
          } else if (job.kind === 'harvest') {
            const parsed = extractDistilledJson(evt.response || '');
            const cleanCandidates = (parsed.candidates || []).map((c) => ({
              ...c,
              previewSvg: sanitizeSvgServer(c.previewSvg || (c.format === 'svg' ? c.code : '')),
              code: c.format === 'svg' ? sanitizeSvgServer(c.code || c.previewSvg) : String(c.code || '')
            })).filter((c) => c.code);
            send({ type: 'harvested', candidates: cleanCandidates });
          }
          res.end();
        }
      });
      req.on('close', () => {
        if (unsub) unsub();
      });
      return;
    }

    const jobStopMatch = pathname.match(/^\/api\/agy\/jobs\/([^/]+)\/stop$/);
    if (jobStopMatch && method === 'POST') {
      const stopped = agy.stopJob(jobStopMatch[1]);
      return sendJson(res, 200, { ok: stopped });
    }

    /* ==================== LIVE PREVIEW & FINAL RENDER ==================== */
    const prevStartMatch = pathname.match(/^\/api\/preview\/([^/]+)\/start$/);
    if (prevStartMatch && method === 'POST') {
      const projectId = prevStartMatch[1];
      const body = await readJsonBody(req);
      const detail = store.loadProjectDetail(projectId);
      if (!detail || !detail.exists) return sendJson(res, 404, { error: '工程不存在' });
      const engine = body.engine || detail.entry.engine || 'remotion';
      const status = await previews.startPreview({
        projectId,
        projectDir: detail.entry.dirPath,
        engine,
        remotionDir: detail.scan.remotionDir,
        hyperframesDir: detail.scan.hyperframesDir
      });
      return sendJson(res, 200, status);
    }

    const prevStopMatch = pathname.match(/^\/api\/preview\/([^/]+)\/stop$/);
    if (prevStopMatch && method === 'POST') {
      const stopped = previews.stopPreview(prevStopMatch[1]);
      return sendJson(res, 200, { ok: stopped });
    }

    const prevStatusMatch = pathname.match(/^\/api\/preview\/([^/]+)\/status$/);
    if (prevStatusMatch && method === 'GET') {
      return sendJson(res, 200, previews.getStatus(prevStatusMatch[1]));
    }

    const renderStartMatch = pathname.match(/^\/api\/render\/([^/]+)$/);
    if (renderStartMatch && method === 'POST') {
      const projectId = renderStartMatch[1];
      const body = await readJsonBody(req);
      const detail = store.loadProjectDetail(projectId);
      if (!detail || !detail.exists) return sendJson(res, 404, { error: '工程不存在' });
      const engine = body.engine || detail.entry.engine || 'remotion';
      const jobId = 'rnd-' + crypto.randomBytes(4).toString('hex');

      const record = { events: [], listeners: new Set(), done: false };
      renderStreams.set(jobId, record);
      const emitRender = (evt) => {
        record.events.push(evt);
        for (const fn of record.listeners) fn(evt);
      };

      previews.startRender({
        jobId,
        projectId,
        projectDir: detail.entry.dirPath,
        engine,
        remotionDir: detail.scan.remotionDir,
        hyperframesDir: detail.scan.hyperframesDir,
        onEvent: emitRender,
        onDone: (result) => {
          record.done = true;
          emitRender({ type: 'done', ...result });
        }
      });

      return sendJson(res, 200, { jobId });
    }

    const renderStreamMatch = pathname.match(/^\/api\/render\/jobs\/([^/]+)\/stream$/);
    if (renderStreamMatch && method === 'GET') {
      const jobId = renderStreamMatch[1];
      const record = renderStreams.get(jobId);
      if (!record) return sendJson(res, 404, { error: '渲染任务不存在' });
      const send = initSse(res);
      for (const evt of record.events) {
        send(evt);
        if (evt.type === 'done') return res.end();
      }
      const listener = (evt) => {
        send(evt);
        if (evt.type === 'done') {
          record.listeners.delete(listener);
          res.end();
        }
      };
      record.listeners.add(listener);
      req.on('close', () => record.listeners.delete(listener));
      return;
    }

    const renderStopMatch = pathname.match(/^\/api\/render\/jobs\/([^/]+)\/stop$/);
    if (renderStopMatch && method === 'POST') {
      return sendJson(res, 200, { ok: previews.stopRender(renderStopMatch[1]) });
    }

    /* ==================== PREFERENCES (DIRECTOR MEMORY) ==================== */
    if (method === 'GET' && pathname === '/api/preferences') {
      return sendJson(res, 200, {
        items: store.getPreferences(),
        markdownPath: store.prefsMdFile
      });
    }

    if (method === 'PUT' && pathname === '/api/preferences') {
      const body = await readJsonBody(req);
      const saved = store.savePreferences(body.items || []);
      return sendJson(res, 200, { ok: true, items: saved });
    }

    if (method === 'POST' && pathname === '/api/preferences/add') {
      const body = await readJsonBody(req);
      const list = Array.isArray(body.items) ? body.items : [body];
      const result = store.addPreferenceItems(list);
      return sendJson(res, 200, { ok: true, ...result });
    }

    /* ==================== STATIC FRONTEND FILES ==================== */
    if (method === 'GET') {
      const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const abs = path.resolve(ROOT_DIR, rel);
      if (abs !== ROOT_DIR && !abs.startsWith(ROOT_DIR + path.sep)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      return serveFileWithRange(req, res, abs);
    }

    sendJson(res, 404, { error: 'Not Found' });
  } catch (err) {
    console.error('[server error]', err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err?.message || 'Internal Server Error' });
    } else {
      res.end();
    }
  }
});

function shutdown() {
  console.log('\n[工作台] 正在停止后台预览与 Agent 进程...');
  agy.stopAll();
  previews.stopAll();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1500);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(PORT, HOST, () => {
  console.log(`\n✨ 阿聚动效导演工作台已就绪：http://${HOST}:${PORT}`);
  console.log(`   工作区根目录：${ROOT_DIR}\n`);
});
