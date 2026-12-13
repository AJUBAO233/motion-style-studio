/**
 * src/director.js — 阶段 ③：施工与审片台
 * 直连 agy 订阅（出分镜 / 正式开工 / --resume 局部改稿）、内嵌实时热更新预览、帧级批注打点、最终 MP4 渲染。
 * 挂载全局变量: window.MSS_DIRECTOR
 */
(function () {
  'use strict';

  var API = window.MSS_API;
  var WB = window.MSS_WORKBENCH;

  var dir = {
    activeJobId: '',
    activeEs: null,
    activeRenderJobId: '',
    activeRenderEs: null,
    previewUrl: '',
    previewRunning: false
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

  function getDetail() {
    return WB.state.projectDetail;
  }

  function getEngine() {
    if ($('dirEngineSelect') && $('dirEngineSelect').value) {
      return $('dirEngineSelect').value;
    }
    if (window.MSS_STUDIO_BRIDGE) return window.MSS_STUDIO_BRIDGE.getEngine();
    return 'remotion';
  }

  function appendConsole(text, cls) {
    var box = $('dirConsoleBox');
    if (!box) return;
    var span = document.createElement('span');
    if (cls) span.className = cls;
    span.textContent = text;
    box.appendChild(span);
    box.scrollTop = box.scrollHeight;
  }

  function clearConsole(headerText) {
    var box = $('dirConsoleBox');
    if (!box) return;
    box.innerHTML = '';
    if (headerText) appendConsole(headerText + '\n', 'dir-log-status');
  }

  function setJobBusy(busy, label) {
    var btnStop = $('btnDirStopJob');
    var status = $('dirJobStatus');
    ['btnDirStoryboard', 'btnDirBuild', 'btnDirSendPins', 'btnDirHarvestAssets'].forEach(function (id) {
      var b = $(id);
      if (b) b.disabled = busy;
    });
    if (btnStop) btnStop.classList.toggle('hidden', !busy);
    if (status) status.textContent = label || (busy ? 'Agent 施工中...' : '空闲');
  }

  function renderModels() {
    var sel = $('dirModelSelect');
    if (!sel) return;
    var models = WB.state.models || [];
    sel.innerHTML = '';
    if (models.length === 0) {
      var opt = document.createElement('option');
      opt.value = WB.state.selectedModel || '';
      opt.textContent = WB.state.selectedModel || '默认订阅模型';
      sel.appendChild(opt);
      return;
    }
    models.forEach(function (m) {
      var opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.label + ' (' + m.id + ')';
      if (m.id === WB.state.selectedModel) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function renderHeaderState() {
    var detail = getDetail();
    var info = $('dirProjectMeta');
    var convBadge = $('dirConvBadge');
    var engSel = $('dirEngineSelect');
    if (!detail || !detail.entry) {
      if (info) info.textContent = '尚未选择视频工程，请先在「② 分镜与时间轴」新建或挂载工程。';
      if (convBadge) convBadge.textContent = '会话：未建立';
      return;
    }
    var entry = detail.entry;
    var scan = detail.scan || {};
    var sb = detail.storyboard || {};
    if (engSel && entry.engine) engSel.value = entry.engine;
    if (info) {
      var remOk = scan.remotionDir ? 'Remotion(' + scan.remotionDir + ')' : 'Remotion(待建)';
      var hfOk = scan.hyperframesDir ? 'HyperFrames(' + scan.hyperframesDir + ')' : 'HyperFrames(待建)';
      info.textContent =
        entry.name + ' · 风格：' + (entry.stylePackName || '工程默认') +
        ' · 分镜 ' + (sb.scenes || []).length + ' 镜 · B-roll ' + (sb.brollTrack || []).length + ' 条 · ' +
        remOk + ' / ' + hfOk;
    }
    if (convBadge) {
      convBadge.textContent = entry.conversationId
        ? '续聊会话：' + entry.conversationId.slice(0, 8) + '...'
        : '会话：首次开工将自动建立';
    }
    renderOutputs();
  }

  function renderOutputs() {
    var list = $('dirOutputList');
    var detail = getDetail();
    if (!list) return;
    var outs = (detail && detail.scan && detail.scan.outputVideos) || [];
    if (outs.length === 0) {
      list.innerHTML = '<span class="wb-muted">out/ 目录下暂无已渲染成片</span>';
      return;
    }
    list.innerHTML = '';
    outs.slice(0, 8).forEach(function (v) {
      var group = document.createElement('span');
      group.className = 'dir-output-pill';

      var a = document.createElement('a');
      a.href = API.mediaUrl(detail.entry.id, v.relPath);
      a.target = '_blank';
      a.className = 'btn btn-subtle btn-sm';
      a.textContent = '▶ ' + v.name + ' (' + (v.size / 1024 / 1024).toFixed(1) + 'MB)';
      group.appendChild(a);

      var del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-subtle btn-sm btn-del-mini';
      del.textContent = '✕';
      del.title = '删除此渲染成片';
      del.addEventListener('click', function () {
        if (!window.confirm('确定删除渲染成片「' + v.name + '」吗？')) return;
        API.deleteProjectFile(detail.entry.id, v.relPath)
          .then(function (res) {
            if (res && res.detail) WB.applyProjectDetail(res.detail);
            WB.toast('已删除成片：' + v.name);
          })
          .catch(function (err) { WB.toast('删除失败：' + err.message); });
      });
      group.appendChild(del);

      list.appendChild(group);
    });
  }

  /* ==================== AGY JOB EXECUTION ==================== */
  function runJob(kind, options) {
    var opts = options || {};
    var detail = getDetail();
    if (!detail || !detail.entry) {
      WB.toast('请先在阶段 ② 选择或挂载一个视频工程');
      return;
    }
    if (!WB.state.online) {
      WB.toast('请先运行「启动工坊.bat」启动本地服务');
      return;
    }

    var stylePack = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getActivePack() : null;
    var engine = getEngine();
    var model = $('dirModelSelect') ? $('dirModelSelect').value : WB.state.selectedModel;
    var permissionMode = $('dirPermSelect') ? $('dirPermSelect').value : (localStorage.getItem('mss_agy_perm_mode') || 'full');

    var titles = {
      storyboard: '✦ AI 自由创意出分镜 (storyboard.json)',
      build: '🚀 正式开工生成/更新 ' + (engine === 'hyperframes' ? 'HyperFrames' : 'Remotion') + ' 工程',
      revise: '🔧 审片打点批注 · 续聊局部改稿',
      distill: '🧠 从改稿记录提炼长期导演习惯',
      harvest: '🌾 扫描当前工程代码 · 收割可复用模板素材'
    };

    clearConsole('=== ' + (titles[kind] || kind) + ' ===');
    setJobBusy(true, '运行中：' + kind);

    API.runAgyJob({
      projectId: detail.entry.id,
      kind: kind,
      model: model,
      engine: engine,
      permissionMode: permissionMode,
      stylePack: stylePack,
      userInstruction: opts.userInstruction || '',
      useResume: opts.useResume !== false,
      pinIds: opts.pinIds || []
    })
      .then(function (res) {
        dir.activeJobId = res.jobId;
        if (dir.activeEs) dir.activeEs.close();
        dir.activeEs = API.streamAgyJob(
          res.jobId,
          function (evt) {
            if (evt.type === 'status' || evt.type === 'init') {
              appendConsole('[系统] ' + (evt.text || '') + '\n', 'dir-log-status');
            } else if (evt.type === 'step') {
              appendConsole('\n' + (evt.text || '') + '\n', 'dir-log-step');
            } else if (evt.type === 'delta') {
              appendConsole(evt.text || '');
            } else if (evt.type === 'stderr' || evt.type === 'error') {
              appendConsole('\n[提示] ' + (evt.text || '') + '\n', 'dir-log-err');
            } else if (evt.type === 'result') {
              appendConsole(
                '\n\n[完成] 耗时 ' + Number(evt.durationSeconds || 0).toFixed(1) + 's · 状态: ' + (evt.status || 'DONE') + '\n',
                'dir-log-status'
              );
            } else if (evt.type === 'distilled') {
              if (window.MSS_PREFERENCES && window.MSS_PREFERENCES.openDistillModal) {
                window.MSS_PREFERENCES.openDistillModal(evt.candidates || []);
              }
            } else if (evt.type === 'harvested') {
              if (window.MSS_KIT && window.MSS_KIT.openHarvestModal) {
                window.MSS_KIT.openHarvestModal(evt.candidates || []);
              }
            } else if (evt.type === 'done') {
              setJobBusy(false, evt.status === 'done' ? '✓ 上次任务已完成' : '任务已结束 (' + evt.status + ')');
              dir.activeJobId = '';
              // 刷新工程状态（拉取最新的 storyboard.json、conversationId、目录扫描）
              WB.selectProject(detail.entry.id).then(function () {
                if (kind === 'storyboard' && evt.status === 'done') {
                  WB.toast('AI 分镜已写入！可切回「② 分镜与时间轴」查看并填补 B-roll 占位槽');
                } else if (kind === 'build' && evt.status === 'done') {
                  WB.toast('正式开工完成！可点击「启动实时预览」查看热更新画面');
                } else if (kind === 'revise' && evt.status === 'done') {
                  WB.toast('局部改稿完成！热更新预览已自动刷新，可顺手提炼个人习惯');
                }
              });
            }
          },
          function () {
            setJobBusy(false, '连接已关闭');
          }
        );
      })
      .catch(function (err) {
        setJobBusy(false, '启动失败');
        appendConsole('[错误] ' + err.message + '\n', 'dir-log-err');
        WB.toast('任务启动失败：' + err.message);
      });
  }

  /* ==================== LIVE HOT-RELOAD PREVIEW ==================== */
  function updatePreviewUI(status) {
    var frame = $('dirPreviewIframe');
    var empty = $('dirPreviewEmpty');
    var urlLink = $('dirPreviewOpenTab');
    var btnStart = $('btnDirStartPreview');
    var btnStop = $('btnDirStopPreview');

    dir.previewRunning = Boolean(status && status.running);
    dir.previewUrl = (status && status.url) || '';

    if (dir.previewRunning && dir.previewUrl) {
      if (frame) {
        if (frame.getAttribute('data-url') !== dir.previewUrl) {
          frame.setAttribute('data-url', dir.previewUrl);
          frame.src = dir.previewUrl;
        }
        frame.classList.remove('hidden');
      }
      if (empty) empty.classList.add('hidden');
      if (urlLink) {
        urlLink.href = dir.previewUrl;
        urlLink.classList.remove('hidden');
      }
      if (btnStart) btnStart.textContent = '↻ 刷新预览';
      if (btnStop) btnStop.classList.remove('hidden');
    } else {
      if (frame) {
        frame.removeAttribute('src');
        frame.removeAttribute('data-url');
        frame.classList.add('hidden');
      }
      if (empty) empty.classList.remove('hidden');
      if (urlLink) urlLink.classList.add('hidden');
      if (btnStart) btnStart.textContent = '▶ 启动实时热更新预览';
      if (btnStop) btnStop.classList.add('hidden');
    }
  }

  function startPreview() {
    var detail = getDetail();
    if (!detail || !detail.entry) return WB.toast('请先选择视频工程');
    if (dir.previewRunning && dir.previewUrl) {
      var frame = $('dirPreviewIframe');
      if (frame) frame.src = dir.previewUrl;
      WB.toast('已刷新热更新预览');
      return;
    }
    var engine = getEngine();
    WB.toast('正在启动 ' + (engine === 'hyperframes' ? 'HyperFrames' : 'Remotion Studio') + ' 实时预览...');
    API.startPreview(detail.entry.id, engine)
      .then(function (status) {
        updatePreviewUI(status);
        WB.toast('实时预览已就绪：' + status.url);
      })
      .catch(function (err) {
        WB.toast('预览启动失败：' + err.message);
      });
  }

  function stopPreview() {
    var detail = getDetail();
    if (!detail || !detail.entry) return;
    API.stopPreview(detail.entry.id).then(function () {
      updatePreviewUI({ running: false });
      WB.toast('已停止预览服务');
    });
  }

  /* ==================== FRAME-ACCURATE REVIEW PINS ==================== */
  function renderPins() {
    var list = $('dirPinList');
    var countEl = $('dirOpenPinCount');
    var detail = getDetail();
    if (!list) return;
    var pins = (detail && detail.storyboard && detail.storyboard.reviewPins) || [];
    var openCount = pins.filter(function (p) { return p.status !== 'resolved'; }).length;
    if (countEl) countEl.textContent = String(openCount);

    if (pins.length === 0) {
      list.innerHTML =
        '<div class="wb-muted" style="padding:10px;line-height:1.6;">' +
        '暂无审片修改批注。<br/>看预览发现问题时，在下方输入秒数与修改意见，凑齐几条后一键打包续聊改稿！</div>';
      return;
    }

    list.innerHTML = '';
    pins.forEach(function (pin, idx) {
      var card = document.createElement('div');
      card.className = 'pin-card' + (pin.status === 'resolved' ? ' resolved' : '');
      card.innerHTML =
        '<div class="pin-head">' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<span class="pin-tag">' + Number(pin.timeSec || 0).toFixed(2) + 's</span>' +
            '<span class="wb-muted">' + escapeHtml(pin.category || '综合') + (pin.shotId ? ' · ' + escapeHtml(pin.shotId) : '') + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:4px;">' +
            '<button class="btn btn-subtle btn-sm" data-pin-toggle="' + idx + '">' + (pin.status === 'resolved' ? '重开' : '已改') + '</button>' +
            '<button class="btn btn-subtle btn-sm" data-pin-del="' + idx + '" style="color:var(--ui-warn);">删</button>' +
          '</div>' +
        '</div>' +
        '<div class="pin-note">' + escapeHtml(pin.note) + '</div>';

      card.querySelector('[data-pin-toggle]').addEventListener('click', function () {
        pin.status = pin.status === 'resolved' ? 'open' : 'resolved';
        savePinsNow();
      });
      card.querySelector('[data-pin-del]').addEventListener('click', function () {
        pins.splice(idx, 1);
        savePinsNow();
      });
      list.appendChild(card);
    });
  }

  function savePinsNow() {
    var detail = getDetail();
    if (!detail || !detail.entry || !detail.storyboard) return;
    API.saveStoryboard(detail.entry.id, detail.storyboard).then(function () {
      renderPins();
    });
  }

  function addPinFromForm() {
    var detail = getDetail();
    if (!detail || !detail.storyboard) return WB.toast('请先选择视频工程');
    var sec = Math.max(0, Number($('pinTimeInput').value) || 0);
    var cat = $('pinCategorySelect').value || '构图';
    var note = $('pinNoteInput').value.trim();
    if (!note) return WB.toast('请填写具体修改意见');

    var sb = detail.storyboard;
    var curSc = (sb.scenes || []).find(function (s) { return sec >= s.start_sec && sec <= s.end_sec; });
    sb.reviewPins = sb.reviewPins || [];
    sb.reviewPins.push({
      id: 'pin-' + Date.now().toString(36),
      timeSec: Number(sec.toFixed(2)),
      shotId: curSc ? curSc.scene_id : '',
      category: cat,
      note: note,
      status: 'open',
      createdAt: new Date().toISOString()
    });
    $('pinNoteInput').value = '';
    savePinsNow();
    WB.toast('已添加审片批注点 (' + sec.toFixed(2) + 's)');
  }

  /* ==================== FINAL MP4 RENDER ==================== */
  function startRender() {
    var detail = getDetail();
    if (!detail || !detail.entry) return WB.toast('请先选择视频工程');
    var engine = getEngine();
    clearConsole('=== 🎬 开始渲染最终成片 MP4 (' + engine + ') ===');
    $('btnDirRenderMp4').disabled = true;

    API.startRender(detail.entry.id, engine)
      .then(function (res) {
        dir.activeRenderJobId = res.jobId;
        dir.activeRenderEs = API.streamRender(res.jobId, function (evt) {
          if (evt.type === 'status') {
            appendConsole('[渲染] ' + evt.text + '\n', 'dir-log-status');
          } else if (evt.type === 'log') {
            appendConsole(evt.text + '\n');
          } else if (evt.type === 'done') {
            $('btnDirRenderMp4').disabled = false;
            dir.activeRenderJobId = '';
            appendConsole(
              evt.ok ? '\n✓ 最终 MP4 渲染完成！已保存到 out/ 目录。\n' : '\n✕ 渲染结束 (exitCode=' + evt.exitCode + ')\n',
              evt.ok ? 'dir-log-status' : 'dir-log-err'
            );
            WB.selectProject(detail.entry.id);
            WB.toast(evt.ok ? '成片 MP4 渲染完成！' : '渲染失败，请查看日志');
          }
        });
      })
      .catch(function (err) {
        $('btnDirRenderMp4').disabled = false;
        appendConsole('[错误] ' + err.message + '\n', 'dir-log-err');
        WB.toast('启动渲染失败：' + err.message);
      });
  }

  /* ==================== BINDINGS ==================== */
  function bindEvents() {
    if ($('dirModelSelect')) {
      $('dirModelSelect').addEventListener('change', function (e) {
        WB.setSelectedModel(e.target.value);
      });
    }
    if ($('dirEngineSelect')) {
      $('dirEngineSelect').addEventListener('change', function (e) {
        var eng = e.target.value;
        if (window.MSS_STUDIO_BRIDGE) window.MSS_STUDIO_BRIDGE.setEngine(eng);
        var detail = getDetail();
        if (detail && detail.entry) {
          API.patchProject(detail.entry.id, { engine: eng });
        }
      });
    }

    if ($('dirPermSelect')) {
      var savedPerm = localStorage.getItem('mss_agy_perm_mode') || 'full';
      $('dirPermSelect').value = savedPerm === 'accept-edits' ? 'accept-edits' : 'full';
      $('dirPermSelect').addEventListener('change', function (e) {
        localStorage.setItem('mss_agy_perm_mode', e.target.value);
      });
    }

    if ($('btnDirStoryboard')) {
      $('btnDirStoryboard').addEventListener('click', function () {
        var note = $('dirExtraInstruction') ? $('dirExtraInstruction').value.trim() : '';
        runJob('storyboard', { userInstruction: note });
      });
    }
    if ($('btnDirBuild')) {
      $('btnDirBuild').addEventListener('click', function () {
        var note = $('dirExtraInstruction') ? $('dirExtraInstruction').value.trim() : '';
        runJob('build', { userInstruction: note });
      });
    }
    if ($('btnDirStopJob')) {
      $('btnDirStopJob').addEventListener('click', function () {
        if (!dir.activeJobId) return;
        API.stopAgyJob(dir.activeJobId).then(function () {
          WB.toast('已发送中止指令');
        });
      });
    }

    if ($('btnDirStartPreview')) $('btnDirStartPreview').addEventListener('click', startPreview);
    if ($('btnDirStopPreview')) $('btnDirStopPreview').addEventListener('click', stopPreview);
    if ($('btnDirRenderMp4')) $('btnDirRenderMp4').addEventListener('click', startRender);

    if ($('btnPinAdd')) $('btnPinAdd').addEventListener('click', addPinFromForm);
    if ($('btnPinSyncTime')) {
      $('btnPinSyncTime').addEventListener('click', function () {
        if (window.MSS_TIMELINE) {
          $('pinTimeInput').value = window.MSS_TIMELINE.getCurrentTime().toFixed(2);
        }
      });
    }
    if ($('btnDirSendPins')) {
      $('btnDirSendPins').addEventListener('click', function () {
        var detail = getDetail();
        var pins = (detail && detail.storyboard && detail.storyboard.reviewPins) || [];
        var openPins = pins.filter(function (p) { return p.status !== 'resolved'; });
        var extra = $('dirExtraInstruction') ? $('dirExtraInstruction').value.trim() : '';
        if (openPins.length === 0 && !extra) {
          return WB.toast('请先至少添加 1 条待处理批注，或填写补充修改要求');
        }
        runJob('revise', {
          pinIds: openPins.map(function (p) { return p.id; }),
          userInstruction: extra,
          useResume: true
        });
      });
    }
    if ($('btnDirDistillPrefs')) {
      $('btnDirDistillPrefs').addEventListener('click', function () {
        var detail = getDetail();
        var pins = (detail && detail.storyboard && detail.storyboard.reviewPins) || [];
        if (pins.length === 0) {
          return WB.toast('当前工程还没有审片修改批注，改过稿后再提炼更准确');
        }
        runJob('distill', {});
      });
    }

    WB.subscribe(function (evt, payload) {
      if (evt === 'models') renderModels();
      if (evt === 'projectDetail') {
        renderHeaderState();
        renderPins();
        updatePreviewUI(payload && payload.preview ? payload.preview : { running: false });
      }
      if (evt === 'stage' && payload === 'director') {
        renderHeaderState();
        renderPins();
      }
    });
  }

  window.MSS_DIRECTOR = {
    init: bindEvents,
    runJob: runJob,
    renderPins: renderPins
  };
})();
