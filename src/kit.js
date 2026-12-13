/**
 * src/kit.js — 阶段 ①「本模板代码素材架」+ 一键从当前工程收割素材弹窗 + 手动粘贴/编辑代码弹窗
 * 按单个 StylePack 独立管理可复用、零幻觉的 SVG/TSX/HTML 代码积木。
 * 挂载全局变量: window.MSS_KIT
 */
(function () {
  'use strict';

  var API = window.MSS_API;
  var WB = window.MSS_WORKBENCH;
  var SCHEMA = window.MSS_SCHEMA;

  var CATEGORY_META = {
    sticker: { label: '表情贴纸', icon: '😄' },
    icon: { label: '图标箭头', icon: '✦' },
    card: { label: '卡片窗口', icon: '🃏' },
    title: { label: '标题字效', icon: '🔤' },
    transition: { label: '转场动效', icon: '⚡' },
    bg: { label: '背景装饰', icon: '🎨' }
  };

  var kitState = {
    stylePackId: '',
    stylePackName: '',
    canvasBg: '#1E2023',
    assets: [],
    filterCat: 'all',
    editingAssetId: '',
    harvestCandidates: [],
    harvestTargetStyleId: '',
    harvestTargetStyleName: ''
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /**
   * 浏览器端再次白名单清洗 SVG（双保险：服务端 + 前端 DOMParser 白名单）
   */
  function renderSafeSvgThumb(rawSvg) {
    if (!rawSvg || typeof rawSvg !== 'string') {
      return '<div class="kit-thumb-fallback">&lt;/&gt;</div>';
    }
    var trimmed = rawSvg.trim();
    var m = trimmed.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/i);
    if (!m) {
      return '<div class="kit-thumb-fallback">&lt;/&gt;</div>';
    }
    var attrs = m[1] || '';
    var inner = m[2] || '';
    var vbMatch = attrs.match(/viewBox\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    var viewBox = (vbMatch && (vbMatch[1] || vbMatch[2])) || '0 0 240 160';
    // 严格校验 viewBox 仅包含数字、负号、小数点、逗号和空格
    if (!/^[\d\s.,-]+$/.test(viewBox)) viewBox = '0 0 240 160';

    var cleanInner = SCHEMA && typeof SCHEMA.sanitizeSvgFragment === 'function'
      ? SCHEMA.sanitizeSvgFragment(inner)
      : '';
    if (!cleanInner) {
      return '<div class="kit-thumb-fallback">&lt;/&gt;</div>';
    }
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + escapeHtml(viewBox) + '" preserveAspectRatio="xMidYMid meet" class="kit-svg-thumb">' +
        cleanInner +
      '</svg>'
    );
  }

  function getActiveStylePack() {
    if (window.MSS_STUDIO_BRIDGE && typeof window.MSS_STUDIO_BRIDGE.getActivePack === 'function') {
      return window.MSS_STUDIO_BRIDGE.getActivePack();
    }
    return null;
  }

  function loadKitForPack(pack) {
    var p = pack || getActiveStylePack();
    if (!p) return;
    kitState.stylePackId = p.id || 'default';
    kitState.stylePackName = p.name || '当前模板';
    kitState.canvasBg = (p.colors && p.colors.canvasBg) || '#1E2023';

    if (!WB || !WB.state.online) {
      kitState.assets = [];
      renderShelf();
      return;
    }

    API.getStyleKit(kitState.stylePackId)
      .then(function (res) {
        kitState.assets = (res && res.kit && res.kit.assets) || [];
        renderShelf();
      })
      .catch(function () {
        kitState.assets = [];
        renderShelf();
      });
  }

  function renderShelf() {
    var grid = $('kitShelfGrid');
    var badge = $('kitShelfSummary');
    var offlineHint = $('kitShelfOffline');
    if (!grid) return;

    var total = kitState.assets.length;
    var enabledCount = kitState.assets.filter(function (a) { return a.enabled !== false; }).length;
    if (badge) {
      badge.textContent = kitState.stylePackName + ' · 已启用 ' + enabledCount + '/' + total + ' 件素材';
    }

    if (!WB || !WB.state.online) {
      if (offlineHint) offlineHint.classList.remove('hidden');
      grid.innerHTML = '';
      return;
    }
    if (offlineHint) offlineHint.classList.add('hidden');

    var filtered = kitState.assets.filter(function (a) {
      return kitState.filterCat === 'all' || a.category === kitState.filterCat;
    });

    if (filtered.length === 0) {
      grid.innerHTML =
        '<div class="kit-empty">' +
          '<strong>当前模板下暂无' + (kitState.filterCat === 'all' ? '' : (CATEGORY_META[kitState.filterCat]?.label || '')) + '代码素材</strong><br />' +
          '<span>这里存放只属于「' + escapeHtml(kitState.stylePackName) + '」的确定性代码积木（SVG 表情贴纸、图标、弹窗、转场）。</span><br />' +
          '<span>完工后点上方 <strong>「🌾 从当前工程收割素材」</strong>，或点 <strong>「+ 手动添加」</strong> 粘贴 SVG 即可永久保存，下期视频零幻觉直接复用！</span>' +
        '</div>';
      return;
    }

    grid.innerHTML = '';
    filtered.forEach(function (asset) {
      var catInfo = CATEGORY_META[asset.category] || { label: asset.category, icon: '🧩' };
      var card = document.createElement('article');
      card.className = 'kit-card' + (asset.enabled === false ? ' is-disabled' : '');

      var previewWrap = document.createElement('div');
      previewWrap.className = 'kit-card-preview';
      previewWrap.style.background = kitState.canvasBg;
      previewWrap.innerHTML =
        renderSafeSvgThumb(asset.previewSvg || (asset.format === 'svg' ? asset.code : '')) +
        '<span class="kit-format-badge">' + escapeHtml((asset.format || 'svg').toUpperCase()) + '</span>';
      previewWrap.addEventListener('click', function () {
        openAssetEditor(asset);
      });
      card.appendChild(previewWrap);

      var body = document.createElement('div');
      body.className = 'kit-card-body';

      var headRow = document.createElement('div');
      headRow.className = 'kit-card-head';
      headRow.innerHTML =
        '<strong class="kit-card-title" title="' + escapeHtml(asset.name) + '">' + catInfo.icon + ' ' + escapeHtml(asset.name) + '</strong>';

      var toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = asset.enabled !== false;
      toggle.title = asset.enabled !== false ? '已启用：开工时自动同步进新工程 specs/template-kit/' : '已停用：暂不同步给 AI';
      toggle.style.cursor = 'pointer';
      toggle.addEventListener('change', function () {
        API.updateKitAsset(kitState.stylePackId, asset.id, { enabled: toggle.checked })
          .then(function (res) {
            kitState.assets = (res && res.kit && res.kit.assets) || kitState.assets;
            renderShelf();
            WB.toast(toggle.checked ? ('已启用素材：' + asset.name) : ('已停用素材：' + asset.name));
          })
          .catch(function (err) { WB.toast('更新失败：' + err.message); });
      });
      headRow.appendChild(toggle);
      body.appendChild(headRow);

      if (asset.description) {
        var desc = document.createElement('div');
        desc.className = 'kit-card-desc';
        desc.textContent = asset.description;
        body.appendChild(desc);
      }

      if (asset.tags && asset.tags.length > 0) {
        var tagsDiv = document.createElement('div');
        tagsDiv.className = 'kit-card-tags';
        asset.tags.slice(0, 4).forEach(function (t) {
          var sp = document.createElement('span');
          sp.className = 'kit-tag';
          sp.textContent = '#' + t;
          tagsDiv.appendChild(sp);
        });
        body.appendChild(tagsDiv);
      }

      var foot = document.createElement('div');
      foot.className = 'kit-card-foot';

      var btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'btn btn-subtle btn-sm';
      btnEdit.textContent = '查看/编辑';
      btnEdit.addEventListener('click', function () {
        openAssetEditor(asset);
      });
      foot.appendChild(btnEdit);

      var btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-subtle btn-sm btn-del-mini';
      btnDel.textContent = '✕';
      btnDel.title = '从本模板素材库删除';
      btnDel.addEventListener('click', function () {
        if (!window.confirm('确定从模板「' + kitState.stylePackName + '」删除素材「' + asset.name + '」吗？')) return;
        API.deleteKitAsset(kitState.stylePackId, asset.id)
          .then(function (res) {
            kitState.assets = (res && res.kit && res.kit.assets) || [];
            renderShelf();
            WB.toast('已删除素材：' + asset.name);
          })
          .catch(function (err) { WB.toast('删除失败：' + err.message); });
      });
      foot.appendChild(btnDel);

      body.appendChild(foot);
      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  /* ==================== MANUAL ADD / EDIT MODAL ==================== */
  function updateEditorLivePreview() {
    var prevEl = $('kitEditLivePreview');
    if (!prevEl) return;
    var fmt = $('kitEditFormat').value;
    var code = $('kitEditCode').value;
    var psvg = $('kitEditPreviewSvg').value;
    prevEl.style.background = kitState.canvasBg;
    prevEl.innerHTML = renderSafeSvgThumb(fmt === 'svg' ? code : (psvg || code));
  }

  function openAssetEditor(asset) {
    if (!WB || !WB.state.online) {
      return WB.toast('请先双击「启动工坊.bat」启动本地服务');
    }
    var isEdit = Boolean(asset && asset.id);
    kitState.editingAssetId = isEdit ? asset.id : '';
    $('kitModalTitle').textContent = isEdit ? ('查看 / 编辑代码素材：' + asset.name) : ('手动添加代码素材到「' + kitState.stylePackName + '」');
    $('kitEditName').value = isEdit ? (asset.name || '') : '';
    $('kitEditCategory').value = isEdit ? (asset.category || 'sticker') : 'sticker';
    $('kitEditFormat').value = isEdit ? (asset.format || 'svg') : 'svg';
    $('kitEditFormat').disabled = isEdit;
    $('kitEditTags').value = isEdit ? ((asset.tags || []).join(', ')) : '';
    $('kitEditDesc').value = isEdit ? (asset.description || '') : '';
    $('kitEditCode').value = isEdit ? (asset.code || '') : '';
    $('kitEditPreviewSvg').value = isEdit ? (asset.previewSvg || '') : '';
    $('kitEditPreviewSvgField').classList.toggle('hidden', $('kitEditFormat').value === 'svg');
    updateEditorLivePreview();
    $('modalKitAsset').classList.remove('hidden');
  }

  function saveAssetFromModal() {
    var name = $('kitEditName').value.trim();
    var category = $('kitEditCategory').value;
    var format = $('kitEditFormat').value;
    var tags = $('kitEditTags').value.trim();
    var description = $('kitEditDesc').value.trim();
    var code = $('kitEditCode').value.trim();
    var previewSvg = $('kitEditPreviewSvg').value.trim();

    if (!name) return WB.toast('请填写素材名称');
    if (!code) return WB.toast('请粘贴 SVG / TSX / HTML 代码');

    var req = kitState.editingAssetId
      ? API.updateKitAsset(kitState.stylePackId, kitState.editingAssetId, {
          name: name,
          category: category,
          tags: tags,
          description: description,
          code: code,
          previewSvg: format === 'svg' ? undefined : previewSvg
        })
      : API.addKitAssets(kitState.stylePackId, kitState.stylePackName, [
          {
            name: name,
            category: category,
            format: format,
            tags: tags,
            description: description,
            code: code,
            previewSvg: format === 'svg' ? code : previewSvg,
            sourceProject: '手动添加'
          }
        ]);

    req
      .then(function (res) {
        kitState.assets = (res && res.kit && res.kit.assets) || kitState.assets;
        $('modalKitAsset').classList.add('hidden');
        renderShelf();
        WB.toast(kitState.editingAssetId ? '已保存素材修改' : ('已收藏到「' + kitState.stylePackName + '」素材库'));
      })
      .catch(function (err) {
        WB.toast('保存素材失败：' + err.message);
      });
  }

  /* ==================== HARVEST FROM CURRENT PROJECT ==================== */
  function triggerHarvestFromProject() {
    if (!WB || !WB.state.online) {
      return WB.toast('请先运行「启动工坊.bat」启动本地服务');
    }
    var detail = WB.state.projectDetail;
    if (!detail || !detail.entry) {
      WB.toast('请先在阶段 ② 选择或挂载一个已生成过代码的视频工程');
      WB.setStage('timeline');
      return;
    }
    var focus = window.prompt('可选：告诉 AI 重点收割哪类素材（如“表情贴纸、手绘箭头、开场标题卡”，直接回车则全面扫描）：', '') || '';
    WB.setStage('director');
    if (window.MSS_DIRECTOR && typeof window.MSS_DIRECTOR.runJob === 'function') {
      window.MSS_DIRECTOR.runJob('harvest', { userInstruction: focus });
    }
  }

  function openHarvestModal(candidates) {
    var detail = WB.state.projectDetail;
    var activePack = getActiveStylePack();
    var targetId = (detail && detail.entry && detail.entry.stylePackId) || (activePack && activePack.id) || kitState.stylePackId || 'default';
    var targetName = (detail && detail.entry && detail.entry.stylePackName) || (activePack && activePack.name) || kitState.stylePackName || '当前模板';
    var bgColor = (detail && detail.stylePack && detail.stylePack.colors && detail.stylePack.colors.canvasBg) || kitState.canvasBg;

    kitState.harvestCandidates = Array.isArray(candidates) ? candidates : [];
    kitState.harvestTargetStyleId = targetId;
    kitState.harvestTargetStyleName = targetName;

    var subEl = $('harvestModalSub');
    if (subEl) {
      subEl.textContent = '勾选你满意的素材，一键存入模板「' + targetName + '」专属代码库（下次同模板开工自动同步复用）';
    }

    var listEl = $('harvestCandidateList');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (kitState.harvestCandidates.length === 0) {
      listEl.innerHTML = '<div class="wb-muted" style="padding:18px;text-align:center;">本次未扫描到可独立抽离的新代码素材（请先确保当前工程已运行过「🚀 正式开工」生成代码）。</div>';
      $('btnConfirmHarvestSave').disabled = true;
      $('modalHarvestKit').classList.remove('hidden');
      return;
    }

    $('btnConfirmHarvestSave').disabled = false;
    kitState.harvestCandidates.forEach(function (cand, idx) {
      var catInfo = CATEGORY_META[cand.category] || { label: cand.category || '素材', icon: '🧩' };
      var card = document.createElement('div');
      card.className = 'harvest-cand-card';

      var left = document.createElement('label');
      left.className = 'harvest-cand-check';
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = true;
      chk.setAttribute('data-harvest-idx', String(idx));
      left.appendChild(chk);
      card.appendChild(left);

      var thumb = document.createElement('div');
      thumb.className = 'harvest-cand-thumb';
      thumb.style.background = bgColor;
      thumb.innerHTML = renderSafeSvgThumb(cand.previewSvg || (cand.format === 'svg' ? cand.code : ''));
      card.appendChild(thumb);

      var info = document.createElement('div');
      info.className = 'harvest-cand-info';
      info.innerHTML =
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">' +
          '<input type="text" class="wb-input harvest-name-input" data-harvest-name="' + idx + '" value="' + escapeHtml(cand.name || '新素材') + '" style="max-width:210px;height:26px;font-weight:700;" />' +
          '<span class="wb-pill">' + catInfo.icon + ' ' + escapeHtml(catInfo.label) + '</span>' +
          '<span class="wb-pill wb-mono">' + escapeHtml((cand.format || 'svg').toUpperCase()) + '</span>' +
        '</div>' +
        '<div class="wb-muted" style="margin-top:4px;line-height:1.45;">' + escapeHtml(cand.description || '') + '</div>' +
        '<div class="wb-muted wb-mono" style="margin-top:3px;font-size:10.5px;">' +
          (cand.sourceFile ? ('来源：' + escapeHtml(cand.sourceFile) + ' · ') : '') +
          '标签：' + escapeHtml((cand.tags || []).join(' / ') || '无') +
        '</div>';
      card.appendChild(info);

      listEl.appendChild(card);
    });

    $('modalHarvestKit').classList.remove('hidden');
  }

  function commitHarvestSelection() {
    var listEl = $('harvestCandidateList');
    if (!listEl) return;
    var detail = WB.state.projectDetail;
    var sourceProj = (detail && detail.entry && detail.entry.name) || '';
    var chosen = [];
    listEl.querySelectorAll('input[data-harvest-idx]').forEach(function (chk) {
      if (!chk.checked) return;
      var idx = Number(chk.getAttribute('data-harvest-idx'));
      var orig = kitState.harvestCandidates[idx];
      if (!orig) return;
      var nameInp = listEl.querySelector('input[data-harvest-name="' + idx + '"]');
      chosen.push({
        name: (nameInp && nameInp.value.trim()) || orig.name,
        category: orig.category,
        format: orig.format,
        engine: orig.engine,
        tags: orig.tags,
        description: orig.description,
        previewSvg: orig.previewSvg,
        code: orig.code,
        sourceProject: sourceProj
      });
    });

    if (chosen.length === 0) {
      return WB.toast('请至少勾选 1 件素材');
    }

    API.addKitAssets(kitState.harvestTargetStyleId, kitState.harvestTargetStyleName, chosen)
      .then(function (res) {
        $('modalHarvestKit').classList.add('hidden');
        if (kitState.harvestTargetStyleId === kitState.stylePackId) {
          kitState.assets = (res && res.kit && res.kit.assets) || kitState.assets;
          renderShelf();
        }
        WB.toast('已收入 ' + chosen.length + ' 件代码素材到模板「' + kitState.harvestTargetStyleName + '」');
      })
      .catch(function (err) {
        WB.toast('入库失败：' + err.message);
      });
  }

  function bindEvents() {
    // 分类筛选
    var catBar = $('kitCatFilter');
    if (catBar) {
      catBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-kit-cat]');
        if (!btn) return;
        kitState.filterCat = btn.getAttribute('data-kit-cat') || 'all';
        catBar.querySelectorAll('[data-kit-cat]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderShelf();
      });
    }

    if ($('btnKitAddManual')) $('btnKitAddManual').addEventListener('click', function () { openAssetEditor(null); });
    if ($('btnKitHarvestFromProject')) $('btnKitHarvestFromProject').addEventListener('click', triggerHarvestFromProject);
    if ($('btnDirHarvestAssets')) $('btnDirHarvestAssets').addEventListener('click', triggerHarvestFromProject);
    if ($('btnConfirmKitAsset')) $('btnConfirmKitAsset').addEventListener('click', saveAssetFromModal);
    if ($('btnConfirmHarvestSave')) $('btnConfirmHarvestSave').addEventListener('click', commitHarvestSelection);

    if ($('kitEditFormat')) {
      $('kitEditFormat').addEventListener('change', function () {
        $('kitEditPreviewSvgField').classList.toggle('hidden', $('kitEditFormat').value === 'svg');
        updateEditorLivePreview();
      });
    }
    if ($('kitEditCode')) $('kitEditCode').addEventListener('input', updateEditorLivePreview);
    if ($('kitEditPreviewSvg')) $('kitEditPreviewSvg').addEventListener('input', updateEditorLivePreview);

    // 监听阶段 ① 切换风格模板
    window.addEventListener('mss:stylepack-changed', function (e) {
      if (e && e.detail) loadKitForPack(e.detail);
    });

    // 本地服务就绪后自动拉取当前模板素材库
    WB.subscribe(function (evt) {
      if (evt === 'health' && WB.state.online) {
        loadKitForPack(getActiveStylePack());
      }
    });

    loadKitForPack(getActiveStylePack());
  }

  window.MSS_KIT = {
    init: bindEvents,
    reload: function () { loadKitForPack(getActiveStylePack()); },
    openHarvestModal: openHarvestModal,
    triggerHarvest: triggerHarvestFromProject
  };
})();
