/**
 * src/api.js — 工作台前端通信层 + 全局工作台状态（严格兼容 file:// 纯静态兜底模式）
 * 挂载全局变量: window.MSS_API, window.MSS_WORKBENCH
 */
(function () {
  'use strict';

  var isFileProtocol = window.location.protocol === 'file:';

  function toast(msg) {
    if (window.MSS_STUDIO_BRIDGE && typeof window.MSS_STUDIO_BRIDGE.showToast === 'function') {
      window.MSS_STUDIO_BRIDGE.showToast(msg);
      return;
    }
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(function () {
      el.classList.add('hidden');
    }, 2600);
  }

  function requestJson(url, opts) {
    return fetch(url, opts).then(function (res) {
      return res.json().catch(function () {
        return {};
      }).then(function (data) {
        if (!res.ok) {
          throw new Error(data.error || ('请求失败 (' + res.status + ')'));
        }
        return data;
      });
    });
  }

  var API = {
    isFileProtocol: isFileProtocol,

    checkHealth: function () {
      if (isFileProtocol) {
        return Promise.resolve({ ok: false, mode: 'static-file' });
      }
      return fetch('/api/health')
        .then(function (r) { return r.ok ? r.json() : { ok: false }; })
        .catch(function () { return { ok: false }; });
    },

    listProjects: function () {
      return requestJson('/api/projects');
    },

    getProject: function (id) {
      return requestJson('/api/projects/' + encodeURIComponent(id));
    },

    createProject: function (payload) {
      return requestJson('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    },

    mountProject: function (payload) {
      return requestJson('/api/projects/mount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    },

    patchProject: function (id, payload) {
      return requestJson('/api/projects/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    },

    deleteProject: function (id) {
      return requestJson('/api/projects/' + encodeURIComponent(id), { method: 'DELETE' });
    },

    saveStoryboard: function (id, storyboard) {
      return requestJson('/api/projects/' + encodeURIComponent(id) + '/storyboard', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyboard: storyboard })
      });
    },

    saveStylePack: function (id, stylePack) {
      return requestJson('/api/projects/' + encodeURIComponent(id) + '/style', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stylePack: stylePack })
      });
    },

    uploadFile: function (id, file, category) {
      var qs = '?filename=' + encodeURIComponent(file.name) + '&category=' + encodeURIComponent(category || 'broll');
      return fetch('/api/projects/' + encodeURIComponent(id) + '/upload' + qs, {
        method: 'POST',
        body: file
      }).then(function (r) {
        return r.json().then(function (d) {
          if (!r.ok) throw new Error(d.error || '上传失败');
          return d;
        });
      });
    },

    deleteProjectFile: function (id, relPath) {
      return requestJson('/api/projects/' + encodeURIComponent(id) + '/files?path=' + encodeURIComponent(relPath || ''), {
        method: 'DELETE'
      });
    },

    activateSrtFile: function (id, relPath) {
      return requestJson('/api/projects/' + encodeURIComponent(id) + '/srt/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: relPath || '' })
      });
    },

    readProjectDoc: function (id, relPath) {
      return requestJson('/api/projects/' + encodeURIComponent(id) + '/doc?path=' + encodeURIComponent(relPath || ''));
    },

    pickFolder: function (payload) {
      return requestJson('/api/fs/pick-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || {})
      });
    },

    mediaUrl: function (projectId, relPath) {
      return '/api/media/' + encodeURIComponent(projectId) + '?path=' + encodeURIComponent(relPath || '');
    },

    listAgyModels: function (refresh) {
      return requestJson('/api/agy/models' + (refresh ? '?refresh=1' : ''));
    },

    runAgyJob: function (payload) {
      return requestJson('/api/agy/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    },

    stopAgyJob: function (jobId) {
      return requestJson('/api/agy/jobs/' + encodeURIComponent(jobId) + '/stop', { method: 'POST' });
    },

    streamAgyJob: function (jobId, onEvent, onError) {
      var es = new EventSource('/api/agy/jobs/' + encodeURIComponent(jobId) + '/stream');
      es.onmessage = function (e) {
        try {
          var evt = JSON.parse(e.data);
          onEvent(evt);
          if (evt.type === 'done' || evt.type === 'distilled' || evt.type === 'harvested') {
            if (evt.type === 'distilled' || evt.type === 'harvested') es.close();
          }
        } catch (err) {}
      };
      es.onerror = function () {
        es.close();
        if (onError) onError();
      };
      return es;
    },

    startPreview: function (projectId, engine) {
      return requestJson('/api/preview/' + encodeURIComponent(projectId) + '/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: engine })
      });
    },

    stopPreview: function (projectId) {
      return requestJson('/api/preview/' + encodeURIComponent(projectId) + '/stop', { method: 'POST' });
    },

    getPreviewStatus: function (projectId) {
      return requestJson('/api/preview/' + encodeURIComponent(projectId) + '/status');
    },

    startRender: function (projectId, engine) {
      return requestJson('/api/render/' + encodeURIComponent(projectId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engine: engine })
      });
    },

    stopRender: function (jobId) {
      return requestJson('/api/render/jobs/' + encodeURIComponent(jobId) + '/stop', { method: 'POST' });
    },

    streamRender: function (jobId, onEvent) {
      var es = new EventSource('/api/render/jobs/' + encodeURIComponent(jobId) + '/stream');
      es.onmessage = function (e) {
        try {
          var evt = JSON.parse(e.data);
          onEvent(evt);
          if (evt.type === 'done') es.close();
        } catch (err) {}
      };
      es.onerror = function () {
        es.close();
      };
      return es;
    },

    getPreferences: function () {
      return requestJson('/api/preferences');
    },

    savePreferences: function (items) {
      return requestJson('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items })
      });
    },

    addPreferences: function (items) {
      return requestJson('/api/preferences/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: items })
      });
    },

    getStyleKit: function (stylePackId) {
      return requestJson('/api/kits/' + encodeURIComponent(stylePackId || 'default'));
    },

    addKitAssets: function (stylePackId, stylePackName, assets) {
      return requestJson('/api/kits/' + encodeURIComponent(stylePackId || 'default') + '/assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stylePackName: stylePackName || '', assets: assets })
      });
    },

    updateKitAsset: function (stylePackId, assetId, patch) {
      return requestJson('/api/kits/' + encodeURIComponent(stylePackId || 'default') + '/assets/' + encodeURIComponent(assetId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch || {})
      });
    },

    deleteKitAsset: function (stylePackId, assetId) {
      return requestJson('/api/kits/' + encodeURIComponent(stylePackId || 'default') + '/assets/' + encodeURIComponent(assetId), {
        method: 'DELETE'
      });
    }
  };

  /* ==================== SHARED WORKBENCH STATE ==================== */
  var listeners = [];
  var wbState = {
    online: false,
    stage: 'style', // 'style' | 'timeline' | 'director' | 'preferences'
    projects: [],
    lastProjectParentDir: '',
    activeProjectId: localStorage.getItem('mss_active_project_id') || '',
    projectDetail: null,
    models: [],
    selectedModel: localStorage.getItem('mss_agy_model') || 'gemini-4-neon-high',
    preferences: []
  };

  function notify(eventName, payload) {
    listeners.forEach(function (fn) {
      try {
        fn(eventName, payload, wbState);
      } catch (e) {
        console.error('[workbench listener]', e);
      }
    });
  }

  function setStage(stage) {
    wbState.stage = stage;
    var map = {
      style: document.getElementById('studioBody'),
      timeline: document.getElementById('viewTimeline'),
      director: document.getElementById('viewDirector'),
      preferences: document.getElementById('viewPreferences')
    };
    Object.keys(map).forEach(function (k) {
      if (map[k]) map[k].classList.toggle('hidden', k !== stage);
    });
    document.querySelectorAll('#stageStepper [data-wb-stage]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-wb-stage') === stage);
    });
    notify('stage', stage);
  }

  function refreshProjects(autoSelectFirst) {
    if (!wbState.online) return Promise.resolve([]);
    return API.listProjects().then(function (data) {
      wbState.projects = data.projects || [];
      if (data.lastProjectParentDir) {
        wbState.lastProjectParentDir = data.lastProjectParentDir;
      }
      notify('projects', wbState.projects);
      if (autoSelectFirst && wbState.projects.length > 0) {
        var found = wbState.projects.find(function (p) { return p.id === wbState.activeProjectId; });
        var targetId = found ? found.id : wbState.projects[0].id;
        return selectProject(targetId);
      }
      return wbState.projects;
    });
  }

  function applyProjectDetail(detail) {
    if (!detail) return;
    wbState.projectDetail = detail;
    updateActiveProjectBadge();
    notify('projectDetail', detail);
  }

  function selectProject(projectId) {
    if (!wbState.online || !projectId) return Promise.resolve(null);
    wbState.activeProjectId = projectId;
    localStorage.setItem('mss_active_project_id', projectId);
    return API.getProject(projectId).then(function (detail) {
      wbState.projectDetail = detail;
      updateActiveProjectBadge();
      notify('projectDetail', detail);
      return detail;
    });
  }

  function refreshPreferences() {
    if (!wbState.online) return Promise.resolve([]);
    return API.getPreferences().then(function (data) {
      wbState.preferences = data.items || [];
      notify('preferences', wbState.preferences);
      return wbState.preferences;
    });
  }

  function updateActiveProjectBadge() {
    var badge = document.getElementById('wbActiveProjectPill');
    if (!badge) return;
    if (!wbState.online) {
      badge.textContent = '纯静态预览模式';
      return;
    }
    if (wbState.projectDetail && wbState.projectDetail.entry) {
      badge.textContent = '工程：' + wbState.projectDetail.entry.name;
    } else {
      badge.textContent = '未选择视频工程';
    }
  }

  function initWorkbench() {
    // 绑定顶栏 4 阶段导航
    document.querySelectorAll('#stageStepper [data-wb-stage]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setStage(btn.getAttribute('data-wb-stage'));
      });
    });

    // 阶段 ① 快捷按钮：应用当前模板到当前视频工程
    var btnApplyStyle = document.getElementById('btnApplyStyleToProject');
    if (btnApplyStyle) {
      btnApplyStyle.addEventListener('click', function () {
        if (!wbState.online) {
          toast('请先双击「启动工坊.bat」启动本地工作台服务');
          setStage('timeline');
          return;
        }
        var pack = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getActivePack() : null;
        if (!pack) return;
        if (!wbState.activeProjectId) {
          setStage('timeline');
          toast('请先新建或挂载一个视频工程，再应用模板');
          return;
        }
        API.saveStylePack(wbState.activeProjectId, pack)
          .then(function () {
            return selectProject(wbState.activeProjectId);
          })
          .then(function () {
            toast('已将模板「' + pack.name + '」绑定到当前工程');
            setStage('timeline');
          })
          .catch(function (err) {
            toast('应用模板失败：' + err.message);
          });
      });
    }

    API.checkHealth().then(function (res) {
      wbState.online = Boolean(res && res.ok);
      if (res && res.lastProjectParentDir) {
        wbState.lastProjectParentDir = res.lastProjectParentDir;
      }
      var statusPill = document.getElementById('wbServerStatus');
      if (statusPill) {
        statusPill.classList.toggle('online', wbState.online);
        statusPill.classList.toggle('offline', !wbState.online);
        statusPill.textContent = wbState.online ? '● 本地服务已就绪' : '○ 纯静态模式';
      }
      document.querySelectorAll('.wb-offline-banner').forEach(function (b) {
        b.classList.toggle('hidden', wbState.online);
      });
      updateActiveProjectBadge();
      notify('health', wbState.online);

      if (wbState.online) {
        refreshProjects(true);
        refreshPreferences();
        API.listAgyModels(false).then(function (data) {
          wbState.models = data.models || [];
          notify('models', wbState.models);
        });
      }
    });
  }

  window.MSS_API = API;
  window.MSS_WORKBENCH = {
    state: wbState,
    toast: toast,
    setStage: setStage,
    refreshProjects: refreshProjects,
    selectProject: selectProject,
    applyProjectDetail: applyProjectDetail,
    refreshPreferences: refreshPreferences,
    subscribe: function (fn) {
      listeners.push(fn);
    },
    setSelectedModel: function (modelId) {
      wbState.selectedModel = modelId;
      localStorage.setItem('mss_agy_model', modelId);
      notify('selectedModel', modelId);
    },
    init: initWorkbench
  };
})();
