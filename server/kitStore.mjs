/**
 * server/kitStore.mjs — 按 StylePack 独立打包的「零幻觉代码素材库」存储与工程同步
 * 目录结构：data/style-kits/<safeStylePackId>/kit.json + files/<assetId>.(svg|tsx|html)
 * 严格遵循安全红线：所有 SVG 预览与纯 SVG 代码均做白名单清洗（拦截 script/on*=/foreignObject/外链）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const VALID_CATEGORIES = new Set(['sticker', 'icon', 'card', 'title', 'transition', 'bg']);
const VALID_FORMATS = new Set(['svg', 'tsx', 'html']);
const VALID_ENGINES = new Set(['universal', 'remotion', 'hyperframes']);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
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

export function safeStyleId(stylePackId) {
  const clean = String(stylePackId || 'default')
    .trim()
    .replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return clean || 'default';
}

/**
 * 服务端严格 SVG 清洗（与前端 src/schema.js 同级安全底线）：
 * 禁止 <script>、<foreignObject>、<iframe>、<object>、<embed>、on*= 事件、javascript:/data: 外链。
 */
export function sanitizeSvgServer(rawSvg) {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let s = rawSvg.trim();
  const svgMatch = s.match(/<svg[\s\S]*<\/svg>/i);
  if (!svgMatch) return '';
  s = svgMatch[0];

  // 移除危险标签及内容
  s = s.replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)\b[^>]*\/?>/gi, '');
  // 移除内联事件处理属性 on*=
  s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // 移除外部 URL 与 javascript: / data:
  s = s.replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:https?:|\/\/|javascript:|data:)[^"]*"|'\s*(?:https?:|\/\/|javascript:|data:)[^']*')/gi, '');
  s = s.replace(/url\(\s*['"]?\s*(?:https?:|\/\/|javascript:|data:)[^)]*\)/gi, 'none');
  // 禁止 @import
  s = s.replace(/@import[^;]*;?/gi, '');

  // 确保 svg 标签带 xmlns 方便浏览器稳定渲染
  if (!/\bxmlns\s*=/i.test(s.slice(0, 200))) {
    s = s.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return s.trim();
}

export function createKitStore(rootDir) {
  const kitsRoot = path.join(rootDir, 'data', 'style-kits');
  ensureDir(kitsRoot);

  function getKitDir(stylePackId) {
    return path.join(kitsRoot, safeStyleId(stylePackId));
  }

  function getKitJsonPath(stylePackId) {
    return path.join(getKitDir(stylePackId), 'kit.json');
  }

  function loadKitMeta(stylePackId) {
    const data = readJsonSafe(getKitJsonPath(stylePackId), null);
    if (!data || !Array.isArray(data.assets)) {
      return {
        version: '1.0',
        stylePackId: String(stylePackId || ''),
        stylePackName: '',
        assets: []
      };
    }
    return data;
  }

  function saveKitMeta(stylePackId, kitData) {
    writeJsonAtomic(getKitJsonPath(stylePackId), kitData);
  }

  /**
   * 获取指定模板的完整素材列表（含源码内容供前端查看/编辑）
   */
  function listKit(stylePackId) {
    const kitDir = getKitDir(stylePackId);
    const meta = loadKitMeta(stylePackId);
    const assets = meta.assets.map((a) => {
      let code = '';
      if (a.codeRelPath) {
        const abs = path.resolve(kitDir, a.codeRelPath);
        if (abs.startsWith(path.resolve(kitDir) + path.sep) && fs.existsSync(abs)) {
          try {
            code = fs.readFileSync(abs, 'utf8');
          } catch {}
        }
      }
      return {
        ...a,
        code
      };
    });
    return {
      ...meta,
      stylePackId: String(stylePackId || ''),
      assets
    };
  }

  /**
   * 批量或单条添加代码素材到指定模板库
   */
  function addAssets(stylePackId, stylePackName, rawItems) {
    const items = Array.isArray(rawItems) ? rawItems : [rawItems];
    const kitDir = getKitDir(stylePackId);
    const filesDir = path.join(kitDir, 'files');
    ensureDir(filesDir);

    const meta = loadKitMeta(stylePackId);
    if (stylePackName) meta.stylePackName = String(stylePackName);

    const added = [];
    for (const raw of items) {
      if (!raw || typeof raw !== 'object') continue;
      const format = VALID_FORMATS.has(raw.format) ? raw.format : 'svg';
      const category = VALID_CATEGORIES.has(raw.category) ? raw.category : 'sticker';
      const engine = VALID_ENGINES.has(raw.engine)
        ? raw.engine
        : format === 'tsx'
          ? 'remotion'
          : format === 'html'
            ? 'hyperframes'
            : 'universal';

      let code = String(raw.code || '').trim();
      let previewSvg = sanitizeSvgServer(raw.previewSvg || (format === 'svg' ? code : ''));
      if (format === 'svg') {
        code = sanitizeSvgServer(code || previewSvg);
        if (!code) continue;
        if (!previewSvg) previewSvg = code;
      } else if (!code) {
        continue;
      }

      const id = 'kit-' + crypto.randomBytes(4).toString('hex');
      const ext = format === 'tsx' ? '.tsx' : format === 'html' ? '.html' : '.svg';
      const codeRelPath = `files/${id}${ext}`;
      fs.writeFileSync(path.join(kitDir, codeRelPath), code + '\n', 'utf8');

      const tags = Array.isArray(raw.tags)
        ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : String(raw.tags || '')
            .split(/[,，\s]+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 8);

      const entry = {
        id,
        name: String(raw.name || '未命名素材').trim().slice(0, 48),
        category,
        format,
        engine,
        tags,
        description: String(raw.description || '').trim().slice(0, 240),
        previewSvg,
        codeRelPath,
        enabled: raw.enabled !== false,
        sourceProject: String(raw.sourceProject || '').trim().slice(0, 80),
        createdAt: new Date().toISOString()
      };

      meta.assets.unshift(entry);
      added.push({ ...entry, code });
    }

    saveKitMeta(stylePackId, meta);
    return { kit: listKit(stylePackId), added };
  }

  function updateAsset(stylePackId, assetId, patch) {
    const kitDir = getKitDir(stylePackId);
    const meta = loadKitMeta(stylePackId);
    const idx = meta.assets.findIndex((a) => a.id === assetId);
    if (idx === -1) throw new Error('素材不存在');

    const cur = meta.assets[idx];
    const next = { ...cur };

    if (patch.name !== undefined) next.name = String(patch.name || cur.name).trim().slice(0, 48);
    if (patch.category !== undefined && VALID_CATEGORIES.has(patch.category)) next.category = patch.category;
    if (patch.description !== undefined) next.description = String(patch.description || '').trim().slice(0, 240);
    if (patch.enabled !== undefined) next.enabled = Boolean(patch.enabled);
    if (patch.tags !== undefined) {
      next.tags = Array.isArray(patch.tags)
        ? patch.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : String(patch.tags || '')
            .split(/[,，\s]+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 8);
    }

    if (patch.code !== undefined) {
      let cleanCode = String(patch.code || '').trim();
      if (cur.format === 'svg') {
        cleanCode = sanitizeSvgServer(cleanCode);
        if (!cleanCode) throw new Error('SVG 代码无效或被安全策略拦截');
        next.previewSvg = cleanCode;
      }
      if (cur.codeRelPath) {
        fs.writeFileSync(path.join(kitDir, cur.codeRelPath), cleanCode + '\n', 'utf8');
      }
    }
    if (patch.previewSvg !== undefined && cur.format !== 'svg') {
      next.previewSvg = sanitizeSvgServer(patch.previewSvg);
    }

    meta.assets[idx] = next;
    saveKitMeta(stylePackId, meta);
    return listKit(stylePackId);
  }

  function deleteAsset(stylePackId, assetId) {
    const kitDir = getKitDir(stylePackId);
    const meta = loadKitMeta(stylePackId);
    const target = meta.assets.find((a) => a.id === assetId);
    if (!target) throw new Error('素材不存在');

    if (target.codeRelPath) {
      const abs = path.resolve(kitDir, target.codeRelPath);
      if (abs.startsWith(path.resolve(kitDir) + path.sep) && fs.existsSync(abs)) {
        try {
          fs.unlinkSync(abs);
        } catch {}
      }
    }

    meta.assets = meta.assets.filter((a) => a.id !== assetId);
    saveKitMeta(stylePackId, meta);
    return listKit(stylePackId);
  }

  /**
   * 开工/出分镜前：把当前模板已启用的代码素材同步打包进 <projectDir>/specs/template-kit/
   * 生成 manifest.json + 每个素材源码文件，确保 AI 零幻觉 import/复用。
   */
  function syncKitToProject(stylePackId, projectDir) {
    const destRoot = path.join(projectDir, 'specs', 'template-kit');
    if (!stylePackId) {
      return { count: 0, destRoot, manifest: null };
    }

    const kit = listKit(stylePackId);
    const enabled = kit.assets.filter((a) => a.enabled !== false && a.code);

    if (fs.existsSync(destRoot)) {
      fs.rmSync(destRoot, { recursive: true, force: true });
    }
    if (enabled.length === 0) {
      return { count: 0, destRoot, manifest: null };
    }

    ensureDir(destRoot);
    const manifestAssets = [];
    const usedNames = new Set();

    for (const a of enabled) {
      const ext = a.format === 'tsx' ? '.tsx' : a.format === 'html' ? '.html' : '.svg';
      const baseSlug = String(a.name || a.id)
        .replace(/[<>:"/\\|?*\s]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 36) || a.id;
      let fileName = `${baseSlug}${ext}`;
      let seq = 2;
      while (usedNames.has(fileName.toLowerCase())) {
        fileName = `${baseSlug}_${seq++}${ext}`;
      }
      usedNames.add(fileName.toLowerCase());

      fs.writeFileSync(path.join(destRoot, fileName), a.code + '\n', 'utf8');
      manifestAssets.push({
        id: a.id,
        name: a.name,
        category: a.category,
        format: a.format,
        engine: a.engine,
        tags: a.tags || [],
        description: a.description || '',
        file: `specs/template-kit/${fileName}`
      });
    }

    const manifest = {
      version: '1.0',
      stylePackId: kit.stylePackId,
      stylePackName: kit.stylePackName,
      syncedAt: new Date().toISOString(),
      usagePolicy: '同类元素优先直接 import/复用这些确定性代码素材以保持零幻觉与风格统一；若当前镜头有新情绪或新创意需求，也完全允许按 StylePack 风格自由重画。',
      assets: manifestAssets
    };
    writeJsonAtomic(path.join(destRoot, 'manifest.json'), manifest);
    return { count: manifestAssets.length, destRoot, manifest };
  }

  return {
    kitsRoot,
    listKit,
    addAssets,
    updateAsset,
    deleteAsset,
    syncKitToProject
  };
}
