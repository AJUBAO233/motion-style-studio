import { create } from 'zustand';
import type {
  AgentEvent,
  AgyModel,
  PermissionMode,
  PreferenceItem,
  PreviewStatus,
  ProjectDetail,
  ProjectEntry,
  StyleKit,
  StylePack
} from '@shared/types';
import { api } from '@/api/client';

export type MainView = 'studio' | 'library';
export type LibraryTab = 'styles' | 'preferences';

interface ToastState {
  id: number;
  text: string;
  tone: 'info' | 'ok' | 'error';
}

interface WorkbenchState {
  // Navigation & UI
  initialized: boolean;
  view: MainView;
  libraryTab: LibraryTab;
  theme: 'light' | 'dark';
  intakeCollapsed: boolean;
  consoleOpen: boolean;
  toast: ToastState | null;

  // Global Data
  lastParentDir: string;
  styles: StylePack[];
  selectedLibraryStyleId: string;
  kitsByStyle: Record<string, StyleKit>;
  preferences: PreferenceItem[];
  models: AgyModel[];
  selectedModel: string;
  permissionMode: PermissionMode;

  // Active Project
  projects: ProjectEntry[];
  activeProjectId: string;
  activeProject: ProjectDetail | null;
  preview: PreviewStatus;

  // Active Streaming Job (agy or render)
  activeJobId: string;
  activeJobKind: string;
  jobRunning: boolean;
  jobEvents: AgentEvent[];
  renderPercent: number | null;
  lastRenderOutput: { projectId: string; outFile: string; outDir: string } | null;
  unsubJob: (() => void) | null;

  // Actions
  init: () => Promise<void>;
  setView: (v: MainView, tab?: LibraryTab) => void;
  toggleTheme: () => void;
  setIntakeCollapsed: (v: boolean) => void;
  setConsoleOpen: (v: boolean) => void;
  notify: (text: string, tone?: 'info' | 'ok' | 'error') => void;

  selectProject: (id: string) => Promise<void>;
  refreshActiveProject: () => Promise<void>;
  setProjectsAndSelect: (projects: ProjectEntry[], detail: ProjectDetail) => Promise<void>;

  selectLibraryStyle: (styleId: string) => Promise<void>;
  loadKit: (styleId: string) => Promise<StyleKit>;
  refreshStyles: () => Promise<void>;
  refreshPreferences: () => Promise<void>;

  setSelectedModel: (model: string) => void;
  setPermissionMode: (mode: PermissionMode) => void;

  startJobStream: (jobId: string, kind: string) => void;
  stopActiveJob: () => Promise<void>;
  refreshPreview: (projectId?: string) => Promise<void>;
}

const savedTheme = (typeof localStorage !== 'undefined' && localStorage.getItem('mds_theme')) === 'dark' ? 'dark' : 'light';
const savedModel = (typeof localStorage !== 'undefined' && localStorage.getItem('mds_model')) || '';

