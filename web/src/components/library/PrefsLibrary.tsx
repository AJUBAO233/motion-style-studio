import React, { useState } from 'react';
import { Brain, Plus, Power, Trash2, X } from 'lucide-react';
import type { PreferenceItem } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';

const PREF_CATS = ['节奏编排', '构图安全区', '字幕排版', 'B-roll呈现', '视觉避坑', '动效手感'];

export const PrefsLibrary: React.FC = () => {
  const { preferences, styles, refreshPreferences, notify } = useWorkbench();
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'style'>('all');
  const [addOpen, setAddOpen] = useState(false);

  const visible =
    scopeFilter === 'all' ? preferences : preferences.filter((p) => p.scope === scopeFilter);
  const enabledCount = preferences.filter((p) => p.enabled !== false).length;

  const handleToggle = async (item: PreferenceItem) => {
    try {
      await api.updatePreference(item.id, { enabled: !item.enabled });
      await refreshPreferences();
    } catch (e) {
      notify(e instanceof Error ? e.message : '更新失败', 'error');
    }
  };

  const handleDelete = async (item: PreferenceItem) => {
    if (!window.confirm(`确认删除偏好「${item.title}」？`)) return;
    try {
      await api.deletePreference(item.id);
      await refreshPreferences();
      notify('已删除偏好条目', 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败', 'error');
    }
  };

  return (
    <div className="h-full overflow-y-auto space-y-4 pr-1">
      <div className="studio-card p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-sm font-bold">导演长期审美偏好库</h2>
            <span
              className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
            >
              已启用 {enabledCount} / {preferences.length}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            所有已启用的习惯会自动同步到 <code>data/PREFERENCES.md</code> 并注入每次 AI 施工，越做片子越懂你的审美底线。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center p-0.5 rounded-lg border"
            style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
          >
            {(
              [
                ['all', '全部'],
                ['global', '全局频道'],
                ['style', '单风格专属']
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setScopeFilter(k)}
                className="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                style={
                  scopeFilter === k
                    ? { background: 'var(--surface)', color: 'var(--text)' }
                    : { color: 'var(--text-muted)' }
                }
              >
                {label}
              </button>
            ))}
          </div>

          <button onClick={() => setAddOpen(true)} className="studio-btn studio-btn-primary px-3 py-1.5">
            <Plus className="w-3.5 h-3.5" />
            新增习惯
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="studio-card py-14 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
          暂无导演偏好条目。你可以在制片台审片改稿后点「提炼个人习惯」，或点击右上角手动新增。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visible.map((p) => (
            <div
              key={p.id}
              className={`studio-card p-3.5 flex flex-col justify-between gap-2.5 transition ${
                p.enabled ? '' : 'opacity-55'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[10.5px] font-semibold px-2 py-0.5 rounded"
                      style={{
                        background: p.scope === 'style' ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                        color: p.scope === 'style' ? 'var(--accent)' : 'var(--text-muted)'
                      }}
                    >
                      {p.scope === 'style' ? `风格 · ${p.stylePackName || p.stylePackId}` : '全局频道'}
                    </span>
                    <span
                      className="text-[10.5px] px-1.5 py-0.5 rounded border"
                      style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
                    >
                      {p.category}
                    </span>
                  </div>
                  <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {p.source === 'distilled' ? 'AI 提炼' : p.source === 'preset' ? '初始预置' : '手动添加'}
                  </span>
                </div>

                <h3 className="text-xs font-bold mt-2">{p.title}</h3>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {p.rule}
                </p>
              </div>

              <div className="pt-2 border-t flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
                <button
                  onClick={() => handleToggle(p)}
                  className="studio-btn studio-btn-ghost px-2.5 py-1 text-[11px]"
                  style={p.enabled ? { color: 'var(--ok)' } : { color: 'var(--text-muted)' }}
                >
                  <Power className="w-3 h-3" />
                  {p.enabled ? '生效中' : '已停用'}
                </button>
                <button onClick={() => handleDelete(p)} className="studio-btn studio-btn-danger p-1.5" title="删除">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <AddPrefModal
          styles={styles}
          onClose={() => setAddOpen(false)}
          onSaved={() => {
            setAddOpen(false);
            refreshPreferences();
          }}
        />
      )}
    </div>
  );
};

const AddPrefModal: React.FC<{
  styles: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}> = ({ styles, onClose, onSaved }) => {
  const { notify } = useWorkbench();
  const [scope, setScope] = useState<'global' | 'style'>('global');
  const [stylePackId, setStylePackId] = useState(styles[0]?.id || '');
  const [category, setCategory] = useState(PREF_CATS[0]);
  const [title, setTitle] = useState('');
  const [rule, setRule] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !rule.trim()) {
      notify('请填写标题和具体规则', 'error');
      return;
    }
    setBusy(true);
    try {
      const sp = styles.find((s) => s.id === stylePackId);
      await api.addPreferences({
        scope,
        stylePackId: scope === 'style' ? stylePackId : '',
        stylePackName: scope === 'style' ? sp?.name || '' : '',
        category,
        title: title.trim(),
        rule: rule.trim(),
        source: 'manual'
      });
      notify('已新增导演偏好并同步 PREFERENCES.md', 'ok');
      onSaved();
    } catch (err) {
      notify(err instanceof Error ? err.message : '保存失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <h3 className="text-sm font-bold">手动新增导演习惯</h3>
          <button onClick={onClose} className="studio-btn studio-btn-ghost w-7 h-7">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1">生效范围</label>
              <select
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'global' | 'style')}
              >
                <option value="global">全局频道习惯</option>
                <option value="style">指定风格专属</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">分类</label>
              <select
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {PREF_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {scope === 'style' && (
            <div>
              <label className="block text-[11px] font-semibold mb-1">绑定风格</label>
              <select
                className="studio-input w-full px-2.5 py-1.5 text-xs"
                value={stylePackId}
                onChange={(e) => setStylePackId(e.target.value)}
              >
                {styles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold mb-1">习惯短标题</label>
            <input
              className="studio-input w-full px-2.5 py-1.5 text-xs"
              placeholder="例如：开场第 1 秒必须有强视觉钩子"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">给 AI 的清晰执行规则</label>
            <textarea
              rows={3}
              className="studio-input w-full p-2.5 text-xs"
              placeholder="描述清楚 AI 在什么情况下应该怎么做（或避免怎么做）..."
              value={rule}
              onChange={(e) => setRule(e.target.value)}
            />
          </div>

          <div className="pt-2 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
            <button type="button" onClick={onClose} className="studio-btn studio-btn-ghost px-3 py-1.5">
              取消
            </button>
            <button type="submit" disabled={busy} className="studio-btn studio-btn-primary px-4 py-1.5">
              {busy ? '保存中...' : '写入偏好库'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
