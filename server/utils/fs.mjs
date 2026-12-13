/**
 * server/utils/fs.mjs — 文件读写、原子落盘与路径越界安全防护
 */
import fs from 'node:fs';
import path from 'node:path';

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(filePath, data) {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

export function sanitizeFolderName(input) {
  const clean = String(input || '新视频工程')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 64);
  return clean || `episode-${Date.now().toString(36)}`;
}

export function sanitizeFileName(input, fallback = 'file') {
  const clean = String(input || fallback)
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '_')
    .replace(/^\.+/, '');
  return clean || fallback;
}

export function safePathWithin(baseDir, relPath) {
  const root = path.resolve(baseDir);
  const abs = path.resolve(root, String(relPath || ''));
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error('路径超出允许目录范围');
  }
  return abs;
}
