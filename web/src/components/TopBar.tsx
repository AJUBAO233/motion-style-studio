import React from 'react';
import { Clapperboard, FolderPlus, FolderOpen, Layers, Moon, PanelLeftClose, PanelLeftOpen, RefreshCw, Sun } from 'lucide-react';
import { useWorkbench } from '@/store/useWorkbench';

interface TopBarProps {
  onOpenNewProject: () => void;
  onOpenMountProject: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenNewProject, onOpenMountProject }) => {
  const {
    view,
    setView,
    theme,
    toggleTheme,
    projects,
    activeProjectId,
    selectProject,
    refreshActiveProject,
    intakeCollapsed,
    setIntakeCollapsed,
    notify
  } = useWorkbench();

  const handleRefresh = async () => {
    try {
      await refreshActiveProject();
      notify('已重新扫描工程目录', 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '刷新失败', 'error');
    }
  };

  return (
    <header
      className="h-13 shrink-0 px-4 flex items-center justify-between gap-3 border-b"
      style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      {/* Brand + 2-Tab Navigation */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="min-w-7 h-7 px-1 rounded-md flex items-center justify-center text-white font-black text-[10px] tracking-tight"
            style={{ background: 'var(--accent)' }}
          >
            AJU
          </div>
          <div className="leading-tight">
            <div className="text-[13.5px] font-bold tracking-tight">动效工坊</div>
            <div className="text-[10.5px]" style={{ color: 'var(--text-muted)' }}>
              Remotion · AI 包装工作台
            </div>
          </div>
        </div>

        <nav
          className="flex items-center p-0.5 rounded-lg border"
          style={{ background: 'var(--surface-subtle)', borderColor: 'var(--border)' }}
        >
          <button
            onClick={() => setView('studio')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              view === 'studio' ? 'shadow-xs' : ''
            }`}
            style={
              view === 'studio'
                ? { background: 'var(--surface)', color: 'var(--text)' }
                : { color: 'var(--text-muted)' }
            }
          >
            <Clapperboard className="w-3.5 h-3.5" />
            制片台
          </button>
          <button
            onClick={() => setView('library')}
            className={`px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
              view === 'library' ? 'shadow-xs' : ''
            }`}
            style={
              view === 'library'
                ? { background: 'var(--surface)', color: 'var(--text)' }
                : { color: 'var(--text-muted)' }
            }
          >
            <Layers className="w-3.5 h-3.5" />
            频道资产库
          </button>
        </nav>
      </div>

      {/* Center: Project Selector (only in Studio view) */}
      {view === 'studio' && (
        <div className="flex items-center gap-2 min-w-0 flex-1 justify-center max-w-2xl">
          <button
            onClick={() => setIntakeCollapsed(!intakeCollapsed)}
            className="studio-btn studio-btn-ghost px-2 py-1.5"
            title={intakeCollapsed ? '展开左侧投料栏' : '收起左侧投料栏以扩大预览'}
          >
            {intakeCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
          </button>

          <select
            className="studio-input px-2.5 py-1.5 text-xs font-medium min-w-[200px] max-w-[300px] truncate"
            value={activeProjectId}
            onChange={(e) => e.target.value && selectProject(e.target.value)}
          >
            {projects.length === 0 && <option value="">尚未创建视频工程</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.missing ? '[目录缺失] ' : ''}
                {p.name}
              </option>
            ))}
          </select>

          <button onClick={onOpenNewProject} className="studio-btn studio-btn-primary px-2.5 py-1.5">
            <FolderPlus className="w-3.5 h-3.5" />
            新建工程
          </button>
          <button onClick={onOpenMountProject} className="studio-btn studio-btn-ghost px-2.5 py-1.5">
            <FolderOpen className="w-3.5 h-3.5" />
            挂载目录
          </button>
          {activeProjectId && (
            <button onClick={handleRefresh} className="studio-btn studio-btn-ghost px-2 py-1.5" title="重新扫描硬盘投料与成片">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Right: Theme Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={toggleTheme}
          className="studio-btn studio-btn-ghost w-8 h-8"
          title={theme === 'dark' ? '切换浅色工作台' : '切换深色工作台'}
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};
