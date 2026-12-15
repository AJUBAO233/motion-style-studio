import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Play,
  Rocket,
  RotateCcw,
  Sparkles,
  Subtitles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import type { AspectRatio, MediaFile } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { formatBytes, formatSec } from '@/utils/svgSanitizer';

interface IntakePanelProps {
  onPreviewMedia: (media: { url: string; name: string; kind: 'video' | 'image' }) => void;
  onOpenPlanModal: () => void;
}

export const IntakePanel: React.FC<IntakePanelProps> = ({ onPreviewMedia, onOpenPlanModal }) => {
  const {
    activeProject,
    styles,
    kitsByStyle,
    models,
    selectedModel,
    setSelectedModel,
    permissionMode,
    setPermissionMode,
    jobRunning,
    startJobStream,
    refreshActiveProject,
    setView,
    notify
  } = useWorkbench();

  const [brief, setBrief] = useState('');
  const [briefStatus, setBriefStatus] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [extraNote, setExtraNote] = useState('');
  const [uploading, setUploading] = useState('');
  const [dragOverBroll, setDragOverBroll] = useState(false);
  const [planPromptModal, setPlanPromptModal] = useState<{
    title: string;
    defaultPrompt: string;
    draftPrompt: string;
  } | null>(null);
  const [savedCustomPlanPrompt, setSavedCustomPlanPrompt] = useState<string>(() => {
    try {
      return window.localStorage.getItem('motion-studio-custom-plan-prompt') || '';
    } catch {
      return '';
    }
  });
  const [loadingPlanPrompt, setLoadingPlanPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setBrief(activeProject?.brief || '');
    setBriefStatus('saved');
  }, [activeProject?.entry.id, activeProject?.brief]);

  if (!activeProject) return null;

  const { entry, scan } = activeProject;
  const activeStyle = styles.find((s) => s.id === entry.stylePackId) || activeProject.stylePack;
  const kitCount = (kitsByStyle[entry.stylePackId]?.assets || []).filter((a) => a.enabled !== false).length;

  const persistBrief = async (text: string) => {
    setBriefStatus('saving');
    try {
      await api.saveBrief(entry.id, text);
      setBriefStatus('saved');
    } catch {
      setBriefStatus('dirty');
    }
  };

  const handleBriefChange = (val: string) => {
    setBrief(val);
    setBriefStatus('dirty');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => persistBrief(val), 600);
  };

  const handleBriefDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!/\.(md|txt)$/i.test(file.name)) {
      notify('文案草稿区支持直接拖入 .md 或 .txt 文本文件', 'info');
      return;
    }
    const text = await file.text();
    handleBriefChange(text);
    notify(`已导入文案草稿：${file.name}`, 'ok');
  };

  const handleStyleChange = async (stylePackId: string) => {
    const sp = styles.find((s) => s.id === stylePackId);
    try {
      await api.updateProject(entry.id, { stylePackId, stylePackName: sp?.name || '' });
      await refreshActiveProject();
      notify(`已切换风格为「${sp?.name || stylePackId}」`, 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '切换风格失败', 'error');
    }
  };

  const handleAspectChange = async (aspectRatio: AspectRatio) => {
    try {
      await api.updateProject(entry.id, { aspectRatio });
      await refreshActiveProject();
    } catch (e) {
      notify(e instanceof Error ? e.message : '切换画幅失败', 'error');
    }
  };

  const handleUploadFiles = async (kind: 'aroll' | 'srt' | 'broll', files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setUploading(kind);
    try {
      for (const f of arr) {
        await api.uploadFile(entry.id, kind, f);
      }
      await refreshActiveProject();
      notify(`已投料 ${arr.length} 个文件`, 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '上传失败', 'error');
    } finally {
      setUploading('');
    }
  };

  const handleDeleteFile = async (relPath: string, label: string) => {
    if (!window.confirm(`确认从工程目录删除「${label}」？`)) return;
    try {
      await api.deleteFile(entry.id, relPath);
      await refreshActiveProject();
      notify(`已删除 ${label}`, 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败', 'error');
    }
  };

  const persistCustomPlanPrompt = (draft: string, defaultPrompt: string) => {
    const trimmed = draft.trim();
    const isCustomized = Boolean(trimmed) && trimmed !== defaultPrompt.trim();
    const nextSaved = isCustomized ? draft : '';
    setSavedCustomPlanPrompt(nextSaved);
    try {
      if (nextSaved) {
        window.localStorage.setItem('motion-studio-custom-plan-prompt', nextSaved);
      } else {
        window.localStorage.removeItem('motion-studio-custom-plan-prompt');
      }
    } catch {}
    return isCustomized ? draft : undefined;
  };

  const handleRunAgent = async (action: 'plan' | 'build', customPlanInstruction?: string) => {
    if (briefStatus === 'dirty') {
      await persistBrief(brief);
    }
    try {
      const res = await api.runAgent(entry.id, action, {
        model: selectedModel,
        permissionMode,
        extraInstruction: extraNote.trim(),
        ...(action === 'plan' && customPlanInstruction ? { customPlanInstruction } : {})
      });
      startJobStream(res.jobId, action);
      notify(
        action === 'plan'
          ? `已按${customPlanInstruction ? '自定义' : '内置「内容驱动分镜」'}指令派发 AI 规划（同步 ${res.kitSyncedCount || 0} 件风格素材）`
          : `已派发 AI 正式施工（同步 ${res.kitSyncedCount || 0} 件风格素材）`,
        'ok'
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : '启动任务失败', 'error');
    }
  };

  const openMedia = (m: MediaFile) => {
    onPreviewMedia({ url: api.fileUrl(entry.id, m.relPath), name: m.name, kind: m.kind });
  };

  const handleOpenPlanPromptModal = async () => {
    if (loadingPlanPrompt) return;
    setLoadingPlanPrompt(true);
    try {
      const data = await api.getPlanBuiltinPrompt();
      setPlanPromptModal({
        title: data.title,
        defaultPrompt: data.prompt,
        draftPrompt: savedCustomPlanPrompt || data.prompt
      });
      setCopiedPrompt(false);
    } catch (e) {
      notify(e instanceof Error ? e.message : '读取内置提示词失败', 'error');
    } finally {
      setLoadingPlanPrompt(false);
    }
  };

  const handleSavePlanPromptOnly = () => {
    if (!planPromptModal) return;
    const custom = persistCustomPlanPrompt(planPromptModal.draftPrompt, planPromptModal.defaultPrompt);
    setPlanPromptModal(null);
    notify(custom ? '已保存自定义「先出方案」提示词' : '已恢复为内置默认提示词', 'ok');
  };

  const handleConfirmPlanPrompt = async () => {
    if (!planPromptModal || !planPromptModal.draftPrompt.trim()) return;
    const custom = persistCustomPlanPrompt(planPromptModal.draftPrompt, planPromptModal.defaultPrompt);
    setPlanPromptModal(null);
    await handleRunAgent('plan', custom);
  };

  const handleCopyBuiltinPrompt = async () => {
    if (!planPromptModal) return;
    try {
      await navigator.clipboard.writeText(planPromptModal.draftPrompt);
      setCopiedPrompt(true);
      notify('已复制分镜导演提示词', 'ok');
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      notify('复制失败，请手动选中复制', 'error');
    }
  };

  return (
    <aside className="w-[276px] xl:w-[336px] shrink-0 h-full overflow-y-auto pr-1 space-y-3">
      {/* 1. Style & Aspect Card */}
      <section className="studio-card p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-tight">① 风格与画幅</span>
          <button
            onClick={() => api.openFolder(entry.id).catch(() => {})}
            className="text-[11px] flex items-center gap-1 hover:underline cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title={entry.dirPath}
          >
            <FolderOpen className="w-3 h-3" />
            打开目录
          </button>
        </div>

        <select
          className="studio-input w-full px-2.5 py-1.5 text-xs font-medium"
          value={entry.stylePackId}
          onChange={(e) => handleStyleChange(e.target.value)}
        >
          {styles.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        {activeStyle && (
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              {[
                activeStyle.colors.canvasBg,
                activeStyle.colors.cardBg,
                activeStyle.colors.ink,
                activeStyle.colors.accentPrimary,
                activeStyle.colors.accentSecondary
              ].map((hex, i) => (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-full border"
                  style={{ background: hex, borderColor: 'var(--border-strong)' }}
                  title={hex}
                />
              ))}
            </div>
            <button
              onClick={() => setView('library', 'styles')}
              className="hover:underline cursor-pointer font-medium"
              style={{ color: 'var(--accent)' }}
            >
              已启用 {kitCount} 件素材 →
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {(['16:9', '9:16'] as AspectRatio[]).map((ar) => (
            <button
              key={ar}
              onClick={() => handleAspectChange(ar)}
              className={`studio-btn py-1.5 ${entry.aspectRatio === ar ? 'studio-btn-primary' : 'studio-btn-ghost'}`}
            >
              {ar === '16:9' ? '16:9横屏' : '9:16竖屏'}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Media Intake: A-roll + SRT + Named B-rolls */}
      <section className="studio-card p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-tight">② 投料区（A-roll / SRT / B-roll）</span>
          {uploading && (
            <span className="text-[11px] font-medium" style={{ color: 'var(--accent)' }}>
              上传中...
            </span>
          )}
        </div>

        {/* A-roll */}
        <div
          className="rounded-lg p-2 border flex items-center justify-between gap-2"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 shrink-0" style={{ color: scan.aRoll ? 'var(--accent)' : 'var(--text-muted)' }} />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{scan.aRoll ? scan.aRoll.name : '未投料主口播 A-roll'}</div>
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                {scan.aRoll ? formatBytes(scan.aRoll.sizeBytes) : '上传剪映粗剪出的口播视频'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {scan.aRoll && (
              <>
                <button
                  onClick={() => openMedia(scan.aRoll!)}
                  className="studio-btn studio-btn-ghost p-1"
                  title="预览口播视频"
                >
                  <Play className="w-3 h-3" />
                </button>
                <button
                  onClick={() => handleDeleteFile(scan.aRoll!.relPath, scan.aRoll!.name)}
                  className="studio-btn studio-btn-danger p-1"
                  title="删除"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
            <label className="studio-btn studio-btn-ghost px-2 py-1 text-[11px] cursor-pointer">
              {scan.aRoll ? '替换' : '+ 上传'}
              <input
                type="file"
                accept="video/*"
                hidden
                onChange={(e) => e.target.files && handleUploadFiles('aroll', e.target.files)}
              />
            </label>
          </div>
        </div>

        {/* SRT */}
        <div
          className="rounded-lg p-2 border flex items-center justify-between gap-2"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Subtitles className="w-4 h-4 shrink-0" style={{ color: scan.srtPath ? 'var(--ok)' : 'var(--text-muted)' }} />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">
                {scan.srtPath ? scan.srtPath.split('/').pop() : '未投料字幕 .srt'}
              </div>
              <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
                {scan.srtPath ? `${scan.srtCount} 句 · 约 ${formatSec(scan.durationSec)}` : '提供帧级口播时间戳'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {scan.srtPath && (
              <button
                onClick={() => handleDeleteFile(scan.srtPath, scan.srtPath.split('/').pop() || 'SRT')}
                className="studio-btn studio-btn-danger p-1"
                title="删除"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
            <label className="studio-btn studio-btn-ghost px-2 py-1 text-[11px] cursor-pointer">
              {scan.srtPath ? '替换' : '+ 上传'}
              <input
                type="file"
                accept=".srt,text/plain"
                hidden
                onChange={(e) => e.target.files && handleUploadFiles('srt', e.target.files)}
              />
            </label>
          </div>
        </div>

        {/* Named B-roll Dropzone & List */}
        <div className="space-y-1.5">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverBroll(true);
            }}
            onDragLeave={() => setDragOverBroll(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverBroll(false);
              if (e.dataTransfer.files?.length) handleUploadFiles('broll', e.dataTransfer.files);
            }}
            className="block rounded-lg border border-dashed p-2.5 text-center cursor-pointer transition"
            style={{
              borderColor: dragOverBroll ? 'var(--accent)' : 'var(--border-strong)',
              background: dragOverBroll ? 'var(--accent-soft)' : 'transparent'
            }}
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold">
              <Upload className="w-3.5 h-3.5" />
              拖入或选择已命名的 B-roll（可多选）
            </div>
            <div className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              按内容起好文件名，AI 会结合文案自动安排切入与包装
            </div>
            <input
              type="file"
              accept="video/*,image/*"
              multiple
              hidden
              onChange={(e) => e.target.files && handleUploadFiles('broll', e.target.files)}
            />
          </label>

          {scan.brolls.length > 0 && (
            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {scan.brolls.map((b) => (
                <div
                  key={b.relPath}
                  className="px-2 py-1.5 rounded-md border flex items-center justify-between gap-2 text-xs"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
                >
                  <button
                    onClick={() => openMedia(b)}
                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer hover:opacity-80"
                    title={`点击预览：${b.name}`}
                  >
                    {b.kind === 'video' ? (
                      <Film className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ok)' }} />
                    )}
                    <span className="truncate font-medium">{b.name}</span>
                  </button>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                    {formatBytes(b.sizeBytes)}
                  </span>
                  <button
                    onClick={() => handleDeleteFile(b.relPath, b.name)}
                    className="text-red-500 hover:opacity-75 p-0.5 cursor-pointer"
                    title="删除该 B-roll"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Copy Draft / Brief */}
      <section className="studio-card p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-tight flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            ③ 文案草稿（specs/BRIEF.md）
          </span>
          <span className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
            {briefStatus === 'saving' ? '保存中...' : briefStatus === 'dirty' ? '待保存' : '已自动保存'}
          </span>
        </div>
        <textarea
          className="studio-input w-full p-2.5 text-xs leading-relaxed resize-y min-h-[140px]"
          placeholder="直接粘贴本期文案草稿、口播没念全但要贴到画面里的完整提示词/代码/要点（也可拖入 .md/.txt 文件）..."
          value={brief}
          onChange={(e) => handleBriefChange(e.target.value)}
          onDrop={handleBriefDrop}
          onDragOver={(e) => e.preventDefault()}
        />
      </section>

      {/* 4. Dispatch Control */}
      <section className="studio-card p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-tight">④ 派发 AI 动效施工</span>
          {scan.hasPlanMd && (
            <button
              onClick={onOpenPlanModal}
              className="text-[11px] font-medium hover:underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
            >
              查看方案 PLAN.md
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2">
          <select
            className="studio-input w-full px-2.5 py-1.5 text-xs"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            title="选择本机 Antigravity 订阅模型"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            className="studio-input w-full px-2.5 py-1.5 text-xs"
            value={permissionMode}
            onChange={(e) => setPermissionMode(e.target.value as 'full' | 'accept-edits')}
          >
            <option value="full">⚡ 全自动权限（读写文件 + 安装/检查）</option>
            <option value="accept-edits">🛡 仅改文件（禁止终端命令）</option>
          </select>

          <input
            className="studio-input w-full px-2.5 py-1.5 text-xs"
            placeholder="可选：本轮开工的临时要求（如开场节奏再炸一点）..."
            value={extraNote}
            onChange={(e) => setExtraNote(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-5 gap-2 pt-0.5">
          <button
            disabled={jobRunning || loadingPlanPrompt}
            onClick={handleOpenPlanPromptModal}
            className="studio-btn studio-btn-ghost col-span-2 py-2"
            title="先查看并按需修改内置「内容驱动分镜」导演提示词，确认后再生成 specs/PLAN.md"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loadingPlanPrompt ? '加载中...' : '先出方案'}
          </button>
          <button
            disabled={jobRunning}
            onClick={() => handleRunAgent('build')}
            className="studio-btn studio-btn-primary col-span-3 py-2"
          >
            <Rocket className="w-3.5 h-3.5" />
            生成视频
          </button>
        </div>

        <div
          className="flex items-center justify-between text-[10.5px] pt-0.5"
          style={{ color: 'var(--text-muted)' }}
        >
          <span className="truncate">
            {savedCustomPlanPrompt ? '已自定义「先出方案」导演提示词' : '已内置「内容驱动分镜」导演提示词'}
          </span>
          <button
            type="button"
            onClick={handleOpenPlanPromptModal}
            className="shrink-0 font-medium hover:underline cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            查看/编辑
          </button>
        </div>
      </section>

      {planPromptModal && (
        <div
          onClick={() => setPlanPromptModal(null)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="studio-card max-w-3xl w-full h-[82vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-bold truncate">{planPromptModal.title}</span>
                {planPromptModal.draftPrompt.trim() !== planPromptModal.defaultPrompt.trim() && (
                  <span
                    className="text-[10.5px] font-medium px-2 py-0.5 rounded-full shrink-0"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    已修改
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {planPromptModal.draftPrompt !== planPromptModal.defaultPrompt && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlanPromptModal((prev) => (prev ? { ...prev, draftPrompt: prev.defaultPrompt } : null))
                    }
                    className="studio-btn studio-btn-ghost px-2.5 py-1 text-xs"
                    title="恢复为内置默认提示词"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    恢复默认
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyBuiltinPrompt}
                  className="studio-btn studio-btn-ghost px-2.5 py-1 text-xs"
                >
                  {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPrompt ? '已复制' : '复制'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlanPromptModal(null)}
                  className="studio-btn studio-btn-ghost w-7 h-7"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div
              className="px-4 py-2 border-b text-[11px] shrink-0"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
            >
              可直接编辑下方提示词；工程投料（文案草稿、SRT 字幕、B-roll 清单、风格灵魂、代码素材库与个人偏好）会在派发时自动附带。
            </div>

            <div className="flex-1 min-h-0 p-4 flex flex-col">
              <textarea
                className="studio-input flex-1 w-full p-3 text-xs leading-relaxed font-mono resize-none"
                value={planPromptModal.draftPrompt}
                onChange={(e) =>
                  setPlanPromptModal((prev) => (prev ? { ...prev, draftPrompt: e.target.value } : null))
                }
                placeholder="输入用于生成 specs/PLAN.md 的导演规划提示词..."
              />
            </div>

            <div
              className="px-4 py-3 border-t flex items-center justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {planPromptModal.draftPrompt.length} 字符
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlanPromptModal(null)}
                  className="studio-btn studio-btn-ghost px-3 py-1.5 text-xs"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSavePlanPromptOnly}
                  className="studio-btn studio-btn-ghost px-3 py-1.5 text-xs"
                >
                  仅保存提示词
                </button>
                <button
                  type="button"
                  disabled={jobRunning || !planPromptModal.draftPrompt.trim()}
                  onClick={handleConfirmPlanPrompt}
                  className="studio-btn studio-btn-primary px-4 py-1.5 text-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  确认并开始出方案
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
