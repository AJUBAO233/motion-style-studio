/**
 * server/projectStore.mjs — 工程目录管理、自动扫描、SRT解析、Storyboard 读写与导演偏好库持久化
 * 纯 Node 内置模块，零第三方依赖。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readDocumentPreview } from './docReader.mjs';

const VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.aac', '.ogg']);
const DOC_EXTS = new Set(['.docx', '.xlsx', '.pdf', '.md', '.txt', '.csv']);
const SKIP_DOC_NAMES = new Set(['agents.md', 'claude.md', 'readme.md']);
const SKIP_DIRS = new Set(['node_modules', '.git', '.hyperframes', '.studio-tmp', 'dist', 'build', 'out']);

const DEFAULT_CHOREOGRAPHY_RULES = `# CHOREOGRAPHY_RULES — 创作自由与画质底线

> 本工程默认**不设固定构图套路**（不强制三态、不限制贴片坐标、不限制全屏切画布时长）。请像顶流 B 站 / YouTube 动效剪辑师一样，围绕口播情绪与内容节奏大胆发挥视觉创意！

## 仅需守住的四条底线
1. **风格灵魂统一**：视觉配色、描边质感、字体气质和动效手感忠实呼应 \`specs/DESIGN_TOKENS.json\`（StylePack）。
2. **音画精准咬合**：人声口播音频全程连贯不断层；关键视觉冲击、字幕重音、贴纸弹出和转场紧贴口播起音节奏。
3. **尊重用户实拍 B-roll**：\`specs/storyboard.json\` 中 \`brollTrack\` 已绑定的真实素材按用户指定的起止时间与裁剪入点呈现。
4. **画面干净可读**：避免文字互相重叠、超出画布被裁切或对比度过低导致看不清；其余构图、开场冲击、表情贴纸、满屏大字、缩放调度与转场玩法**完全放开自由发挥**。
`;

const STARTER_PREFERENCES = [];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmp = filePath + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function slugify(input) {
  const clean = String(input || 'episode')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'episode-' + Date.now().toString(36);
}

export function sanitizeFolderName(input) {
  const clean = String(input || '新视频工程')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 64);
  return clean || 'episode-' + Date.now().toString(36);
}

/**
 * 解析标准 SRT 字幕文件 -> [{ id, startSec, endSec, text, highlights }]
 */
export function parseSrt(srtText) {
  if (!srtText || typeof srtText !== 'string') return [];
  const normalized = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const result = [];

  const toSec = (h, m, s, ms) =>
    Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    let timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const match = lines[timeLineIdx].match(
      /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/
    );
    if (!match) continue;

    const startSec = Number(toSec(match[1], match[2], match[3], match[4].padEnd(3, '0')).toFixed(3));
    const endSec = Number(toSec(match[5], match[6], match[7], match[8].padEnd(3, '0')).toFixed(3));
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();
    if (!text) continue;

    result.push({
      id: result.length + 1,
      startSec,
      endSec,
      text,
      highlights: []
    });
  }
  return result;
}

