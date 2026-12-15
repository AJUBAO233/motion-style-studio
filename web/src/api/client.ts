import type {
  AgentEvent,
  AgyModel,
  AspectRatio,
  DistillCandidate,
  HarvestCandidate,
  KitAsset,
  PermissionMode,
  PreferenceItem,
  PreviewStatus,
  ProjectDetail,
  ProjectEntry,
  ReviewPin,
  StyleKit,
  StylePack
} from '@shared/types';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof File) && !(init.body instanceof Blob)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(init?.headers || {})
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{ ok: boolean; version: string; engine: string; lastProjectParentDir: string; port: number }>(
      '/api/health'
    ),

  pickFolder: (initialPath?: string, title?: string) =>
    request<{ cancelled: boolean; path: string }>('/api/fs/pick-folder', {
      method: 'POST',
      body: JSON.stringify({ initialPath, title })
    }),

  openFsFolder: (dirPath: string) =>
    request<{ ok: boolean; path: string }>('/api/fs/open-folder', {
      method: 'POST',
      body: JSON.stringify({ dirPath })
    }),

  /* ==================== Projects ==================== */
  listProjects: () => request<{ projects: ProjectEntry[] }>('/api/projects'),

  getProject: (id: string) => request<{ detail: ProjectDetail }>(`/api/projects/${encodeURIComponent(id)}`),

  createProject: (payload: { name: string; parentDir: string; stylePackId?: string; aspectRatio?: AspectRatio }) =>
    request<{ detail: ProjectDetail; projects: ProjectEntry[] }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  mountProject: (payload: { dirPath: string; name?: string; stylePackId?: string; aspectRatio?: AspectRatio }) =>
    request<{ detail: ProjectDetail; projects: ProjectEntry[] }>('/api/projects/mount', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updateProject: (
    id: string,
    patch: Partial<Pick<ProjectEntry, 'name' | 'stylePackId' | 'stylePackName' | 'aspectRatio' | 'conversationId'>>
  ) =>
    request<{ entry: ProjectEntry; detail: ProjectDetail; projects: ProjectEntry[] }>(
      `/api/projects/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(patch) }
    ),

  removeProject: (id: string) =>
    request<{ projects: ProjectEntry[] }>(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  saveBrief: (id: string, brief: string) =>
    request<{ brief: string }>(`/api/projects/${encodeURIComponent(id)}/brief`, {
      method: 'PUT',
      body: JSON.stringify({ brief })
    }),

  savePins: (id: string, reviewPins: ReviewPin[]) =>
    request<{ reviewPins: ReviewPin[] }>(`/api/projects/${encodeURIComponent(id)}/pins`, {
      method: 'PUT',
      body: JSON.stringify({ reviewPins })
    }),

  uploadFile: async (id: string, kind: 'aroll' | 'srt' | 'broll', file: File) => {
    const qs = new URLSearchParams({ kind, name: file.name });
    return request<{ detail: ProjectDetail }>(`/api/projects/${encodeURIComponent(id)}/upload?${qs.toString()}`, {
      method: 'POST',
      body: file
    });
  },

  deleteFile: (id: string, relPath: string) => {
    const qs = new URLSearchParams({ path: relPath });
    return request<{ detail: ProjectDetail }>(`/api/projects/${encodeURIComponent(id)}/file?${qs.toString()}`, {
      method: 'DELETE'
    });
  },

  fileUrl: (id: string, relPath: string) =>
    `/api/projects/${encodeURIComponent(id)}/file?path=${encodeURIComponent(relPath)}`,

  openFolder: (id: string, subPath?: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}/open-folder`, {
      method: 'POST',
      body: JSON.stringify({ subPath })
    }),

  /* ==================== Styles & Kit ==================== */
  listStyles: () => request<{ styles: StylePack[] }>('/api/styles'),

  saveCustomStyle: (style: Partial<StylePack>, kitAssets?: Partial<KitAsset>[]) =>
    request<{ style: StylePack; styles: StylePack[]; addedKitCount?: number }>('/api/styles', {
      method: 'POST',
      body: JSON.stringify({ style, ...(kitAssets?.length ? { kitAssets } : {}) })
    }),

  deleteCustomStyle: (id: string) =>
    request<{ styles: StylePack[] }>(`/api/styles/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getKit: (styleId: string) => request<{ kit: StyleKit }>(`/api/styles/${encodeURIComponent(styleId)}/kit`),

  addKitAssets: (styleId: string, stylePackName: string, assets: Partial<KitAsset> | Partial<KitAsset>[]) =>
    request<{ kit: StyleKit; added: KitAsset[] }>(`/api/styles/${encodeURIComponent(styleId)}/kit`, {
      method: 'POST',
      body: JSON.stringify({ stylePackName, assets })
    }),

  updateKitAsset: (styleId: string, assetId: string, patch: Partial<KitAsset>) =>
    request<{ kit: StyleKit }>(`/api/styles/${encodeURIComponent(styleId)}/kit/${encodeURIComponent(assetId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    }),

  deleteKitAsset: (styleId: string, assetId: string) =>
    request<{ kit: StyleKit }>(`/api/styles/${encodeURIComponent(styleId)}/kit/${encodeURIComponent(assetId)}`, {
      method: 'DELETE'
    }),

  /* ==================== Preferences ==================== */
  listPreferences: () => request<{ items: PreferenceItem[] }>('/api/preferences'),

  addPreferences: (items: Partial<PreferenceItem> | Partial<PreferenceItem>[]) =>
    request<{ items: PreferenceItem[] }>('/api/preferences', {
      method: 'POST',
      body: JSON.stringify({ items })
    }),

  updatePreference: (id: string, patch: Partial<PreferenceItem>) =>
    request<{ items: PreferenceItem[] }>(`/api/preferences/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    }),

  deletePreference: (id: string) =>
    request<{ items: PreferenceItem[] }>(`/api/preferences/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  /* ==================== Agent & Preview ==================== */
  listModels: (refresh = false) => request<{ models: AgyModel[] }>(`/api/agy/models${refresh ? '?refresh=1' : ''}`),

  getPlanBuiltinPrompt: () => request<{ title: string; prompt: string }>('/api/agent/prompts/plan'),

  runAgent: (
    projectId: string,
    action: 'plan' | 'build' | 'revise',
    payload: {
      model?: string;
      permissionMode?: PermissionMode;
      extraInstruction?: string;
      customPlanInstruction?: string;
      resume?: boolean;
    }
  ) =>
    request<{ jobId: string; kitSyncedCount?: number; pinCount?: number }>(
      `/api/projects/${encodeURIComponent(projectId)}/agent/${action}`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  distillPreferences: (projectId: string, model?: string) =>
    request<{ candidates: DistillCandidate[] }>(`/api/projects/${encodeURIComponent(projectId)}/agent/distill`, {
      method: 'POST',
      body: JSON.stringify({ model })
    }),

  harvestAssets: (projectId: string, payload: { model?: string; userFocus?: string }) =>
    request<{ candidates: HarvestCandidate[] }>(`/api/projects/${encodeURIComponent(projectId)}/agent/harvest`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  stopJob: (jobId: string) =>
    request<{ stopped: boolean }>(`/api/jobs/${encodeURIComponent(jobId)}/stop`, { method: 'POST' }),

  subscribeJob: (jobId: string, onEvent: (evt: AgentEvent) => void, onError?: () => void) => {
    const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/stream`);
    es.onmessage = (msg) => {
      try {
        const evt = JSON.parse(msg.data) as AgentEvent;
        onEvent(evt);
        if (evt.type === 'done') es.close();
      } catch {}
    };
    es.onerror = () => {
      es.close();
      if (onError) onError();
    };
    return () => es.close();
  },

  getPreview: (projectId: string) =>
    request<{ preview: PreviewStatus }>(`/api/projects/${encodeURIComponent(projectId)}/preview`),

  startPreview: (projectId: string) =>
    request<{ preview: PreviewStatus }>(`/api/projects/${encodeURIComponent(projectId)}/preview/start`, {
      method: 'POST'
    }),

  stopPreview: (projectId: string) =>
    request<{ preview: PreviewStatus }>(`/api/projects/${encodeURIComponent(projectId)}/preview/stop`, {
      method: 'POST'
    }),

  startRender: (projectId: string, payload?: { outputDir?: string; fileName?: string }) =>
    request<{ jobId: string }>(`/api/projects/${encodeURIComponent(projectId)}/render`, {
      method: 'POST',
      body: JSON.stringify(payload || {})
    })
};
