import React, { useState } from 'react';
import { Clapperboard, ExternalLink, Film, FolderOpen, FolderSearch, Play, Square, Trash2, X } from 'lucide-react';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { formatBytes } from '@/utils/svgSanitizer';

function formatStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function joinLocalPath(dir: string, file: string): string {
  const sep = dir.includes('/') && !dir.includes('\\') ? '/' : '\\';
  const trimmed = dir.replace(/[\\/]+$/, '');
  return trimmed ? `${trimmed}${sep}${file}` : file;
}

interface PreviewStageProps {
  onPreviewMedia: (media: { url: string; name: string; kind: 'video' | 'image' }) => void;
}

export const PreviewStage: React.FC<PreviewStageProps> = ({ onPreviewMedia }) => {
  const {
    activeProject,
    preview,
    refreshPreview,
    refreshActiveProject,
    jobRunning,
    activeJobKind,
    renderPercent,
    lastRenderOutput,
    startJobStream,
    notify
  } = useWorkbench();

  const [starting, setStarting] = useState(false);
  const [renderModalOpen, setRenderModalOpen] = useState(false);
  const [renderDir, setRenderDir] = useState('');
  const [renderName, setRenderName] = useState('');
  const [pickingDir, setPickingDir] = useState(false);
  const [submittingRender, setSubmittingRender] = useState(false);

  if (!activeProject) return null;
  const { entry, scan } = activeProject;
  const defaultOutDir = joinLocalPath(entry.dirPath, 'out');
  const storageKey = `mds_render_dir_${entry.id}`;

  const handleStartPreview = async () => {
    setStarting(true);
    try {
      await api.startPreview(entry.id);
      await refreshPreview(entry.id);
      notify('Remotion Studio 热更新预览已就绪', 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '启动预览失败', 'error');
    } finally {
      setStarting(false);
    }
  };

  const handleStopPreview = async () => {
    await api.stopPreview(entry.id);
    await refreshPreview(entry.id);
    notify('已停止实时预览服务', 'info');
  };

  const openRenderModal = () => {
    let savedDir = '';
    try {
      savedDir = localStorage.getItem(storageKey) || '';
    } catch {}
    const safeBase = entry.name.replace(/[<>:"/\\|?*]+/g, '_').trim() || 'episode';
    setRenderDir(savedDir || defaultOutDir);
    setRenderName(`${safeBase}_${formatStamp()}`);
    setRenderModalOpen(true);
  };

  const handlePickRenderDir = async () => {
    setPickingDir(true);
    try {
      const res = await api.pickFolder(renderDir || defaultOutDir, '选择 MP4 导出文件夹');
      if (!res.cancelled && res.path) {
        setRenderDir(res.path);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : '打开系统文件夹选择器失败', 'error');
    } finally {
      setPickingDir(false);
    }
  };

  const normalizedRenderFileName = (() => {
    const trimmed = renderName.trim() || 'episode';
    return /\.mp4$/i.test(trimmed) ? trimmed : `${trimmed}.mp4`;
  })();

  const handleConfirmRender = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetDir = renderDir.trim() || defaultOutDir;
    setSubmittingRender(true);
    try {
      try {
        localStorage.setItem(storageKey, targetDir);
      } catch {}
      const { jobId } = await api.startRender(entry.id, {
        outputDir: targetDir,
        fileName: normalizedRenderFileName
      });
      setRenderModalOpen(false);
      startJobStream(jobId, 'render');
      notify(`已开始渲染 -> ${normalizedRenderFileName}`, 'ok');
    } catch (err) {
      notify(err instanceof Error ? err.message : '启动渲染失败', 'error');
    } finally {
      setSubmittingRender(false);
    }
  };

  const handleDeleteOutput = async (relPath: string, name: string) => {
    if (!window.confirm(`确认删除成片「${name}」？`)) return;
    try {
      await api.deleteFile(entry.id, relPath);
      await refreshActiveProject();
      notify(`已删除成片 ${name}`, 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败', 'error');
    }
  };

  return (
    <div className="studio-card flex-1 min-h-0 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div
        className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 flex-wrap"
        style={{ borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ background: preview.running ? 'var(--ok)' : 'var(--border-strong)' }}
          />
          <span className="text-xs font-bold truncate">Remotion 实时热更新预览</span>
          {scan.remotionDir && (
            <span
              className="text-[10.5px] font-mono px-1.5 py-0.5 rounded"
              style={{ background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
            >
              {scan.remotionDir}/
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {!preview.running ? (
            <button
              disabled={starting || !scan.remotionDir}
              onClick={handleStartPreview}
              className="studio-btn studio-btn-primary px-3 py-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              {starting ? '启动中...' : '启动热更新预览'}
            </button>
          ) : (
            <>
              <a
                href={preview.url}
                target="_blank"
                rel="noreferrer"
                className="studio-btn studio-btn-ghost px-2.5 py-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                新窗口
              </a>
              <button onClick={handleStopPreview} className="studio-btn studio-btn-ghost px-2.5 py-1.5">
                <Square className="w-3 h-3" />
                停止预览
              </button>
            </>
          )}

          <button
            disabled={jobRunning || !scan.remotionDir}
            onClick={openRenderModal}
            className="studio-btn studio-btn-ghost px-3 py-1.5"
          >
            <Clapperboard className="w-3.5 h-3.5" />
            {jobRunning && activeJobKind === 'render' && renderPercent !== null
              ? `渲染中 ${renderPercent}%`
              : '渲染 MP4'}
          </button>
        </div>
      </div>

      {/* Stage Area */}
      <div className="flex-1 min-h-0 relative bg-[#0c0d10]">
        {preview.running && preview.url ? (
          <iframe
            src={preview.url}
            title="Remotion Studio Live Preview"
            className="w-full h-full border-0"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 text-zinc-300">
            <div className="w-12 h-12 rounded-2xl bg-white/8 border border-white/10 flex items-center justify-center mb-3">
              <Clapperboard className="w-6 h-6 text-zinc-200" />
            </div>
            {scan.remotionDir ? (
              <>
                <div className="text-sm font-semibold text-white">Remotion 工程已就绪</div>
                <p className="text-xs text-zinc-400 mt-1 max-w-sm">
                  点击右上角「启动热更新预览」即可在这里逐帧播放审片；后续每次打点改稿都会秒级刷新。
                </p>
                <button
                  disabled={starting}
                  onClick={handleStartPreview}
                  className="studio-btn studio-btn-primary px-4 py-2 mt-4"
                >
                  <Play className="w-3.5 h-3.5" />
                  {starting ? '正在拉起 Remotion Studio...' : '立即启动预览'}
                </button>
              </>
            ) : (
              <>
                <div className="text-sm font-semibold text-white">准备就绪 · 等待开工包装</div>
                <p className="text-xs text-zinc-400 mt-1.5 max-w-md leading-relaxed">
                  在左侧放入 <strong>A-roll 口播 + SRT 字幕 + 文案草稿</strong>（以及命好名的 B-roll），
                  点「一键开工包装」，AI 会结合你选的风格和沉淀的代码素材库直接生成可热更新的 Remotion 工程。
                </p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Output MP4 Strip */}
      <div
        className="px-3.5 py-2 border-t flex items-center justify-between gap-3 flex-wrap"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-[11.5px] font-semibold shrink-0" style={{ color: 'var(--text-muted)' }}>
            已渲染成片 ({scan.outputs.length})：
          </span>
          {scan.outputs.length === 0 ? (
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              暂无输出 MP4
            </span>
          ) : (
            scan.outputs.map((out) => (
              <div
                key={out.relPath}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11.5px]"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
              >
                <button
                  onClick={() => onPreviewMedia({ url: api.fileUrl(entry.id, out.relPath), name: out.name, kind: 'video' })}
                  className="flex items-center gap-1 font-medium hover:underline cursor-pointer"
                >
                  <Film className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                  {out.name}
                </button>
                <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  {formatBytes(out.sizeBytes)}
                </span>
                <button
                  onClick={() => handleDeleteOutput(out.relPath, out.name)}
                  className="text-red-500 hover:opacity-75 cursor-pointer"
                  title="删除成片"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {lastRenderOutput && lastRenderOutput.projectId === entry.id && (
            <button
              onClick={() => api.openFsFolder(lastRenderOutput.outDir).catch(() => {})}
              className="text-[11px] flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: 'var(--accent)' }}
              title={lastRenderOutput.outFile}
            >
              <FolderOpen className="w-3 h-3" />
              打开导出位置 ({lastRenderOutput.outFile.split(/[\\/]/).pop()})
            </button>
          )}
          <button
            onClick={() => api.openFolder(entry.id, 'out').catch(() => api.openFolder(entry.id).catch(() => {}))}
            className="text-[11px] flex items-center gap-1 hover:underline cursor-pointer shrink-0"
            style={{ color: 'var(--text-muted)' }}
          >
            <FolderOpen className="w-3 h-3" />
            打开 out/
          </button>
        </div>
      </div>

      {/* Render Output Settings Modal */}
      {renderModalOpen && (
        <div
          onClick={() => !submittingRender && setRenderModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="studio-card w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h3 className="text-sm font-bold">导出 / 渲染 MP4</h3>
                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  自定义输出文件夹与文件名，避开被其他软件占用的旧文件
                </p>
              </div>
              <button
                type="button"
                disabled={submittingRender}
                onClick={() => setRenderModalOpen(false)}
                className="studio-btn studio-btn-ghost w-7 h-7"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRender} className="p-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">成片文件名</label>
                <div className="flex items-center gap-1.5">
                  <input
                    className="studio-input flex-1 px-3 py-2 text-xs font-mono"
                    placeholder="例如：EP03_终版"
                    value={renderName}
                    onChange={(e) => setRenderName(e.target.value)}
                    autoFocus
                  />
                  {!/\.mp4$/i.test(renderName.trim()) && (
                    <span
                      className="text-xs font-mono px-2 py-2 rounded border shrink-0"
                      style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)', color: 'var(--text-muted)' }}
                    >
                      .mp4
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold">保存位置（文件夹）</label>
                  {renderDir !== defaultOutDir && (
                    <button
                      type="button"
                      onClick={() => setRenderDir(defaultOutDir)}
                      className="text-[11px] hover:underline cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      恢复默认 out/
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    className="studio-input flex-1 px-3 py-2 text-xs font-mono"
                    placeholder="点击右侧选择文件夹"
                    value={renderDir}
                    onChange={(e) => setRenderDir(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={pickingDir}
                    onClick={handlePickRenderDir}
                    className="studio-btn studio-btn-ghost px-3 py-1.5 shrink-0"
                  >
                    <FolderSearch className="w-3.5 h-3.5" />
                    {pickingDir ? '打开中...' : '选择…'}
                  </button>
                </div>
                <div className="text-[11px] font-mono mt-1.5 break-all" style={{ color: 'var(--text-muted)' }}>
                  完整输出路径：{joinLocalPath(renderDir.trim() || defaultOutDir, normalizedRenderFileName)}
                </div>
              </div>

              <div className="pt-2 border-t flex items-center justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  disabled={submittingRender}
                  onClick={() => setRenderModalOpen(false)}
                  className="studio-btn studio-btn-ghost px-3.5 py-1.5"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submittingRender}
                  className="studio-btn studio-btn-primary px-4 py-1.5"
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  {submittingRender ? '正在启动...' : '开始渲染 MP4'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
