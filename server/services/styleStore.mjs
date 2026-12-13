/**
 * server/services/styleStore.mjs — 风格模板（内置 04/06/07 + 自定义持久化）与按风格独立打包的代码素材库
 * 严格保留服务端 SVG 白名单清洗红线。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BUILTIN_PRESETS, DEFAULT_STYLE_ID, normalizeStylePack } from '../presets.mjs';
import { ensureDir, readJsonSafe, writeJsonAtomic, safePathWithin } from '../utils/fs.mjs';

const VALID_CATEGORIES = new Set(['sticker', 'icon', 'card', 'title', 'transition', 'bg']);
const VALID_FORMATS = new Set(['svg', 'tsx', 'html']);

export function safeStyleId(stylePackId) {
  const clean = String(stylePackId || 'default')
    .trim()
    .replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return clean || 'default';
}

/**
 * 服务端严格 SVG 清洗红线：拦截 script/foreignObject/iframe/on*=/外链/javascript:
 */
export function sanitizeSvgServer(rawSvg) {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  let s = rawSvg.trim();
  const svgMatch = s.match(/<svg[\s\S]*<\/svg>/i);
  if (!svgMatch) return '';
  s = svgMatch[0];

  s = s.replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)\b[^>]*\/?>/gi, '');
  s = s.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*(?:https?:|\/\/|javascript:|data:)[^"]*"|'\s*(?:https?:|\/\/|javascript:|data:)[^']*')/gi, '');
  s = s.replace(/url\(\s*['"]?\s*(?:https?:|\/\/|javascript:|data:)[^)]*\)/gi, 'none');
  s = s.replace(/@import[^;]*;?/gi, '');

  if (!/\bxmlns\s*=/i.test(s.slice(0, 200))) {
    s = s.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  return s.trim();
}

function sanitizeSvgFragmentServer(rawFragment) {
  if (!rawFragment || typeof rawFragment !== 'string') return '';
  const wrapped = sanitizeSvgServer(`<svg xmlns="http://www.w3.org/2000/svg">${rawFragment}</svg>`);
  return wrapped.replace(/^<svg[^>]*>|<\/svg>$/gi, '').trim();
}

export function createStyleStore(rootDir) {
  const dataDir = path.join(rootDir, 'data');
  const customStylesFile = path.join(dataDir, 'styles.json');
  const kitsRoot = path.join(dataDir, 'style-kits');
  ensureDir(kitsRoot);

  function loadCustomStyles() {
    const data = readJsonSafe(customStylesFile, { version: '1.0', items: [] });
    return Array.isArray(data.items)
      ? data.items.map((item) => ({ ...normalizeStylePack(item), builtin: false }))
      : [];
  }

  function saveCustomStyles(items) {
    writeJsonAtomic(customStylesFile, { version: '1.0', items });
  }

  function listStyles() {
    const builtins = BUILTIN_PRESETS.map((p) => ({ ...p, builtin: true }));
    const customs = loadCustomStyles();
    return [...builtins, ...customs];
  }

  function getStyle(styleId) {
    const all = listStyles();
    return all.find((s) => s.id === styleId) || all.find((s) => s.id === DEFAULT_STYLE_ID) || all[0];
  }

  function saveCustomStyle(raw) {
    const existingBuiltin = BUILTIN_PRESETS.find((b) => b.id === raw?.id);
    const normalized = normalizeStylePack({
      ...raw,
      builtin: false,
      id: existingBuiltin || !raw?.id ? `custom-${crypto.randomBytes(4).toString('hex')}` : raw.id
    });
    normalized.svgSlots = {
      canvasOverlaySvg: sanitizeSvgFragmentServer(normalized.svgSlots?.canvasOverlaySvg || ''),
      badgeMarkSvg: sanitizeSvgFragmentServer(normalized.svgSlots?.badgeMarkSvg || ''),
      stampSvg: sanitizeSvgFragmentServer(normalized.svgSlots?.stampSvg || '')
    };
    const customs = loadCustomStyles();
    const idx = customs.findIndex((c) => c.id === normalized.id);
    if (idx === -1) {
      customs.unshift(normalized);
    } else {
      customs[idx] = normalized;
    }
    saveCustomStyles(customs);
    return normalized;
  }

  function deleteCustomStyle(styleId) {
    if (BUILTIN_PRESETS.some((b) => b.id === styleId)) {
      throw new Error('内置精选预设不可删除（你可以克隆另存为个人风格）');
    }
    const customs = loadCustomStyles();
    const next = customs.filter((c) => c.id !== styleId);
    if (next.length === customs.length) throw new Error('未找到该自定义风格');
    saveCustomStyles(next);
    return listStyles();
  }

  /* ==================== 代码素材库（Kit） ==================== */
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
        stylePackName: getStyle(stylePackId)?.name || '',
        assets: []
      };
    }
    return data;
  }

  function saveKitMeta(stylePackId, kitData) {
    writeJsonAtomic(getKitJsonPath(stylePackId), kitData);
  }

  function listKit(stylePackId) {
    const kitDir = getKitDir(stylePackId);
    const meta = loadKitMeta(stylePackId);
    const assets = meta.assets.map((a) => {
      let code = '';
      if (a.codeRelPath) {
        try {
          const abs = safePathWithin(kitDir, a.codeRelPath);
          if (fs.existsSync(abs)) code = fs.readFileSync(abs, 'utf8');
        } catch {}
      }
      return { ...a, code };
    });
    return {
      ...meta,
      stylePackId: String(stylePackId || ''),
      assets
    };
  }

  function addKitAssets(stylePackId, stylePackName, rawItems) {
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
      const engine = format === 'tsx' ? 'remotion' : 'universal';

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

  function updateKitAsset(stylePackId, assetId, patch) {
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
        fs.writeFileSync(safePathWithin(kitDir, cur.codeRelPath), cleanCode + '\n', 'utf8');
      }
    }
    if (patch.previewSvg !== undefined && cur.format !== 'svg') {
      next.previewSvg = sanitizeSvgServer(patch.previewSvg);
    }

    meta.assets[idx] = next;
    saveKitMeta(stylePackId, meta);
    return listKit(stylePackId);
  }

  function deleteKitAsset(stylePackId, assetId) {
    const kitDir = getKitDir(stylePackId);
    const meta = loadKitMeta(stylePackId);
    const target = meta.assets.find((a) => a.id === assetId);
    if (!target) throw new Error('素材不存在');

    if (target.codeRelPath) {
      try {
        const abs = safePathWithin(kitDir, target.codeRelPath);
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
      } catch {}
    }

    meta.assets = meta.assets.filter((a) => a.id !== assetId);
    saveKitMeta(stylePackId, meta);
    return listKit(stylePackId);
  }

  function syncKitToProject(stylePackId, projectDir) {
    const destRoot = path.join(projectDir, 'specs', 'template-kit');
    if (!stylePackId) return { count: 0, destRoot, manifest: null };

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
      const baseSlug =
        String(a.name || a.id)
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
      usagePolicy:
        '同类元素优先 import 复用这些已验证的代码积木，保证零幻觉与频道气质统一；但它们不是牢笼——遇到新内容、新比喻或需要更好视觉表达时，完全鼓励按当前 StylePack 风格自由重画与创新组件。',
      assets: manifestAssets
    };
    writeJsonAtomic(path.join(destRoot, 'manifest.json'), manifest);
    return { count: manifestAssets.length, destRoot, manifest };
  }

  return {
    listStyles,
    getStyle,
    saveCustomStyle,
    deleteCustomStyle,
    listKit,
    addKitAssets,
    updateKitAsset,
    deleteKitAsset,
    syncKitToProject
  };
}
