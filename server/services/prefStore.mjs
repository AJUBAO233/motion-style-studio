/**
 * server/services/prefStore.mjs — 导演偏好库持久化，自动同步 data/PREFERENCES.md
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ensureDir, readJsonSafe, writeJsonAtomic } from '../utils/fs.mjs';

export function createPrefStore(rootDir) {
  const dataDir = path.join(rootDir, 'data');
  const prefsFile = path.join(dataDir, 'preferences.json');
  const prefsMdFile = path.join(dataDir, 'PREFERENCES.md');
  ensureDir(dataDir);

  function syncMarkdown(items) {
    const enabled = (items || []).filter((p) => p.enabled !== false);
    const globals = enabled.filter((p) => p.scope !== 'style');
    const perStyle = enabled.filter((p) => p.scope === 'style');

    const lines = [
      '# 导演个人偏好与习惯库（Motion Director Preferences）',
      '',
      '> 本文件由工作台自动维护，每次 AI 动效施工与改稿都会读取，代表创作者的真实审美红线。',
      '',
      '## 一、全局频道习惯（适用所有风格）',
      globals.length === 0
        ? '- （暂无启用的全局习惯）'
        : globals.map((p) => `- **[${p.category || '通用'}] ${p.title}**：${p.rule}`).join('\n'),
      '',
      '## 二、单风格模板专属习惯',
      perStyle.length === 0
        ? '- （暂无启用的单风格习惯）'
        : perStyle
            .map(
              (p) =>
                `- **[${p.stylePackName || p.stylePackId || '指定风格'} · ${p.category || '通用'}] ${p.title}**：${p.rule}`
            )
            .join('\n'),
      ''
    ];
    fs.writeFileSync(prefsMdFile, lines.join('\n'), 'utf8');
  }

  if (!fs.existsSync(prefsFile)) {
    writeJsonAtomic(prefsFile, { version: '1.0', items: [] });
    syncMarkdown([]);
  } else if (!fs.existsSync(prefsMdFile)) {
    const existing = readJsonSafe(prefsFile, { items: [] });
    syncMarkdown(existing.items || []);
  }

  function listPreferences() {
    const data = readJsonSafe(prefsFile, { version: '1.0', items: [] });
    return Array.isArray(data.items) ? data.items : [];
  }

  function savePreferences(items) {
    writeJsonAtomic(prefsFile, { version: '1.0', items });
    syncMarkdown(items);
    return items;
  }

  function getActivePreferences(stylePackId) {
    return listPreferences().filter(
      (p) => p.enabled !== false && (p.scope !== 'style' || !stylePackId || p.stylePackId === stylePackId)
    );
  }

  function addPreferences(rawItems) {
    const arr = Array.isArray(rawItems) ? rawItems : [rawItems];
    const current = listPreferences();
    for (const raw of arr) {
      if (!raw || !raw.title || !raw.rule) continue;
      current.unshift({
        id: 'pref-' + crypto.randomBytes(4).toString('hex'),
        scope: raw.scope === 'style' ? 'style' : 'global',
        stylePackId: raw.scope === 'style' ? String(raw.stylePackId || '') : '',
        stylePackName: raw.scope === 'style' ? String(raw.stylePackName || '') : '',
        category: String(raw.category || '审美习惯').trim(),
        title: String(raw.title).trim(),
        rule: String(raw.rule).trim(),
        enabled: raw.enabled !== false,
        source: raw.source || 'manual',
        createdAt: new Date().toISOString()
      });
    }
    return savePreferences(current);
  }

  function updatePreference(id, patch) {
    const items = listPreferences();
    const idx = items.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('偏好条目不存在');
    items[idx] = {
      ...items[idx],
      ...(patch.title !== undefined ? { title: String(patch.title).trim() } : {}),
      ...(patch.rule !== undefined ? { rule: String(patch.rule).trim() } : {}),
      ...(patch.category !== undefined ? { category: String(patch.category).trim() } : {}),
      ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {})
    };
    return savePreferences(items);
  }

  function deletePreference(id) {
    const items = listPreferences().filter((p) => p.id !== id);
    return savePreferences(items);
  }

  return {
    listPreferences,
    getActivePreferences,
    addPreferences,
    updatePreference,
    deletePreference
  };
}
