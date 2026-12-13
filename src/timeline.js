/**
 * src/timeline.js — 阶段 ②：工程管理、素材/脚本池、监视器粗合成预览、4 轨类剪映时间轴与属性检查器
 * 挂载全局变量: window.MSS_TIMELINE
 */
(function () {
  'use strict';

  var API = window.MSS_API;
  var WB = window.MSS_WORKBENCH;

  var tl = {
    currentTime: 0,
    duration: 15,
    pxPerSec: 95,
    isPlaying: false,
    selected: null, // { track: 'scene'|'broll'|'subtitle', index: number, id?: string }
    dragOp: null, // { type: 'move'|'resize-l'|'resize-r', brollIdx, startX, origStart, origEnd }
    saveTimer: null,
    activeBrollKey: '',
    rafId: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function fmtTime(sec) {
    var s = Math.max(0, Number(sec) || 0);
    var m = Math.floor(s / 60);
    var rem = (s - m * 60).toFixed(2).padStart(5, '0');
    return String(m).padStart(2, '0') + ':' + rem;
  }

  function getSb() {
    return WB.state.projectDetail && WB.state.projectDetail.storyboard ? WB.state.projectDetail.storyboard : null;
  }

  function getEntry() {
    return WB.state.projectDetail && WB.state.projectDetail.entry ? WB.state.projectDetail.entry : null;
  }

  function getScan() {
    return WB.state.projectDetail && WB.state.projectDetail.scan ? WB.state.projectDetail.scan : null;
  }

  function markSaveStatus(text) {
    var el = $('tlSaveState');
    if (el) el.textContent = text;
  }

  function scheduleSave(immediate) {
    var entry = getEntry();
    var sb = getSb();
    if (!entry || !sb || !WB.state.online) return;
    markSaveStatus('保存中...');
    clearTimeout(tl.saveTimer);
    var run = function () {
      API.saveStoryboard(entry.id, sb)
        .then(function () {
          markSaveStatus('✓ 已同步至 storyboard.json');
        })
        .catch(function (err) {
          markSaveStatus('⚠ 保存失败');
          WB.toast('保存分镜失败：' + err.message);
        });
    };
    if (immediate) run();
    else tl.saveTimer = setTimeout(run, 450);
  }

  /* ==================== PROJECT SELECTOR ==================== */
  function renderProjectDropdown() {
    var sel = $('tlProjectSelect');
    if (!sel) return;
    var projects = WB.state.projects || [];
    sel.innerHTML = '';
    if (projects.length === 0) {
      var opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '（尚未创建或挂载工程）';
      sel.appendChild(opt);
      return;
    }
    projects.forEach(function (p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name + (p.exists === false ? ' [目录缺失]' : '');
      if (p.id === WB.state.activeProjectId) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function deleteAssetFile(relPath, displayName, label) {
    var entry = getEntry();
    var sb = getSb();
    if (!entry) return;
    var extraWarn = '';
    if (sb && sb.aRollPath === relPath) {
      extraWarn = '\n注意：该文件当前是【主口播底轨】，删除后将清空监视器画面。';
    } else if (sb && Array.isArray(sb.brollTrack) && sb.brollTrack.some(function (b) { return b.assetPath === relPath; })) {
      extraWarn = '\n注意：时间轴 B-roll 轨中引用该素材的片段将一并移除。';
    } else if (/\.srt$/i.test(relPath)) {
      extraWarn = '\n注意：删除后将清空当前时间轴加载的字幕轨。';
    }
    if (!window.confirm('确定从工程目录删除' + (label || '文件') + '「' + displayName + '」吗？' + extraWarn)) {
      return;
    }
    API.deleteProjectFile(entry.id, relPath)
      .then(function (res) {
        if (res && res.detail) {
          WB.applyProjectDetail(res.detail);
        } else {
          return WB.selectProject(entry.id);
        }
        WB.toast('已删除：' + displayName);
      })
      .catch(function (err) {
        WB.toast('删除失败：' + err.message);
      });
  }

  /* ==================== ASSET BIN & SCRIPT NOTES ==================== */
  function renderAssetBin() {
    var listEl = $('tlAssetList');
    var scan = getScan();
    var entry = getEntry();
    var sb = getSb();
    if (!listEl) return;

    if (!entry || !scan) {
      listEl.innerHTML = '<div class="wb-muted" style="padding:12px;">请先选择、新建或挂载一个视频工程目录。</div>';
      return;
    }

    var srtFiles = scan.srtFiles || [];
    var assets = scan.assets || [];
    var subsCount = (sb && Array.isArray(sb.subtitles)) ? sb.subtitles.length : 0;

    listEl.innerHTML = '';

    // 1. 字幕文件区（支持切换启用与删除）
    if (srtFiles.length > 0 || subsCount > 0) {
      var srtHead = document.createElement('div');
      srtHead.className = 'tl-bin-section-title';
      srtHead.textContent = '字幕文件 (.srt)';
      listEl.appendChild(srtHead);

      if (srtFiles.length > 0) {
        srtFiles.forEach(function (sf) {
          var isActiveSrt = Boolean(sb && (sb.srtPath === sf.relPath || (!sb.srtPath && srtFiles.length === 1 && subsCount > 0)));
          var row = document.createElement('div');
          row.className = 'tl-asset-item tl-asset-item-static';
          row.innerHTML =
            '<div class="tl-asset-info">' +
              '<div class="tl-asset-name" title="' + escapeHtml(sf.name) + '">📝 ' + escapeHtml(sf.name) + (isActiveSrt ? ' <span style="color:var(--ui-accent)">[已加载]</span>' : '') + '</div>' +
              '<div class="tl-asset-meta" title="' + escapeHtml(sf.relPath) + '">' + escapeHtml(sf.relPath) + ' · ' + (isActiveSrt ? (subsCount + ' 句') : ((sf.size / 1024).toFixed(1) + ' KB')) + '</div>' +
            '</div>';

          var act = document.createElement('div');
          act.className = 'tl-asset-actions';

          if (!isActiveSrt) {
            var btnUse = document.createElement('button');
            btnUse.className = 'btn btn-subtle btn-sm';
            btnUse.textContent = '启用';
            btnUse.title = '解析并加载这份字幕到时间轴';
            btnUse.addEventListener('click', function (e) {
              e.stopPropagation();
              API.activateSrtFile(entry.id, sf.relPath)
                .then(function (res) {
                  if (res && res.detail) WB.applyProjectDetail(res.detail);
                  WB.toast('已加载字幕：' + sf.name);
                })
                .catch(function (err) { WB.toast('加载字幕失败：' + err.message); });
            });
            act.appendChild(btnUse);
          }

          var btnDelSrt = document.createElement('button');
          btnDelSrt.className = 'btn btn-subtle btn-sm btn-del-mini';
          btnDelSrt.textContent = '✕';
          btnDelSrt.title = '删除此字幕文件并清空字幕轨';
          btnDelSrt.addEventListener('click', function (e) {
            e.stopPropagation();
            deleteAssetFile(sf.relPath, sf.name, '字幕文件');
          });
          act.appendChild(btnDelSrt);

          row.appendChild(act);
          listEl.appendChild(row);
        });
      } else if (subsCount > 0) {
        var jsonRow = document.createElement('div');
        jsonRow.className = 'tl-asset-item tl-asset-item-static';
        jsonRow.innerHTML =
          '<div class="tl-asset-info">' +
            '<div class="tl-asset-name">📝 时间轴内嵌字幕（' + subsCount + ' 句）</div>' +
            '<div class="tl-asset-meta">来自 storyboard.json</div>' +
          '</div>';
        var actJson = document.createElement('div');
        actJson.className = 'tl-asset-actions';
        var btnClearSub = document.createElement('button');
        btnClearSub.className = 'btn btn-subtle btn-sm btn-del-mini';
        btnClearSub.textContent = '清空';
        btnClearSub.title = '清空当前字幕轨内容';
        btnClearSub.addEventListener('click', function (e) {
          e.stopPropagation();
          if (!window.confirm('确定清空当前时间轴中的 ' + subsCount + ' 句字幕吗？')) return;
          sb.subtitles = [];
          sb.srtPath = '';
          scheduleSave(true);
          renderAssetBin();
          renderTracks();
          updatePlayheadAndOverlays();
          WB.toast('已清空字幕轨');
        });
        actJson.appendChild(btnClearSub);
        jsonRow.appendChild(actJson);
        listEl.appendChild(jsonRow);
      }
    }

    // 2. 音视频与图片素材区
    var mediaHead = document.createElement('div');
    mediaHead.className = 'tl-bin-section-title';
    mediaHead.textContent = '音视频与图片素材 (' + assets.length + ')';
    listEl.appendChild(mediaHead);

    if (assets.length === 0) {
      var emptyDiv = document.createElement('div');
      emptyDiv.className = 'wb-muted';
      emptyDiv.style.padding = '8px 4px';
      emptyDiv.textContent = '暂无音视频/图片素材，点击上方按钮导入，或放入工程目录后点刷新。';
      listEl.appendChild(emptyDiv);
      return;
    }

    assets.forEach(function (a) {
      var isAroll = sb && sb.aRollPath === a.relPath;
      var item = document.createElement('div');
      item.className = 'tl-asset-item';
      item.draggable = a.kind === 'video' || a.kind === 'image';
      item.title = '拖到下方 B-roll 轨道或虚线占位槽中摆放';

      var icon = a.kind === 'video' ? '🎬' : a.kind === 'image' ? '🖼' : '🔊';
      var sizeMb = (a.size / (1024 * 1024)).toFixed(1) + ' MB';

      item.innerHTML =
        '<div class="tl-asset-info">' +
          '<div class="tl-asset-name" title="' + escapeHtml(a.name) + '">' + icon + ' ' + escapeHtml(a.name) + (isAroll ? ' <span style="color:var(--ui-accent)">[主口播]</span>' : '') + '</div>' +
          '<div class="tl-asset-meta" title="' + escapeHtml(a.relPath) + '">' + escapeHtml(a.relPath) + ' · ' + sizeMb + '</div>' +
        '</div>';

      var btnWrap = document.createElement('div');
      btnWrap.className = 'tl-asset-actions';

      if (a.kind === 'video' && !isAroll) {
        var btnSetA = document.createElement('button');
        btnSetA.className = 'btn btn-subtle btn-sm';
        btnSetA.textContent = '设主轨';
        btnSetA.title = '设为底轨 A-roll 主口播视频';
        btnSetA.addEventListener('click', function (e) {
          e.stopPropagation();
          sb.aRollPath = a.relPath;
          scheduleSave(true);
          loadARollVideo();
          renderAssetBin();
          renderTracks();
          WB.toast('已设置主口播底轨：' + a.name);
        });
        btnWrap.appendChild(btnSetA);
      }

      if (a.kind === 'video' || a.kind === 'image') {
        var btnAdd = document.createElement('button');
        btnAdd.className = 'btn btn-subtle btn-sm';
        btnAdd.textContent = '+B轨';
        btnAdd.title = '将此素材放到当前播放头位置的 B-roll 轨道';
        btnAdd.addEventListener('click', function (e) {
          e.stopPropagation();
          insertBrollClip(a, tl.currentTime);
        });
        btnWrap.appendChild(btnAdd);
      }

      var btnDel = document.createElement('button');
      btnDel.className = 'btn btn-subtle btn-sm btn-del-mini';
      btnDel.textContent = '✕';
      btnDel.title = '从工程目录删除此文件';
      btnDel.addEventListener('click', function (e) {
        e.stopPropagation();
        deleteAssetFile(a.relPath, a.name, isAroll ? '主口播视频' : '素材');
      });
      btnWrap.appendChild(btnDel);

      item.appendChild(btnWrap);

      item.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('application/json', JSON.stringify({
          type: 'asset',
          relPath: a.relPath,
          kind: a.kind,
          name: a.name
        }));
      });

      listEl.appendChild(item);
    });
  }

  function renderScriptNotes() {
    var ta = $('tlScriptTextarea');
    var sb = getSb();
    if (!ta) return;
    ta.value = sb && sb.scriptNotes ? sb.scriptNotes : '';
  }

  function openDocPreview(doc) {
    var entry = getEntry();
    if (!entry || !doc) return;
    var modal = $('modalDocPreview');
    var titleEl = $('docPreviewTitle');
    var metaEl = $('docPreviewMeta');
    var textEl = $('docPreviewText');
    var pdfEl = $('docPreviewPdf');
    var openRaw = $('docPreviewOpenRaw');
    if (!modal) return;

    titleEl.textContent = doc.name;
    textEl.classList.add('hidden');
    pdfEl.classList.add('hidden');
    openRaw.classList.add('hidden');
    pdfEl.src = 'about:blank';

    if (doc.kind === 'pdf') {
      var rawUrl = API.mediaUrl(entry.id, doc.relPath);
      metaEl.textContent = 'PDF 参考文档（' + doc.relPath + '）· 出分镜与施工时将把路径交给 AI 直接阅读';
      pdfEl.src = rawUrl;
      pdfEl.classList.remove('hidden');
      openRaw.href = rawUrl;
      openRaw.classList.remove('hidden');
      modal.classList.remove('hidden');
      return;
    }

    metaEl.textContent = '正在解析文档内容...';
    textEl.textContent = '';
    textEl.classList.remove('hidden');
    modal.classList.remove('hidden');

    API.readProjectDoc(entry.id, doc.relPath)
      .then(function (res) {
        var d = res && res.doc;
        if (!d) throw new Error('无正文内容');
        var kindLabel = d.kind === 'docx'
          ? 'Word (.docx) 提取正文/表格'
          : d.kind === 'xlsx'
            ? 'Excel (.xlsx) 工作表解析'
            : '纯文本 / Markdown';
        metaEl.textContent =
          kindLabel + ' · ' + d.relPath + ' · 共 ' + d.totalChars + ' 字' +
          (d.truncated ? '（预览仅显示前段）' : '') + ' · 勾选状态将自动注入 AI 分镜 Prompt';
        textEl.textContent = d.content || '（该文档暂无可显示的文字内容）';
      })
      .catch(function (err) {
        metaEl.textContent = '解析失败';
        textEl.textContent = '无法读取该文档：' + err.message;
      });
  }

  function renderScriptDocs() {
    var listEl = $('tlScriptFileList');
    var tabBtn = $('tlScriptTabBtn');
    var scan = getScan();
    var entry = getEntry();
    var sb = getSb();
    var docs = (scan && scan.scriptFiles) ? scan.scriptFiles : [];
    var disabledSet = new Set((sb && Array.isArray(sb.disabledScriptFiles)) ? sb.disabledScriptFiles : []);
    var enabledCount = docs.filter(function (d) { return !disabledSet.has(d.relPath); }).length;

    if (tabBtn) {
      tabBtn.textContent = docs.length > 0 ? ('脚本 / 文档 (' + enabledCount + '/' + docs.length + ')') : '脚本 / 分镜笔记';
    }
    if (!listEl) return;

    if (!entry || !scan) {
      listEl.innerHTML = '<div class="wb-muted" style="padding:4px 2px;">请先选择或新建工程后再拖入策划/分镜文档。</div>';
      return;
    }

    if (docs.length === 0) {
      listEl.innerHTML = '<div class="wb-muted" style="padding:2px;">暂无参考文档，可把 Word(.docx) / PDF / Markdown 拖到上方区域。</div>';
      return;
    }

    listEl.innerHTML = '';
    var head = document.createElement('div');
    head.className = 'tl-bin-section-title';
    head.textContent = '已导入参考文档（勾选即喂给 AI：' + enabledCount + '/' + docs.length + '）';
    listEl.appendChild(head);

    docs.forEach(function (doc) {
      var enabled = !disabledSet.has(doc.relPath);
      var row = document.createElement('div');
      row.className = 'tl-asset-item tl-asset-item-static tl-script-doc-item' + (enabled ? '' : ' is-disabled');

      var icon = doc.kind === 'docx' ? '📘' : doc.kind === 'pdf' ? '📕' : (doc.kind === 'xlsx' || doc.ext === '.csv' ? '📊' : '📝');
      var sizeKb = doc.size >= 1024 * 1024
        ? (doc.size / (1024 * 1024)).toFixed(1) + ' MB'
        : Math.max(0.1, doc.size / 1024).toFixed(1) + ' KB';

      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = enabled;
      chk.title = enabled ? '已启用：AI 出分镜和施工时将参考此文档' : '已停用：暂不喂给 AI';
      chk.style.cursor = 'pointer';
      chk.addEventListener('change', function () {
        if (!sb) return;
        sb.disabledScriptFiles = Array.isArray(sb.disabledScriptFiles) ? sb.disabledScriptFiles : [];
        if (chk.checked) {
          sb.disabledScriptFiles = sb.disabledScriptFiles.filter(function (p) { return p !== doc.relPath; });
        } else if (sb.disabledScriptFiles.indexOf(doc.relPath) === -1) {
          sb.disabledScriptFiles.push(doc.relPath);
        }
        scheduleSave(true);
        renderScriptDocs();
      });
      row.appendChild(chk);

      var info = document.createElement('div');
      info.className = 'tl-asset-info';
      info.innerHTML =
        '<div class="tl-asset-name" title="' + escapeHtml(doc.name) + '">' + icon + ' ' + escapeHtml(doc.name) + '</div>' +
        '<div class="tl-asset-meta" title="' + escapeHtml(doc.relPath) + '">' + escapeHtml(doc.relPath) + ' · ' + sizeKb + '</div>';
      row.appendChild(info);

      var act = document.createElement('div');
      act.className = 'tl-asset-actions';

      var btnPrev = document.createElement('button');
      btnPrev.type = 'button';
      btnPrev.className = 'btn btn-subtle btn-sm';
      btnPrev.textContent = '预览';
      btnPrev.title = '查看解析出的正文或 PDF';
      btnPrev.addEventListener('click', function (e) {
        e.stopPropagation();
        openDocPreview(doc);
      });
      act.appendChild(btnPrev);

      var btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-subtle btn-sm btn-del-mini';
      btnDel.textContent = '✕';
      btnDel.title = '从工程目录删除此文档';
      btnDel.addEventListener('click', function (e) {
        e.stopPropagation();
        deleteAssetFile(doc.relPath, doc.name, '参考文档');
      });
      act.appendChild(btnDel);

      row.appendChild(act);
      listEl.appendChild(row);
    });
  }

  function uploadScriptFiles(fileList) {
    var entry = getEntry();
    if (!entry) return WB.toast('请先新建或选择一个视频工程');
    var allowedRe = /\.(docx|xlsx|pdf|md|txt|csv)$/i;
    var files = Array.from(fileList || []).filter(function (f) { return allowedRe.test(f.name); });
    if (files.length === 0) {
      return WB.toast('支持拖入 .docx / .xlsx / .pdf / .md / .txt / .csv 文档');
    }
    WB.toast('正在导入 ' + files.length + ' 份参考文档...');
    Promise.all(files.map(function (f) { return API.uploadFile(entry.id, f, 'script'); }))
      .then(function () { return WB.selectProject(entry.id); })
      .then(function () { WB.toast('已存入工程目录：' + files.map(function (f) { return f.name; }).join('、')); })
      .catch(function (err) { WB.toast('导入文档失败：' + err.message); });
  }

  /* ==================== MONITOR & COMPOSITE PREVIEW ==================== */
  function loadARollVideo() {
    var vid = $('tlVideoARoll');
    var empty = $('tlMonitorEmpty');
    var entry = getEntry();
    var sb = getSb();
    if (!vid || !empty) return;

    if (!entry || !sb || !sb.aRollPath) {
      vid.removeAttribute('src');
      vid.removeAttribute('data-src');
      vid.load();
      vid.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    var src = API.mediaUrl(entry.id, sb.aRollPath);
    if (vid.getAttribute('data-src') !== src) {
      vid.setAttribute('data-src', src);
      vid.src = src;
      vid.classList.remove('hidden');
      empty.classList.add('hidden');
    }
  }

  function seekTo(sec) {
    var clamped = Math.max(0, Math.min(tl.duration || 15, Number(sec) || 0));
    tl.currentTime = clamped;
    var vid = $('tlVideoARoll');
    if (vid && vid.src && !isNaN(vid.duration)) {
      try {
        vid.currentTime = Math.min(clamped, vid.duration);
      } catch (e) {}
    }
    updatePlayheadAndOverlays();
  }

  function togglePlay() {
    var vid = $('tlVideoARoll');
    if (!vid || !vid.src) {
      WB.toast('当前工程尚未绑定主口播 A-roll 视频');
      return;
    }
    if (vid.paused) {
      vid.play().catch(function () {});
    } else {
      vid.pause();
    }
  }

  function updatePlayheadAndOverlays() {
    var sb = getSb();
    var entry = getEntry();
    var t = tl.currentTime;

    var tc = $('tlTimecode');
    if (tc) tc.textContent = fmtTime(t) + ' / ' + fmtTime(tl.duration);

    var ph = $('tlPlayhead');
    if (ph) ph.style.left = (t * tl.pxPerSec) + 'px';

    // 当前字幕
    var subEl = $('tlSubtitleCaption');
    if (subEl && sb) {
      var curSub = (sb.subtitles || []).find(function (s) {
        return t >= s.startSec && t <= s.endSec;
      });
      if (curSub) {
        subEl.innerHTML = '<span>' + escapeHtml(curSub.text) + '</span>';
        subEl.classList.remove('hidden');
      } else {
        subEl.classList.add('hidden');
      }
    }

    // 当前动效镜头 HUD
    var hudEl = $('tlHudBadge');
    if (hudEl && sb) {
      var curScene = (sb.scenes || []).find(function (sc) {
        return t >= Number(sc.start_sec) && t <= Number(sc.end_sec);
      });
      if (curScene) {
        var chTitle = curScene.chapter && curScene.chapter.title ? ' · ' + curScene.chapter.title : '';
        hudEl.textContent = (curScene.stage_mode || 'SHOT') + chTitle;
        hudEl.classList.remove('hidden');
      } else {
        hudEl.classList.add('hidden');
      }
    }

    // 当前生效 B-roll 粗合成叠加
    var ov = $('tlBrollOverlay');
    if (ov && sb && entry) {
      var activeBr = (sb.brollTrack || []).find(function (b) {
        return t >= Number(b.startSec) && t <= Number(b.endSec);
      });
      if (!activeBr) {
        ov.classList.add('hidden');
        tl.activeBrollKey = '';
        var oldVid = ov.querySelector('video');
        if (oldVid) oldVid.pause();
      } else {
        ov.classList.remove('hidden');
        var modeCls = 'mode-' + (activeBr.displayMode || 'card');
        ov.className = 'tl-broll-overlay ' + modeCls + (activeBr.isPlaceholder ? ' is-placeholder' : '');
        var key = activeBr.id + '|' + activeBr.assetPath + '|' + activeBr.isPlaceholder + '|' + activeBr.displayMode;
        if (tl.activeBrollKey !== key) {
          tl.activeBrollKey = key;
          if (activeBr.isPlaceholder || !activeBr.assetPath) {
            ov.innerHTML =
              '<div style="font-size:13px;">📌 B-roll 占位槽</div>' +
              '<div style="font-size:11px;margin-top:4px;opacity:0.9;">' +
              escapeHtml(activeBr.placeholderDesc || activeBr.label || '请拖入真实录屏或图片') +
              '</div>';
          } else if (activeBr.assetKind === 'video') {
            ov.innerHTML = '<video muted playsinline src="' + API.mediaUrl(entry.id, activeBr.assetPath) + '"></video>';
          } else {
            ov.innerHTML = '<img src="' + API.mediaUrl(entry.id, activeBr.assetPath) + '" alt="broll" />';
          }
        }
        // 同步 B-roll 视频播放进度
        var brVid = ov.querySelector('video');
        if (brVid && !isNaN(brVid.duration)) {
          var targetBrTime = Math.max(0, (activeBr.sourceStartSec || 0) + (t - Number(activeBr.startSec)));
          if (Math.abs(brVid.currentTime - targetBrTime) > 0.25) {
            try { brVid.currentTime = Math.min(targetBrTime, brVid.duration); } catch (e) {}
          }
          if (tl.isPlaying && brVid.paused) brVid.play().catch(function () {});
          if (!tl.isPlaying && !brVid.paused) brVid.pause();
        }
      }
    }
  }

  function startRafLoop() {
    cancelAnimationFrame(tl.rafId);
    var tick = function () {
      var vid = $('tlVideoARoll');
      if (vid && !vid.paused && !vid.ended) {
        tl.currentTime = vid.currentTime;
        updatePlayheadAndOverlays();
        tl.rafId = requestAnimationFrame(tick);
      } else {
        tl.isPlaying = false;
        var btn = $('btnTlPlay');
        if (btn) btn.textContent = '▶ 播放';
      }
    };
    tl.rafId = requestAnimationFrame(tick);
  }

  /* ==================== 4-TRACK TIMELINE RENDERING ==================== */
  function insertBrollClip(asset, atSec) {
    var sb = getSb();
    if (!sb) return;
    if (!Array.isArray(sb.brollTrack)) sb.brollTrack = [];
    var start = Number(Math.max(0, Math.min(tl.duration - 0.5, atSec || 0)).toFixed(2));
    var end = Number(Math.min(tl.duration, start + 2.5).toFixed(2));
    var clip = {
      id: 'br-' + Date.now().toString(36),
      label: asset ? asset.name : '待补充 B-roll 占位槽',
      assetPath: asset ? asset.relPath : '',
      assetKind: asset ? asset.kind : 'video',
      startSec: start,
      endSec: Math.max(end, start + 0.5),
      sourceStartSec: 0,
      displayMode: asset && asset.kind === 'video' ? 'browser-frame' : 'card',
      isPlaceholder: !asset,
      placeholderDesc: asset ? '' : '请从左侧素材池拖入真实录屏或截图绑定到此处',
      lockedByUser: Boolean(asset),
      notes: ''
    };
    sb.brollTrack.push(clip);
    tl.selected = { track: 'broll', index: sb.brollTrack.length - 1, id: clip.id };
    scheduleSave(true);
    renderTracks();
    renderInspector();
    updatePlayheadAndOverlays();
    WB.toast(asset ? '已添加 B-roll：' + asset.name : '已在 ' + start + 's 插入 B-roll 占位槽');
  }

  function bindAssetToPlaceholder(brollIdx, asset) {
    var sb = getSb();
    if (!sb || !sb.brollTrack || !sb.brollTrack[brollIdx]) return;
    var clip = sb.brollTrack[brollIdx];
    clip.assetPath = asset.relPath;
    clip.assetKind = asset.kind;
    clip.label = asset.name;
    clip.isPlaceholder = false;
    clip.lockedByUser = true;
    tl.selected = { track: 'broll', index: brollIdx, id: clip.id };
    scheduleSave(true);
    renderTracks();
    renderInspector();
    updatePlayheadAndOverlays();
    WB.toast('已将素材「' + asset.name + '」绑定到占位槽（精确起止时间已保留）');
  }

  function renderTracks() {
    var sb = getSb();
    var canvas = $('tlCanvas');
    var ruler = $('tlRuler');
    var laneMotion = $('tlLaneMotion');
    var laneBroll = $('tlLaneBroll');
    var laneSubs = $('tlLaneSubs');
    var laneAroll = $('tlLaneAroll');
    if (!canvas || !ruler || !laneMotion || !laneBroll || !laneSubs || !laneAroll) return;

    var maxSub = sb ? (sb.subtitles || []).reduce(function (m, s) { return Math.max(m, Number(s.endSec) || 0); }, 0) : 0;
    var maxSc = sb ? (sb.scenes || []).reduce(function (m, s) { return Math.max(m, Number(s.end_sec) || 0); }, 0) : 0;
    var maxBr = sb ? (sb.brollTrack || []).reduce(function (m, b) { return Math.max(m, Number(b.endSec) || 0); }, 0) : 0;
    tl.duration = Math.max(Number(sb && sb.durationSec) || 15, maxSub, maxSc, maxBr, 5);

    var totalPx = Math.max(1060, Math.ceil((tl.duration + 1.5) * tl.pxPerSec));
    canvas.style.width = totalPx + 'px';

    // 1. 标尺刻度
    ruler.innerHTML = '';
    var step = tl.pxPerSec >= 110 ? 0.5 : tl.pxPerSec >= 65 ? 1 : 2;
    for (var s = 0; s <= tl.duration + 1; s = Number((s + step).toFixed(2))) {
      var tick = document.createElement('div');
      tick.className = 'tl-tick';
      tick.style.left = (s * tl.pxPerSec) + 'px';
      tick.textContent = s.toFixed(step < 1 ? 1 : 0) + 's';
      ruler.appendChild(tick);
    }

    // 2. 轨道 1：动效分镜轨 (Motion Shots)
    laneMotion.innerHTML = '';
    if (sb && Array.isArray(sb.scenes)) {
      sb.scenes.forEach(function (sc, idx) {
        var st = Number(sc.start_sec) || 0;
        var en = Number(sc.end_sec) || (st + 1.5);
        var div = document.createElement('div');
        var mCls = /MODE_A/i.test(sc.stage_mode) ? 'mode-a' : /MODE_C/i.test(sc.stage_mode) ? 'mode-c' : 'mode-b';
        var isSel = tl.selected && tl.selected.track === 'scene' && tl.selected.index === idx;
        div.className = 'tl-clip tl-clip-motion ' + mCls + (isSel ? ' selected' : '');
        div.style.left = (st * tl.pxPerSec) + 'px';
        div.style.width = Math.max(26, (en - st) * tl.pxPerSec - 2) + 'px';
        var title = (sc.chapter && sc.chapter.title) || sc.scene_id || ('Shot ' + (idx + 1));
        var modeShort = /MODE_A/i.test(sc.stage_mode) ? 'Mode A' : /MODE_C/i.test(sc.stage_mode) ? 'Mode C' : 'Mode B';
        div.innerHTML =
          '<div class="tl-clip-title">' + escapeHtml(title) + '</div>' +
          '<div class="tl-clip-sub">' + modeShort + ' · ' + st.toFixed(2) + '-' + en.toFixed(2) + 's</div>';
        div.addEventListener('click', function () {
          tl.selected = { track: 'scene', index: idx, id: sc.scene_id };
          seekTo(st);
          renderTracks();
          renderInspector();
        });
        laneMotion.appendChild(div);
      });
    }

    // 3. 轨道 2：B-roll 素材轨（支持拖拽移动、左右拉伸、拖入素材绑定占位槽）
    laneBroll.innerHTML = '';
    if (sb && Array.isArray(sb.brollTrack)) {
      sb.brollTrack.forEach(function (br, idx) {
        var st = Number(br.startSec) || 0;
        var en = Number(br.endSec) || (st + 2);
        var div = document.createElement('div');
        var isSel = tl.selected && tl.selected.track === 'broll' && tl.selected.index === idx;
        div.className = 'tl-clip tl-clip-broll' + (br.isPlaceholder ? ' is-placeholder' : '') + (isSel ? ' selected' : '');
        div.style.left = (st * tl.pxPerSec) + 'px';
        div.style.width = Math.max(32, (en - st) * tl.pxPerSec - 2) + 'px';

        var prefix = br.isPlaceholder ? '📌 待填: ' : (br.lockedByUser ? '🔒 ' : '');
        div.innerHTML =
          '<div class="tl-handle tl-handle-l" title="拖动调整入点"></div>' +
          '<div class="tl-clip-title">' + prefix + escapeHtml(br.label || br.assetPath || 'B-roll') + '</div>' +
          '<div class="tl-clip-sub">' + escapeHtml(br.displayMode || 'card') + ' · ' + st.toFixed(2) + '-' + en.toFixed(2) + 's</div>' +
          '<div class="tl-handle tl-handle-r" title="拖动调整出点"></div>';

        div.addEventListener('mousedown', function (e) {
          if (e.button !== 0) return;
          e.stopPropagation();
          tl.selected = { track: 'broll', index: idx, id: br.id };
          renderInspector();
          var target = e.target;
          var opType = target.classList.contains('tl-handle-l')
            ? 'resize-l'
            : target.classList.contains('tl-handle-r')
              ? 'resize-r'
              : 'move';
          tl.dragOp = {
            type: opType,
            brollIdx: idx,
            startX: e.clientX,
            origStart: st,
            origEnd: en,
            moved: false
          };
          renderTracks();
        });

        // 支持直接往虚线占位槽上拖入左侧真实素材！
        div.addEventListener('dragover', function (e) {
          e.preventDefault();
          e.stopPropagation();
        });
        div.addEventListener('drop', function (e) {
          e.preventDefault();
          e.stopPropagation();
          try {
            var payload = JSON.parse(e.dataTransfer.getData('application/json') || '{}');
            if (payload.type === 'asset') {
              bindAssetToPlaceholder(idx, payload);
            }
          } catch (err) {}
        });

        laneBroll.appendChild(div);
      });
    }

    // 4. 轨道 3：SRT 字幕轨
    laneSubs.innerHTML = '';
    if (sb && Array.isArray(sb.subtitles)) {
      sb.subtitles.forEach(function (sub, idx) {
        var st = Number(sub.startSec) || 0;
        var en = Number(sub.endSec) || (st + 1);
        var div = document.createElement('div');
        var isSel = tl.selected && tl.selected.track === 'subtitle' && tl.selected.index === idx;
        div.className = 'tl-clip tl-clip-sub-item' + (isSel ? ' selected' : '');
        div.style.left = (st * tl.pxPerSec) + 'px';
        div.style.width = Math.max(24, (en - st) * tl.pxPerSec - 2) + 'px';
        div.innerHTML =
          '<div class="tl-clip-title">' + escapeHtml(sub.text) + '</div>' +
          '<div class="tl-clip-sub">#' + sub.id + ' · ' + st.toFixed(2) + 's</div>';
        div.addEventListener('click', function () {
          tl.selected = { track: 'subtitle', index: idx, id: sub.id };
          seekTo(st);
          renderTracks();
          renderInspector();
        });
        laneSubs.appendChild(div);
      });
    }

    // 5. 轨道 4：A-roll 口播底轨
    laneAroll.innerHTML = '';
    if (sb && sb.aRollPath) {
      var aDiv = document.createElement('div');
      aDiv.className = 'tl-clip tl-clip-aroll';
      aDiv.style.left = '0px';
      aDiv.style.width = Math.max(80, tl.duration * tl.pxPerSec) + 'px';
      aDiv.innerHTML =
        '<div class="tl-clip-title">🎙 A-roll 主口播底轨 · ' + escapeHtml(sb.aRollPath) + '</div>' +
        '<div class="tl-clip-sub">全程贯穿（音画零断层） · ' + tl.duration.toFixed(2) + 's</div>';
      aDiv.addEventListener('click', function (e) {
        var rect = laneAroll.getBoundingClientRect();
        seekTo((e.clientX - rect.left) / tl.pxPerSec);
      });
      laneAroll.appendChild(aDiv);
    }

    updatePlayheadAndOverlays();
  }

  /* ==================== INSPECTOR PANEL ==================== */
  function renderInspector() {
    var box = $('tlInspectorBody');
    var sb = getSb();
    var scan = getScan();
    if (!box) return;

    if (!sb || !tl.selected) {
      box.innerHTML =
        '<div class="wb-muted" style="line-height:1.7;">' +
        '点击时间轴上的任意 <strong>分镜块 / B-roll 片段 / 字幕块</strong>，在这里精确调整参数。<br/><br/>' +
        '• 改动会<strong>实时写入 specs/storyboard.json</strong>（零等待热更新）<br/>' +
        '• 可从左侧直接拖素材到 <strong>B-roll 轨</strong> 或 <strong>虚线占位槽</strong></div>';
      return;
    }

    if (tl.selected.track === 'broll') {
      var br = sb.brollTrack && sb.brollTrack[tl.selected.index];
      if (!br) return;
      var mediaOptions = '<option value="">（留空 · 作为 B-roll 占位槽）</option>' +
        ((scan && scan.assets) || [])
          .filter(function (a) { return a.kind === 'video' || a.kind === 'image'; })
          .map(function (a) {
            var sel = a.relPath === br.assetPath ? ' selected' : '';
            return '<option value="' + escapeHtml(a.relPath) + '" data-kind="' + a.kind + '"' + sel + '>' + escapeHtml(a.name) + ' (' + a.kind + ')</option>';
          })
          .join('');

      box.innerHTML =
        '<div class="wb-panel-title">🎞 B-roll 片段属性</div>' +
        '<div class="wb-field"><label>显示名称</label><input class="wb-input" id="insBrLabel" value="' + escapeHtml(br.label || '') + '" /></div>' +
        '<div class="wb-field"><label>绑定素材文件（留空则为占位槽）</label><select class="wb-select" id="insBrAsset">' + mediaOptions + '</select></div>' +
        '<div class="wb-row-2">' +
          '<div class="wb-field"><label>开始时间 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insBrStart" value="' + Number(br.startSec || 0).toFixed(2) + '" /></div>' +
          '<div class="wb-field"><label>结束时间 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insBrEnd" value="' + Number(br.endSec || 2).toFixed(2) + '" /></div>' +
        '</div>' +
        '<div class="wb-row-2">' +
          '<div class="wb-field"><label>展示形态</label><select class="wb-select" id="insBrMode">' +
            '<option value="fullscreen"' + (br.displayMode === 'fullscreen' ? ' selected' : '') + '>全屏覆盖</option>' +
            '<option value="split"' + (br.displayMode === 'split' ? ' selected' : '') + '>分屏并排</option>' +
            '<option value="browser-frame"' + (br.displayMode === 'browser-frame' ? ' selected' : '') + '>浏览器画框</option>' +
            '<option value="card"' + (br.displayMode === 'card' ? ' selected' : '') + '>悬浮信息卡</option>' +
          '</select></div>' +
          '<div class="wb-field"><label>视频源入点裁剪 (秒)</label><input class="wb-input wb-mono" type="number" step="0.1" min="0" id="insBrTrim" value="' + Number(br.sourceStartSec || 0).toFixed(2) + '" /></div>' +
        '</div>' +
        '<div class="wb-field"><label>占位/编排说明</label><textarea class="wb-textarea" rows="2" id="insBrDesc">' + escapeHtml(br.placeholderDesc || br.notes || '') + '</textarea></div>' +
        '<label style="display:flex;align-items:center;gap:6px;font-size:12px;"><input type="checkbox" id="insBrLock"' + (br.lockedByUser ? ' checked' : '') + ' /> 锁定起止点（AI 生成分镜时不挪动此条）</label>' +
        '<div style="display:flex;gap:8px;margin-top:4px;">' +
          '<button class="btn btn-subtle btn-sm" id="insBrJump">定位播放头</button>' +
          '<button class="btn btn-subtle btn-sm" id="insBrDelete" style="color:var(--ui-warn);">删除此 B-roll</button>' +
        '</div>';

      var syncBr = function () {
        br.label = $('insBrLabel').value.trim();
        var selEl = $('insBrAsset');
        br.assetPath = selEl.value;
        var opt = selEl.options[selEl.selectedIndex];
        if (br.assetPath) {
          br.isPlaceholder = false;
          br.assetKind = (opt && opt.getAttribute('data-kind')) || 'video';
        } else {
          br.isPlaceholder = true;
        }
        br.startSec = Math.max(0, Number($('insBrStart').value) || 0);
        br.endSec = Math.max(br.startSec + 0.2, Number($('insBrEnd').value) || (br.startSec + 1));
        br.displayMode = $('insBrMode').value;
        br.sourceStartSec = Math.max(0, Number($('insBrTrim').value) || 0);
        br.placeholderDesc = $('insBrDesc').value.trim();
        br.lockedByUser = $('insBrLock').checked;
        scheduleSave(false);
        renderTracks();
        updatePlayheadAndOverlays();
      };

      ['insBrLabel', 'insBrAsset', 'insBrStart', 'insBrEnd', 'insBrMode', 'insBrTrim', 'insBrDesc', 'insBrLock'].forEach(function (id) {
        $(id).addEventListener('change', syncBr);
      });
      $('insBrJump').addEventListener('click', function () { seekTo(br.startSec); });
      $('insBrDelete').addEventListener('click', function () {
        sb.brollTrack.splice(tl.selected.index, 1);
        tl.selected = null;
        scheduleSave(true);
        renderTracks();
        renderInspector();
        updatePlayheadAndOverlays();
      });
      return;
    }

    if (tl.selected.track === 'scene') {
      var sc = sb.scenes && sb.scenes[tl.selected.index];
      if (!sc) return;
      var chTitle = (sc.chapter && sc.chapter.title) || '';
      box.innerHTML =
        '<div class="wb-panel-title">🎬 动效分镜属性 (' + escapeHtml(sc.scene_id || '') + ')</div>' +
        '<div class="wb-field"><label>分镜标题</label><input class="wb-input" id="insScTitle" value="' + escapeHtml(chTitle) + '" /></div>' +
        '<div class="wb-field"><label>舞台模式</label><select class="wb-select" id="insScMode">' +
          '<option value="MODE_A_TALKING_HEAD"' + (sc.stage_mode === 'MODE_A_TALKING_HEAD' ? ' selected' : '') + '>Mode A · 全屏口播 + HUD 轻贴片</option>' +
          '<option value="MODE_B_CANVAS"' + (sc.stage_mode === 'MODE_B_CANVAS' ? ' selected' : '') + '>Mode B · 信息画布 + PiP</option>' +
          '<option value="MODE_C_DEMO"' + (sc.stage_mode === 'MODE_C_DEMO' ? ' selected' : '') + '>Mode C · B-roll / 实测演示 + PiP</option>' +
        '</select></div>' +
        '<div class="wb-row-2">' +
          '<div class="wb-field"><label>开始 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insScStart" value="' + Number(sc.start_sec || 0).toFixed(2) + '" /></div>' +
          '<div class="wb-field"><label>结束 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insScEnd" value="' + Number(sc.end_sec || 2).toFixed(2) + '" /></div>' +
        '</div>' +
        '<div class="wb-field"><label>画面与动效简述</label><textarea class="wb-textarea" rows="3" id="insScSummary">' + escapeHtml(sc.summary || '') + '</textarea></div>' +
        '<div class="wb-muted">内含事件数：' + (Array.isArray(sc.events) ? sc.events.length : 0) + ' 个动效关键点</div>' +
        '<div style="display:flex;gap:8px;">' +
          '<button class="btn btn-subtle btn-sm" id="insScDelete" style="color:var(--ui-warn);">删除此分镜</button>' +
        '</div>';

      var syncSc = function () {
        if (!sc.chapter) sc.chapter = { current: tl.selected.index + 1, total: sb.scenes.length, title: '' };
        sc.chapter.title = $('insScTitle').value.trim();
        sc.stage_mode = $('insScMode').value;
        sc.start_sec = Math.max(0, Number($('insScStart').value) || 0);
        sc.end_sec = Math.max(sc.start_sec + 0.2, Number($('insScEnd').value) || (sc.start_sec + 1));
        sc.summary = $('insScSummary').value.trim();
        scheduleSave(false);
        renderTracks();
      };
      ['insScTitle', 'insScMode', 'insScStart', 'insScEnd', 'insScSummary'].forEach(function (id) {
        $(id).addEventListener('change', syncSc);
      });
      $('insScDelete').addEventListener('click', function () {
        sb.scenes.splice(tl.selected.index, 1);
        tl.selected = null;
        scheduleSave(true);
        renderTracks();
        renderInspector();
      });
      return;
    }

    if (tl.selected.track === 'subtitle') {
      var sub = sb.subtitles && sb.subtitles[tl.selected.index];
      if (!sub) return;
      box.innerHTML =
        '<div class="wb-panel-title">💬 字幕块 #' + sub.id + '</div>' +
        '<div class="wb-field"><label>字幕文案</label><textarea class="wb-textarea" rows="2" id="insSubText">' + escapeHtml(sub.text || '') + '</textarea></div>' +
        '<div class="wb-row-2">' +
          '<div class="wb-field"><label>开始 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insSubStart" value="' + Number(sub.startSec || 0).toFixed(2) + '" /></div>' +
          '<div class="wb-field"><label>结束 (秒)</label><input class="wb-input wb-mono" type="number" step="0.05" id="insSubEnd" value="' + Number(sub.endSec || 1).toFixed(2) + '" /></div>' +
        '</div>' +
        '<div class="wb-field"><label>高亮关键词（逗号分隔）</label><input class="wb-input" id="insSubHi" value="' + escapeHtml((sub.highlights || []).join(', ')) + '" placeholder="例如：AI, 个人网站" /></div>';

      var syncSub = function () {
        sub.text = $('insSubText').value.trim();
        sub.startSec = Math.max(0, Number($('insSubStart').value) || 0);
        sub.endSec = Math.max(sub.startSec + 0.1, Number($('insSubEnd').value) || (sub.startSec + 1));
        sub.highlights = $('insSubHi').value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
        scheduleSave(false);
        renderTracks();
        updatePlayheadAndOverlays();
      };
      ['insSubText', 'insSubStart', 'insSubEnd', 'insSubHi'].forEach(function (id) {
        $(id).addEventListener('change', syncSub);
      });
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==================== GLOBAL DRAG & EVENTS ==================== */
  function bindEvents() {
    // 工程切换
    var sel = $('tlProjectSelect');
    if (sel) {
      sel.addEventListener('change', function () {
        if (sel.value) WB.selectProject(sel.value);
      });
    }

    // 新建工程弹窗（支持自选本机文件夹位置 + 实时路径预览）
    var updateNewProjPreview = function () {
      var prevEl = $('newProjFullPathPreview');
      if (!prevEl) return;
      var parent = ($('newProjParentInput') ? $('newProjParentInput').value : '').trim();
      var rawName = ($('newProjNameInput') ? $('newProjNameInput').value : '').trim();
      var folder = rawName ? rawName.replace(/[<>:"/\\|?*]+/g, '-').trim() : '<工程文件夹名>';
      if (!parent) {
        prevEl.textContent = '⚠ 请点击右侧「📁 选择位置…」选择工程存放目录';
      } else {
        var sep = parent.endsWith('\\') || parent.endsWith('/') ? '' : '\\';
        prevEl.textContent = '将创建工程目录：' + parent + sep + folder;
      }
    };

    var btnNew = $('btnTlNewProject');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        $('modalNewProject').classList.remove('hidden');
        $('newProjNameInput').value = '';
        if ($('newProjParentInput') && !$('newProjParentInput').value.trim()) {
          $('newProjParentInput').value = WB.state.lastProjectParentDir || '';
        }
        updateNewProjPreview();
        $('newProjNameInput').focus();
      });
    }
    if ($('newProjNameInput')) $('newProjNameInput').addEventListener('input', updateNewProjPreview);
    if ($('newProjParentInput')) $('newProjParentInput').addEventListener('input', updateNewProjPreview);

    var btnPickNew = $('btnPickNewProjDir');
    if (btnPickNew) {
      btnPickNew.addEventListener('click', function () {
        btnPickNew.disabled = true;
        var origText = btnPickNew.textContent;
        btnPickNew.textContent = '打开中...';
        var curInit = ($('newProjParentInput') && $('newProjParentInput').value.trim()) || WB.state.lastProjectParentDir || '';
        API.pickFolder({ initialPath: curInit, title: '选择新视频工程要存放的文件夹' })
          .then(function (res) {
            if (res && !res.cancelled && res.path) {
              $('newProjParentInput').value = res.path;
              WB.state.lastProjectParentDir = res.path;
              updateNewProjPreview();
            }
          })
          .catch(function (err) { WB.toast('打开文件夹选择器失败：' + err.message); })
          .finally(function () {
            btnPickNew.disabled = false;
            btnPickNew.textContent = origText;
          });
      });
    }

    var btnConfirmNew = $('btnConfirmNewProject');
    if (btnConfirmNew) {
      btnConfirmNew.addEventListener('click', function () {
        var name = $('newProjNameInput').value.trim();
        var parentDir = $('newProjParentInput') ? $('newProjParentInput').value.trim() : '';
        if (!name) return WB.toast('请输入本期视频名称');
        if (!parentDir) return WB.toast('请先选择工程存放位置（点击「📁 选择位置…」）');
        var pack = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getActivePack() : null;
        var eng = window.MSS_STUDIO_BRIDGE ? window.MSS_STUDIO_BRIDGE.getEngine() : 'remotion';
        API.createProject({ name: name, parentDir: parentDir, engine: eng, stylePack: pack })
          .then(function (detail) {
            $('modalNewProject').classList.add('hidden');
            WB.state.activeProjectId = detail.entry.id;
            WB.state.lastProjectParentDir = parentDir;
            localStorage.setItem('mss_active_project_id', detail.entry.id);
            return WB.refreshProjects(false).then(function () {
              return WB.selectProject(detail.entry.id);
            });
          })
          .then(function () { WB.toast('已创建新视频工程：' + name); })
          .catch(function (err) { WB.toast('创建失败：' + err.message); });
      });
    }

    // 挂载已有目录弹窗（同样支持系统文件夹选择器）
    var btnMount = $('btnTlMountProject');
    if (btnMount) {
      btnMount.addEventListener('click', function () {
        $('modalMountProject').classList.remove('hidden');
        $('mountProjDirInput').focus();
      });
    }
    var btnPickMount = $('btnPickMountProjDir');
    if (btnPickMount) {
      btnPickMount.addEventListener('click', function () {
        btnPickMount.disabled = true;
        var origText = btnPickMount.textContent;
        btnPickMount.textContent = '打开中...';
        var curInit = ($('mountProjDirInput') && $('mountProjDirInput').value.trim()) || WB.state.lastProjectParentDir || '';
        API.pickFolder({ initialPath: curInit, title: '选择要挂载的本地视频工程文件夹' })
          .then(function (res) {
            if (res && !res.cancelled && res.path) {
              $('mountProjDirInput').value = res.path;
            }
          })
          .catch(function (err) { WB.toast('打开文件夹选择器失败：' + err.message); })
          .finally(function () {
            btnPickMount.disabled = false;
            btnPickMount.textContent = origText;
          });
      });
    }
    var btnConfirmMount = $('btnConfirmMountProject');
    if (btnConfirmMount) {
      btnConfirmMount.addEventListener('click', function () {
        var dirPath = $('mountProjDirInput').value.trim();
        var name = $('mountProjNameInput').value.trim();
        if (!dirPath) return WB.toast('请输入本地视频工程文件夹路径');
        API.mountProject({ dirPath: dirPath, name: name })
          .then(function (detail) {
            $('modalMountProject').classList.add('hidden');
            WB.state.activeProjectId = detail.entry.id;
            localStorage.setItem('mss_active_project_id', detail.entry.id);
            return WB.refreshProjects(false).then(function () {
              return WB.selectProject(detail.entry.id);
            });
          })
          .then(function () { WB.toast('已成功挂载本地目录'); })
          .catch(function (err) { WB.toast('挂载失败：' + err.message); });
      });
    }

    // 刷新扫描
    var btnRefresh = $('btnTlRefreshProject');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', function () {
        if (!WB.state.activeProjectId) return;
        WB.selectProject(WB.state.activeProjectId).then(function () {
          WB.toast('已重新扫描工程目录与分镜文件');
        });
      });
    }

    // 左侧 Bin Tab 切换
    document.querySelectorAll('#tlBinTabs [data-bin]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-bin');
        document.querySelectorAll('#tlBinTabs [data-bin]').forEach(function (b) {
          b.classList.toggle('active', b === tab);
        });
        $('tlBinAssetsPane').classList.toggle('hidden', target !== 'assets');
        $('tlBinScriptPane').classList.toggle('hidden', target !== 'script');
      });
    });

    // 上传 A-roll / SRT / B-roll
    var bindUpload = function (inputId, category, label) {
      var inp = $(inputId);
      if (!inp) return;
      inp.addEventListener('change', function () {
        var files = Array.from(inp.files || []);
        inp.value = '';
        if (files.length === 0) return;
        var entry = getEntry();
        if (!entry) return WB.toast('请先新建或选择一个视频工程');
        WB.toast('正在导入 ' + label + '...');
        Promise.all(files.map(function (f) { return API.uploadFile(entry.id, f, category); }))
          .then(function () { return WB.selectProject(entry.id); })
          .then(function () { WB.toast('已导入 ' + files.length + ' 个' + label); })
          .catch(function (err) { WB.toast('导入失败：' + err.message); });
      });
    };
    bindUpload('uploadARollInput', 'aroll', '口播主视频');
    bindUpload('uploadSrtInput', 'srt', 'SRT 字幕');
    bindUpload('uploadBrollInput', 'broll', 'B-roll 素材');

    // 脚本 / 策划文档：支持点击选择 + 整个面板/投放区拖入 .docx / .pdf / .md / .txt / .csv
    var inpScript = $('uploadScriptInput');
    if (inpScript) {
      inpScript.addEventListener('change', function () {
        var files = Array.from(inpScript.files || []);
        inpScript.value = '';
        if (files.length > 0) uploadScriptFiles(files);
      });
    }
    var scriptPane = $('tlBinScriptPane');
    var scriptDrop = $('tlScriptDropzone');
    if (scriptPane && scriptDrop) {
      var dragDepth = 0;
      scriptPane.addEventListener('dragenter', function (e) {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) {
          e.preventDefault();
          dragDepth++;
          scriptDrop.classList.add('drag-over');
        }
      });
      scriptPane.addEventListener('dragover', function (e) {
        if (e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          scriptDrop.classList.add('drag-over');
        }
      });
      scriptPane.addEventListener('dragleave', function () {
        dragDepth = Math.max(0, dragDepth - 1);
        if (dragDepth === 0) scriptDrop.classList.remove('drag-over');
      });
      scriptPane.addEventListener('drop', function (e) {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          dragDepth = 0;
          scriptDrop.classList.remove('drag-over');
          uploadScriptFiles(e.dataTransfer.files);
        }
      });
    }

    // 脚本笔记保存
    var taScript = $('tlScriptTextarea');
    if (taScript) {
      taScript.addEventListener('input', function () {
        var sb = getSb();
        if (!sb) return;
        sb.scriptNotes = taScript.value;
        scheduleSave(false);
      });
    }

    // 视频播放事件
    var vid = $('tlVideoARoll');
    if (vid) {
      vid.addEventListener('loadedmetadata', function () {
        var sb = getSb();
        if (vid.duration && !isNaN(vid.duration) && vid.duration > 0) {
          tl.duration = Number(vid.duration.toFixed(2));
          if (sb && (!sb.durationSec || Math.abs(sb.durationSec - tl.duration) > 0.5)) {
            sb.durationSec = tl.duration;
          }
          renderTracks();
        }
      });
      vid.addEventListener('play', function () {
        tl.isPlaying = true;
        var btn = $('btnTlPlay');
        if (btn) btn.textContent = '⏸ 暂停';
        startRafLoop();
      });
      vid.addEventListener('pause', function () {
        tl.isPlaying = false;
        var btn = $('btnTlPlay');
        if (btn) btn.textContent = '▶ 播放';
        updatePlayheadAndOverlays();
      });
    }

    if ($('btnTlPlay')) $('btnTlPlay').addEventListener('click', togglePlay);
    if ($('btnTlBack1s')) $('btnTlBack1s').addEventListener('click', function () { seekTo(tl.currentTime - 1); });
    if ($('btnTlFwd1s')) $('btnTlFwd1s').addEventListener('click', function () { seekTo(tl.currentTime + 1); });
    if ($('btnTlAddPlaceholder')) $('btnTlAddPlaceholder').addEventListener('click', function () { insertBrollClip(null, tl.currentTime); });

    // 时间轴缩放
    if ($('tlZoomSlider')) {
      $('tlZoomSlider').addEventListener('input', function (e) {
        tl.pxPerSec = Number(e.target.value) || 95;
        renderTracks();
      });
    }

    // 标尺点击/拖拽移动播放头
    var ruler = $('tlRuler');
    if (ruler) {
      var scrubbing = false;
      var seekFromEvent = function (e) {
        var rect = ruler.getBoundingClientRect();
        seekTo((e.clientX - rect.left) / tl.pxPerSec);
      };
      ruler.addEventListener('mousedown', function (e) {
        scrubbing = true;
        seekFromEvent(e);
      });
      window.addEventListener('mousemove', function (e) {
        if (scrubbing) seekFromEvent(e);
      });
      window.addEventListener('mouseup', function () { scrubbing = false; });
    }

    // B-roll 轨支持直接拖入左侧素材到空白处
    var laneBroll = $('tlLaneBroll');
    if (laneBroll) {
      laneBroll.addEventListener('dragover', function (e) {
        e.preventDefault();
        laneBroll.classList.add('drag-over');
      });
      laneBroll.addEventListener('dragleave', function () {
        laneBroll.classList.remove('drag-over');
      });
      laneBroll.addEventListener('drop', function (e) {
        e.preventDefault();
        laneBroll.classList.remove('drag-over');
        try {
          var payload = JSON.parse(e.dataTransfer.getData('application/json') || '{}');
          if (payload.type === 'asset') {
            var rect = laneBroll.getBoundingClientRect();
            var dropSec = Math.max(0, (e.clientX - rect.left) / tl.pxPerSec);
            insertBrollClip(payload, dropSec);
          }
        } catch (err) {}
      });
    }

    // B-roll 片段拖动移动 / 左右拉长短
    window.addEventListener('mousemove', function (e) {
      if (!tl.dragOp) return;
      var sb = getSb();
      if (!sb || !sb.brollTrack) return;
      var br = sb.brollTrack[tl.dragOp.brollIdx];
      if (!br) return;
      var dx = e.clientX - tl.dragOp.startX;
      if (Math.abs(dx) > 3) tl.dragOp.moved = true;
      var dt = dx / tl.pxPerSec;

      if (tl.dragOp.type === 'move') {
        var len = tl.dragOp.origEnd - tl.dragOp.origStart;
        var ns = Math.max(0, Math.min(tl.duration - len, tl.dragOp.origStart + dt));
        br.startSec = Number((Math.round(ns * 20) / 20).toFixed(2));
        br.endSec = Number((br.startSec + len).toFixed(2));
        br.lockedByUser = true;
      } else if (tl.dragOp.type === 'resize-l') {
        var ns2 = Math.max(0, Math.min(tl.dragOp.origEnd - 0.25, tl.dragOp.origStart + dt));
        br.startSec = Number((Math.round(ns2 * 20) / 20).toFixed(2));
        br.lockedByUser = true;
      } else if (tl.dragOp.type === 'resize-r') {
        var ne2 = Math.max(tl.dragOp.origStart + 0.25, Math.min(tl.duration, tl.dragOp.origEnd + dt));
        br.endSec = Number((Math.round(ne2 * 20) / 20).toFixed(2));
        br.lockedByUser = true;
      }
      renderTracks();
      updatePlayheadAndOverlays();
    });

    window.addEventListener('mouseup', function () {
      if (!tl.dragOp) return;
      var didMove = tl.dragOp.moved;
      tl.dragOp = null;
      if (didMove) {
        scheduleSave(true);
        renderInspector();
      }
    });

    // AI 生成带时间轴分镜 -> 跳转到阶段 ③ 并立即运行 storyboard 任务
    var btnAiSb = $('btnTlAiStoryboard');
    if (btnAiSb) {
      btnAiSb.addEventListener('click', function () {
        if (!getEntry()) return WB.toast('请先新建或挂载一个视频工程');
        var extra = window.prompt('可选：给 AI 导演补充本轮分镜偏好（直接回车跳过）：', '') || '';
        WB.setStage('director');
        if (window.MSS_DIRECTOR && typeof window.MSS_DIRECTOR.runJob === 'function') {
          window.MSS_DIRECTOR.runJob('storyboard', { userInstruction: extra });
        }
      });
    }

    // 快捷跳转到阶段 ③ 开工
    var btnGoDir = $('btnTlGoDirector');
    if (btnGoDir) {
      btnGoDir.addEventListener('click', function () {
        scheduleSave(true);
        WB.setStage('director');
      });
    }

    // 快捷在当前播放头打批注
    var btnQuickPin = $('btnTlQuickPin');
    if (btnQuickPin) {
      btnQuickPin.addEventListener('click', function () {
        var sb = getSb();
        if (!sb) return;
        var note = window.prompt('在 ' + tl.currentTime.toFixed(2) + 's 添加审片修改批注：', '');
        if (!note || !note.trim()) return;
        var curSc = (sb.scenes || []).find(function (s) { return tl.currentTime >= s.start_sec && tl.currentTime <= s.end_sec; });
        sb.reviewPins = sb.reviewPins || [];
        sb.reviewPins.push({
          id: 'pin-' + Date.now().toString(36),
          timeSec: Number(tl.currentTime.toFixed(2)),
          shotId: curSc ? curSc.scene_id : '',
          category: '构图',
          note: note.trim(),
          status: 'open',
          createdAt: new Date().toISOString()
        });
        scheduleSave(true);
        if (window.MSS_DIRECTOR && window.MSS_DIRECTOR.renderPins) window.MSS_DIRECTOR.renderPins();
        WB.toast('已在 ' + tl.currentTime.toFixed(2) + 's 打上修改批注');
      });
    }

    // 键盘空格播放（仅在阶段 ② 激活时）
    document.addEventListener('keydown', function (e) {
      if (WB.state.stage !== 'timeline') return;
      var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(tl.currentTime - (e.shiftKey ? 1 : 0.1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(tl.currentTime + (e.shiftKey ? 1 : 0.1));
      }
    });

    // 订阅工作台数据变更
    WB.subscribe(function (evt) {
      if (evt === 'projects') renderProjectDropdown();
      if (evt === 'projectDetail') {
        tl.selected = null;
        tl.currentTime = 0;
        renderProjectDropdown();
        renderAssetBin();
        renderScriptDocs();
        renderScriptNotes();
        loadARollVideo();
        renderTracks();
        renderInspector();
        markSaveStatus('✓ 已加载 specs/storyboard.json');
      }
    });
  }

  window.MSS_TIMELINE = {
    init: bindEvents,
    seekTo: seekTo,
    getCurrentTime: function () { return tl.currentTime; },
    renderAll: function () {
      renderProjectDropdown();
      renderAssetBin();
      renderScriptDocs();
      renderScriptNotes();
      loadARollVideo();
      renderTracks();
      renderInspector();
    }
  };
})();
