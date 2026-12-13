import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Sparkles, Trash2, Wheat, Wrench } from 'lucide-react';
import type { DistillCandidate, HarvestCandidate, ReviewPin } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { formatSec } from '@/utils/svgSanitizer';

interface ReviewPanelProps {
  onHarvestCandidates: (items: HarvestCandidate[]) => void;
  onDistillCandidates: (items: DistillCandidate[]) => void;
}

const CATEGORIES = ['构图', '动效', 'B-roll', '字幕', '配色', '文案'];

export const ReviewPanel: React.FC<ReviewPanelProps> = ({ onHarvestCandidates, onDistillCandidates }) => {
  const {
    activeProject,
    selectedModel,
    permissionMode,
    jobRunning,
    startJobStream,
    refreshActiveProject,
    notify
  } = useWorkbench();

  const [timeSec, setTimeSec] = useState('0');
  const [category, setCategory] = useState('构图');
  const [note, setNote] = useState('');
  const [extraNote, setExtraNote] = useState('');
  const [analyzing, setAnalyzing] = useState<'harvest' | 'distill' | null>(null);

  if (!activeProject) return null;

  const { entry, reviewPins, scan } = activeProject;
  const openPins = reviewPins.filter((p) => p.status !== 'resolved');

  const savePins = async (next: ReviewPin[]) => {
    try {
      await api.savePins(entry.id, next);
      await refreshActiveProject();
    } catch (e) {
      notify(e instanceof Error ? e.message : '保存批注失败', 'error');
    }
  };

  const handleAddPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim()) return;
    const pin: ReviewPin = {
      id: 'pin-' + Math.random().toString(36).slice(2, 10),
      timeSec: Math.max(0, Number(timeSec) || 0),
      category,
      note: note.trim(),
      status: 'open',
      createdAt: new Date().toISOString()
    };
    const next = [...reviewPins, pin].sort((a, b) => a.timeSec - b.timeSec);
    setNote('');
    await savePins(next);
  };

  const handleTogglePin = async (id: string) => {
    const next = reviewPins.map((p) =>
      p.id === id ? { ...p, status: (p.status === 'resolved' ? 'open' : 'resolved') as 'open' | 'resolved' } : p
    );
    await savePins(next);
  };

  const handleDeletePin = async (id: string) => {
    await savePins(reviewPins.filter((p) => p.id !== id));
  };

  const handleSendRevision = async () => {
    if (openPins.length === 0 && !extraNote.trim()) {
      notify('请先添加至少一条待改批注，或填写整体改稿说明', 'info');
      return;
    }
    try {
      const res = await api.runAgent(entry.id, 'revise', {
        model: selectedModel,
        permissionMode,
        extraInstruction: extraNote.trim()
      });
      startJobStream(res.jobId, 'revise');
      setExtraNote('');
      notify(`已打包 ${openPins.length} 条批注，续聊 Agent 局部改稿`, 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '派发改稿失败', 'error');
    }
  };

  const handleHarvest = async () => {
    if (!scan.remotionDir) {
      notify('请先施工生成 Remotion 代码后再收割素材', 'info');
      return;
    }
    setAnalyzing('harvest');
    notify('正在扫描本片 Remotion 代码，提炼可复用素材...', 'info');
    try {
      const { candidates } = await api.harvestAssets(entry.id, { model: selectedModel });
      if (candidates.length === 0) {
        notify('未扫描到新的可收割素材', 'info');
      } else {
        onHarvestCandidates(candidates);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : '收割分析失败', 'error');
    } finally {
      setAnalyzing(null);
    }
  };

  const handleDistill = async () => {
    if (reviewPins.length === 0) {
      notify('当前工程还没有批注记录，无法提炼偏好', 'info');
      return;
    }
    setAnalyzing('distill');
    notify('正在从本片改稿批注中提炼个人审美偏好...', 'info');
    try {
      const { candidates } = await api.distillPreferences(entry.id, selectedModel);
      if (candidates.length === 0) {
        notify('本片批注多为一次性修改，暂未提炼出新的长期偏好', 'info');
      } else {
        onDistillCandidates(candidates);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : '提炼偏好失败', 'error');
    } finally {
      setAnalyzing(null);
    }
  };

  return (
    <aside className="w-[258px] xl:w-[304px] shrink-0 h-full studio-card flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="text-xs font-bold">审片打点 · 精准改稿</div>
          <div className="text-[10.5px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {entry.conversationId ? `续聊会话 ${entry.conversationId.slice(0, 8)}` : '尚未建立 AI 会话'}
          </div>
        </div>
        <span
          className="text-[11px] font-bold px-2 py-0.5 rounded-full"
          style={{
            background: openPins.length > 0 ? 'var(--accent-soft)' : 'var(--surface-subtle)',
            color: openPins.length > 0 ? 'var(--accent)' : 'var(--text-muted)'
          }}
        >
          待改 {openPins.length}
        </span>
      </div>

      {/* Add Pin Form */}
      <form onSubmit={handleAddPin} className="p-3 border-b space-y-2" style={{ borderColor: 'var(--border)' }}>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10.5px] mb-1" style={{ color: 'var(--text-muted)' }}>
              秒数 (sec)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              className="studio-input w-full px-2 py-1 text-xs font-mono"
              value={timeSec}
              onChange={(e) => setTimeSec(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[10.5px] mb-1" style={{ color: 'var(--text-muted)' }}>
              问题类别
            </label>
            <select
              className="studio-input w-full px-2 py-1 text-xs"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          rows={2}
          className="studio-input w-full p-2 text-xs resize-none"
          placeholder="写下这一秒怎么改，例如：提示词卡片字体再大两号、进场早 0.3 秒..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button type="submit" className="studio-btn studio-btn-ghost w-full py-1.5">
          <Plus className="w-3.5 h-3.5" />
          添加打点批注
        </button>
      </form>

      {/* Pin List */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
        {reviewPins.length === 0 ? (
          <div className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
            看预览发现哪里不满意？
            <br />
            记下秒数和想法，打包一次让 AI 精准改完。
          </div>
        ) : (
          reviewPins.map((pin) => {
            const done = pin.status === 'resolved';
            return (
              <div
                key={pin.id}
                className={`p-2.5 rounded-lg border text-xs transition ${done ? 'opacity-55' : ''}`}
                style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <button
                    onClick={() => handleTogglePin(pin.id)}
                    className="flex items-center gap-1.5 font-mono font-bold text-[11px] cursor-pointer"
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Circle className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    )}
                    <span>{formatSec(pin.timeSec)}</span>
                    <span
                      className="font-sans font-medium px-1.5 py-0.2 rounded text-[10px]"
                      style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
                    >
                      {pin.category}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDeletePin(pin.id)}
                    className="text-red-500 hover:opacity-75 cursor-pointer"
                    title="删除批注"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <p className={`leading-relaxed break-words ${done ? 'line-through' : ''}`}>{pin.note}</p>
              </div>
            );
          })
        )}
      </div>

      {/* Footer: Revise + Compound Assets */}
      <div className="p-3 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
        <textarea
          rows={2}
          className="studio-input w-full p-2 text-xs resize-none"
          placeholder="可选：本轮改稿的整体补充说明..."
          value={extraNote}
          onChange={(e) => setExtraNote(e.target.value)}
        />
        <button
          disabled={jobRunning}
          onClick={handleSendRevision}
          className="studio-btn studio-btn-primary w-full py-2"
        >
          <Wrench className="w-3.5 h-3.5" />
          打包批注 · 续聊局部改稿
        </button>

        <div className="pt-1.5 border-t grid grid-cols-2 gap-1.5" style={{ borderColor: 'var(--border)' }}>
          <button
            disabled={analyzing !== null || !scan.remotionDir}
            onClick={handleHarvest}
            className="studio-btn studio-btn-ghost py-1.5 text-[11.5px]"
            title="从本片生成的 Remotion 代码中提取可复用组件存入当前风格素材库"
          >
            <Wheat className="w-3.5 h-3.5" />
            {analyzing === 'harvest' ? '扫描中...' : '收割代码素材'}
          </button>
          <button
            disabled={analyzing !== null || reviewPins.length === 0}
            onClick={handleDistill}
            className="studio-btn studio-btn-ghost py-1.5 text-[11.5px]"
            title="把本片改稿踩过的坑提炼为长期导演习惯"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {analyzing === 'distill' ? '提炼中...' : '提炼个人习惯'}
          </button>
        </div>
      </div>
    </aside>
  );
};
