import React, { useState } from 'react';
import { Check, Sparkles, Wheat, X } from 'lucide-react';
import type { DistillCandidate, HarvestCandidate } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { sanitizeSvgClient } from '@/utils/svgSanitizer';

export const HarvestConfirmModal: React.FC<{
  candidates: HarvestCandidate[];
  onClose: () => void;
}> = ({ candidates, onClose }) => {
  const { activeProject, loadKit, notify } = useWorkbench();
  const [selected, setSelected] = useState<Set<number>>(() => new Set(candidates.map((_, i) => i)));
  const [busy, setBusy] = useState(false);

  if (!activeProject || candidates.length === 0) return null;

  const toggle = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleConfirm = async () => {
    const picked = candidates.filter((_, i) => selected.has(i));
    if (picked.length === 0) return onClose();
    setBusy(true);
    try {
      await api.addKitAssets(
        activeProject.entry.stylePackId,
        activeProject.entry.stylePackName,
        picked.map((c) => ({ ...c, sourceProject: activeProject.entry.name }))
      );
      await loadKit(activeProject.entry.stylePackId);
      notify(`已收割 ${picked.length} 件代码素材入库「${activeProject.entry.stylePackName}」`, 'ok');
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : '入库失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-3xl max-h-[88vh] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Wheat className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-sm font-bold">收割候选代码素材（{candidates.length} 件）</h3>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                勾选你满意的组件，将写入当前风格「{activeProject.entry.stylePackName}」的代码素材库
              </p>
            </div>
          </div>
          <button onClick={onClose} className="studio-btn studio-btn-ghost w-7 h-7">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
          {candidates.map((c, idx) => {
            const on = selected.has(idx);
            const safeSvg = sanitizeSvgClient(c.previewSvg || (c.format === 'svg' ? c.code : ''));
            return (
              <div
                key={idx}
                onClick={() => toggle(idx)}
                className="rounded-lg border overflow-hidden cursor-pointer transition"
                style={{
                  borderColor: on ? 'var(--accent)' : 'var(--border)',
                  background: on ? 'var(--accent-soft)' : 'var(--surface)'
                }}
              >
                <div
                  className="h-28 p-2 flex items-center justify-center border-b relative"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
                >
                  {safeSvg ? (
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:w-auto"
                      dangerouslySetInnerHTML={{ __html: safeSvg }}
                    />
                  ) : (
                    <span className="text-xs font-mono">{c.format.toUpperCase()}</span>
                  )}
                  <span
                    className="absolute top-2 left-2 w-5 h-5 rounded flex items-center justify-center border"
                    style={{
                      background: on ? 'var(--accent)' : 'var(--surface)',
                      borderColor: on ? 'var(--accent)' : 'var(--border-strong)',
                      color: '#fff'
                    }}
                  >
                    {on && <Check className="w-3.5 h-3.5" />}
                  </span>
                </div>
                <div className="p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">{c.name}</span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/10">
                      {c.category} · {c.format}
                    </span>
                  </div>
                  <p className="text-[11px] mt-1 line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                    {c.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="studio-btn studio-btn-ghost px-3.5 py-1.5">
            取消
          </button>
          <button disabled={busy || selected.size === 0} onClick={handleConfirm} className="studio-btn studio-btn-primary px-4 py-1.5">
            {busy ? '入库中...' : `确认入库选中的 ${selected.size} 件`}
          </button>
        </div>
      </div>
    </div>
  );
};

export const DistillConfirmModal: React.FC<{
  candidates: DistillCandidate[];
  onClose: () => void;
}> = ({ candidates, onClose }) => {
  const { activeProject, refreshPreferences, notify } = useWorkbench();
  const [selected, setSelected] = useState<Set<number>>(() => new Set(candidates.map((_, i) => i)));
  const [busy, setBusy] = useState(false);

  if (!activeProject || candidates.length === 0) return null;

  const toggle = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleConfirm = async () => {
    const picked = candidates.filter((_, i) => selected.has(i));
    if (picked.length === 0) return onClose();
    setBusy(true);
    try {
      await api.addPreferences(
        picked.map((c) => ({
          scope: c.scope,
          stylePackId: c.scope === 'style' ? activeProject.entry.stylePackId : '',
          stylePackName: c.scope === 'style' ? activeProject.entry.stylePackName : '',
          category: c.category,
          title: c.title,
          rule: c.rule,
          source: 'distilled'
        }))
      );
      await refreshPreferences();
      notify(`已沉淀 ${picked.length} 条长期偏好并同步 PREFERENCES.md`, 'ok');
      onClose();
    } catch (e) {
      notify(e instanceof Error ? e.message : '保存失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-xl max-h-[85vh] shadow-2xl flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-bold">提炼出 {candidates.length} 条导演长期偏好</h3>
          </div>
          <button onClick={onClose} className="studio-btn studio-btn-ghost w-7 h-7">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5">
          {candidates.map((c, idx) => {
            const on = selected.has(idx);
            return (
              <div
                key={idx}
                onClick={() => toggle(idx)}
                className="p-3 rounded-lg border cursor-pointer transition space-y-1"
                style={{
                  borderColor: on ? 'var(--accent)' : 'var(--border)',
                  background: on ? 'var(--accent-soft)' : 'var(--surface)'
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-4 h-4 rounded flex items-center justify-center border"
                      style={{
                        background: on ? 'var(--accent)' : 'var(--surface)',
                        borderColor: on ? 'var(--accent)' : 'var(--border-strong)',
                        color: '#fff'
                      }}
                    >
                      {on && <Check className="w-3 h-3" />}
                    </span>
                    <span className="text-xs font-bold">{c.title}</span>
                  </div>
                  <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-black/10">
                    {c.scope === 'style' ? '单风格' : '全局'} · {c.category}
                  </span>
                </div>
                <p className="text-xs leading-relaxed pl-6">{c.rule}</p>
                <p className="text-[11px] pl-6" style={{ color: 'var(--text-muted)' }}>
                  提炼依据：{c.reason}
                </p>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-3 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="studio-btn studio-btn-ghost px-3.5 py-1.5">
            取消
          </button>
          <button disabled={busy || selected.size === 0} onClick={handleConfirm} className="studio-btn studio-btn-primary px-4 py-1.5">
            {busy ? '写入中...' : `确认写入 ${selected.size} 条偏好`}
          </button>
        </div>
      </div>
    </div>
  );
};
