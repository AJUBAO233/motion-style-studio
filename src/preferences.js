/**
 * src/preferences.js — 阶段 ④：分层导演偏好库（全局频道习惯 + 单模板专属习惯）与智能提炼确认弹窗
 * 挂载全局变量: window.MSS_PREFERENCES
 */
(function () {
  'use strict';

  var API = window.MSS_API;
  var WB = window.MSS_WORKBENCH;

  var filterScope = 'all'; // 'all' | 'global' | 'style'
  var currentCandidates = [];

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

  function renderPreferenceList() {
    var grid = $('prefGrid');
    var countEl = $('prefCountSummary');
    if (!grid) return;

    var all = WB.state.preferences || [];
    var enabledCount = all.filter(function (x) { return x.enabled !== false; }).length;
    if (countEl) {
      countEl.textContent = '共 ' + all.length + ' 条偏好（已启用 ' + enabledCount + ' 条 · 自动同步至 data/PREFERENCES.md）';
    }

    var filtered = all.filter(function (it) {
      if (filterScope === 'global') return it.scope !== 'style';
      if (filterScope === 'style') return it.scope === 'style';
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = '<div class="wb-muted" style="padding:18px;">该分类下暂无偏好规则，你可以手动新增，或在改稿后点击「提炼本片习惯」自动沉淀。</div>';
      return;
    }

    grid.innerHTML = '';
    filtered.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'wb-card pref-card' + (item.enabled === false ? ' disabled' : '');
      var isStyle = item.scope === 'style';
      var scopeBadge = isStyle
        ? '<span class="pref-badge style">模板专属 · ' + escapeHtml(item.stylePackName || item.stylePackId || '指定模板') + '</span>'
        : '<span class="pref-badge global">全局频道习惯</span>';

      card.innerHTML =
        '<div class="pref-card-head">' +
          '<div class="pref-badges">' +
            scopeBadge +
            '<span class="pref-badge">' + escapeHtml(item.category || '通用') + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;cursor:pointer;">' +
              '<input type="checkbox" data-pref-toggle="' + escapeHtml(item.id) + '"' + (item.enabled !== false ? ' checked' : '') + ' /> 启用' +
            '</label>' +
            '<button class="btn btn-subtle btn-sm" data-pref-del="' + escapeHtml(item.id) + '" style="color:var(--ui-warn);">删除</button>' +
          '</div>' +
        '</div>' +
        '<div style="font-size:13.5px;font-weight:700;color:var(--ui-text);">' + escapeHtml(item.title) + '</div>' +
        '<div class="pref-rule">' + escapeHtml(item.rule) + '</div>';

      card.querySelector('[data-pref-toggle]').addEventListener('change', function (e) {
        item.enabled = e.target.checked;
        persistPreferences();
      });

      card.querySelector('[data-pref-del]').addEventListener('click', function () {
        WB.state.preferences = (WB.state.preferences || []).filter(function (x) { return x.id !== item.id; });
        persistPreferences();
      });

      grid.appendChild(card);
    });
  }

  function persistPreferences() {
    API.savePreferences(WB.state.preferences || [])
      .then(function () {
        renderPreferenceList();
        WB.toast('导演偏好库已保存并同步至 PREFERENCES.md');
      })
      .catch(function (err) {
        WB.toast('保存偏好失败：' + err.message);
      });
  }

  function openDistillModal(candidates) {
    currentCandidates = Array.isArray(candidates) ? candidates : [];
    var modal = $('modalDistillPrefs');
    var list = $('distillCandidateList');
    if (!modal || !list) return;

    if (currentCandidates.length === 0) {
      list.innerHTML = '<div class="wb-muted" style="padding:14px;">AI 评估认为本轮改稿多为一次性临时微调，没有需要长期固化的新习惯。</div>';
    } else {
      var activePack = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getActivePack() : null;
      list.innerHTML = '';
      currentCandidates.forEach(function (c, idx) {
        var card = document.createElement('div');
        card.className = 'cand-card';
        var scopeLabel = c.scope === 'style'
          ? '模板专属 (' + escapeHtml(activePack ? activePack.name : '当前模板') + ')'
          : '全局频道习惯';
        card.innerHTML =
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<div class="pref-badges">' +
              '<span class="pref-badge ' + (c.scope === 'style' ? 'style' : 'global') + '">' + scopeLabel + '</span>' +
              '<span class="pref-badge">' + escapeHtml(c.category || '剪辑偏好') + '</span>' +
            '</div>' +
            '<div style="display:flex;gap:6px;">' +
              '<button class="btn btn-subtle btn-sm" data-cand-ignore="' + idx + '">✕ 忽略</button>' +
              '<button class="btn btn-primary btn-sm" data-cand-accept="' + idx + '">✓ 记住此习惯</button>' +
            '</div>' +
          '</div>' +
          '<div style="font-weight:700;font-size:13px;">' + escapeHtml(c.title) + '</div>' +
          '<div class="pref-rule">' + escapeHtml(c.rule) + '</div>' +
          '<div class="wb-muted">提炼依据：' + escapeHtml(c.reason || '-') + '</div>';

        card.querySelector('[data-cand-ignore]').addEventListener('click', function () {
          card.remove();
        });
        card.querySelector('[data-cand-accept]').addEventListener('click', function () {
          var payload = {
            scope: c.scope === 'style' ? 'style' : 'global',
            stylePackId: c.scope === 'style' && activePack ? activePack.id : '',
            stylePackName: c.scope === 'style' && activePack ? activePack.name : '',
            category: c.category || '剪辑偏好',
            title: c.title,
            rule: c.rule,
            source: 'distilled'
          };
          API.addPreferences([payload])
            .then(function (res) {
              WB.state.preferences = res.items || [];
              renderPreferenceList();
              card.style.opacity = '0.5';
              card.querySelector('[data-cand-accept]').textContent = '✓ 已入库';
              card.querySelector('[data-cand-accept]').disabled = true;
              WB.toast('已记住习惯：' + c.title);
            })
            .catch(function (err) {
              WB.toast('写入失败：' + err.message);
            });
        });

        list.appendChild(card);
      });
    }

    modal.classList.remove('hidden');
  }

  function bindEvents() {
    document.querySelectorAll('#prefScopeSwitch [data-pref-scope]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterScope = btn.getAttribute('data-pref-scope');
        document.querySelectorAll('#prefScopeSwitch [data-pref-scope]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderPreferenceList();
      });
    });

    if ($('btnPrefAddOpen')) {
      $('btnPrefAddOpen').addEventListener('click', function () {
        $('modalAddPref').classList.remove('hidden');
        $('addPrefTitle').value = '';
        $('addPrefRule').value = '';
        $('addPrefTitle').focus();
      });
    }

    if ($('btnConfirmAddPref')) {
      $('btnConfirmAddPref').addEventListener('click', function () {
        var scope = $('addPrefScope').value;
        var category = $('addPrefCategory').value;
        var title = $('addPrefTitle').value.trim();
        var rule = $('addPrefRule').value.trim();
        if (!title || !rule) return WB.toast('请填写习惯标题与具体规则');
        var activePack = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getActivePack() : null;
        API.addPreferences([
          {
            scope: scope,
            stylePackId: scope === 'style' && activePack ? activePack.id : '',
            stylePackName: scope === 'style' && activePack ? activePack.name : '',
            category: category,
            title: title,
            rule: rule,
            source: 'manual'
          }
        ])
          .then(function (res) {
            WB.state.preferences = res.items || [];
            $('modalAddPref').classList.add('hidden');
            renderPreferenceList();
            WB.toast('已新增偏好规则：' + title);
          })
          .catch(function (err) {
            WB.toast('保存失败：' + err.message);
          });
      });
    }

    if ($('btnPrefDistillNow')) {
      $('btnPrefDistillNow').addEventListener('click', function () {
        var detail = WB.state.projectDetail;
        if (!detail || !detail.entry) return WB.toast('请先在阶段 ② 选择一个视频工程');
        WB.setStage('director');
        if (window.MSS_DIRECTOR) window.MSS_DIRECTOR.runJob('distill', {});
      });
    }

    WB.subscribe(function (evt) {
      if (evt === 'preferences' || evt === 'stage') {
        renderPreferenceList();
      }
    });
  }

  window.MSS_PREFERENCES = {
    init: bindEvents,
    renderList: renderPreferenceList,
    openDistillModal: openDistillModal
  };
})();
