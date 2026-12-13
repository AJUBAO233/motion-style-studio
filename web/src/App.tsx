import React, { useEffect, useState } from 'react';
import { Brain, FolderOpen, FolderPlus, Palette, X } from 'lucide-react';
import type { DistillCandidate, HarvestCandidate } from '@shared/types';
import { useWorkbench } from '@/store/useWorkbench';
import { TopBar } from '@/components/TopBar';
import { ProjectModals } from '@/components/ProjectModals';
import { IntakePanel } from '@/components/studio/IntakePanel';
import { PreviewStage } from '@/components/studio/PreviewStage';
import { AgentConsole } from '@/components/studio/AgentConsole';
import { ReviewPanel } from '@/components/studio/ReviewPanel';
import { StyleLibrary } from '@/components/library/StyleLibrary';
import { PrefsLibrary } from '@/components/library/PrefsLibrary';
import { DistillConfirmModal, HarvestConfirmModal } from '@/components/library/HarvestModal';

export const App: React.FC = () => {
  const {
    initialized,
    init,
    view,
    libraryTab,
    setView,
    activeProject,
    intakeCollapsed,
    toast
  } = useWorkbench();

  const [projectModal, setProjectModal] = useState<'new' | 'mount' | null>(null);
  const [mediaPreview, setMediaPreview] = useState<{ url: string; name: string; kind: 'video' | 'image' } | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [harvestItems, setHarvestItems] = useState<HarvestCandidate[]>([]);
  const [distillItems, setDistillItems] = useState<DistillCandidate[]>([]);
  const [bootError, setBootError] = useState('');

  useEffect(() => {
    init().catch((err) => {
      setBootError(err instanceof Error ? err.message : '连接本地服务失败');
    });
  }, [init]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      <TopBar
        onOpenNewProject={() => setProjectModal('new')}
        onOpenMountProject={() => setProjectModal('mount')}
      />

      {bootError ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="studio-card p-6 max-w-md text-center space-y-2">
            <div className="text-sm font-bold text-red-500">无法连接本地工作台服务</div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {bootError}（请确认已通过 <code>启动工坊.bat</code> 或 <code>node server/index.mjs</code> 启动服务）
            </p>
          </div>
        </main>
      ) : !initialized ? (
        <main className="flex-1 flex items-center justify-center p-6 text-xs" style={{ color: 'var(--text-muted)' }}>
          正在加载工作台与本地工程索引...
        </main>
      ) : view === 'studio' ? (
        <main className="flex-1 min-h-0 p-3.5 overflow-hidden">
          {!activeProject ? (
            <div className="h-full studio-card flex flex-col items-center justify-center text-center p-8">
              <div className="text-base font-bold">开始你的第一期 AI 动效包装</div>
              <p className="text-xs mt-1.5 max-w-md leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                新建一个外部视频工程，或直接挂载本机已有目录；丢进剪映导出的 A-roll + SRT + 文案草稿与命好名的 B-roll，即可一键开拍。
              </p>
              <div className="flex items-center gap-2.5 mt-5">
                <button onClick={() => setProjectModal('new')} className="studio-btn studio-btn-primary px-4 py-2">
                  <FolderPlus className="w-4 h-4" />
                  新建视频工程
                </button>
                <button onClick={() => setProjectModal('mount')} className="studio-btn studio-btn-ghost px-4 py-2">
                  <FolderOpen className="w-4 h-4" />
                  挂载已有目录
                </button>
              </div>
            </div>
          ) : (
            <div className="h-full flex gap-3.5 min-h-0">
              {!intakeCollapsed && (
                <IntakePanel
                  onPreviewMedia={setMediaPreview}
                  onOpenPlanModal={() => setPlanOpen(true)}
                />
              )}

              <section className="flex-1 min-w-0 h-full flex flex-col gap-3 min-h-0">
                <PreviewStage onPreviewMedia={setMediaPreview} />
                <AgentConsole />
              </section>

              <ReviewPanel
                onHarvestCandidates={setHarvestItems}
                onDistillCandidates={setDistillItems}
              />
            </div>
          )}
        </main>
      ) : (
        <main className="flex-1 min-h-0 p-4 flex flex-col gap-3.5 overflow-hidden max-w-[1440px] w-full mx-auto">
          {/* Library Sub-tabs */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setView('library', 'styles')}
              className={`studio-btn px-3.5 py-1.5 ${
                libraryTab === 'styles' ? 'studio-btn-primary' : 'studio-btn-ghost'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              风格与代码素材库
            </button>
            <button
              onClick={() => setView('library', 'preferences')}
              className={`studio-btn px-3.5 py-1.5 ${
                libraryTab === 'preferences' ? 'studio-btn-primary' : 'studio-btn-ghost'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              导演偏好库
            </button>
          </div>

          <div className="flex-1 min-h-0">
            {libraryTab === 'styles' ? <StyleLibrary /> : <PrefsLibrary />}
          </div>
        </main>
      )}

      {/* Modals */}
      <ProjectModals mode={projectModal} onClose={() => setProjectModal(null)} />
      {harvestItems.length > 0 && (
        <HarvestConfirmModal candidates={harvestItems} onClose={() => setHarvestItems([])} />
      )}
      {distillItems.length > 0 && (
        <DistillConfirmModal candidates={distillItems} onClose={() => setDistillItems([])} />
      )}

      {/* Media Quick Preview Modal */}
      {mediaPreview && (
        <div
          onClick={() => setMediaPreview(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="studio-card max-w-4xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
              <span className="text-xs font-bold truncate">{mediaPreview.name}</span>
              <button onClick={() => setMediaPreview(null)} className="studio-btn studio-btn-ghost w-7 h-7">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[75vh]">
              {mediaPreview.kind === 'video' ? (
                <video src={mediaPreview.url} controls autoPlay className="max-h-[75vh] max-w-full" />
              ) : (
                <img src={mediaPreview.url} alt={mediaPreview.name} className="max-h-[75vh] max-w-full object-contain" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* PLAN.md Viewer Modal */}
      {planOpen && activeProject && (
        <div
          onClick={() => setPlanOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="studio-card max-w-3xl w-full max-h-[82vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
              <span className="text-sm font-bold">本期动效编排方案 · specs/PLAN.md</span>
              <button onClick={() => setPlanOpen(false)} className="studio-btn studio-btn-ghost w-7 h-7">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <pre className="p-4 text-xs leading-relaxed overflow-y-auto whitespace-pre-wrap font-mono">
              {activeProject.planMd || '（PLAN.md 暂无内容）'}
            </pre>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-xs font-semibold shadow-xl text-white"
          style={{
            background:
              toast.tone === 'error' ? 'var(--danger)' : toast.tone === 'ok' ? 'var(--ok)' : '#18181b'
          }}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
};
