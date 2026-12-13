import React, { useEffect, useState } from 'react';
import { Code2, Plus, Power, Trash2, X } from 'lucide-react';
import type { KitAsset, KitCategory, KitFormat, StylePack } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { sanitizeSvgClient } from '@/utils/svgSanitizer';

const CATS: { id: 'all' | KitCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'sticker', label: '表情贴纸' },
  { id: 'icon', label: '图标箭头' },
  { id: 'card', label: '卡片窗口' },
  { id: 'title', label: '标题字效' },
  { id: 'transition', label: '转场动效' },
  { id: 'bg', label: '背景装饰' }
];

export const KitShelf: React.FC<{ stylePack: StylePack }> = ({ stylePack }) => {
  const { kitsByStyle, loadKit, notify } = useWorkbench();
  const [cat, setCat] = useState<'all' | KitCategory>('all');
  const [editing, setEditing] = useState<KitAsset | 'new' | null>(null);

  useEffect(() => {
    loadKit(stylePack.id).catch(() => {});
  }, [stylePack.id, loadKit]);

  const kit = kitsByStyle[stylePack.id];
  const allAssets = kit?.assets || [];
  const enabledCount = allAssets.filter((a) => a.enabled !== false).length;
  const visible = cat === 'all' ? allAssets : allAssets.filter((a) => a.category === cat);

  const handleToggle = async (asset: KitAsset) => {
    try {
      await api.updateKitAsset(stylePack.id, asset.id, { enabled: !asset.enabled });
      await loadKit(stylePack.id);
    } catch (e) {
      notify(e instanceof Error ? e.message : '更新失败', 'error');
    }
  };

  const handleDelete = async (asset: KitAsset) => {
    if (!window.confirm(`确认从本风格素材库删除「${asset.name}」？`)) return;
    try {
      await api.deleteKitAsset(stylePack.id, asset.id);
      await loadKit(stylePack.id);
      notify(`已删除素材「${asset.name}」`, 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败', 'error');
    }
  };

  return (
    <section className="studio-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold">本风格代码素材库（零幻觉复用）</h3>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
            >
              已启用 {enabledCount} / {allAssets.length}
            </span>
          </div>
          <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
            开工前自动同步至工程 <code>specs/template-kit/</code>，AI 同类元素优先 <code>import</code> 复用，遇到新场景仍可自由重画。
          </p>
        </div>

        <button onClick={() => setEditing('new')} className="studio-btn studio-btn-primary px-3 py-1.5">
          <Plus className="w-3.5 h-3.5" />
          手动添加代码素材
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {CATS.map((c) => (
          <button
            key={c.id}
            onClick={() => setCat(c.id)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer border transition ${
              cat === c.id ? '' : 'opacity-75 hover:opacity-100'
            }`}
            style={
              cat === c.id
                ? { background: 'var(--accent-soft)', borderColor: 'var(--accent)', color: 'var(--accent)' }
                : { background: 'var(--surface-subtle)', borderColor: 'var(--border)', color: 'var(--text)' }
            }
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Asset Grid */}
      {visible.length === 0 ? (
        <div
          className="rounded-lg border border-dashed py-10 text-center text-xs"
          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
        >
          该分类下暂无代码素材。你可以在制片台做完一条视频后点「收割代码素材」，或点击右上角手动粘贴 SVG / TSX 组件。
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {visible.map((asset) => {
            const safeSvg = sanitizeSvgClient(asset.previewSvg || (asset.format === 'svg' ? asset.code : ''));
            return (
              <div
                key={asset.id}
                className={`rounded-lg border overflow-hidden flex flex-col transition ${
                  asset.enabled ? '' : 'opacity-55'
                }`}
                style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
              >
                <div
                  className="h-32 p-2 flex items-center justify-center border-b relative"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
                >
                  {safeSvg ? (
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                      dangerouslySetInnerHTML={{ __html: safeSvg }}
                    />
                  ) : (
                    <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                      {asset.format.toUpperCase()} COMPONENT
                    </span>
                  )}
                  <span className="absolute top-2 right-2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/70 text-white uppercase">
                    {asset.format}
                  </span>
                </div>

                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold truncate" title={asset.name}>
                      {asset.name}
                    </div>
                    {asset.description && (
                      <p className="text-[11px] mt-1 line-clamp-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {asset.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <button
                      onClick={() => handleToggle(asset)}
                      className="studio-btn studio-btn-ghost px-2 py-1 text-[11px]"
                      style={asset.enabled ? { color: 'var(--ok)' } : { color: 'var(--text-muted)' }}
                    >
                      <Power className="w-3 h-3" />
                      {asset.enabled ? '已启用' : '已停用'}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditing(asset)}
                        className="studio-btn studio-btn-ghost px-2 py-1 text-[11px]"
                      >
                        <Code2 className="w-3 h-3" />
                        代码
                      </button>
                      <button
                        onClick={() => handleDelete(asset)}
                        className="studio-btn studio-btn-danger p-1"
                        title="删除"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <KitEditorModal
          stylePack={stylePack}
          asset={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loadKit(stylePack.id);
          }}
        />
      )}
    </section>
  );
};

const KitEditorModal: React.FC<{
  stylePack: StylePack;
  asset: KitAsset | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ stylePack, asset, onClose, onSaved }) => {
  const { notify } = useWorkbench();
  const [name, setName] = useState(asset?.name || '');
  const [category, setCategory] = useState<KitCategory>(asset?.category || 'sticker');
  const [format, setFormat] = useState<KitFormat>(asset?.format === 'tsx' ? 'tsx' : 'svg');
  const [tags, setTags] = useState((asset?.tags || []).join(', '));
  const [description, setDescription] = useState(asset?.description || '');
  const [code, setCode] = useState(asset?.code || '');
  const [previewSvg, setPreviewSvg] = useState(asset?.previewSvg || '');
  const [busy, setBusy] = useState(false);

  const liveSvg = sanitizeSvgClient(format === 'svg' ? code : previewSvg);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      notify('请填写素材名称和代码', 'error');
      return;
    }
    setBusy(true);
    try {
      if (asset) {
        await api.updateKitAsset(stylePack.id, asset.id, {
          name: name.trim(),
          category,
          tags: tags.split(/[,，\s]+/).filter(Boolean),
          description: description.trim(),
          code: code.trim(),
          ...(format === 'tsx' ? { previewSvg: previewSvg.trim() } : {})
        });
        notify('素材已更新', 'ok');
      } else {
        await api.addKitAssets(stylePack.id, stylePack.name, {
          name: name.trim(),
          category,
          format,
          tags: tags.split(/[,，\s]+/).filter(Boolean),
          description: description.trim(),
          code: code.trim(),
          previewSvg: format === 'tsx' ? previewSvg.trim() : code.trim()
        });
        notify('已加入风格代码素材库', 'ok');
      }
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-bold">{asset ? `编辑素材 · ${asset.name}` : '手动添加代码素材'}</h3>
          <button onClick={onClose} className="studio-btn studio-btn-ghost w-7 h-7">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">素材名称</label>
              <input className="studio-input w-full px-2.5 py-1.5 text-xs" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">分类</label>
              <select
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                value={category}
                onChange={(e) => setCategory(e.target.value as KitCategory)}
              >
                {CATS.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">格式</label>
              <select
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                value={format}
                disabled={Boolean(asset)}
                onChange={(e) => setFormat(e.target.value as KitFormat)}
              >
                <option value="svg">SVG 矢量图形</option>
                <option value="tsx">TSX Remotion 组件</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">标签（逗号分隔）</label>
              <input
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                placeholder="例如：硬阴影, 窗口, 128BPM"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">适用场景说明（供 AI 理解何时复用）</label>
              <input
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                placeholder="例如：章节切换时的高速蓝窗扫光转场"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">
              {format === 'svg' ? 'SVG 源码（自动执行双层安全清洗）' : 'Remotion TSX 组件源码'}
            </label>
            <textarea
              rows={8}
              className="studio-input w-full p-2.5 text-xs font-mono"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>

          {format === 'tsx' && (
            <div>
              <label className="block text-[11px] font-semibold mb-1">缩略图预览 SVG（可选）</label>
              <textarea
                rows={3}
                className="studio-input w-full p-2 text-xs font-mono"
                placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">...</svg>'
                value={previewSvg}
                onChange={(e) => setPreviewSvg(e.target.value)}
              />
            </div>
          )}

          {liveSvg && (
            <div
              className="h-28 rounded-lg border p-2 flex items-center justify-center [&>svg]:max-h-full [&>svg]:w-auto"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
              dangerouslySetInnerHTML={{ __html: liveSvg }}
            />
          )}

          <div className="pt-2 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
            <button type="button" onClick={onClose} className="studio-btn studio-btn-ghost px-3 py-1.5">
              取消
            </button>
            <button type="submit" disabled={busy} className="studio-btn studio-btn-primary px-4 py-1.5">
              {busy ? '保存中...' : '保存素材'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