export const useWorkbench = create<WorkbenchState>((set, get) => ({
  initialized: false,
  view: 'library',
  libraryTab: 'styles',
  theme: savedTheme,
  intakeCollapsed: false,
  consoleOpen: false,
  toast: null,

  lastParentDir: '',
  styles: [],
  selectedLibraryStyleId: '',
  kitsByStyle: {},
  preferences: [],
  models: [],
  selectedModel: savedModel,
  permissionMode: 'full',

  projects: [],
  activeProjectId: '',
  activeProject: null,
  preview: { running: false },

  activeJobId: '',
  activeJobKind: '',
  jobRunning: false,
  jobEvents: [],
  renderPercent: null,
  lastRenderOutput: null,
  unsubJob: null,

  notify: (text, tone = 'info') => {
    const id = Date.now();
    set({ toast: { id, text, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3600);
  },

  setView: (view, tab) => {
    set((s) => ({ view, libraryTab: tab ?? s.libraryTab }));
    if (view === 'library') {
      const sid = get().selectedLibraryStyleId || get().activeProject?.entry.stylePackId || get().styles[0]?.id;
      if (sid) get().selectLibraryStyle(sid);
    }
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('mds_theme', next);
    } catch {}
    set({ theme: next });
  },

  setIntakeCollapsed: (intakeCollapsed) => set({ intakeCollapsed }),
  setConsoleOpen: (consoleOpen) => set({ consoleOpen }),

  init: async () => {
    document.documentElement.setAttribute('data-theme', get().theme);
    const [health, stylesRes, projectsRes, prefsRes, modelsRes] = await Promise.all([
      api.health(),
      api.listStyles(),
      api.listProjects(),
      api.listPreferences(),
      api.listModels()
    ]);

    const models = modelsRes.models || [];
    const currentModel = get().selectedModel;
    const pickedModel = models.some((m) => m.id === currentModel) ? currentModel : models[0]?.id || '';

    const defaultStyleId = stylesRes.styles.find((s) => s.id === 'preset-klein-os-128bpm')?.id || stylesRes.styles[0]?.id || '';
    set({
      lastParentDir: health.lastProjectParentDir || '',
      styles: stylesRes.styles,
      selectedLibraryStyleId: defaultStyleId,
      projects: projectsRes.projects,
      preferences: prefsRes.items,
      models,
      selectedModel: pickedModel
    });

    if (defaultStyleId) {
      get().loadKit(defaultStyleId).catch(() => {});
    }

    const lastProjId = typeof localStorage !== 'undefined' ? localStorage.getItem('mds_active_project') || '' : '';
    const firstValid =
      projectsRes.projects.find((p) => p.id === lastProjId && !p.missing) ||
      projectsRes.projects.find((p) => !p.missing) ||
      projectsRes.projects[0];

    if (firstValid) {
      await get().selectProject(firstValid.id);
    }
    set({ initialized: true });
  },

  selectProject: async (id: string) => {
    const { detail } = await api.getProject(id);
    try {
      localStorage.setItem('mds_active_project', id);
    } catch {}
    set({ activeProjectId: id, activeProject: detail });
    await get().refreshPreview(id);
    if (detail.entry.stylePackId) {
      get().loadKit(detail.entry.stylePackId).catch(() => {});
    }
  },

  refreshActiveProject: async () => {
    const id = get().activeProjectId;
    if (!id) return;
    const { detail } = await api.getProject(id);
    set({ activeProject: detail });
  },

  setProjectsAndSelect: async (projects, detail) => {
    try {
      localStorage.setItem('mds_active_project', detail.entry.id);
    } catch {}
    set({ projects, activeProjectId: detail.entry.id, activeProject: detail, view: 'studio' });
    await get().refreshPreview(detail.entry.id);
  },

  selectLibraryStyle: async (styleId: string) => {
    set({ selectedLibraryStyleId: styleId });
    await get().loadKit(styleId);
  },

  loadKit: async (styleId: string) => {
    const { kit } = await api.getKit(styleId);
    set((s) => ({ kitsByStyle: { ...s.kitsByStyle, [styleId]: kit } }));
    return kit;
  },

  refreshStyles: async () => {
    const { styles } = await api.listStyles();
    set({ styles });
  },

  refreshPreferences: async () => {
    const { items } = await api.listPreferences();
    set({ preferences: items });
  },

  setSelectedModel: (selectedModel) => {
    try {
      localStorage.setItem('mds_model', selectedModel);
    } catch {}
    set({ selectedModel });
  },

  setPermissionMode: (permissionMode) => set({ permissionMode }),

  refreshPreview: async (projectId?: string) => {
    const id = projectId || get().activeProjectId;
    if (!id) return;
    try {
      const { preview } = await api.getPreview(id);
      set({ preview });
    } catch {
      set({ preview: { running: false } });
    }
  },

  startJobStream: (jobId, kind) => {
    const prevUnsub = get().unsubJob;
    if (prevUnsub) prevUnsub();

    set({
      activeJobId: jobId,
      activeJobKind: kind,
      jobRunning: true,
      jobEvents: [],
      renderPercent: kind === 'render' ? 0 : null,
      consoleOpen: true
    });

    const unsub = api.subscribeJob(
      jobId,
      (evt) => {
        set((s) => ({
          jobEvents: [...s.jobEvents.slice(-300), evt],
          renderPercent: evt.percent !== undefined ? evt.percent : s.renderPercent
        }));

        if (evt.type === 'done') {
          set({ jobRunning: false, unsubJob: null });
          const ok = evt.status === 'done';
          if (ok && kind === 'render' && evt.outFile && evt.outDir) {
            const projId = get().activeProjectId;
            if (projId) {
              set({ lastRenderOutput: { projectId: projId, outFile: evt.outFile, outDir: evt.outDir } });
            }
          }
          get().notify(
            ok
              ? kind === 'render'
                ? evt.outFile
                  ? `MP4 成片已渲染：${evt.outFile.split(/[\\/]/).pop()}`
                  : 'MP4 成片渲染完成！'
                : 'AI 施工任务已完成，可启动或刷新预览'
              : `任务结束（${evt.status || 'failed'}），请展开日志查看详情`,
            ok ? 'ok' : 'error'
          );
          get().refreshActiveProject().catch(() => {});
          get().refreshPreview().catch(() => {});
        }
      },
      () => {
        set({ jobRunning: false, unsubJob: null });
      }
    );

    set({ unsubJob: unsub });
  },

  stopActiveJob: async () => {
    const jobId = get().activeJobId;
    if (!jobId) return;
    await api.stopJob(jobId);
    set({ jobRunning: false });
    get().notify('已发送中止指令', 'info');
  }
}));
