/**
 * server/services/projectStore.mjs — 极简视频工程管理（A-roll / SRT / 命名 B-roll / BRIEF.md / ReviewPins / 成片）
 * 严格遵循红线：新建工程必须由用户指定外部 parentDir，严禁静默写进本工具仓库。
 * 100% 兼容既有 data/workspace-index.json 与已有挂载工程。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_STYLE_ID } from '../presets.mjs';
import { ensureDir, readJsonSafe, writeJsonAtomic, sanitizeFolderName, sanitizeFileName, safePathWithin } from '../utils/fs.mjs';
import { parseSrt } from '../utils/srtParser.mjs';

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

function toRelPosix(baseDir, absPath) {
  return path.relative(baseDir, absPath).split(path.sep).join('/');
}

function listFilesShallow(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
  const result = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isFile() || ent.name.startsWith('.')) continue;
    const abs = path.join(dir, ent.name);
    const stat = fs.statSync(abs);
    result.push({ name: ent.name, abs, sizeBytes: stat.size, mtimeMs: stat.mtimeMs });
  }
  return result;
}

export function createProjectStore(rootDir, styleStore) {
  const dataDir = path.join(rootDir, 'data');
  const indexFile = path.join(dataDir, 'workspace-index.json');
  const defaultExternalParent = path.resolve(rootDir, '..');
  ensureDir(dataDir);

  function loadIndex() {
    const data = readJsonSafe(indexFile, { version: '1.0', lastProjectParentDir: defaultExternalParent, projects: [] });
    return {
      version: '1.0',
      lastProjectParentDir: data.lastProjectParentDir || defaultExternalParent,
      projects: Array.isArray(data.projects) ? data.projects : []
    };
  }

  function saveIndex(idx) {
    writeJsonAtomic(indexFile, idx);
  }

  function getLastProjectParentDir() {
    const dir = loadIndex().lastProjectParentDir;
    return dir && fs.existsSync(dir) ? dir : defaultExternalParent;
  }

  function normalizeEntry(raw) {
    return {
      id: raw.id,
      name: raw.name,
      dirPath: raw.dirPath,
      managed: Boolean(raw.managed),
      aspectRatio: raw.aspectRatio === '9:16' ? '9:16' : '16:9',
      stylePackId: raw.stylePackId || DEFAULT_STYLE_ID,
      stylePackName: raw.stylePackName || styleStore.getStyle(raw.stylePackId)?.name || '',
      conversationId: raw.conversationId || '',
      createdAt: raw.createdAt || new Date().toISOString(),
      updatedAt: raw.updatedAt || new Date().toISOString(),
      missing: !fs.existsSync(raw.dirPath)
    };
  }

  function listProjects() {
    return loadIndex().projects.map(normalizeEntry);
  }

  function getEntry(projectId) {
    const raw = loadIndex().projects.find((p) => p.id === projectId);
    if (!raw) throw new Error(`未找到工程：${projectId}`);
    return normalizeEntry(raw);
  }

  function updateProjectEntry(projectId, patch) {
    const idx = loadIndex();
    const pos = idx.projects.findIndex((p) => p.id === projectId);
    if (pos === -1) throw new Error(`未找到工程：${projectId}`);
    const cur = idx.projects[pos];
    const next = {
      ...cur,
      ...(patch.name !== undefined ? { name: String(patch.name).trim() || cur.name } : {}),
      ...(patch.aspectRatio !== undefined ? { aspectRatio: patch.aspectRatio === '9:16' ? '9:16' : '16:9' } : {}),
      ...(patch.stylePackId !== undefined ? { stylePackId: String(patch.stylePackId) } : {}),
      ...(patch.stylePackName !== undefined ? { stylePackName: String(patch.stylePackName) } : {}),
      ...(patch.conversationId !== undefined ? { conversationId: String(patch.conversationId) } : {}),
      updatedAt: new Date().toISOString()
    };
    idx.projects[pos] = next;
    saveIndex(idx);

    if (patch.stylePackId && fs.existsSync(next.dirPath)) {
      const sp = styleStore.getStyle(next.stylePackId);
      if (sp) writeDesignTokens(next.dirPath, sp);
    }
    return normalizeEntry(next);
  }

  function writeDesignTokens(projectDir, stylePack) {
    if (!stylePack || !fs.existsSync(projectDir)) return;
    writeJsonAtomic(path.join(projectDir, 'specs', 'DESIGN_TOKENS.json'), stylePack);
  }

  function createProject({ name, parentDir, stylePackId, aspectRatio = '16:9' }) {
    const cleanParent = String(parentDir || '').trim();
    if (!cleanParent) throw new Error('请先选择本机工程存放目录');
    const resolvedParent = path.resolve(cleanParent);
    if (!fs.existsSync(resolvedParent) || !fs.statSync(resolvedParent).isDirectory()) {
      throw new Error(`指定的父目录不存在：${resolvedParent}`);
    }

    const folderName = sanitizeFolderName(name);
    let dirPath = path.join(resolvedParent, folderName);
    if (fs.existsSync(dirPath)) {
      dirPath = path.join(resolvedParent, `${folderName}-${Date.now().toString(36).slice(-4)}`);
    }

    ensureDir(path.join(dirPath, 'assets', 'aroll'));
    ensureDir(path.join(dirPath, 'assets', 'subtitles'));
    ensureDir(path.join(dirPath, 'assets', 'broll'));
    ensureDir(path.join(dirPath, 'specs'));
    ensureDir(path.join(dirPath, 'out'));

    const sp = styleStore.getStyle(stylePackId || DEFAULT_STYLE_ID);
    writeDesignTokens(dirPath, sp);
    fs.writeFileSync(path.join(dirPath, 'specs', 'BRIEF.md'), '', 'utf8');

    const now = new Date().toISOString();
    const entry = {
      id: 'proj-' + crypto.randomBytes(4).toString('hex'),
      name: String(name || folderName).trim(),
      dirPath,
      managed: true,
      aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
      stylePackId: sp.id,
      stylePackName: sp.name,
      conversationId: '',
      createdAt: now,
      updatedAt: now
    };

    const idx = loadIndex();
    idx.lastProjectParentDir = resolvedParent;
    idx.projects.unshift(entry);
    saveIndex(idx);
    return getProjectDetail(entry.id);
  }

  function mountProject({ dirPath, name, stylePackId, aspectRatio = '16:9' }) {
    const resolved = path.resolve(String(dirPath || '').trim());
    if (!resolved || !fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`目录不存在：${resolved}`);
    }

    const idx = loadIndex();
    const existing = idx.projects.find((p) => path.resolve(p.dirPath).toLowerCase() === resolved.toLowerCase());
    if (existing) {
      return getProjectDetail(existing.id);
    }

    ensureDir(path.join(resolved, 'specs'));
    const existingTokens = readJsonSafe(path.join(resolved, 'specs', 'DESIGN_TOKENS.json'), null);
    const sp = styleStore.getStyle(stylePackId || existingTokens?.id || DEFAULT_STYLE_ID);
    if (!existingTokens) writeDesignTokens(resolved, sp);

    const now = new Date().toISOString();
    const entry = {
      id: 'proj-' + crypto.randomBytes(4).toString('hex'),
      name: String(name || path.basename(resolved)).trim(),
      dirPath: resolved,
      managed: false,
      aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
      stylePackId: sp.id,
      stylePackName: sp.name,
      conversationId: '',
      createdAt: now,
      updatedAt: now
    };
    idx.lastProjectParentDir = path.dirname(resolved);
    idx.projects.unshift(entry);
    saveIndex(idx);
    return getProjectDetail(entry.id);
  }

  function removeProjectFromIndex(projectId) {
    const idx = loadIndex();
    idx.projects = idx.projects.filter((p) => p.id !== projectId);
    saveIndex(idx);
    return listProjects();
  }

  function detectRemotionDir(projectDir) {
    const candidates = ['remotion', 'remotion-project', 'video', '.'];
    for (const rel of candidates) {
      const pkgPath = path.join(projectDir, rel, 'package.json');
      if (!fs.existsSync(pkgPath)) continue;
      const pkg = readJsonSafe(pkgPath, {});
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.remotion || deps['@remotion/cli']) return rel;
    }
    // 兼容扫描一层子目录
    for (const ent of fs.readdirSync(projectDir, { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name.startsWith('.') || ent.name === 'node_modules' || ent.name === 'out') continue;
      const pkgPath = path.join(projectDir, ent.name, 'package.json');
      if (!fs.existsSync(pkgPath)) continue;
      const pkg = readJsonSafe(pkgPath, {});
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.remotion || deps['@remotion/cli']) return ent.name;
    }
    return '';
  }

  function scanProject(projectDir) {
    const legacySb = readJsonSafe(path.join(projectDir, 'specs', 'storyboard.json'), null);

    // 1. A-roll: 优先 assets/aroll，其次兼容 legacySb.aRollPath，再其次根目录视频
    let aRoll = null;
    const arollFiles = listFilesShallow(path.join(projectDir, 'assets', 'aroll')).filter((f) =>
      VIDEO_EXTS.has(path.extname(f.name).toLowerCase())
    );
    if (arollFiles.length > 0) {
      arollFiles.sort((a, b) => b.mtimeMs - a.mtimeMs);
      const f = arollFiles[0];
      aRoll = { relPath: toRelPosix(projectDir, f.abs), name: f.name, kind: 'video', sizeBytes: f.sizeBytes, mtimeMs: f.mtimeMs };
    } else if (legacySb?.aRollPath) {
      try {
        const abs = safePathWithin(projectDir, legacySb.aRollPath);
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          const st = fs.statSync(abs);
          aRoll = { relPath: toRelPosix(projectDir, abs), name: path.basename(abs), kind: 'video', sizeBytes: st.size, mtimeMs: st.mtimeMs };
        }
      } catch {}
    }
    if (!aRoll) {
      const rootVideos = listFilesShallow(projectDir).filter((f) => VIDEO_EXTS.has(path.extname(f.name).toLowerCase()));
      if (rootVideos.length > 0) {
        rootVideos.sort((a, b) => b.sizeBytes - a.sizeBytes);
        const f = rootVideos[0];
        aRoll = { relPath: toRelPosix(projectDir, f.abs), name: f.name, kind: 'video', sizeBytes: f.sizeBytes, mtimeMs: f.mtimeMs };
      }
    }

    // 2. SRT 字幕
    let srtAbs = '';
    const subFiles = listFilesShallow(path.join(projectDir, 'assets', 'subtitles')).filter(
      (f) => path.extname(f.name).toLowerCase() === '.srt'
    );
    if (subFiles.length > 0) {
      subFiles.sort((a, b) => b.mtimeMs - a.mtimeMs);
      srtAbs = subFiles[0].abs;
    } else if (legacySb?.srtPath) {
      try {
        const abs = safePathWithin(projectDir, legacySb.srtPath);
        if (fs.existsSync(abs)) srtAbs = abs;
      } catch {}
    }
    if (!srtAbs) {
      const rootSrts = listFilesShallow(projectDir).filter((f) => path.extname(f.name).toLowerCase() === '.srt');
      if (rootSrts.length > 0) srtAbs = rootSrts[0].abs;
    }

    const srtPath = srtAbs ? toRelPosix(projectDir, srtAbs) : '';
    const subtitles = srtAbs ? parseSrt(fs.readFileSync(srtAbs, 'utf8')) : [];
    const durationSec = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec : Number(legacySb?.durationSec || 0);

    // 3. 已命名的 B-roll（保留用户原始语义文件名，按名称自然排序）
    const brollDirs = [path.join(projectDir, 'assets', 'broll'), path.join(projectDir, 'broll')];
    const brolls = [];
    const seen = new Set();
    for (const dir of brollDirs) {
      for (const f of listFilesShallow(dir)) {
        const ext = path.extname(f.name).toLowerCase();
        const isVideo = VIDEO_EXTS.has(ext);
        const isImage = IMAGE_EXTS.has(ext);
        if (!isVideo && !isImage) continue;
        const relPath = toRelPosix(projectDir, f.abs);
        if (seen.has(relPath)) continue;
        seen.add(relPath);
        brolls.push({
          relPath,
          name: f.name,
          kind: isVideo ? 'video' : 'image',
          sizeBytes: f.sizeBytes,
          mtimeMs: f.mtimeMs
        });
      }
    }
    brolls.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));

    // 4. 已渲染成片
    const outputs = listFilesShallow(path.join(projectDir, 'out'))
      .filter((f) => VIDEO_EXTS.has(path.extname(f.name).toLowerCase()))
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .map((f) => ({
        relPath: toRelPosix(projectDir, f.abs),
        name: f.name,
        sizeBytes: f.sizeBytes,
        mtimeMs: f.mtimeMs
      }));

    // 5. Remotion 目录与 PLAN.md
    const remotionDir = detectRemotionDir(projectDir);
    const hasPlanMd = fs.existsSync(path.join(projectDir, 'specs', 'PLAN.md'));

    return {
      scan: {
        aRoll,
        srtPath,
        srtCount: subtitles.length,
        durationSec,
        brolls,
        outputs,
        remotionDir,
        hasPlanMd
      },
      subtitles,
      legacySb
    };
  }

  function loadBrief(projectDir, legacySb) {
    const briefFile = path.join(projectDir, 'specs', 'BRIEF.md');
    if (fs.existsSync(briefFile)) {
      return fs.readFileSync(briefFile, 'utf8');
    }
    return String(legacySb?.scriptNotes || '');
  }

  function saveBrief(projectId, text) {
    const entry = getEntry(projectId);
    const briefFile = path.join(entry.dirPath, 'specs', 'BRIEF.md');
    ensureDir(path.dirname(briefFile));
    fs.writeFileSync(briefFile, String(text || ''), 'utf8');
    updateProjectEntry(projectId, {});
    return { brief: String(text || '') };
  }

  function loadPlanMd(projectDir) {
    const planFile = path.join(projectDir, 'specs', 'PLAN.md');
    if (!fs.existsSync(planFile)) return '';
    return fs.readFileSync(planFile, 'utf8');
  }

  function loadReviewPins(projectDir, legacySb) {
    const pinsFile = path.join(projectDir, 'specs', 'review-pins.json');
    if (fs.existsSync(pinsFile)) {
      const data = readJsonSafe(pinsFile, { items: [] });
      return Array.isArray(data.items) ? data.items : [];
    }
    if (Array.isArray(legacySb?.reviewPins)) {
      return legacySb.reviewPins;
    }
    return [];
  }

  function saveReviewPins(projectId, pins) {
    const entry = getEntry(projectId);
    const clean = (Array.isArray(pins) ? pins : []).map((p) => ({
      id: p.id || 'pin-' + crypto.randomBytes(4).toString('hex'),
      timeSec: Number(p.timeSec || 0),
      category: String(p.category || '构图').trim(),
      note: String(p.note || '').trim(),
      status: p.status === 'resolved' ? 'resolved' : 'open',
      createdAt: p.createdAt || new Date().toISOString()
    }));
    writeJsonAtomic(path.join(entry.dirPath, 'specs', 'review-pins.json'), { version: '1.0', items: clean });
    updateProjectEntry(projectId, {});
    return clean;
  }

  function getProjectDetail(projectId) {
    const entry = getEntry(projectId);
    if (entry.missing) {
      return {
        entry,
        scan: { aRoll: null, srtPath: '', srtCount: 0, durationSec: 0, brolls: [], outputs: [], remotionDir: '', hasPlanMd: false },
        brief: '',
        planMd: '',
        subtitles: [],
        reviewPins: [],
        stylePack: styleStore.getStyle(entry.stylePackId)
      };
    }

    const { scan, subtitles, legacySb } = scanProject(entry.dirPath);
    const brief = loadBrief(entry.dirPath, legacySb);
    const planMd = loadPlanMd(entry.dirPath);
    const reviewPins = loadReviewPins(entry.dirPath, legacySb);
    const stylePack = styleStore.getStyle(entry.stylePackId);

    return { entry, scan, brief, planMd, subtitles, reviewPins, stylePack };
  }

  function getUploadTarget(projectId, kind, fileName) {
    const entry = getEntry(projectId);
    const cleanName = sanitizeFileName(fileName, kind === 'srt' ? 'subtitles.srt' : 'media.mp4');
    const subDir = kind === 'aroll' ? 'assets/aroll' : kind === 'srt' ? 'assets/subtitles' : 'assets/broll';
    const targetDir = path.join(entry.dirPath, subDir);
    ensureDir(targetDir);

    // 替换 A-roll 或 SRT 时，清理该专用目录下旧文件避免残留歧义
    if (kind === 'aroll' || kind === 'srt') {
      for (const f of listFilesShallow(targetDir)) {
        try {
          fs.unlinkSync(f.abs);
        } catch {}
      }
    }
    return path.join(targetDir, cleanName);
  }

  function deleteProjectFile(projectId, relPath) {
    const entry = getEntry(projectId);
    const abs = safePathWithin(entry.dirPath, relPath);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new Error('目标文件不存在');
    }
    fs.unlinkSync(abs);
    updateProjectEntry(projectId, {});
    return getProjectDetail(projectId);
  }

  function syncProjectSpecs(projectId) {
    const detail = getProjectDetail(projectId);
    if (detail.stylePack) {
      writeDesignTokens(detail.entry.dirPath, detail.stylePack);
    }
    const kitSync = styleStore.syncKitToProject(detail.entry.stylePackId, detail.entry.dirPath);
    return { detail, kitSync };
  }

  return {
    getLastProjectParentDir,
    listProjects,
    getEntry,
    getProjectDetail,
    createProject,
    mountProject,
    updateProjectEntry,
    removeProjectFromIndex,
    saveBrief,
    saveReviewPins,
    getUploadTarget,
    deleteProjectFile,
    syncProjectSpecs
  };
}
