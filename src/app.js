/**
 * src/app.js — 阿聚动效风格工坊主控逻辑
 * 涵盖：预设/本地保存库、导入清洗、0-Token 可折叠微调抽屉、双方案对比、口播换图、双向提示词与双引擎导出。
 */
(function () {
  'use strict';

  var STORAGE_SAVED = 'mss_saved_packs_v1';
  var STORAGE_BUILTIN_OVERRIDES = 'mss_builtin_overrides_v1';
  var STORAGE_UI_THEME = 'mss_ui_theme_v1';
  var STORAGE_ENGINE = 'mss_export_engine_v1';

  var S = window.MSS_SCHEMA;
  var PRESETS = loadPresetsWithOverrides(window.MSS_PRESETS || []);
  var PROMPTS = window.MSS_PROMPTS;
  var SCENES = window.MSS_SCENES;

  /* ==================== APP STATE ==================== */
  var state = {
    savedPacks: loadSavedPacks(),
    activeOrigin: 'builtin', // 'builtin' | 'saved' | 'imported'
    activeBaseId: PRESETS[0] ? PRESETS[0].id : null,
    workingPack: S.deepClone(PRESETS[0] || S.DEFAULT_PACK),
    isDirty: false,
    sceneId: 'evidence',
    fxTab: 'pixel',
    aspect: '16:9',
    compareMode: false,
    comparePackId: PRESETS[1] ? PRESETS[1].id : (PRESETS[0] ? PRESETS[0].id : ''),
    engine: loadPref(STORAGE_ENGINE, 'remotion'),
    uiTheme: loadPref(STORAGE_UI_THEME, 'light'),
    hostImageUrl: '',
    promptMode: 'faithful',
    exportFormat: 'prompt',
    drawerOpen: false,
    isFullscreen: false,
    usingNativeFs: false,
    boilTimer: null,
    boilIndex: 0
  };

  /* ==================== DOM REFS ==================== */
  var el = {
    builtinList: document.getElementById('builtinList'),
    savedList: document.getElementById('savedList'),
    builtinCount: document.getElementById('builtinCount'),
    savedCount: document.getElementById('savedCount'),
    emptySavedHint: document.getElementById('emptySavedHint'),
    activeSchemeName: document.getElementById('activeSchemeName'),
    activeSchemeBadge: document.getElementById('activeSchemeBadge'),
    dirtyIndicator: document.getElementById('dirtyIndicator'),
    activeSchemeTagline: document.getElementById('activeSchemeTagline'),
    activeMoodTags: document.getElementById('activeMoodTags'),
    btnSaveScheme: document.getElementById('btnSaveScheme'),
    btnSaveAsNew: document.getElementById('btnSaveAsNew'),
    btnToggleCompare: document.getElementById('btnToggleCompare'),
    btnToggleTweak: document.getElementById('btnToggleTweak'),
    sceneTabs: document.getElementById('sceneTabs'),
    tabFxLab: document.getElementById('tabFxLab'),
    fsTabFxLab: document.getElementById('fsTabFxLab'),
    fxSubbar: document.getElementById('fxSubbar'),
    fxSubtabs: document.getElementById('fxSubtabs'),
    fsFxSubtabs: document.getElementById('fsFxSubtabs'),
    aspectSwitch: document.getElementById('aspectSwitch'),
    hostImageInput: document.getElementById('hostImageInput'),
    btnResetHostImg: document.getElementById('btnResetHostImg'),
    btnReplay: document.getElementById('btnReplay'),
    btnFullscreen: document.getElementById('btnFullscreen'),
    stageMat: document.getElementById('stageMat'),
    fsSchemeName: document.getElementById('fsSchemeName'),
    fsSceneTabs: document.getElementById('fsSceneTabs'),
    fsAspectSwitch: document.getElementById('fsAspectSwitch'),
    btnFsReplay: document.getElementById('btnFsReplay'),
    btnExitFullscreen: document.getElementById('btnExitFullscreen'),
    compareBar: document.getElementById('compareBar'),
    compareNameA: document.getElementById('compareNameA'),
    compareSelectB: document.getElementById('compareSelectB'),
    stageGrid: document.getElementById('stageGrid'),
    stageSlotA: document.getElementById('stageSlotA'),
    stageSlotB: document.getElementById('stageSlotB'),
    specDeck: document.getElementById('specDeck'),
    tweakDrawer: document.getElementById('tweakDrawer'),
    tweakControls: document.getElementById('tweakControls'),
    btnCloseTweak: document.getElementById('btnCloseTweak'),
    btnResetTweaks: document.getElementById('btnResetTweaks'),
    btnDrawerSave: document.getElementById('btnDrawerSave'),
    btnDrawerSaveAs: document.getElementById('btnDrawerSaveAs'),
    engineSwitch: document.getElementById('engineSwitch'),
    btnToggleUiTheme: document.getElementById('btnToggleUiTheme'),
    // Modals
    modalPromptIn: document.getElementById('modalPromptIn'),
    promptModeSwitch: document.getElementById('promptModeSwitch'),
    promptExtraNote: document.getElementById('promptExtraNote'),
    promptInTextarea: document.getElementById('promptInTextarea'),
    btnOpenPromptIn: document.getElementById('btnOpenPromptIn'),
    btnCopyPromptIn: document.getElementById('btnCopyPromptIn'),
    modalImport: document.getElementById('modalImport'),
    btnOpenImport: document.getElementById('btnOpenImport'),
    importDropZone: document.getElementById('importDropZone'),
    importTextarea: document.getElementById('importTextarea'),
    importFileInput: document.getElementById('importFileInput'),
    btnFillSampleJson: document.getElementById('btnFillSampleJson'),
    importStatus: document.getElementById('importStatus'),
    btnConfirmImport: document.getElementById('btnConfirmImport'),
    modalExport: document.getElementById('modalExport'),
    btnOpenExport: document.getElementById('btnOpenExport'),
    exportEngineSwitch: document.getElementById('exportEngineSwitch'),
    exportFormatSwitch: document.getElementById('exportFormatSwitch'),
    exportTextarea: document.getElementById('exportTextarea'),
    btnDownloadJson: document.getElementById('btnDownloadJson'),
    btnCopyExport: document.getElementById('btnCopyExport'),
    modalSave: document.getElementById('modalSave'),
    saveModalTitle: document.getElementById('saveModalTitle'),
    saveNameInput: document.getElementById('saveNameInput'),
    saveTaglineInput: document.getElementById('saveTaglineInput'),
    btnOverwriteExisting: document.getElementById('btnOverwriteExisting'),
    btnConfirmSave: document.getElementById('btnConfirmSave'),
    toast: document.getElementById('toast')
  };

  /* ==================== PERSISTENCE HELPERS ==================== */
  function loadPref(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  function savePref(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) { /* ignore private mode */ }
  }

  function loadBuiltinOverrides() {
    try {
      var raw = localStorage.getItem(STORAGE_BUILTIN_OVERRIDES);
      if (!raw) return {};
      var map = JSON.parse(raw);
      return map && typeof map === 'object' && !Array.isArray(map) ? map : {};
    } catch (e) {
      return {};
    }
  }

  function loadPresetsWithOverrides(baseList) {
    var overrides = loadBuiltinOverrides();
    return baseList.map(function (orig) {
      var ov = overrides[orig.id];
      if (!ov) return S.deepClone(orig);
      var res = S.parseAndNormalize(ov);
      if (!res.ok) return S.deepClone(orig);
      res.pack.id = orig.id;
      res.pack.builtin = true;
      if (orig.featureKit && !res.pack.featureKit) res.pack.featureKit = orig.featureKit;
      return res.pack;
    });
  }

  function persistBuiltinOverride(pack) {
    try {
      var overrides = loadBuiltinOverrides();
      overrides[pack.id] = S.deepClone(pack);
      localStorage.setItem(STORAGE_BUILTIN_OVERRIDES, JSON.stringify(overrides));
    } catch (e) {
      showToast('浏览器本地存储写入受限，建议点击导出下载 .json 备份');
    }
  }

  function loadSavedPacks() {
    try {
      var raw = localStorage.getItem(STORAGE_SAVED);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      return arr
        .map(function (item) {
          var res = S.parseAndNormalize(item);
          if (!res.ok) return null;
          res.pack.savedAt = item.savedAt || Date.now();
          return res.pack;
        })
        .filter(Boolean);
    } catch (e) {
      return [];
    }
  }

  function persistSavedPacks() {
    try {
      localStorage.setItem(STORAGE_SAVED, JSON.stringify(state.savedPacks));
    } catch (e) {
      showToast('浏览器本地存储写入受限，建议点击导出下载 .json 备份');
    }
  }

  function getAllLibraryPacks() {
    return PRESETS.concat(state.savedPacks);
  }

  function findPackById(id) {
    var all = getAllLibraryPacks();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return null;
  }

  /* ==================== CLIPBOARD & TOAST ==================== */
  var toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.toast.classList.add('hidden');
    }, 2400);
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () { showToast(successMsg || '已复制到剪贴板'); },
        function () { fallbackCopy(text, successMsg); }
      );
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg || '已复制到剪贴板');
    } catch (e) {
      showToast('复制失败，请手动全选文本框复制');
    }
    document.body.removeChild(ta);
  }

  /* ==================== UI THEME & ENGINE SYNC ==================== */
  function applyUiTheme() {
    document.documentElement.setAttribute('data-ui-theme', state.uiTheme);
    el.btnToggleUiTheme.textContent = state.uiTheme === 'dark' ? '☀' : '☾';
    savePref(STORAGE_UI_THEME, state.uiTheme);
  }

  function syncEngineUI() {
    var btns = document.querySelectorAll('#engineSwitch .seg-btn, #exportEngineSwitch .seg-btn');
    btns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-engine') === state.engine);
    });
    savePref(STORAGE_ENGINE, state.engine);
    if (!el.modalExport.classList.contains('hidden')) {
      refreshExportTextarea();
    }
  }

  /* ==================== SIDEBAR RENDER ==================== */
  function createSchemeCardNode(pack, isSaved) {
    var isActive =
      (isSaved && state.activeOrigin === 'saved' && state.activeBaseId === pack.id) ||
      (!isSaved && state.activeOrigin === 'builtin' && state.activeBaseId === pack.id);

    var div = document.createElement('div');
    div.className = 'scheme-item' + (isActive ? ' active' : '');
    div.setAttribute('data-pack-id', pack.id);
    div.setAttribute('data-origin', isSaved ? 'saved' : 'builtin');

    var c = pack.colors;
    var tagsHtml = (pack.moodTags || []).slice(0, 3).map(function (t) {
      return '<span class="si-tag">' + escapeHtml(t) + '</span>';
    }).join('');

    div.innerHTML =
      '<div class="si-top">' +
      '<span class="si-name" title="' + escapeHtml(pack.name) + '">' + escapeHtml(pack.name) + '</span>' +
      (isSaved ? '<button class="si-del" data-del-id="' + escapeHtml(pack.id) + '" title="删除此保存方案">✕</button>' : '') +
      '</div>' +
      '<div class="si-swatches">' +
      '<span style="background:' + c.canvasBg + '"></span>' +
      '<span style="background:' + c.cardBg + '"></span>' +
      '<span style="background:' + c.accentPrimary + '"></span>' +
      '<span style="background:' + c.accentSecondary + '"></span>' +
      '</div>' +
      '<div class="si-tags">' + tagsHtml + '</div>';

    return div;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderSidebar() {
    el.builtinCount.textContent = String(PRESETS.length);
    el.builtinList.innerHTML = '';
    PRESETS.forEach(function (p) {
      el.builtinList.appendChild(createSchemeCardNode(p, false));
    });

    el.savedCount.textContent = String(state.savedPacks.length);
    el.savedList.innerHTML = '';
    el.emptySavedHint.classList.toggle('hidden', state.savedPacks.length > 0);
    state.savedPacks.forEach(function (p) {
      el.savedList.appendChild(createSchemeCardNode(p, true));
    });

    populateCompareSelect();
  }

  function populateCompareSelect() {
    var all = getAllLibraryPacks();
    var html = '';
    all.forEach(function (p) {
      var prefix = p.builtin ? '[预设] ' : '[已存] ';
      html += '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(prefix + p.name) + '</option>';
    });
    el.compareSelectB.innerHTML = html;
    if (findPackById(state.comparePackId)) {
      el.compareSelectB.value = state.comparePackId;
    } else if (all[0]) {
      state.comparePackId = all[0].id;
      el.compareSelectB.value = state.comparePackId;
    }
  }

  /* ==================== ACTIVE HEADER & STAGE RENDER ==================== */
  function renderHeaderMeta() {
    var p = state.workingPack;
    el.activeSchemeName.textContent = p.name;
    el.activeSchemeTagline.textContent = p.tagline;

    el.activeSchemeBadge.className = 'status-badge ' + state.activeOrigin;
    if (state.activeOrigin === 'builtin') el.activeSchemeBadge.textContent = '内置预设';
    else if (state.activeOrigin === 'saved') el.activeSchemeBadge.textContent = '已保存方案';
    else el.activeSchemeBadge.textContent = '刚导入 · 待保存';

    el.dirtyIndicator.classList.toggle('hidden', !state.isDirty);
    var showPrimarySave = state.activeOrigin === 'imported' || state.isDirty;
    el.btnSaveScheme.classList.toggle('hidden', !showPrimarySave);
    el.btnSaveScheme.textContent = state.activeOrigin === 'imported' ? '直接保存' : '直接保存';
    if (el.btnDrawerSave) {
      el.btnDrawerSave.textContent = '直接保存';
      el.btnDrawerSave.title = state.activeOrigin === 'imported'
        ? '直接保存到「我保存的方案」'
        : '直接覆盖保存到当前方案（无需弹窗）';
    }

    el.activeMoodTags.innerHTML = (p.moodTags || []).map(function (t) {
      return '<span class="mood-tag">' + escapeHtml(t) + '</span>';
    }).join('');

    el.compareNameA.textContent = p.name;
    if (el.fsSchemeName) el.fsSchemeName.textContent = p.name;
  }

  function syncFxLabVisibility() {
    var hasFxKit = state.workingPack && state.workingPack.featureKit === 'klein-os-128bpm';
    if (el.tabFxLab) el.tabFxLab.classList.toggle('hidden', !hasFxKit);
    if (el.fsTabFxLab) el.fsTabFxLab.classList.toggle('hidden', !hasFxKit);
    if (!hasFxKit && state.sceneId === 'fx-lab') {
      state.sceneId = 'evidence';
      document.querySelectorAll('#sceneTabs [data-scene], #fsSceneTabs [data-scene]').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-scene') === state.sceneId);
      });
    }
    var showFxBar = hasFxKit && state.sceneId === 'fx-lab';
    if (el.fxSubbar) el.fxSubbar.classList.toggle('hidden', !showFxBar);
    if (el.fsFxSubtabs) el.fsFxSubtabs.classList.toggle('hidden', !showFxBar);
  }

  function renderStages() {
    syncFxLabVisibility();
    el.stageGrid.classList.toggle('comparing', state.compareMode);
    el.compareBar.classList.toggle('hidden', !state.compareMode);
    el.stageSlotB.classList.toggle('hidden', !state.compareMode);
    el.btnToggleCompare.classList.toggle('active-toggle', state.compareMode);

    var captionA = state.compareMode
      ? '<div class="stage-slot-caption"><span class="compare-chip chip-a">主方案</span>' + escapeHtml(state.workingPack.name) + '</div>'
      : '';
    el.stageSlotA.innerHTML =
      captionA +
      SCENES.renderStageMarkup(state.workingPack, state.sceneId, state.aspect, 'sA', state.hostImageUrl, state.fxTab);

    if (state.compareMode) {
      var packB = findPackById(state.comparePackId) || PRESETS[0];
      var captionB =
        '<div class="stage-slot-caption"><span class="compare-chip chip-b">对比方案</span>' + escapeHtml(packB.name) + '</div>';
      el.stageSlotB.innerHTML =
        captionB +
        SCENES.renderStageMarkup(packB, state.sceneId, state.aspect, 'sB', state.hostImageUrl, state.fxTab);
    } else {
      el.stageSlotB.innerHTML = '';
    }

    restartBoilingTicker();
  }

  function replayStages() {
    var frames = document.querySelectorAll('.stage-frame');
    frames.forEach(function (f) {
      f.classList.remove('anim-active');
      void f.offsetWidth;
      f.classList.add('anim-active');
    });
  }

  function renderSpecDeck() {
    el.specDeck.innerHTML = SCENES.renderSpecDeck(state.workingPack);
  }

  function renderAll() {
    renderSidebar();
    renderHeaderMeta();
    renderStages();
    renderSpecDeck();
    buildTweakDrawerControls();
    try {
      window.dispatchEvent(new CustomEvent('mss:stylepack-changed', { detail: S.deepClone(state.workingPack) }));
    } catch (e) {}
  }

  /* ==================== BOILING LINE TICKER ==================== */
  function restartBoilingTicker() {
    if (state.boilTimer) {
      clearInterval(state.boilTimer);
      state.boilTimer = null;
    }
    // 浏览器实时预览禁止高频修改 <feTurbulence seed>：
    // 在 Windows Chromium GPU 硬件加速下，动态改 seed 会触发 Skia 滤镜缓存局部损坏（边框缺口/闪动坏点）。
    // 静态手绘 wobble 滤镜保留笔触质感，motion.boilingFps 参数仍完整保留用于 Remotion / HyperFrames 导出渲染。
  }

  /* ==================== COLLAPSIBLE TWEAK DRAWER ==================== */
  function buildTweakDrawerControls() {
    var p = state.workingPack;
    var c = p.colors;
    var s = p.surface;
    var ch = p.chrome;
    var m = p.motion;

    var colorFields = [
      { key: 'canvasBg', label: '画布底色' },
      { key: 'canvasPanel', label: '次级底块' },
      { key: 'cardBg', label: '卡片底色' },
      { key: 'cardBgAlt', label: '卡片副底' },
      { key: 'cardText', label: '卡片正文' },
      { key: 'ink', label: '描边墨线' },
      { key: 'accentPrimary', label: '主强调色' },
      { key: 'accentSecondary', label: '荧光副色' }
    ];

    var colorsHtml = colorFields.map(function (cf) {
      var val = normalizeHexForPicker(c[cf.key]);
      return (
        '<label class="color-field">' +
        '<input type="color" data-tweak-color="' + cf.key + '" value="' + val + '" />' +
        '<div class="color-field-meta"><span>' + cf.label + '</span><code data-hex-out="' + cf.key + '">' + val.toUpperCase() + '</code></div>' +
        '</label>'
      );
    }).join('');

    el.tweakControls.innerHTML =
      '<div class="tweak-group">' +
      '<div class="tweak-group-title">核心色板（0 Token 实时改）</div>' +
      '<div class="color-row-grid">' + colorsHtml + '</div>' +
      '</div>' +

      '<div class="tweak-group">' +
      '<div class="tweak-group-title">笔触、纸纹与阴影</div>' +
      rangeControl('surface.strokeWidth', '描边粗细', s.strokeWidth, 1.0, 4.5, 0.1, 'px') +
      rangeControl('surface.radius', '卡片圆角', s.radius, 0, 20, 1, 'px') +
      rangeControl('surface.wobble', '手绘抖动强度', s.wobble, 0, 3.2, 0.1, '') +
      rangeControl('surface.grain', '纸张/胶片颗粒', s.grain, 0, 0.12, 0.005, '') +
      rangeControl('surface.shadowOffset', '阴影偏移', s.shadowOffset, 0, 12, 1, 'px') +
      selectControl('surface.shadowStyle', '阴影材质', s.shadowStyle, [
        ['hatch', '45° 漫画排线'],
        ['halftone', '日漫网点 Halftone'],
        ['riso', 'Riso 错位套色'],
        ['hard', '复古硬阴影'],
        ['soft', '柔和投影']
      ]) +
      selectControl('surface.patternStyle', '画布底纹', s.patternStyle, [
        ['stars-grid', '星幕工程网格'],
        ['manuscript', '漫画原稿格'],
        ['blueprint', '设定蓝图刻度'],
        ['riso-dots', 'Risograph 网点'],
        ['oscilloscope', '硬件示波器格'],
        ['swiss-dots', '瑞士点阵白板'],
        ['living-dots', '微动瑞士点阵（活背景）'],
        ['none', '纯色无底纹']
      ]) +
      '</div>' +

      '<div class="tweak-group">' +
      '<div class="tweak-group-title">常驻组件与高亮形态</div>' +
      selectControl('chrome.hudVariant', 'ChapterHUD 章节条', ch.hudVariant, [
        ['ova-pill', 'OVA 宇航胶囊'],
        ['manuscript-bar', '漫画原稿页眉'],
        ['lab-stamp', '实验红章 + 进度'],
        ['telemetry', '复古遥测终端条'],
        ['minimal-rule', '极简工业尺规']
      ]) +
      selectControl('chrome.pipVariant', 'HostPiP 口播画中画', ch.pipVariant, [
        ['porthole', '圆形宇航舷窗'],
        ['manga-panel', '圆角漫格 + 标签'],
        ['polaroid', '胶带拍立得'],
        ['viewfinder', '相机取景框'],
        ['clean-square', '利落方框']
      ]) +
      selectControl('chrome.highlightStyle', '正文高亮方式', ch.highlightStyle, [
        ['marker', '荧光笔扫光'],
        ['underline', '粗画笔下划线'],
        ['circle', '手绘红笔圈注']
      ]) +
      '</div>' +

      '<div class="tweak-group">' +
      '<div class="tweak-group-title">动效物理手感</div>' +
      rangeControl('motion.speed', '整体动效倍速', m.speed, 0.6, 1.6, 0.05, 'x') +
      rangeControl('motion.springBounce', '弹性回弹力度', m.springBounce, 1.0, 1.6, 0.05, '') +
      rangeControl('motion.boilingFps', '沸腾手绘线帧率', m.boilingFps, 0, 15, 1, 'fps') +
      rangeControl('motion.focusDimOpacity', '焦点衰减透明度', m.focusDimOpacity, 0.2, 0.6, 0.02, '') +
      rangeControl('motion.cameraZoom', '2.5D 镜头推近倍率', m.cameraZoom, 1.0, 1.18, 0.01, 'x') +
      '</div>';
  }

  function normalizeHexForPicker(hex) {
    if (typeof hex !== 'string') return '#1e2023';
    var h = hex.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(h)) return h;
    if (/^#[0-9a-fA-F]{3}$/.test(h)) {
      return '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    return '#1e2023';
  }

  function rangeControl(path, label, value, min, max, step, unit) {
    return (
      '<label class="range-field">' +
      '<div class="range-top"><span>' + label + '</span><strong data-val-out="' + path + '">' + value + unit + '</strong></div>' +
      '<input type="range" data-tweak-range="' + path + '" data-unit="' + unit + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '" />' +
      '</label>'
    );
  }

  function selectControl(path, label, value, options) {
    var opts = options.map(function (o) {
      return '<option value="' + o[0] + '"' + (o[0] === value ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('');
    return (
      '<div class="select-field">' +
      '<label>' + label + '</label>' +
      '<select class="select-input" data-tweak-select="' + path + '">' + opts + '</select>' +
      '</div>'
    );
  }

  function setNestedPath(obj, path, val) {
    var parts = path.split('.');
    obj[parts[0]][parts[1]] = val;
  }

  function handleLiveTweakChange() {
    state.isDirty = true;
    renderHeaderMeta();
    renderStages();
    renderSpecDeck();
  }

  /* ==================== SCHEME SELECTION & SAVE/DELETE ==================== */
  function selectLibraryScheme(id, origin) {
    var found = findPackById(id);
    if (!found) return;
    state.activeOrigin = origin;
    state.activeBaseId = found.id;
    state.workingPack = S.deepClone(found);
    state.isDirty = false;
    renderAll();
  }

  function deleteSavedScheme(id) {
    var target = null;
    for (var i = 0; i < state.savedPacks.length; i++) {
      if (state.savedPacks[i].id === id) {
        target = state.savedPacks[i];
        break;
      }
    }
    if (!target) return;
    if (!window.confirm('确认删除已保存方案「' + target.name + '」？删除后无法恢复（如需留底请先导出 .json）。')) {
      return;
    }
    state.savedPacks = state.savedPacks.filter(function (p) { return p.id !== id; });
    persistSavedPacks();

    if (state.activeOrigin === 'saved' && state.activeBaseId === id) {
      selectLibraryScheme(PRESETS[0].id, 'builtin');
    } else {
      renderSidebar();
    }
    showToast('已删除方案：' + target.name);
  }

  function savePackAsNew(name, tagline) {
    var copy = S.deepClone(state.workingPack);
    delete copy.builtin;
    copy.name = name;
    if (tagline) copy.tagline = tagline;
    copy.savedAt = Date.now();

    var baseSlug = 'saved-' + S.slugify(name);
    var uniqueId = baseSlug;
    var suffix = 2;
    while (findPackById(uniqueId)) {
      uniqueId = baseSlug + '-' + suffix;
      suffix++;
    }
    copy.id = uniqueId;
    state.savedPacks.unshift(copy);
    persistSavedPacks();

    state.activeOrigin = 'saved';
    state.activeBaseId = copy.id;
    state.workingPack = S.deepClone(copy);
    state.isDirty = false;
    return copy;
  }

  function quickSaveCurrent() {
    var p = state.workingPack;
    // 内置预设：无需保护，0 弹窗直接原地覆盖保存并持久化到本地存储
    if (state.activeOrigin === 'builtin' && state.activeBaseId) {
      var bCopy = S.deepClone(p);
      bCopy.id = state.activeBaseId;
      bCopy.builtin = true;
      bCopy.savedAt = Date.now();
      for (var bi = 0; bi < PRESETS.length; bi++) {
        if (PRESETS[bi].id === state.activeBaseId) {
          PRESETS[bi] = bCopy;
          break;
        }
      }
      persistBuiltinOverride(bCopy);
      state.workingPack = S.deepClone(bCopy);
      state.isDirty = false;
      renderSidebar();
      renderHeaderMeta();
      showToast('已直接保存修改到：' + bCopy.name);
      return;
    }

    // 已保存的个人方案：0 弹窗直接原地覆盖更新
    if (state.activeOrigin === 'saved' && state.activeBaseId) {
      var copy = S.deepClone(p);
      delete copy.builtin;
      copy.id = state.activeBaseId;
      copy.savedAt = Date.now();
      for (var i = 0; i < state.savedPacks.length; i++) {
        if (state.savedPacks[i].id === state.activeBaseId) {
          state.savedPacks[i] = copy;
          break;
        }
      }
      persistSavedPacks();
      state.workingPack = S.deepClone(copy);
      state.isDirty = false;
      renderSidebar();
      renderHeaderMeta();
      showToast('已直接保存修改到：' + copy.name);
      return;
    }

    // 刚导入方案：0 弹窗直接保存进本地个人方案库
    var created = savePackAsNew(p.name, p.tagline || '');
    renderSidebar();
    renderHeaderMeta();
    showToast('已保存到本地方案库：' + created.name);
  }

  function openSaveModal(forceNew) {
    var p = state.workingPack;
    var canOverwrite = !forceNew && (state.activeOrigin === 'saved' || state.activeOrigin === 'builtin') && !!state.activeBaseId;
    el.saveModalTitle.textContent = forceNew ? '另存为新方案' : (canOverwrite ? '保存方案修改' : '保存为本地个人方案');
    if (forceNew && state.activeOrigin === 'builtin') {
      el.saveNameInput.value = p.name.replace(/^\d+\s*·\s*/, '') + '（副本）';
    } else if (forceNew && state.activeOrigin === 'saved') {
      el.saveNameInput.value = p.name + '（副本）';
    } else {
      el.saveNameInput.value = p.name;
    }
    el.saveTaglineInput.value = p.tagline || '';
    el.btnOverwriteExisting.classList.toggle('hidden', !canOverwrite);
    el.btnConfirmSave.textContent = forceNew ? '确认另存为' : (canOverwrite ? '另存为新方案' : '确认保存');
    openModal(el.modalSave);
    setTimeout(function () { el.saveNameInput.focus(); el.saveNameInput.select(); }, 40);
  }

  function commitSave(overwrite) {
    var name = el.saveNameInput.value.trim();
    if (!name) {
      showToast('请输入方案名称');
      el.saveNameInput.focus();
      return;
    }
    var tagline = el.saveTaglineInput.value.trim();

    if (overwrite && state.activeOrigin === 'builtin' && state.activeBaseId) {
      var bCopy = S.deepClone(state.workingPack);
      bCopy.id = state.activeBaseId;
      bCopy.builtin = true;
      bCopy.name = name;
      if (tagline) bCopy.tagline = tagline;
      bCopy.savedAt = Date.now();
      for (var bi = 0; bi < PRESETS.length; bi++) {
        if (PRESETS[bi].id === state.activeBaseId) {
          PRESETS[bi] = bCopy;
          break;
        }
      }
      persistBuiltinOverride(bCopy);
      state.workingPack = S.deepClone(bCopy);
      state.isDirty = false;
      closeModal(el.modalSave);
      renderAll();
      showToast('已更新预设：' + bCopy.name);
      return;
    }

    if (overwrite && state.activeOrigin === 'saved' && state.activeBaseId) {
      var copy = S.deepClone(state.workingPack);
      delete copy.builtin;
      copy.name = name;
      if (tagline) copy.tagline = tagline;
      copy.savedAt = Date.now();
      copy.id = state.activeBaseId;
      for (var i = 0; i < state.savedPacks.length; i++) {
        if (state.savedPacks[i].id === state.activeBaseId) {
          state.savedPacks[i] = copy;
          break;
        }
      }
      persistSavedPacks();
      state.workingPack = S.deepClone(copy);
      state.isDirty = false;
      closeModal(el.modalSave);
      renderAll();
      showToast('已更新方案：' + copy.name);
      return;
    }

    var created = savePackAsNew(name, tagline);
    closeModal(el.modalSave);
    renderAll();
    showToast('已另存为个人方案：' + created.name);
  }

  /* ==================== MODALS: PROMPT IN / IMPORT / EXPORT ==================== */
  function openModal(backdrop) {
    backdrop.classList.remove('hidden');
  }

  function closeModal(backdrop) {
    backdrop.classList.add('hidden');
  }

  function refreshPromptInTextarea() {
    el.promptInTextarea.value = PROMPTS.buildImportPrompt(state.promptMode, el.promptExtraNote.value);
  }

  function refreshExportTextarea() {
    if (state.exportFormat === 'prompt') {
      el.exportTextarea.value = PROMPTS.buildExportPrompt(state.workingPack, state.engine);
    } else if (state.exportFormat === 'code') {
      el.exportTextarea.value = PROMPTS.buildCodeSnippet(state.workingPack, state.engine);
    } else {
      var clean = S.deepClone(state.workingPack);
      delete clean.builtin;
      el.exportTextarea.value = JSON.stringify(clean, null, 2);
    }
  }

  function downloadCurrentJson() {
    var clean = S.deepClone(state.workingPack);
    delete clean.builtin;
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    var filename = y + m + d + '_' + S.slugify(clean.name) + '_stylepack.json';

    var blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    showToast('已下载：' + filename);
  }

  function handleImportSubmit() {
    var res = S.parseAndNormalize(el.importTextarea.value);
    if (!res.ok) {
      el.importStatus.className = 'import-status err';
      el.importStatus.textContent = '✕ ' + res.error;
      return;
    }

    state.activeOrigin = 'imported';
    state.activeBaseId = null;
    state.workingPack = res.pack;
    state.isDirty = true;

    closeModal(el.modalImport);
    renderAll();

    if (res.warnings && res.warnings.length) {
      showToast('导入成功（已自动修正 ' + res.warnings.length + ' 项细节），满意请点「保存导入方案」');
    } else {
      showToast('导入成功！满意后点击上方「保存导入方案」即可留存');
    }
  }

  var SAMPLE_IMPORT_PACK = {
    version: '1.0',
    id: 'showa-kissaten-sketch',
    name: '昭和喫茶店 · 暖红复古手绘',
    tagline: '深焙咖啡暗底 × 复古奶白菜单卡 × 焦糖橘与抹茶绿温润手绘笔触',
    moodTags: ['复古喫茶', '暖调护眼', '手绘涂鸦'],
    colors: {
      canvasBg: '#231D1A',
      canvasPanel: '#322924',
      canvasText: '#F2E7D5',
      canvasMuted: '#BCAE9B',
      cardBg: '#F6EFE2',
      cardBgAlt: '#E8DAC4',
      cardText: '#2A201B',
      cardMuted: '#655449',
      ink: '#2A201B',
      accentPrimary: '#527358',
      accentSecondary: '#CC5B3B',
      accentText: '#FAF5EB',
      highlightBg: 'rgba(204, 91, 59, 0.30)',
      shadowColor: '#16110E',
      subtitleFill: '#FAF3E6',
      subtitleStroke: '#221A16'
    },
    surface: {
      strokeWidth: 2.5,
      radius: 9,
      wobble: 1.9,
      grain: 0.055,
      shadowStyle: 'hatch',
      shadowOffset: 7,
      patternStyle: 'manuscript'
    },
    chrome: {
      hudVariant: 'ova-pill',
      pipVariant: 'polaroid',
      highlightStyle: 'marker'
    },
    motion: {
      speed: 0.96,
      springBounce: 1.38,
      boilingFps: 12,
      focusDimOpacity: 0.36,
      cameraZoom: 1.08,
      feelNote: '温和带纸张摩擦感的复古漫绘弹跳'
    },
    svgSlots: {
      canvasOverlaySvg: '<g opacity="0.35" stroke="#E8DAC4" stroke-width="1.2" fill="none"><rect x="18" y="18" width="924" height="504" rx="14"/></g>',
      badgeMarkSvg: '<g><rect x="2" y="4" width="66" height="22" rx="11" fill="#CC5B3B" stroke="#2A201B" stroke-width="1.6"/><text x="35" y="19" text-anchor="middle" font-size="10" font-weight="800" fill="#FAF5EB">CAFE</text></g>',
      stampSvg: '<g transform="rotate(-5 60 24)"><rect x="6" y="6" width="108" height="36" rx="18" fill="#527358" stroke="#2A201B" stroke-width="2.2"/><text x="60" y="29" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FAF5EB">手冲实测 ✓</text></g>'
    },
    dna: {
      avoid: ['避免高饱和荧光橙', '保持复古暖咖低对比护眼氛围'],
      sfxStyle: '温暖咖啡馆纸张翻页 + 柔和木质敲击感'
    }
  };

  /* ==================== EVENT BINDINGS ==================== */
  function bindEvents() {
    // Sidebar click & delete
    function handleListClick(e) {
      var delBtn = e.target.closest('[data-del-id]');
      if (delBtn) {
        e.stopPropagation();
        deleteSavedScheme(delBtn.getAttribute('data-del-id'));
        return;
      }
      var item = e.target.closest('.scheme-item');
      if (!item) return;
      selectLibraryScheme(item.getAttribute('data-pack-id'), item.getAttribute('data-origin'));
    }
    el.builtinList.addEventListener('click', handleListClick);
    el.savedList.addEventListener('click', handleListClick);

    // Topbar engine toggle
    el.engineSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-engine]');
      if (!btn) return;
      state.engine = btn.getAttribute('data-engine');
      syncEngineUI();
      showToast('出口渲染引擎已切换为：' + (state.engine === 'remotion' ? 'Remotion' : 'HyperFrames'));
    });

    // Export modal engine & format toggles
    el.exportEngineSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-engine]');
      if (!btn) return;
      state.engine = btn.getAttribute('data-engine');
      syncEngineUI();
    });

    el.exportFormatSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-format]');
      if (!btn) return;
      state.exportFormat = btn.getAttribute('data-format');
      el.exportFormatSwitch.querySelectorAll('.seg-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      refreshExportTextarea();
    });

    // UI theme toggle
    el.btnToggleUiTheme.addEventListener('click', function () {
      state.uiTheme = state.uiTheme === 'dark' ? 'light' : 'dark';
      applyUiTheme();
    });

    // Scene tabs & Aspect ratio switch (synced between main toolbar & fullscreen HUD)
    function setActiveScene(sceneId) {
      state.sceneId = sceneId;
      document.querySelectorAll('#sceneTabs [data-scene], #fsSceneTabs [data-scene]').forEach(function (t) {
        t.classList.toggle('active', t.getAttribute('data-scene') === sceneId);
      });
      renderStages();
    }

    function setAspect(aspect) {
      state.aspect = aspect;
      document.querySelectorAll('#aspectSwitch [data-aspect], #fsAspectSwitch [data-aspect]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-aspect') === aspect);
      });
      renderStages();
    }

    function setActiveFx(fxId) {
      state.fxTab = fxId;
      document.querySelectorAll('#fxSubtabs [data-fx], #fsFxSubtabs [data-fx]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-fx') === fxId);
      });
      renderStages();
    }

    el.sceneTabs.addEventListener('click', function (e) {
      var tab = e.target.closest('[data-scene]');
      if (!tab) return;
      setActiveScene(tab.getAttribute('data-scene'));
    });

    if (el.fsSceneTabs) {
      el.fsSceneTabs.addEventListener('click', function (e) {
        var tab = e.target.closest('[data-scene]');
        if (!tab) return;
        setActiveScene(tab.getAttribute('data-scene'));
      });
    }

    if (el.fxSubtabs) {
      el.fxSubtabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fx]');
        if (!btn) return;
        setActiveFx(btn.getAttribute('data-fx'));
      });
    }

    if (el.fsFxSubtabs) {
      el.fsFxSubtabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-fx]');
        if (!btn) return;
        setActiveFx(btn.getAttribute('data-fx'));
      });
    }

    el.aspectSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-aspect]');
      if (!btn) return;
      setAspect(btn.getAttribute('data-aspect'));
    });

    if (el.fsAspectSwitch) {
      el.fsAspectSwitch.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-aspect]');
        if (!btn) return;
        setAspect(btn.getAttribute('data-aspect'));
      });
    }

    // Replay
    el.btnReplay.addEventListener('click', replayStages);
    if (el.btnFsReplay) el.btnFsReplay.addEventListener('click', replayStages);

    // Stage Fullscreen (immediate in-page fullscreen + native Fullscreen API upgrade)
    function isNativeFsActive() {
      return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function applyFullscreenUI(active) {
      state.isFullscreen = active;
      if (!active) state.usingNativeFs = false;
      el.stageMat.classList.toggle('is-fullscreen', active);
      document.body.classList.toggle('fs-locked', active);
      if (el.btnFullscreen) {
        el.btnFullscreen.classList.toggle('active-toggle', active);
        el.btnFullscreen.textContent = active ? '✕ 退出全屏' : '⛶ 全屏';
      }
    }

    function enterFullscreen() {
      // 立即切入铺满全屏（兼容浏览器原生全屏与 WebView/内嵌标签页）
      applyFullscreenUI(true);
      var target = el.stageMat;
      var req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (req && document.fullscreenEnabled !== false) {
        try {
          var p = req.call(target);
          if (p && typeof p.catch === 'function') {
            p.catch(function () { /* 保持网页全屏降级模式 */ });
          }
        } catch (err) {
          /* 保持网页全屏降级模式 */
        }
      }
    }

    function exitFullscreen() {
      var exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (isNativeFsActive() && exitFn) {
        try {
          var p = exitFn.call(document);
          if (p && typeof p.catch === 'function') {
            p.catch(function () { applyFullscreenUI(false); });
          }
        } catch (err) {
          applyFullscreenUI(false);
        }
      }
      applyFullscreenUI(false);
    }

    function toggleFullscreen() {
      if (state.isFullscreen || isNativeFsActive()) exitFullscreen();
      else enterFullscreen();
    }

    if (el.btnFullscreen) el.btnFullscreen.addEventListener('click', toggleFullscreen);
    if (el.btnExitFullscreen) el.btnExitFullscreen.addEventListener('click', exitFullscreen);

    function onNativeFsChange() {
      if (isNativeFsActive()) {
        state.usingNativeFs = true;
        applyFullscreenUI(true);
      } else if (state.usingNativeFs) {
        state.usingNativeFs = false;
        applyFullscreenUI(false);
      }
    }
    document.addEventListener('fullscreenchange', onNativeFsChange);
    document.addEventListener('webkitfullscreenchange', onNativeFsChange);

    // Host image upload & reset
    el.hostImageInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        state.hostImageUrl = ev.target.result;
        el.btnResetHostImg.classList.remove('hidden');
        renderStages();
        showToast('已换入你的口播人像图（仅本地预览，不上传网络）');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });

    el.btnResetHostImg.addEventListener('click', function () {
      state.hostImageUrl = '';
      el.btnResetHostImg.classList.add('hidden');
      renderStages();
      showToast('已恢复默认手绘出镜形象');
    });

    // Compare mode
    el.btnToggleCompare.addEventListener('click', function () {
      state.compareMode = !state.compareMode;
      renderStages();
    });

    el.compareSelectB.addEventListener('change', function () {
      state.comparePackId = el.compareSelectB.value;
      renderStages();
    });

    // Tweak drawer open/close
    function setDrawerOpen(open) {
      state.drawerOpen = open;
      el.tweakDrawer.classList.toggle('collapsed', !open);
      el.btnToggleTweak.classList.toggle('active-toggle', open);
    }
    el.btnToggleTweak.addEventListener('click', function () { setDrawerOpen(!state.drawerOpen); });
    el.btnCloseTweak.addEventListener('click', function () { setDrawerOpen(false); });

    // Tweak drawer live inputs
    el.tweakControls.addEventListener('input', function (e) {
      var target = e.target;
      if (target.hasAttribute('data-tweak-color')) {
        var key = target.getAttribute('data-tweak-color');
        var hex = target.value;
        state.workingPack.colors[key] = hex;
        if (key === 'accentSecondary') {
          state.workingPack.colors.highlightBg = S.hexToRgba(hex, 0.3);
        }
        var hexOut = el.tweakControls.querySelector('[data-hex-out="' + key + '"]');
        if (hexOut) hexOut.textContent = hex.toUpperCase();
        handleLiveTweakChange();
      } else if (target.hasAttribute('data-tweak-range')) {
        var path = target.getAttribute('data-tweak-range');
        var unit = target.getAttribute('data-unit') || '';
        var val = Number(target.value);
        setNestedPath(state.workingPack, path, val);
        var valOut = el.tweakControls.querySelector('[data-val-out="' + path + '"]');
        if (valOut) valOut.textContent = val + unit;
        handleLiveTweakChange();
      }
    });

    el.tweakControls.addEventListener('change', function (e) {
      var target = e.target;
      if (target.hasAttribute('data-tweak-select')) {
        var path = target.getAttribute('data-tweak-select');
        setNestedPath(state.workingPack, path, target.value);
        handleLiveTweakChange();
      }
    });

    el.btnResetTweaks.addEventListener('click', function () {
      if (state.activeBaseId) {
        var orig = findPackById(state.activeBaseId);
        if (orig) {
          state.workingPack = S.deepClone(orig);
          state.isDirty = false;
          renderAll();
          showToast('已撤销当前微调');
          return;
        }
      }
      showToast('当前为未保存导入方案，可直接在左侧切换其他方案');
    });

    // Save buttons (直接保存 = 0 弹窗一键保存；另存为 = 弹窗命名新建)
    el.btnSaveScheme.addEventListener('click', quickSaveCurrent);
    el.btnDrawerSave.addEventListener('click', quickSaveCurrent);
    if (el.btnDrawerSaveAs) {
      el.btnDrawerSaveAs.addEventListener('click', function () { openSaveModal(true); });
    }
    el.btnSaveAsNew.addEventListener('click', function () { openSaveModal(true); });
    el.btnConfirmSave.addEventListener('click', function () { commitSave(false); });
    el.btnOverwriteExisting.addEventListener('click', function () { commitSave(true); });
    [el.saveNameInput, el.saveTaglineInput].forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitSave(false);
        }
      });
    });

    // Spec deck interactions (copy hex + spring test)
    el.specDeck.addEventListener('click', function (e) {
      var swBtn = e.target.closest('[data-copy-hex]');
      if (swBtn) {
        var hex = swBtn.getAttribute('data-copy-hex');
        copyText(hex, '已复制色值：' + hex.toUpperCase());
        return;
      }
      if (e.target.id === 'btnTestSpring') {
        var puck = document.getElementById('springTestPuck');
        if (puck) {
          puck.classList.remove('bounced');
          void puck.offsetWidth;
          puck.classList.add('bounced');
        }
      }
    });

    // Prompt IN Modal
    el.btnOpenPromptIn.addEventListener('click', function () {
      refreshPromptInTextarea();
      openModal(el.modalPromptIn);
    });
    el.promptModeSwitch.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pmode]');
      if (!btn) return;
      state.promptMode = btn.getAttribute('data-pmode');
      el.promptModeSwitch.querySelectorAll('.seg-btn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      refreshPromptInTextarea();
    });
    el.promptExtraNote.addEventListener('input', refreshPromptInTextarea);
    el.btnCopyPromptIn.addEventListener('click', function () {
      copyText(el.promptInTextarea.value, '已复制 AI 造方案提示词！配上参考图发给 Agent 即可');
    });

    // Import Modal
    el.btnOpenImport.addEventListener('click', function () {
      el.importStatus.textContent = '';
      el.importStatus.className = 'import-status';
      openModal(el.modalImport);
      setTimeout(function () { el.importTextarea.focus(); }, 40);
    });
    el.btnFillSampleJson.addEventListener('click', function () {
      el.importTextarea.value = '```json\n' + JSON.stringify(SAMPLE_IMPORT_PACK, null, 2) + '\n```';
      el.importStatus.className = 'import-status ok';
      el.importStatus.textContent = '✓ 已填入「昭和喫茶店」示例，点右下角即可体验导入与保存';
    });
    el.importFileInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        el.importTextarea.value = ev.target.result;
        el.importStatus.className = 'import-status ok';
        el.importStatus.textContent = '✓ 已读取文件：' + file.name;
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Drag-and-drop .json onto import dropzone
    el.importDropZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      el.importDropZone.classList.add('drag-over');
    });
    el.importDropZone.addEventListener('dragleave', function () {
      el.importDropZone.classList.remove('drag-over');
    });
    el.importDropZone.addEventListener('drop', function (e) {
      e.preventDefault();
      el.importDropZone.classList.remove('drag-over');
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        el.importTextarea.value = ev.target.result;
        el.importStatus.className = 'import-status ok';
        el.importStatus.textContent = '✓ 已拖入文件：' + file.name;
      };
      reader.readAsText(file);
    });

    el.btnConfirmImport.addEventListener('click', handleImportSubmit);

    // Export Modal
    el.btnOpenExport.addEventListener('click', function () {
      syncEngineUI();
      refreshExportTextarea();
      openModal(el.modalExport);
    });
    el.btnCopyExport.addEventListener('click', function () {
      var label = state.exportFormat === 'prompt'
        ? (state.engine === 'remotion' ? 'Remotion 成片指令包' : 'HyperFrames 成片指令包')
        : (state.exportFormat === 'code' ? '工程代码配置' : 'StylePack JSON');
      copyText(el.exportTextarea.value, '已复制 ' + label + '！');
    });
    el.btnDownloadJson.addEventListener('click', downloadCurrentJson);

    // Modal close buttons & backdrop click
    document.querySelectorAll('.modal-close').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-close');
        var m = document.getElementById(targetId);
        if (m) closeModal(m);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
      bd.addEventListener('click', function (e) {
        if (e.target === bd) closeModal(bd);
      });
    });

    // Keyboard shortcuts: Esc closes modal or exits fullscreen, F toggles fullscreen, R/Space replays motion, 1-5 switches scene in fullscreen
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var openModals = document.querySelectorAll('.modal-backdrop:not(.hidden)');
        if (openModals.length > 0) {
          openModals.forEach(closeModal);
          return;
        }
        if (state.isFullscreen) {
          exitFullscreen();
        }
        return;
      }
      var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
      var studioBodyEl = document.getElementById('studioBody');
      if (studioBodyEl && studioBodyEl.classList.contains('hidden')) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (e.key === 'r' || e.key === 'R' || e.code === 'Space') {
        e.preventDefault();
        replayStages();
        return;
      }
      if (state.isFullscreen && e.key >= '1' && e.key <= '6') {
        var sceneOrder = ['mode-a', 'evidence', 'metrics', 'gallery', 'demo', 'fx-lab'];
        var idx = Number(e.key) - 1;
        if (idx === 5 && (!state.workingPack || state.workingPack.featureKit !== 'klein-os-128bpm')) return;
        setActiveScene(sceneOrder[idx]);
      }
    });
  }

  /* ==================== INIT ==================== */
  applyUiTheme();
  syncEngineUI();
  bindEvents();
  // Default to scene 2 (EvidenceCard: Highlighter + Reflow + Focus Dimming + CameraRig) as hero showcase
  document.querySelectorAll('#sceneTabs [data-scene], #fsSceneTabs [data-scene]').forEach(function (t) {
    t.classList.toggle('active', t.getAttribute('data-scene') === state.sceneId);
  });
  renderAll();

  /* ==================== WORKBENCH BRIDGE ==================== */
  window.MSS_STUDIO_BRIDGE = {
    getActivePack: function () {
      return S.deepClone(state.workingPack);
    },
    getAllPacks: function () {
      return PRESETS.concat(state.savedPacks).map(function (p) {
        return S.deepClone(p);
      });
    },
    getEngine: function () {
      return state.engine;
    },
    setEngine: function (eng) {
      if (eng !== 'remotion' && eng !== 'hyperframes') return;
      state.engine = eng;
      savePref(STORAGE_ENGINE, eng);
      syncEngineUI();
    },
    showToast: showToast
  };
})();