export function createProjectStore(rootDir) {
  const dataDir = path.join(rootDir, 'data');
  const defaultExternalParent = path.resolve(rootDir, '..');
  const indexFile = path.join(dataDir, 'workspace-index.json');
  const prefsFile = path.join(dataDir, 'preferences.json');
  const prefsMdFile = path.join(dataDir, 'PREFERENCES.md');

  ensureDir(dataDir);

  // 初始化偏好库
  if (!fs.existsSync(prefsFile)) {
    writeJsonAtomic(prefsFile, { version: '1.0', items: STARTER_PREFERENCES });
    syncPreferencesMarkdown(STARTER_PREFERENCES);
  } else if (!fs.existsSync(prefsMdFile)) {
    const existing = readJsonSafe(prefsFile, { items: STARTER_PREFERENCES });
    syncPreferencesMarkdown(existing.items || []);
  }

  // 初始化工程索引（若检测到同级 ai动效包装测试2，自动注册为默认示例工程）
  if (!fs.existsSync(indexFile)) {
    const initial = [];
    const sampleDir = path.resolve(rootDir, '..', 'ai动效包装测试2');
    if (fs.existsSync(sampleDir) && fs.statSync(sampleDir).isDirectory()) {
      initial.push({
        id: 'ai-motion-test-2',
        name: 'ai动效包装测试2（已挂载）',
        dirPath: sampleDir,
        managed: false,
        engine: 'remotion',
        stylePackId: 'starlight-cel',
        stylePackName: '星海赛璐璐 · 暖纸漫绘',
        conversationId: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    }
    writeJsonAtomic(indexFile, { version: '1.0', projects: initial });
  }

  function syncPreferencesMarkdown(items) {
    const enabled = (items || []).filter((it) => it && it.enabled !== false);
    const globals = enabled.filter((it) => it.scope !== 'style');
    const byStyle = new Map();
    for (const it of enabled.filter((x) => x.scope === 'style')) {
      const key = it.stylePackName || it.stylePackId || '未命名模板';
      if (!byStyle.has(key)) byStyle.set(key, []);
      byStyle.get(key).push(it);
    }

    const lines = [
      '# PREFERENCES — 阿聚导演个人偏好与习惯库',
      '',
      '> 本文件由「阿聚动效导演工作台」自动同步维护。AI 在生成分镜、开工制作和局部改稿时必须严格遵守以下生效规则。',
      '',
      '## 一、全局频道习惯（所有视频生效）'
    ];
    if (globals.length === 0) {
      lines.push('- （暂无启用的全局习惯）');
    } else {
      for (const g of globals) {
        lines.push(`- **[${g.category || '通用'}] ${g.title}**：${g.rule}`);
      }
    }

    lines.push('', '## 二、单模板专属习惯');
    if (byStyle.size === 0) {
      lines.push('- （暂无启用的模板专属习惯）');
    } else {
      for (const [styleName, rules] of byStyle.entries()) {
        lines.push(`### 模板：${styleName}`);
        for (const r of rules) {
          lines.push(`- **[${r.category || '风格'}] ${r.title}**：${r.rule}`);
        }
      }
    }

    fs.writeFileSync(prefsMdFile, lines.join('\n') + '\n', 'utf8');
  }

  function loadIndexData() {
    const data = readJsonSafe(indexFile, {
      version: '1.0',
      lastProjectParentDir: defaultExternalParent,
      projects: []
    });
    return {
      version: data.version || '1.0',
      lastProjectParentDir: data.lastProjectParentDir || defaultExternalParent,
      projects: Array.isArray(data.projects) ? data.projects : []
    };
  }

  function loadIndex() {
    return loadIndexData().projects;
  }

  function saveIndex(projects, extraPatch) {
    const prev = loadIndexData();
    writeJsonAtomic(indexFile, {
      version: '1.0',
      lastProjectParentDir:
        extraPatch && extraPatch.lastProjectParentDir !== undefined
          ? extraPatch.lastProjectParentDir
          : prev.lastProjectParentDir,
      projects
    });
  }

  function getLastProjectParentDir() {
    return loadIndexData().lastProjectParentDir || defaultExternalParent;
  }

  function getProjectEntry(projectId) {
    return loadIndex().find((p) => p.id === projectId) || null;
  }

  function updateProjectEntry(projectId, patch) {
    const projects = loadIndex();
    const idx = projects.findIndex((p) => p.id === projectId);
    if (idx === -1) return null;
    projects[idx] = {
      ...projects[idx],
      ...patch,
      updatedAt: new Date().toISOString()
    };
    saveIndex(projects);
    return projects[idx];
  }

  function resolveInsideProject(dirPath, relPath) {
    const cleanRel = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const resolved = path.resolve(dirPath, cleanRel);
    const rootNorm = path.resolve(dirPath);
    if (resolved !== rootNorm && !resolved.startsWith(rootNorm + path.sep)) {
      throw new Error('非法路径越界访问');
    }
    return resolved;
  }

  function scanDirectoryAssets(dirPath) {
    const assets = [];
    const srtFiles = [];
    const scriptFiles = [];
    const outputVideos = [];
    let remotionDir = '';
    let hyperframesDir = '';

    if (!fs.existsSync(dirPath)) {
      return { assets, srtFiles, scriptFiles, outputVideos, remotionDir, hyperframesDir };
    }

    // 扫描顶层子目录识别引擎目录（多个候选时优先选最近修改的）与输出目录
    const topEntries = fs.readdirSync(dirPath, { withFileTypes: true });
    const engineDirs = new Set();
    let remotionBestMtime = -1;
    let hfBestMtime = -1;
    for (const ent of topEntries) {
      if (!ent.isDirectory()) continue;
      const subPath = path.join(dirPath, ent.name);
      if (ent.name === 'out') {
        try {
          for (const outFile of fs.readdirSync(subPath)) {
            const ext = path.extname(outFile).toLowerCase();
            if (VIDEO_EXTS.has(ext)) {
              const full = path.join(subPath, outFile);
              const stat = fs.statSync(full);
              outputVideos.push({
                name: outFile,
                relPath: 'out/' + outFile,
                size: stat.size,
                mtimeMs: stat.mtimeMs
              });
            }
          }
        } catch {}
        continue;
      }

      if (fs.existsSync(path.join(subPath, 'package.json'))) {
        const pkg = readJsonSafe(path.join(subPath, 'package.json'), {});
        const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
        if (deps.remotion || deps['@remotion/cli']) {
          engineDirs.add(ent.name);
          const mtime = fs.statSync(subPath).mtimeMs;
          if (mtime > remotionBestMtime) {
            remotionBestMtime = mtime;
            remotionDir = ent.name;
          }
        }
      }
      if (fs.existsSync(path.join(subPath, 'hyperframes.json'))) {
        engineDirs.add(ent.name);
        const mtime = fs.statSync(subPath).mtimeMs;
        if (mtime > hfBestMtime) {
          hfBestMtime = mtime;
          hyperframesDir = ent.name;
        }
      }
    }

    // 递归扫描素材（深度 <= 2，跳过引擎代码和 node_modules）
    const walk = (curDir, depth) => {
      if (depth > 2) return;
      let entries = [];
      try {
        entries = fs.readdirSync(curDir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const ent of entries) {
        const full = path.join(curDir, ent.name);
        const rel = path.relative(dirPath, full).replace(/\\/g, '/');
        if (ent.isDirectory()) {
          if (SKIP_DIRS.has(ent.name)) continue;
          if (engineDirs.has(ent.name)) continue;
          if (ent.name === 'specs') continue;
          walk(full, depth + 1);
          continue;
        }
        const ext = path.extname(ent.name).toLowerCase();
        const stat = fs.statSync(full);
        if (ext === '.srt') {
          srtFiles.push({ name: ent.name, relPath: rel, size: stat.size, mtimeMs: stat.mtimeMs });
        } else if (DOC_EXTS.has(ext) && !SKIP_DOC_NAMES.has(ent.name.toLowerCase())) {
          scriptFiles.push({
            name: ent.name,
            relPath: rel,
            ext,
            kind: ext === '.docx' ? 'docx' : ext === '.xlsx' ? 'xlsx' : ext === '.pdf' ? 'pdf' : 'text',
            size: stat.size,
            mtimeMs: stat.mtimeMs
          });
        } else if (VIDEO_EXTS.has(ext)) {
          assets.push({
            name: ent.name,
            relPath: rel,
            kind: 'video',
            size: stat.size,
            mtimeMs: stat.mtimeMs
          });
        } else if (IMAGE_EXTS.has(ext)) {
          assets.push({
            name: ent.name,
            relPath: rel,
            kind: 'image',
            size: stat.size,
            mtimeMs: stat.mtimeMs
          });
        } else if (AUDIO_EXTS.has(ext)) {
          assets.push({
            name: ent.name,
            relPath: rel,
            kind: 'audio',
            size: stat.size,
            mtimeMs: stat.mtimeMs
          });
        }
      }
    };

    walk(dirPath, 0);
    outputVideos.sort((a, b) => b.mtimeMs - a.mtimeMs);
    scriptFiles.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return { assets, srtFiles, scriptFiles, outputVideos, remotionDir, hyperframesDir };
  }

  /**
   * 将任意已有或新建的 storyboard.json 规范化为工作台统一数据结构（向后兼容 ai动效包装测试2）
   */
  function normalizeStoryboard(raw, scan, dirPath) {
    const sb = raw && typeof raw === 'object' ? JSON.parse(JSON.stringify(raw)) : {};

    // 1. 解析 A-roll 视频路径（若已有 storyboard 显式设为空字符串，不强行抢占其他素材）
    const hasExplicitARoll = Boolean(raw && Object.prototype.hasOwnProperty.call(raw, 'aRollPath'));
    let aRollPath = sb.aRollPath || '';
    if (aRollPath) {
      const checkAbs = path.resolve(dirPath, aRollPath);
      if (!fs.existsSync(checkAbs)) aRollPath = '';
    }
    if (!aRollPath && !hasExplicitARoll && sb.sourceVideo) {
      // 兼容 specs/storyboard.json 里的 "../shared_media/talking_head_h264.mp4"
      const candidateFromSpecs = path.resolve(dirPath, 'specs', sb.sourceVideo);
      if (fs.existsSync(candidateFromSpecs)) {
        aRollPath = path.relative(dirPath, candidateFromSpecs).replace(/\\/g, '/');
      }
    }
    if (!aRollPath && !hasExplicitARoll) {
      const videoAssets = scan.assets.filter((a) => a.kind === 'video');
      const preferred =
        videoAssets.find((a) => /口播|talking|a-?roll/i.test(a.name)) || videoAssets[0];
      aRollPath = preferred ? preferred.relPath : '';
    }
    sb.aRollPath = aRollPath;

    // 2. 字幕：若 storyboard 尚未初始化字幕，自动读取工程内第一个 .srt
    const hasExplicitSubs = Boolean(raw && Array.isArray(raw.subtitles));
    if (sb.srtPath) {
      const srtAbs = path.resolve(dirPath, sb.srtPath);
      if (!fs.existsSync(srtAbs)) {
        sb.srtPath = '';
      }
    }
    if (!Array.isArray(sb.subtitles) || (sb.subtitles.length === 0 && !hasExplicitSubs)) {
      if (scan.srtFiles.length > 0) {
        try {
          const srtContent = fs.readFileSync(path.join(dirPath, scan.srtFiles[0].relPath), 'utf8');
          sb.subtitles = parseSrt(srtContent);
          sb.srtPath = scan.srtFiles[0].relPath;
        } catch {
          sb.subtitles = [];
        }
      } else {
        sb.subtitles = [];
      }
    }

    // 3. 分镜列表
    if (!Array.isArray(sb.scenes)) {
      sb.scenes = [];
    }

    // 4. 估算总时长
    if (!sb.durationSec || Number(sb.durationSec) <= 0) {
      const maxSub = sb.subtitles.reduce((m, s) => Math.max(m, Number(s.endSec) || 0), 0);
      const maxScene = sb.scenes.reduce((m, s) => Math.max(m, Number(s.end_sec) || 0), 0);
      sb.durationSec = Number(Math.max(maxSub, maxScene, 15).toFixed(2));
    }
    sb.fps = Number(sb.fps) || 30;

    // 5. B-roll 轨：若不存在则从已有 scenes[].events[].asset 自动推导初始化！
    if (!Array.isArray(sb.brollTrack)) {
      const derived = [];
      const findAssetRel = (assetName) => {
        if (!assetName) return '';
        const clean = String(assetName).replace(/\\/g, '/');
        const exact = scan.assets.find((a) => a.relPath === clean || a.name === path.basename(clean));
        return exact ? exact.relPath : clean;
      };

      for (const scene of sb.scenes) {
        const events = Array.isArray(scene.events) ? scene.events : [];
        for (const ev of events) {
          if (ev.asset) {
            const rel = findAssetRel(ev.asset);
            const assetMeta = scan.assets.find((a) => a.relPath === rel);
            const start = Number(ev.at_sec ?? scene.start_sec ?? 0);
            const end = Number(scene.end_sec ?? start + 2.5);
            const isBrowser = /scroll|browser|website|demo/i.test(String(ev.component || ''));
            derived.push({
              id: 'br-' + derived.length + '-' + crypto.randomBytes(2).toString('hex'),
              label: ev.caption || ev.title || path.basename(rel),
              assetPath: rel,
              assetKind: assetMeta ? assetMeta.kind : (VIDEO_EXTS.has(path.extname(rel).toLowerCase()) ? 'video' : 'image'),
              startSec: Number(start.toFixed(2)),
              endSec: Number(Math.max(end, start + 0.5).toFixed(2)),
              sourceStartSec: 0,
              displayMode: isBrowser ? 'browser-frame' : 'card',
              isPlaceholder: false,
              placeholderDesc: '',
              lockedByUser: false,
              notes: ev.component ? `关联组件：${ev.component}` : ''
            });
          }
        }
      }
      sb.brollTrack = derived;
    }

    // 6. 审片打点批注列表
    if (!Array.isArray(sb.reviewPins)) {
      sb.reviewPins = [];
    }

    // 7. 用户快捷补充说明 & 资料袋停用列表（默认工程内所有扫描到的脚本/策划文档均启用喂给 AI）
    if (typeof sb.scriptNotes !== 'string') {
      sb.scriptNotes = '';
    }
    if (!Array.isArray(sb.disabledScriptFiles)) {
      sb.disabledScriptFiles = [];
    }

    return sb;
  }

  function loadProjectDetail(projectId) {
    const entry = getProjectEntry(projectId);
    if (!entry) return null;
    const exists = fs.existsSync(entry.dirPath);
    if (!exists) {
      return { entry, exists: false, scan: null, storyboard: null, stylePack: null };
    }

    const scan = scanDirectoryAssets(entry.dirPath);
    const sbPath = path.join(entry.dirPath, 'specs', 'storyboard.json');
    const rawSb = readJsonSafe(sbPath, null);
    const storyboard = normalizeStoryboard(rawSb, scan, entry.dirPath);

    const stylePath = path.join(entry.dirPath, 'specs', 'DESIGN_TOKENS.json');
    const stylePack = readJsonSafe(stylePath, null);

    return {
      entry,
      exists: true,
      scan,
      storyboard,
      stylePack
    };
  }

  function createProject({ name, parentDir, engine, stylePack }) {
    const cleanParent = String(parentDir || '').trim();
    if (!cleanParent) {
      throw new Error('请先选择新工程要存放的本地文件夹位置');
    }
    const resolvedParent = path.resolve(cleanParent);
    ensureDir(resolvedParent);

    const baseName = sanitizeFolderName(name);
    let dirName = baseName;
    let targetDir = path.join(resolvedParent, dirName);
    if (fs.existsSync(targetDir)) {
      dirName = `${baseName}-${Date.now().toString(36).slice(-4)}`;
      targetDir = path.join(resolvedParent, dirName);
    }

    ensureDir(path.join(targetDir, 'media'));
    ensureDir(path.join(targetDir, 'specs'));
    ensureDir(path.join(targetDir, 'out'));

    fs.writeFileSync(path.join(targetDir, 'specs', 'CHOREOGRAPHY_RULES.md'), DEFAULT_CHOREOGRAPHY_RULES, 'utf8');
    if (stylePack) {
      writeJsonAtomic(path.join(targetDir, 'specs', 'DESIGN_TOKENS.json'), stylePack);
    }

    const initialSb = {
      project: dirName,
      styleTokenRef: './DESIGN_TOKENS.json',
      aRollPath: '',
      srtPath: '',
      fps: 30,
      durationSec: 15,
      subtitles: [],
      scenes: [],
      brollTrack: [],
      reviewPins: [],
      scriptNotes: ''
    };
    writeJsonAtomic(path.join(targetDir, 'specs', 'storyboard.json'), initialSb);

    const entry = {
      id: 'proj-' + crypto.randomBytes(4).toString('hex'),
      name: String(name || dirName).trim(),
      dirPath: targetDir,
      managed: true,
      engine: engine === 'hyperframes' ? 'hyperframes' : 'remotion',
      stylePackId: stylePack ? stylePack.id || '' : '',
      stylePackName: stylePack ? stylePack.name || '' : '',
      conversationId: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const projects = loadIndex();
    projects.unshift(entry);
    saveIndex(projects, { lastProjectParentDir: resolvedParent });
    return loadProjectDetail(entry.id);
  }

  function deleteProjectFile(projectId, relPath) {
    const entry = getProjectEntry(projectId);
    if (!entry) throw new Error('工程不存在');
    const relNorm = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!relNorm) throw new Error('缺少文件路径');

    const firstSeg = relNorm.split('/')[0];
    if (firstSeg === 'specs' || firstSeg === 'node_modules' || firstSeg === '.git' || firstSeg === '.studio-tmp') {
      throw new Error('不允许删除工程核心配置目录文件');
    }

    const absPath = resolveInsideProject(entry.dirPath, relNorm);
    const ext = path.extname(absPath).toLowerCase();
    const allowedExt =
      VIDEO_EXTS.has(ext) ||
      IMAGE_EXTS.has(ext) ||
      AUDIO_EXTS.has(ext) ||
      ext === '.srt' ||
      DOC_EXTS.has(ext);
    if (!allowedExt) {
      throw new Error('仅支持删除音视频、图片、字幕或脚本文档文件');
    }

    if (fs.existsSync(absPath)) {
      const stat = fs.statSync(absPath);
      if (!stat.isFile()) throw new Error('目标不是普通文件');
      fs.unlinkSync(absPath);
    }

    // 同步清理 storyboard.json 里的引用，防止悬空路径
    const sbPath = path.join(entry.dirPath, 'specs', 'storyboard.json');
    const detail = loadProjectDetail(projectId);
    if (detail && detail.storyboard) {
      const sb = detail.storyboard;
      let changed = false;

      if (sb.aRollPath === relNorm) {
        sb.aRollPath = '';
        if (sb.sourceVideo) delete sb.sourceVideo;
        changed = true;
      } else if (sb.sourceVideo) {
        const cand = path.resolve(entry.dirPath, 'specs', sb.sourceVideo);
        if (path.resolve(cand).toLowerCase() === path.resolve(absPath).toLowerCase()) {
          sb.aRollPath = '';
          delete sb.sourceVideo;
          changed = true;
        }
      }

      if (ext === '.srt' && (sb.srtPath === relNorm || !sb.srtPath)) {
        sb.srtPath = '';
        sb.subtitles = [];
        changed = true;
      }

      if (sb.scriptPath === relNorm) {
        sb.scriptPath = '';
        changed = true;
      }

      if (Array.isArray(sb.disabledScriptFiles)) {
        const nextDis = sb.disabledScriptFiles.filter((p) => p !== relNorm);
        if (nextDis.length !== sb.disabledScriptFiles.length) {
          sb.disabledScriptFiles = nextDis;
          changed = true;
        }
      }

      if (Array.isArray(sb.brollTrack)) {
        const nextBroll = sb.brollTrack.filter((b) => b.assetPath !== relNorm);
        if (nextBroll.length !== sb.brollTrack.length) {
          sb.brollTrack = nextBroll;
          changed = true;
        }
      }

      if (changed || fs.existsSync(sbPath)) {
        saveStoryboard(projectId, sb);
      }
    }

    return loadProjectDetail(projectId);
  }

  function readProjectDocument(projectId, relPath, maxChars = 16000) {
    const entry = getProjectEntry(projectId);
    if (!entry) throw new Error('工程不存在');
    const relNorm = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const absPath = resolveInsideProject(entry.dirPath, relNorm);
    if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
      throw new Error('文档文件不存在');
    }
    const result = readDocumentPreview(absPath, maxChars);
    return {
      name: path.basename(absPath),
      relPath: relNorm,
      ...result
    };
  }

  function activateSrtFile(projectId, relPath) {
    const entry = getProjectEntry(projectId);
    if (!entry) throw new Error('工程不存在');
    const relNorm = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const absPath = resolveInsideProject(entry.dirPath, relNorm);
    if (!fs.existsSync(absPath)) throw new Error('字幕文件不存在');

    const srtText = fs.readFileSync(absPath, 'utf8');
    const subs = parseSrt(srtText);
    const detail = loadProjectDetail(projectId);
    if (detail && detail.storyboard) {
      detail.storyboard.srtPath = relNorm;
      detail.storyboard.subtitles = subs;
      const maxSub = subs.reduce((m, s) => Math.max(m, s.endSec), 0);
      if (maxSub > 0) {
        detail.storyboard.durationSec = Number(Math.max(detail.storyboard.durationSec || 0, maxSub).toFixed(2));
      }
      saveStoryboard(projectId, detail.storyboard);
    }
    return loadProjectDetail(projectId);
  }

  function mountProject({ dirPath, name, engine }) {
    const resolved = path.resolve(String(dirPath || '').trim());
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`目录不存在：${resolved}`);
    }

    const projects = loadIndex();
    const existing = projects.find((p) => path.resolve(p.dirPath).toLowerCase() === resolved.toLowerCase());
    if (existing) {
      return loadProjectDetail(existing.id);
    }

    const entry = {
      id: 'proj-' + crypto.randomBytes(4).toString('hex'),
      name: String(name || path.basename(resolved)).trim(),
      dirPath: resolved,
      managed: false,
      engine: engine === 'hyperframes' ? 'hyperframes' : 'remotion',
      stylePackId: '',
      stylePackName: '',
      conversationId: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    projects.unshift(entry);
    saveIndex(projects);
    return loadProjectDetail(entry.id);
  }

  function removeProjectFromIndex(projectId) {
    const projects = loadIndex().filter((p) => p.id !== projectId);
    saveIndex(projects);
  }

  function saveStoryboard(projectId, storyboard) {
    const entry = getProjectEntry(projectId);
    if (!entry) throw new Error('工程不存在');
    const sbPath = path.join(entry.dirPath, 'specs', 'storyboard.json');
    ensureDir(path.dirname(sbPath));
    writeJsonAtomic(sbPath, storyboard);
    updateProjectEntry(projectId, {});
    return storyboard;
  }

  function saveStylePack(projectId, stylePack) {
    const entry = getProjectEntry(projectId);
    if (!entry) throw new Error('工程不存在');
    const stylePath = path.join(entry.dirPath, 'specs', 'DESIGN_TOKENS.json');
    ensureDir(path.dirname(stylePath));
    writeJsonAtomic(stylePath, stylePack);
    updateProjectEntry(projectId, {
      stylePackId: stylePack.id || '',
      stylePackName: stylePack.name || ''
    });
    return stylePack;
  }

  function getPreferences() {
    const data = readJsonSafe(prefsFile, { version: '1.0', items: [] });
    return Array.isArray(data.items) ? data.items : [];
  }

  function savePreferences(items) {
    const clean = Array.isArray(items) ? items : [];
    writeJsonAtomic(prefsFile, { version: '1.0', items: clean });
    syncPreferencesMarkdown(clean);
    return clean;
  }

  function addPreferenceItems(newItems) {
    const current = getPreferences();
    const added = [];
    for (const raw of newItems) {
      const item = {
        id: 'pref-' + crypto.randomBytes(4).toString('hex'),
        scope: raw.scope === 'style' ? 'style' : 'global',
        stylePackId: raw.scope === 'style' ? String(raw.stylePackId || '') : '',
        stylePackName: raw.scope === 'style' ? String(raw.stylePackName || '') : '',
        category: String(raw.category || '剪辑偏好').trim(),
        title: String(raw.title || '新习惯').trim(),
        rule: String(raw.rule || '').trim(),
        enabled: true,
        source: String(raw.source || 'distilled'),
        createdAt: new Date().toISOString()
      };
      if (!item.rule) continue;
      current.unshift(item);
      added.push(item);
    }
    savePreferences(current);
    return { items: current, added };
  }

  function getActivePreferencesFor(stylePackId) {
    return getPreferences().filter((it) => {
      if (it.enabled === false) return false;
      if (it.scope !== 'style') return true;
      return Boolean(stylePackId && it.stylePackId === stylePackId);
    });
  }

  return {
    rootDir,
    dataDir,
    defaultExternalParent,
    prefsMdFile,
    loadIndex,
    getLastProjectParentDir,
    getProjectEntry,
    updateProjectEntry,
    resolveInsideProject,
    loadProjectDetail,
    createProject,
    mountProject,
    removeProjectFromIndex,
    deleteProjectFile,
    readProjectDocument,
    activateSrtFile,
    saveStoryboard,
    saveStylePack,
    getPreferences,
    savePreferences,
    addPreferenceItems,
    getActivePreferencesFor,
    parseSrt
  };
}
