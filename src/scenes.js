/**
 * src/scenes.js — 5 大演播室动效场景 SVG 渲染器 + 视觉规范卡渲染器
 * 支持 16:9 (960×540) 与 9:16 (540×960) 真实重构排版，零硬编码色值，全由 StylePack 驱动。
 * 挂载全局变量: window.MSS_SCENES
 */
(function () {
  'use strict';

  var cachedGrainUrl = null;
  function getGrainTileDataUrl() {
    if (cachedGrainUrl !== null) return cachedGrainUrl;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      var ctx = canvas.getContext('2d');
      var img = ctx.createImageData(128, 128);
      var data = img.data;
      // 确定性伪随机静态纸张/胶片颗粒（避免 SVG 全屏 feTurbulence 触发 GPU 瓦片坏点）
      var seed = 1337;
      for (var i = 0; i < data.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        var v = (seed & 255);
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      cachedGrainUrl = canvas.toDataURL('image/png');
    } catch (e) {
      cachedGrainUrl = '';
    }
    return cachedGrainUrl;
  }

  function isKleinOsKit(pack) {
    return !!(pack && pack.featureKit === 'klein-os-128bpm');
  }

  function capR(r, fallback) {
    return r === 0 ? 0 : fallback;
  }

  function renderOsStripes(pack, x1, x2, y, h, colorOverride) {
    if (pack.surface.radius !== 0 || pack.surface.wobble > 0.08) return '';
    if (x2 - x1 < 24) return '';
    var col = colorOverride || pack.colors.accentText;
    var out = '<g stroke="' + col + '" stroke-width="1.2" stroke-opacity="0.34">';
    for (var py = y + 8; py <= y + h - 8; py += 4) {
      out += '<line x1="' + x1 + '" y1="' + py + '" x2="' + x2 + '" y2="' + py + '"/>';
    }
    return out + '</g>';
  }

  /**
   * 复古 OS 多皮肤窗口外壳（仅在克莱因 OS 模板体系启用）
   * skin: 'light'(黑框复古白底) | 'blue'(黑框克莱因蓝底白字) | 'dark'(黑框纯黑底白字) | 'invert'(白框纯黑底)
   */
  function renderOsWindowFrame(pack, uid, x, y, w, h, opts) {
    opts = opts || {};
    var c = pack.colors;
    var sw = opts.strokeWidth || pack.surface.strokeWidth || 3;
    var skin = opts.skin || 'light';
    var th = opts.titleH || 30;
    var title = opts.title || 'WINDOW.EXE';
    var off = opts.shadowOffset != null ? opts.shadowOffset : pack.surface.shadowOffset;
    var mono = esc(pack.typography.mono);
    var striped = !!opts.striped;

    var bodyBg = c.cardBg;
    var borderCol = c.ink;
    var barBg = opts.barBg || c.accentPrimary;
    var barFg = '#FFFFFF';
    var shadowCol = opts.shadowColor || c.shadowColor;

    if (skin === 'blue') {
      bodyBg = c.accentPrimary;
      borderCol = c.ink;
      barBg = opts.barBg || c.ink;
      barFg = '#FFFFFF';
    } else if (skin === 'dark') {
      bodyBg = '#0A0A0A';
      borderCol = c.ink;
      barBg = opts.barBg || c.accentPrimary;
      barFg = '#FFFFFF';
      shadowCol = opts.shadowColor || c.accentPrimary;
    } else if (skin === 'invert') {
      bodyBg = '#0A0A0A';
      borderCol = '#FFFFFF';
      barBg = opts.barBg || '#FFFFFF';
      barFg = '#0A0A0A';
      shadowCol = opts.shadowColor || c.accentPrimary;
    } else if (opts.barStyle === 'dark') {
      barBg = c.ink;
      barFg = '#FFFFFF';
    } else if (opts.barStyle === 'light') {
      barBg = c.cardBg;
      barFg = c.ink;
    }

    var shadowSvg = off > 0
      ? '<rect x="' + (x + off) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" fill="' + shadowCol + '"/>'
      : '';

    var btnS = Math.min(16, th - 10);
    var btnY = y + Math.round((th - btnS) / 2);
    var leftBtn =
      '<rect x="' + (x + 7) + '" y="' + btnY + '" width="' + btnS + '" height="' + btnS + '" fill="none" stroke="' + barFg + '" stroke-width="1.5"/>' +
      '<path d="M ' + (x + 11) + ' ' + (btnY + 4) + ' L ' + (x + 7 + btnS - 4) + ' ' + (btnY + btnS - 4) +
      ' M ' + (x + 7 + btnS - 4) + ' ' + (btnY + 4) + ' L ' + (x + 11) + ' ' + (btnY + btnS - 4) + '" stroke="' + barFg + '" stroke-width="1.4"/>';

    var rightBtns = '';
    if (w >= 170) {
      var r1 = x + w - 7 - btnS;
      var r2 = r1 - btnS - 4;
      rightBtns =
        '<rect x="' + r2 + '" y="' + btnY + '" width="' + btnS + '" height="' + btnS + '" fill="none" stroke="' + barFg + '" stroke-width="1.5"/>' +
        '<rect x="' + (r2 + 4) + '" y="' + (btnY + 4) + '" width="' + (btnS - 8) + '" height="' + (btnS - 8) + '" fill="none" stroke="' + barFg + '" stroke-width="1.2"/>' +
        '<rect x="' + r1 + '" y="' + btnY + '" width="' + btnS + '" height="' + btnS + '" fill="none" stroke="' + barFg + '" stroke-width="1.5"/>' +
        '<rect x="' + (r1 + 4) + '" y="' + (btnY + 4) + '" width="' + (btnS - 8) + '" height="' + (btnS - 8) + '" fill="' + barFg + '"/>';
    }

    var stripeSvg = '';
    if (striped && w >= 180) {
      var stL = x + 30;
      var stR = x + w - 50;
      stripeSvg = renderOsStripes(pack, stL, stR, y, th, barFg);
    }

    var titleW = Math.min(w - 86, Math.max(84, title.length * 7.6 + 18));
    var titleBox = striped
      ? '<rect x="' + Math.round(x + w / 2 - titleW / 2) + '" y="' + (y + 3) + '" width="' + Math.round(titleW) + '" height="' + (th - 6) + '" fill="' + barBg + '"/>'
      : '';

    var sheenSvg = '';
    if (opts.sheen) {
      var clipSheen = uid + '-sh-' + Math.round(x) + '-' + Math.round(y) + '-' + Math.round(w);
      sheenSvg =
        '<clipPath id="' + clipSheen + '"><rect x="' + x + '" y="' + (y + th) + '" width="' + w + '" height="' + (h - th) + '"/></clipPath>' +
        '<g clip-path="url(#' + clipSheen + ')">' +
        '<g class="m-diag-sheen">' +
        '<polygon points="' + (x - 80) + ',' + (y + h + 20) + ' ' + (x - 10) + ',' + (y + h + 20) + ' ' + (x + 110) + ',' + (y + th - 20) + ' ' + (x + 40) + ',' + (y + th - 20) + '" fill="#00FFFF" fill-opacity="0.16"/>' +
        '<polygon points="' + (x - 52) + ',' + (y + h + 20) + ' ' + (x - 18) + ',' + (y + h + 20) + ' ' + (x + 102) + ',' + (y + th - 20) + ' ' + (x + 68) + ',' + (y + th - 20) + '" fill="#FFFFFF" fill-opacity="0.32"/>' +
        '</g></g>';
    }

    return (
      shadowSvg +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + bodyBg + '" stroke="' + borderCol + '" stroke-width="' + sw + '"/>' +
      sheenSvg +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + th + '" fill="' + barBg + '" stroke="' + borderCol + '" stroke-width="' + sw + '"/>' +
      stripeSvg +
      titleBox +
      leftBtn +
      rightBtns +
      '<text x="' + Math.round(x + w / 2) + '" y="' + Math.round(y + th / 2 + 4) + '" text-anchor="middle" font-family="' + mono + '" font-size="' + (th <= 26 ? '9.5' : '11') + '" font-weight="900" letter-spacing="0.06em" fill="' + barFg + '">' + esc(title) + '</text>'
    );
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function springBezier(bounce) {
    if (bounce <= 1.06) return 'cubic-bezier(0.22, 1, 0.36, 1)';
    if (bounce <= 1.25) return 'cubic-bezier(0.30, 1.24, 0.62, 1)';
    if (bounce <= 1.45) return 'cubic-bezier(0.34, 1.48, 0.60, 1)';
    return 'cubic-bezier(0.34, 1.72, 0.54, 1)';
  }

  function stageInlineVars(pack) {
    var speed = pack.motion.speed || 1;
    var durScale = (1 / speed).toFixed(3);
    var ease = springBezier(pack.motion.springBounce || 1.35);
    return (
      '--dur-scale:' + durScale + ';' +
      '--spring-ease:' + ease + ';' +
      '--dim-opacity:' + pack.motion.focusDimOpacity + ';' +
      '--cam-zoom:' + pack.motion.cameraZoom + ';'
    );
  }

  function wobbleAttr(pack, uid, abs) {
    if (!pack.surface.wobble || pack.surface.wobble <= 0.08) return '';
    return ' filter="url(#' + uid + (abs ? '-wobble-abs' : '-wobble') + ')"';
  }

  /**
   * 通用 SVG <defs>：手绘抖动滤镜（含 userSpaceOnUse 防裁切版）、颗粒滤镜、阴影纹理、画布底纹
   */
  function buildDefs(pack, uid, W, H) {
    var c = pack.colors;
    var s = pack.surface;
    var wob = s.wobble || 0;
    var freq = (0.02 + wob * 0.004).toFixed(3);
    var scale = wob.toFixed(2);

    var bgPattern = '';
    if (s.patternStyle === 'stars-grid') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="48" height="48" patternUnits="userSpaceOnUse">' +
        '<path d="M 48 0 L 0 0 0 48" fill="none" stroke="' + c.canvasText + '" stroke-width="0.65" stroke-opacity="0.09"/>' +
        '<circle cx="12" cy="18" r="0.9" fill="' + c.canvasText + '" fill-opacity="0.24"/>' +
        '<circle cx="38" cy="36" r="0.7" fill="' + c.canvasText + '" fill-opacity="0.18"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'manuscript') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="32" height="32" patternUnits="userSpaceOnUse">' +
        '<path d="M 32 0 L 0 0 0 32" fill="none" stroke="' + c.ink + '" stroke-width="0.65" stroke-opacity="0.09"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'blueprint') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="40" height="40" patternUnits="userSpaceOnUse">' +
        '<path d="M 40 0 L 0 0 0 40" fill="none" stroke="' + c.accentPrimary + '" stroke-width="0.7" stroke-opacity="0.22"/>' +
        '<circle cx="0" cy="0" r="1.2" fill="' + c.accentPrimary + '" fill-opacity="0.35"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'riso-dots') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="14" height="14" patternUnits="userSpaceOnUse">' +
        '<circle cx="4" cy="4" r="1.05" fill="' + c.accentPrimary + '" fill-opacity="0.12"/>' +
        '<circle cx="11" cy="11" r="0.85" fill="' + c.accentSecondary + '" fill-opacity="0.1"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'oscilloscope') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="44" height="44" patternUnits="userSpaceOnUse">' +
        '<path d="M 44 0 L 0 0 0 44" fill="none" stroke="' + c.accentSecondary + '" stroke-width="0.7" stroke-opacity="0.16"/>' +
        '<path d="M 22 0 L 22 44 M 0 22 L 44 22" fill="none" stroke="' + c.accentSecondary + '" stroke-width="0.45" stroke-opacity="0.08" stroke-dasharray="2 4"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'swiss-dots') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="24" height="24" patternUnits="userSpaceOnUse">' +
        '<circle cx="12" cy="12" r="1.1" fill="' + c.ink + '" fill-opacity="0.16"/>' +
        '</pattern>';
    } else if (s.patternStyle === 'living-dots') {
      bgPattern =
        '<pattern id="' + uid + '-bgpat" width="28" height="28" patternUnits="userSpaceOnUse">' +
        '<circle cx="14" cy="14" r="1.45" fill="' + c.canvasText + '" fill-opacity="0.34"/>' +
        '</pattern>';
    }

    return (
      '<defs>' +
      // 扩大 y 轴滤镜边界 + sRGB 插值，防止标题栏/HUD/铭牌等扁矩形的描边在手绘抖动时被裁切或产生杂点
      '<filter id="' + uid + '-wobble" x="-20%" y="-60%" width="140%" height="220%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="2" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + scale + '" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter>' +
      // userSpaceOnUse 防止荧光笔横线与弧线被 objectBoundingBox 裁切成细线
      '<filter id="' + uid + '-wobble-abs" filterUnits="userSpaceOnUse" x="-40" y="-40" width="' + (W + 80) + '" height="' + (H + 80) + '" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="' + freq + '" numOctaves="2" seed="13" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + (wob * 1.15).toFixed(2) + '" xChannelSelector="R" yChannelSelector="G"/>' +
      '</filter>' +
      '<pattern id="' + uid + '-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">' +
      '<line x1="0" y1="0" x2="0" y2="9" stroke="' + c.shadowColor + '" stroke-width="2.4" stroke-opacity="0.65"/>' +
      '</pattern>' +
      '<pattern id="' + uid + '-halftone" width="7" height="7" patternUnits="userSpaceOnUse">' +
      '<circle cx="3.5" cy="3.5" r="1.65" fill="' + c.shadowColor + '" fill-opacity="0.32"/>' +
      '</pattern>' +
      bgPattern +
      '</defs>'
    );
  }

  /**
   * 统一卡片阴影渲染（支持 5 种风格：hatch / halftone / riso / hard / soft）
   */
  function renderShadowRect(pack, uid, x, y, w, h, rx) {
    var s = pack.surface;
    var c = pack.colors;
    var off = s.shadowOffset;
    if (off <= 0) return '';
    if (s.shadowStyle === 'hatch') {
      return '<rect x="' + (x + off) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="url(#' + uid + '-hatch)"/>';
    }
    if (s.shadowStyle === 'halftone') {
      return '<rect x="' + (x + off) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="url(#' + uid + '-halftone)"/>';
    }
    if (s.shadowStyle === 'riso') {
      return '<rect x="' + (x + off) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + c.shadowColor + '" fill-opacity="0.28"/>';
    }
    if (s.shadowStyle === 'hard') {
      var hardOp = s.radius === 0 ? '1' : '0.82';
      return '<rect x="' + (x + off) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + c.shadowColor + '" fill-opacity="' + hardOp + '"/>';
    }
    // soft
    return '<rect x="' + (x + Math.round(off * 0.5)) + '" y="' + (y + off) + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + c.shadowColor + '" fill-opacity="0.14"/>';
  }

  /**
   * 公共背景层（含底纹 + AI 自定义 canvasOverlaySvg）
   */
  function renderCanvasBackdrop(pack, uid, W, H) {
    var c = pack.colors;
    var s = pack.surface;
    var patLayer = '';
    if (s.patternStyle === 'living-dots') {
      patLayer = '<rect class="m-bg-drift" x="-28" y="-28" width="' + (W + 56) + '" height="' + (H + 56) + '" fill="url(#' + uid + '-bgpat)"/>';
    } else if (s.patternStyle !== 'none') {
      patLayer = '<rect width="' + W + '" height="' + H + '" fill="url(#' + uid + '-bgpat)"/>';
    }
    var overlay = '';
    if (pack.svgSlots && pack.svgSlots.canvasOverlaySvg) {
      // canvasOverlaySvg 规范为 960x540，竖屏时自适应等比居中缩放
      var scaleTransform = W === 960 ? '' : ' transform="translate(0, 120) scale(0.5625)"';
      overlay = '<g class="custom-canvas-slot"' + scaleTransform + '>' + pack.svgSlots.canvasOverlaySvg + '</g>';
    }
    return '<rect width="' + W + '" height="' + H + '" fill="' + c.canvasBg + '"/>' + patLayer + overlay;
  }

  /**
   * 常驻组件 1: ChapterHUD（支持 5 种形态）
   */
  function renderChapterHUD(pack, uid, x, y, stepNum, title) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var wf = wobbleAttr(pack, uid, false);
    var v = pack.chrome.hudVariant;
    var mono = esc(pack.typography.mono);
    var disp = esc(pack.typography.display);

    if (v === 'manuscript-bar') {
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        renderShadowRect(pack, uid, 0, 0, 232, 42, 4) +
        '<rect x="0" y="0" width="232" height="42" rx="4" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<rect x="0" y="0" width="66" height="42" rx="3" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<text x="33" y="26" text-anchor="middle" font-family="' + mono + '" font-size="13" font-weight="800" fill="' + c.accentText + '">' + stepNum + '</text>' +
        '<text x="78" y="19" font-family="' + disp + '" font-size="12.5" font-weight="800" fill="' + c.cardText + '">' + esc(title) + '</text>' +
        '<rect x="78" y="26" width="138" height="6" rx="3" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1"/>' +
        '<rect x="78" y="26" width="90" height="6" rx="3" fill="' + c.accentSecondary + '"/>' +
        '</g>'
      );
    }

    if (v === 'lab-stamp') {
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<g transform="rotate(-2 40 20)">' +
        '<rect x="0" y="0" width="80" height="36" rx="4" fill="' + c.cardBg + '" stroke="' + c.accentSecondary + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<text x="40" y="23" text-anchor="middle" font-family="' + mono + '" font-size="12.5" font-weight="800" fill="' + c.accentSecondary + '">EXP ' + stepNum.slice(0, 2) + '</text>' +
        '</g>' +
        '<rect x="88" y="3" width="156" height="32" rx="4" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + (sw * 0.85).toFixed(1) + '"' + wf + '/>' +
        '<text x="100" y="19" font-family="' + disp + '" font-size="12" font-weight="800" fill="' + c.cardText + '">' + esc(title) + '</text>' +
        '<line x1="100" y1="27" x2="230" y2="27" stroke="' + c.canvasPanel + '" stroke-width="3" stroke-linecap="round"/>' +
        '<line x1="100" y1="27" x2="188" y2="27" stroke="' + c.accentPrimary + '" stroke-width="3" stroke-linecap="round"/>' +
        '</g>'
      );
    }

    if (v === 'telemetry') {
      var tr = capR(s.radius, 3);
      var hudShadow = s.radius === 0 ? renderShadowRect(pack, uid, 0, 0, 248, 38, 0) : '';
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        hudShadow +
        '<rect x="0" y="0" width="248" height="38" rx="' + tr + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"/>' +
        '<rect x="6" y="7" width="8" height="24" rx="' + capR(s.radius, 1) + '" fill="' + c.accentPrimary + '"/>' +
        '<text x="22" y="18" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="' + c.accentPrimary + '">CH_' + stepNum + ' // ACTIVE</text>' +
        '<text x="22" y="32" font-family="' + disp + '" font-size="12" font-weight="800" fill="' + c.cardText + '">' + esc(title) + '</text>' +
        '<rect x="172" y="14" width="62" height="10" rx="' + capR(s.radius, 2) + '" fill="' + c.canvasBg + '" stroke="' + c.ink + '" stroke-width="' + (s.radius === 0 ? '1.6' : '1') + '"/>' +
        '<rect x="174" y="16" width="40" height="6" rx="' + capR(s.radius, 1) + '" fill="' + c.accentSecondary + '"/>' +
        '</g>'
      );
    }

    if (v === 'minimal-rule') {
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<rect x="0" y="0" width="232" height="38" rx="6" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + (sw * 0.85).toFixed(1) + '"/>' +
        '<circle cx="18" cy="19" r="5" fill="' + c.accentSecondary + '"/>' +
        '<text x="32" y="23" font-family="' + mono + '" font-size="12" font-weight="800" fill="' + c.accentPrimary + '">' + stepNum + '</text>' +
        '<line x1="78" y1="10" x2="78" y2="28" stroke="' + c.ink + '" stroke-opacity="0.22" stroke-width="1"/>' +
        '<text x="90" y="23" font-family="' + disp + '" font-size="12.5" font-weight="700" fill="' + c.cardText + '">' + esc(title) + '</text>' +
        '<rect x="12" y="34" width="136" height="3" rx="1.5" fill="' + c.accentPrimary + '"/>' +
        '</g>'
      );
    }

    // default: ova-pill
    return (
      '<g transform="translate(' + x + ',' + y + ')">' +
      renderShadowRect(pack, uid, 0, 0, 240, 42, 21) +
      '<rect x="0" y="0" width="240" height="42" rx="21" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      '<rect x="6" y="6" width="60" height="30" rx="15" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="1.6"/>' +
      '<text x="36" y="25" text-anchor="middle" font-family="' + mono + '" font-size="12" font-weight="800" fill="' + c.accentText + '">' + stepNum + '</text>' +
      '<text x="78" y="20" font-family="' + disp + '" font-size="12.5" font-weight="800" fill="' + c.cardText + '">' + esc(title) + '</text>' +
      '<rect x="78" y="26" width="140" height="6" rx="3" fill="' + c.cardBgAlt + '"/>' +
      '<rect x="78" y="26" width="92" height="6" rx="3" fill="' + c.accentSecondary + '"/>' +
      '</g>'
    );
  }

  /**
   * 拟真手绘博主肖像（或用户上传的真实口播截帧）
   */
  function renderHostPortraitContent(pack, cx, cy, size, hostImageUrl) {
    var c = pack.colors;
    if (hostImageUrl) {
      return (
        '<image href="' + hostImageUrl + '" x="' + (cx - size / 2) + '" y="' + (cy - size / 2) +
        '" width="' + size + '" height="' + size + '" preserveAspectRatio="xMidYMid slice"/>'
      );
    }
    var r = size * 0.19;
    return (
      '<rect x="' + (cx - size / 2) + '" y="' + (cy - size / 2) + '" width="' + size + '" height="' + size + '" fill="' + c.canvasPanel + '"/>' +
      // Studio subtle shelf lines
      '<line x1="' + (cx - size * 0.45) + '" y1="' + (cy - size * 0.12) + '" x2="' + (cx + size * 0.45) + '" y2="' + (cy - size * 0.12) + '" stroke="' + c.canvasText + '" stroke-opacity="0.12" stroke-width="2"/>' +
      // Shoulders
      '<path d="M ' + (cx - size * 0.34) + ' ' + (cy + size * 0.52) +
      ' Q ' + (cx - size * 0.28) + ' ' + (cy + size * 0.12) + ' ' + cx + ' ' + (cy + size * 0.12) +
      ' Q ' + (cx + size * 0.28) + ' ' + (cy + size * 0.12) + ' ' + (cx + size * 0.34) + ' ' + (cy + size * 0.52) + ' Z" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="2"/>' +
      // Neck & Head
      '<rect x="' + (cx - r * 0.36) + '" y="' + (cy + r * 0.4) + '" width="' + (r * 0.72) + '" height="' + (r * 0.65) + '" fill="#EAC0A2"/>' +
      '<circle cx="' + cx + '" cy="' + (cy - size * 0.08) + '" r="' + r + '" fill="#F2C9AC" stroke="' + c.ink + '" stroke-width="2"/>' +
      // Hair
      '<path d="M ' + (cx - r * 1.05) + ' ' + (cy - size * 0.11) +
      ' Q ' + (cx - r * 0.92) + ' ' + (cy - size * 0.34) + ' ' + cx + ' ' + (cy - size * 0.33) +
      ' Q ' + (cx + r * 1.0) + ' ' + (cy - size * 0.34) + ' ' + (cx + r * 1.06) + ' ' + (cy - size * 0.08) +
      ' Q ' + (cx + r * 0.5) + ' ' + (cy - size * 0.2) + ' ' + cx + ' ' + (cy - size * 0.2) +
      ' Q ' + (cx - r * 0.52) + ' ' + (cy - size * 0.19) + ' ' + (cx - r * 1.05) + ' ' + (cy - size * 0.11) + ' Z" fill="#232224"/>' +
      // Glasses + friendly smile
      '<rect x="' + (cx - r * 0.66) + '" y="' + (cy - size * 0.11) + '" width="' + (r * 0.52) + '" height="' + (r * 0.34) + '" rx="3" fill="none" stroke="#232224" stroke-width="1.6"/>' +
      '<rect x="' + (cx + r * 0.14) + '" y="' + (cy - size * 0.11) + '" width="' + (r * 0.52) + '" height="' + (r * 0.34) + '" rx="3" fill="none" stroke="#232224" stroke-width="1.6"/>' +
      '<line x1="' + (cx - r * 0.14) + '" y1="' + (cy - size * 0.09) + '" x2="' + (cx + r * 0.14) + '" y2="' + (cy - size * 0.09) + '" stroke="#232224" stroke-width="1.5"/>' +
      '<path d="M ' + (cx - r * 0.26) + ' ' + (cy + r * 0.22) + ' Q ' + cx + ' ' + (cy + r * 0.42) + ' ' + (cx + r * 0.28) + ' ' + (cy + r * 0.2) + '" fill="none" stroke="#232224" stroke-width="1.7" stroke-linecap="round"/>'
    );
  }

  /**
   * 常驻组件 2: HostPiP（支持 5 种形态）
   */
  function renderHostPiP(pack, uid, x, y, size, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var wf = wobbleAttr(pack, uid, false);
    var v = pack.chrome.pipVariant;
    var clipId = uid + '-pip-clip';
    var mono = esc(pack.typography.mono);

    if (v === 'manga-panel') {
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<clipPath id="' + clipId + '"><rect x="7" y="7" width="' + (size - 14) + '" height="' + (size - 14) + '" rx="12"/></clipPath>' +
        renderShadowRect(pack, uid, 0, 0, size, size, 16) +
        '<rect x="0" y="0" width="' + size + '" height="' + size + '" rx="16" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, size / 2, size / 2, size - 12, hostImageUrl) + '</g>' +
        '<rect x="7" y="7" width="' + (size - 14) + '" height="' + (size - 14) + '" rx="12" fill="none" stroke="' + c.ink + '" stroke-width="1.4"/>' +
        '<rect x="' + (size - 56) + '" y="' + (size - 24) + '" width="66" height="22" rx="11" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="1.6"' + wf + '/>' +
        '<text x="' + (size - 23) + '" y="' + (size - 9) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + c.accentText + '">阿聚AJU</text>' +
        '</g>'
      );
    }

    if (v === 'polaroid') {
      var ph = size + 20;
      return (
        '<g transform="translate(' + x + ',' + (y - 12) + ') rotate(-2)">' +
        '<clipPath id="' + clipId + '"><rect x="9" y="9" width="' + (size - 18) + '" height="' + (size - 24) + '" rx="3"/></clipPath>' +
        renderShadowRect(pack, uid, 0, 0, size, ph, 5) +
        '<rect x="0" y="0" width="' + size + '" height="' + ph + '" rx="5" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, size / 2, (size - 10) / 2, size - 16, hostImageUrl) + '</g>' +
        '<rect x="9" y="9" width="' + (size - 18) + '" height="' + (size - 24) + '" rx="3" fill="none" stroke="' + c.ink + '" stroke-width="1.4"/>' +
        '<rect x="' + (size * 0.28) + '" y="-8" width="' + (size * 0.44) + '" height="16" rx="2" fill="' + c.accentPrimary + '" fill-opacity="0.65" stroke="' + c.ink + '" stroke-width="1"/>' +
        '<text x="' + (size / 2) + '" y="' + (ph - 9) + '" text-anchor="middle" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="' + c.cardText + '">AJU // LIVE</text>' +
        '</g>'
      );
    }

    if (v === 'viewfinder') {
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<clipPath id="' + clipId + '"><rect x="6" y="6" width="' + (size - 12) + '" height="' + (size - 12) + '" rx="3"/></clipPath>' +
        '<rect x="0" y="0" width="' + size + '" height="' + size + '" rx="4" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"/>' +
        '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, size / 2, size / 2, size - 10, hostImageUrl) + '</g>' +
        '<g stroke="' + c.accentPrimary + '" stroke-width="2" fill="none">' +
        '<path d="M12 24 L12 12 L24 12"/><path d="M' + (size - 24) + ' 12 L' + (size - 12) + ' 12 L' + (size - 12) + ' 24"/>' +
        '<path d="M12 ' + (size - 24) + ' L12 ' + (size - 12) + ' L24 ' + (size - 12) + '"/><path d="M' + (size - 24) + ' ' + (size - 12) + ' L' + (size - 12) + ' ' + (size - 12) + ' L' + (size - 12) + ' ' + (size - 24) + '"/>' +
        '</g>' +
        '<circle cx="22" cy="' + (size - 20) + '" r="3.5" fill="' + c.accentSecondary + '"/>' +
        '<text x="31" y="' + (size - 16) + '" font-family="' + mono + '" font-size="9.5" font-weight="700" fill="#FFFFFF">CAM 01</text>' +
        '</g>'
      );
    }

    if (v === 'clean-square') {
      var osPipTag = s.radius === 0
        ? '<rect x="' + (size - 64) + '" y="' + (size - 20) + '" width="64" height="20" rx="0" fill="' + c.ink + '"/>' +
          '<text x="' + (size - 32) + '" y="' + (size - 6) + '" text-anchor="middle" font-family="' + mono + '" font-size="9.5" font-weight="800" fill="' + c.accentText + '">AJU.SYS</text>'
        : '';
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<clipPath id="' + clipId + '"><rect x="5" y="5" width="' + (size - 10) + '" height="' + (size - 10) + '" rx="' + s.radius + '"/></clipPath>' +
        renderShadowRect(pack, uid, 0, 0, size, size, s.radius) +
        '<rect x="0" y="0" width="' + size + '" height="' + size + '" rx="' + s.radius + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
        '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, size / 2, size / 2, size - 8, hostImageUrl) + '</g>' +
        osPipTag +
        '</g>'
      );
    }

    // default: porthole (圆形宇航舷窗 / 0圆角硬阴影模式下升级为复古 OS 硬件圆窗)
    var r = size / 2;
    if (s.radius === 0) {
      var pOff = Math.min(8, Math.max(5, s.shadowOffset - 2));
      return (
        '<g transform="translate(' + x + ',' + y + ')">' +
        '<clipPath id="' + clipId + '"><circle cx="' + r + '" cy="' + r + '" r="' + (r - 7) + '"/></clipPath>' +
        '<circle cx="' + (r + pOff) + '" cy="' + (r + pOff) + '" r="' + r + '" fill="' + c.shadowColor + '"/>' +
        '<circle cx="' + r + '" cy="' + r + '" r="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"/>' +
        '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, r, r, size - 10, hostImageUrl) + '</g>' +
        '<circle cx="' + r + '" cy="' + r + '" r="' + (r - 7) + '" fill="none" stroke="' + c.accentPrimary + '" stroke-width="2.6"/>' +
        '<rect x="' + (r - 36) + '" y="' + (size - 16) + '" width="76" height="20" fill="' + c.accentPrimary + '"/>' +
        '<rect x="' + (r - 39) + '" y="' + (size - 19) + '" width="76" height="20" fill="' + c.ink + '" stroke="' + c.ink + '" stroke-width="2"/>' +
        '<text x="' + (r - 1) + '" y="' + (size - 5) + '" text-anchor="middle" font-family="' + mono + '" font-size="10" font-weight="900" fill="' + c.accentText + '">阿聚AJU</text>' +
        '</g>'
      );
    }
    return (
      '<g transform="translate(' + x + ',' + y + ')">' +
      '<clipPath id="' + clipId + '"><circle cx="' + r + '" cy="' + r + '" r="' + (r - 6) + '"/></clipPath>' +
      '<circle cx="' + (r + 5) + '" cy="' + (r + 5) + '" r="' + r + '" fill="url(#' + uid + '-hatch)"/>' +
      '<circle cx="' + r + '" cy="' + r + '" r="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      '<g clip-path="url(#' + clipId + ')">' + renderHostPortraitContent(pack, r, r, size - 10, hostImageUrl) + '</g>' +
      '<circle cx="' + r + '" cy="' + r + '" r="' + (r - 6) + '" fill="none" stroke="' + c.accentPrimary + '" stroke-width="2.4"/>' +
      '<rect x="' + (r - 36) + '" y="' + (size - 14) + '" width="72" height="20" rx="10" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="1.6"/>' +
      '<text x="' + r + '" y="' + (size - 1) + '" text-anchor="middle" font-size="10" font-weight="800" fill="' + c.accentText + '">阿聚AJU</text>' +
      '</g>'
    );
  }

  /**
   * 底部同步字幕条
   */
  function renderSubtitle(pack, cx, y, text, isVert) {
    var c = pack.colors;
    var disp = esc(pack.typography.display);
    var fs = isVert ? 16.5 : 21;
    var sw = isVert ? 4.5 : 5.5;
    return (
      '<g transform="translate(' + cx + ',' + y + ')">' +
      '<g class="m-pop" style="--d:0.2s">' +
      '<text x="0" y="0" text-anchor="middle" font-family="' + disp + '" font-size="' + fs + '" font-weight="800" fill="' + c.subtitleStroke + '" stroke="' + c.subtitleStroke + '" stroke-width="' + sw + '" stroke-linejoin="round">' + esc(text) + '</text>' +
      '<text x="0" y="0" text-anchor="middle" font-family="' + disp + '" font-size="' + fs + '" font-weight="800" fill="' + c.subtitleFill + '">' + esc(text) + '</text>' +
      '</g></g>'
    );
  }

  /**
   * 自定义角标插槽 (badgeMarkSvg) 放置
   */
  function renderBadgeSlot(pack, x, y) {
    if (!pack.svgSlots || !pack.svgSlots.badgeMarkSvg) return '';
    return '<g transform="translate(' + x + ',' + y + ')">' + pack.svgSlots.badgeMarkSvg + '</g>';
  }

  /**
   * 文本重点高亮层（支持 marker 荧光笔 / underline 粗下划线 / circle 手绘红笔圈注）
   */
  function renderHighlightLayer(pack, uid, x1, y, x2) {
    var c = pack.colors;
    var hs = pack.chrome.highlightStyle;
    var wfAbs = wobbleAttr(pack, uid, true);
    var mid = Math.round((x1 + x2) / 2);

    if (hs === 'underline') {
      return (
        '<path class="m-sweep" style="--d:0.95s" d="M ' + x1 + ' ' + (y + 10) + ' Q ' + mid + ' ' + (y + 7) + ' ' + x2 + ' ' + (y + 10) + '" ' +
        'fill="none" stroke="' + c.accentSecondary + '" stroke-width="6.5" stroke-linecap="round" stroke-opacity="0.82"' + wfAbs + '/>'
      );
    }
    if (hs === 'circle') {
      var rx = Math.round((x2 - x1) / 2);
      return (
        '<path class="m-circle" style="--d:0.95s" d="M ' + (x1 + 10) + ' ' + (y - 16) +
        ' C ' + (mid - rx * 0.2) + ' ' + (y - 23) + ', ' + (x2 + 12) + ' ' + (y - 18) + ', ' + (x2 + 8) + ' ' + (y - 2) +
        ' C ' + (x2 + 6) + ' ' + (y + 14) + ', ' + (mid + 12) + ' ' + (y + 16) + ', ' + (x1 + 6) + ' ' + (y + 11) +
        ' C ' + (x1 - 12) + ' ' + (y + 6) + ', ' + (x1 - 8) + ' ' + (y - 14) + ', ' + (x1 + 20) + ' ' + (y - 16) + '" ' +
        'fill="none" stroke="' + c.accentSecondary + '" stroke-width="2.8" stroke-linecap="round"' + wfAbs + '/>'
      );
    }
    // default: marker 荧光笔扫光（0 圆角硬核 OS 模式自动切换为平头主强调色终端高亮条）
    if (pack.surface.radius === 0) {
      return (
        '<path class="m-sweep" style="--d:0.92s" d="M ' + (x1 - 4) + ' ' + (y - 5) + ' L ' + (x2 + 4) + ' ' + (y - 5) + '" ' +
        'fill="none" stroke="' + c.accentPrimary + '" stroke-width="26" stroke-linecap="butt" stroke-opacity="0.24"/>'
      );
    }
    return (
      '<path class="m-sweep" style="--d:0.92s" d="M ' + x1 + ' ' + (y - 4) + ' Q ' + mid + ' ' + (y - 7) + ' ' + x2 + ' ' + (y - 3) + '" ' +
      'fill="none" stroke="' + c.accentSecondary + '" stroke-width="24" stroke-linecap="round" stroke-opacity="0.32"' + wfAbs + '/>'
    );
  }

  /* ========================================================================
     5 大核心场景渲染
     ======================================================================== */

  /* Scene 1: Mode A 全屏口播 + HUD 轻贴片 */
  function sceneModeA(pack, uid, W, H, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var r = s.radius;
    var wf = wobbleAttr(pack, uid, false);
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var hostBackdrop = hostImageUrl
      ? '<image href="' + hostImageUrl + '" x="0" y="0" width="' + W + '" height="' + H + '" preserveAspectRatio="xMidYMid slice"/>' +
        '<rect width="' + W + '" height="' + H + '" fill="rgba(16,18,22,0.22)"/>'
      : '<rect width="' + W + '" height="' + H + '" fill="#262A30"/>' +
        '<rect x="' + (isVert ? 24 : 50) + '" y="48" width="' + (isVert ? 200 : 280) + '" height="' + (isVert ? 340 : 420) + '" rx="6" fill="#1F2227" stroke="#343942" stroke-width="2"/>' +
        '<rect x="' + (isVert ? 42 : 74) + '" y="94" width="60" height="84" rx="3" fill="#3B424D"/>' +
        '<rect x="' + (isVert ? 114 : 148) + '" y="114" width="44" height="64" rx="3" fill="' + c.accentPrimary + '" opacity="0.5"/>' +
        '<circle cx="' + (isVert ? 270 : 370) + '" cy="' + (isVert ? 340 : 220) + '" r="' + (isVert ? 78 : 88) + '" fill="#F2C9AC" stroke="#1E1D1B" stroke-width="3"/>' +
        '<path d="M ' + (isVert ? 192 : 282) + ' ' + (isVert ? 326 : 204) + ' Q ' + (isVert ? 210 : 300) + ' ' + (isVert ? 236 : 106) + ' ' + (isVert ? 270 : 370) + ' ' + (isVert ? 238 : 108) +
        ' Q ' + (isVert ? 334 : 444) + ' ' + (isVert ? 236 : 106) + ' ' + (isVert ? 348 : 458) + ' ' + (isVert ? 332 : 210) +
        ' Q ' + (isVert ? 306 : 410) + ' ' + (isVert ? 286 : 162) + ' ' + (isVert ? 270 : 370) + ' ' + (isVert ? 286 : 162) +
        ' Q ' + (isVert ? 230 : 326) + ' ' + (isVert ? 288 : 166) + ' ' + (isVert ? 192 : 282) + ' ' + (isVert ? 326 : 204) + ' Z" fill="#1F2024"/>' +
        '<path d="M ' + (isVert ? 136 : 216) + ' ' + H + ' Q ' + (isVert ? 162 : 244) + ' ' + (isVert ? 430 : 332) + ' ' + (isVert ? 270 : 370) + ' ' + (isVert ? 430 : 332) +
        ' Q ' + (isVert ? 378 : 496) + ' ' + (isVert ? 430 : 332) + ' ' + (isVert ? 404 : 524) + ' ' + H + ' Z" fill="#323842" stroke="#1E1D1B" stroke-width="3"/>' +
        '<rect x="' + (isVert ? 218 : 312) + '" y="' + (isVert ? 326 : 202) + '" width="42" height="28" rx="6" fill="none" stroke="#1E1D1B" stroke-width="3"/>' +
        '<rect x="' + (isVert ? 278 : 382) + '" y="' + (isVert ? 326 : 202) + '" width="42" height="28" rx="6" fill="none" stroke="#1E1D1B" stroke-width="3"/>' +
        '<line x1="' + (isVert ? 260 : 354) + '" y1="' + (isVert ? 338 : 215) + '" x2="' + (isVert ? 278 : 382) + '" y2="' + (isVert ? 338 : 215) + '" stroke="#1E1D1B" stroke-width="2.5"/>';

    var ox = isVert ? 36 : 566;
    var ow = isVert ? 468 : 354;
    var yList = isVert ? 54 : 64;
    var yPill = isVert ? 580 : 254;
    var yQuote = isVert ? 654 : 330;

    return (
      hostBackdrop +
      // Top-left subtle safe-zone badge
      '<g transform="translate(28, 22)"><g class="m-pop" style="--d:0.05s">' +
      '<rect x="0" y="0" width="128" height="26" rx="' + capR(r, 13) + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="1.8"/>' +
      '<circle cx="14" cy="13" r="4" fill="' + c.accentSecondary + '"/>' +
      '<text x="26" y="17" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="' + c.cardText + '">MODE A · 口播</text>' +
      '</g></g>' +

      // Variant A: 渐进式目录贴片 (Safe Zone Right / Top)
      '<g transform="translate(' + ox + ',' + yList + ')"><g class="m-slide-right" style="--d:0.12s">' +
      renderShadowRect(pack, uid, 0, 0, ow, 166, r) +
      '<rect x="0" y="0" width="' + ow + '" height="166" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      '<rect x="0" y="0" width="' + ow + '" height="34" rx="' + capR(r, Math.max(2, r - 1)) + '" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      renderOsStripes(pack, 198, ow - 80, 0, 34) +
      '<text x="16" y="22" font-family="' + mono + '" font-size="12" font-weight="800" fill="' + c.accentText + '">AGENDA // 今天拆 3 件事</text>' +
      renderBadgeSlot(pack, ow - 74, 4) +
      '<g class="m-pop" style="--d:0.28s"><rect x="16" y="48" width="22" height="22" rx="' + capR(r, 4) + '" fill="' + c.accentSecondary + '"/><text x="27" y="63" text-anchor="middle" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentText + '">01</text><text x="48" y="64" font-family="' + disp + '" font-size="14" font-weight="700" fill="' + c.cardText + '">为什么手搓动效总有廉价 AI 味</text></g>' +
      '<g class="m-pop" style="--d:0.52s"><rect x="16" y="84" width="22" height="22" rx="' + capR(r, 4) + '" fill="' + c.accentPrimary + '"/><text x="27" y="99" text-anchor="middle" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentText + '">02</text><text x="48" y="100" font-family="' + disp + '" font-size="14" font-weight="700" fill="' + c.cardText + '">偷骨架换皮肉：锁定专属视觉基因</text></g>' +
      '<g class="m-pop" style="--d:0.78s"><rect x="16" y="120" width="22" height="22" rx="' + capR(r, 4) + '" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.3"/><text x="27" y="135" text-anchor="middle" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.cardText + '">03</text><text x="48" y="136" font-family="' + disp + '" font-size="14" font-weight="700" fill="' + c.cardText + '">一键导出 Remotion / HyperFrames</text></g>' +
      '</g></g>' +

      // Variant B: 对比胶囊 A vs B
      '<g transform="translate(' + ox + ',' + yPill + ')"><g class="m-pop" style="--d:0.95s">' +
      renderShadowRect(pack, uid, 0, 0, ow, 52, capR(r, 26)) +
      '<rect x="0" y="0" width="' + ow + '" height="52" rx="' + capR(r, 26) + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      '<rect x="10" y="9" width="' + Math.round(ow * 0.36) + '" height="34" rx="' + capR(r, 17) + '" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.5"/>' +
      '<text x="' + (10 + Math.round(ow * 0.18)) + '" y="31" text-anchor="middle" font-family="' + disp + '" font-size="13" font-weight="700" fill="' + c.cardMuted + '">传统手搓</text>' +
      '<text x="' + Math.round(ow * 0.5) + '" y="31" text-anchor="middle" font-family="' + mono + '" font-size="14" font-weight="900" fill="' + c.accentSecondary + '">VS</text>' +
      '<rect x="' + (ow - 10 - Math.round(ow * 0.38)) + '" y="9" width="' + Math.round(ow * 0.38) + '" height="34" rx="' + capR(r, 17) + '" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="1.5"/>' +
      '<text x="' + (ow - 10 - Math.round(ow * 0.19)) + '" y="31" text-anchor="middle" font-family="' + disp + '" font-size="13" font-weight="800" fill="' + c.accentText + '">风格包直出</text>' +
      '</g></g>' +

      // Variant C: 金句结论块（克莱因 OS 模板使用黑框克莱因蓝底白字 + 扫光 OS 窗）
      '<g transform="translate(' + ox + ',' + yQuote + ')"><g class="m-pop" style="--d:1.25s">' +
      (isKleinOsKit(pack)
        ? renderOsWindowFrame(pack, uid, 0, 0, ow, 114, { skin: 'blue', title: 'KEY_TAKEAWAY.EXE', titleH: 26, sheen: true, shadowOffset: 8 }) +
          '<text x="16" y="64" font-family="' + disp + '" font-size="18" font-weight="900" fill="#FFFFFF">观众静音刷到 1 秒认出你</text>' +
          '<text x="16" y="92" font-family="' + disp + '" font-size="13" font-weight="600" fill="rgba(255,255,255,0.88)">贴片严守安全留白区，绝不遮挡出镜人脸</text>'
        : renderShadowRect(pack, uid, 0, 0, ow, 108, r) +
          '<rect x="0" y="0" width="' + ow + '" height="108" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<rect x="16" y="14" width="96" height="22" rx="' + capR(r, 4) + '" fill="' + c.accentSecondary + '"/>' +
          '<text x="64" y="29" text-anchor="middle" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentText + '">KEY TAKEAWAY</text>' +
          '<text x="16" y="64" font-family="' + disp + '" font-size="18" font-weight="900" fill="' + c.cardText + '">观众静音刷到 1 秒认出你</text>' +
          '<text x="16" y="90" font-family="' + disp + '" font-size="13.5" font-weight="600" fill="' + c.cardMuted + '">贴片严守安全留白区，绝不遮挡出镜人脸</text>') +
      '</g></g>' +

      renderSubtitle(pack, W / 2, H - 30, '开场只放轻贴片，既定调又不挡脸', isVert)
    );
  }

  /* Scene 2: Mode B 证据卡（荧光笔扫光 + 自动让位 + 焦点衰减 + 2.5D 镜头） */
  function sceneEvidence(pack, uid, W, H, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var r = s.radius;
    var wf = wobbleAttr(pack, uid, false);
    var wfAbs = wobbleAttr(pack, uid, true);
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var card1X = isVert ? 32 : 44;
    var card1Y = isVert ? 104 : 114;
    var card2X = isVert ? 54 : 306;
    var card2Y = isVert ? 276 : 104;
    var card2W = isVert ? 452 : 434;
    var card2H = isVert ? 310 : 284;

    return (
      renderCanvasBackdrop(pack, uid, W, H) +

      // 2.5D CameraRig Wrapper
      '<g class="m-cam-rig">' +

      // Card A: 先居中入场，随后自动让位左移 + 焦点衰减 (opacity: focusDimOpacity)
      '<g transform="translate(' + card1X + ',' + card1Y + ')">' +
      '<g class="m-reflow-card">' +
      '<rect x="0" y="0" width="234" height="154" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + (sw * 0.85).toFixed(1) + '"' + wf + '/>' +
      '<rect x="0" y="0" width="234" height="30" rx="' + capR(r, Math.max(2, r - 1)) + '" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.4"/>' +
      '<text x="14" y="20" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.cardMuted + '">CARD 01 · 已讲完</text>' +
      '<text x="14" y="58" font-family="' + disp + '" font-size="14" font-weight="700" fill="' + c.cardText + '">先居中弹出第一张证据卡</text>' +
      '<text x="14" y="84" font-family="' + disp + '" font-size="13" fill="' + c.cardMuted + '">新卡入场时自动左移退暗</text>' +
      '<text x="14" y="108" font-family="' + disp + '" font-size="13" fill="' + c.cardMuted + '">绝不和当前重点抢戏</text>' +
      '<rect x="14" y="122" width="114" height="20" rx="' + capR(r, 10) + '" fill="' + c.cardBgAlt + '"/>' +
      '<text x="71" y="136" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + c.cardMuted + '">● Focus Dimming</text>' +
      '</g></g>' +

      // Card B: 主焦点证据卡 + 荧光笔/圈注扫光 + 专属角标
      '<g transform="translate(' + card2X + ',' + card2Y + ')"><g class="m-pop" style="--d:0.55s">' +
      renderShadowRect(pack, uid, 0, 0, card2W, card2H, r) +
      '<rect x="0" y="0" width="' + card2W + '" height="' + card2H + '" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      '<rect x="0" y="0" width="' + card2W + '" height="38" rx="' + capR(r, Math.max(2, r - 1)) + '" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      renderOsStripes(pack, 240, card2W - 84, 0, 38) +
      '<text x="18" y="24" font-family="' + mono + '" font-size="12" font-weight="800" fill="' + c.accentText + '">EVIDENCE 02 // 核心视觉高亮</text>' +
      renderBadgeSlot(pack, card2W - 76, 5) +

      // Highlighter / Underline / Circle on Key Line
      renderHighlightLayer(pack, uid, 22, 126, card2W - 44) +

      '<text x="22" y="78" font-family="' + disp + '" font-size="15" font-weight="700" fill="' + c.cardMuted + '">① 偷骨架换皮肉：同一分镜秒换 10 种皮肤</text>' +
      '<text x="22" y="130" font-family="' + disp + '" font-size="18" font-weight="900" fill="' + c.cardText + '">② 荧光笔扫亮核心词，2.5D 镜头同步推近</text>' +
      '<text x="22" y="176" font-family="' + disp + '" font-size="14" fill="' + c.cardMuted + '">高对比配色严格护眼，手绘墨线和材质颗粒保留活人温度</text>' +
      '<text x="22" y="204" font-family="' + disp + '" font-size="14" fill="' + c.cardMuted + '">支持一键导出 Remotion 与 HyperFrames 双引擎施工包</text>' +

      // Bottom tags
      '<g transform="translate(22, 232)">' +
      (r === 0 ? '<rect x="4" y="4" width="124" height="28" fill="' + c.shadowColor + '"/>' : '') +
      '<rect x="0" y="0" width="124" height="28" rx="' + capR(r, 14) + '" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="' + (r === 0 ? '2.4' : '1.6') + '"/>' +
      '<text x="62" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + c.accentText + '">自动让位重排</text>' +
      (r === 0 ? '<rect x="140" y="4" width="124" height="28" fill="' + c.accentPrimary + '"/>' : '') +
      '<rect x="136" y="0" width="124" height="28" rx="' + capR(r, 14) + '" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="' + (r === 0 ? '2.4' : '1.6') + '"/>' +
      '<text x="198" y="18" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + c.accentText + '">手绘扫光动效</text>' +
      '</g>' +
      '</g></g>' +

      // Callout Annotation Arrow + Bubble（克莱因 OS 模板配黑框纯黑底白字 OS 窗）
      (isVert
        ? '<g transform="translate(260, 622)"><g class="m-pop" style="--d:1.3s">' +
          (isKleinOsKit(pack)
            ? renderOsWindowFrame(pack, uid, 0, 0, 240, 82, { skin: 'dark', title: 'NOTE.SYS', titleH: 24, shadowOffset: 7 }) +
              '<text x="14" y="56" font-family="' + disp + '" font-size="13.5" font-weight="700" fill="#FFFFFF">黑底白字 OS 注解窗口</text>'
            : renderShadowRect(pack, uid, 0, 0, 240, 74, r) +
              '<rect x="0" y="0" width="240" height="74" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.accentSecondary + '" stroke-width="' + sw + '"' + wf + '/>' +
              '<text x="16" y="28" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentSecondary + '">NOTE // 注解气泡</text>' +
              '<text x="16" y="54" font-family="' + disp + '" font-size="14" font-weight="700" fill="' + c.cardText + '">滤镜防裁切，扫光饱满！</text>') +
          '</g></g>'
        : '<path class="m-arrow" style="--d:1.15s" d="M 744 218 Q 774 188 796 206" fill="none" stroke="' + c.accentSecondary + '" stroke-width="2.6" stroke-linecap="round"' + wfAbs + '/>' +
          '<path class="m-arrow" style="--d:1.35s" d="M 786 206 L 798 208 L 794 196" fill="none" stroke="' + c.accentSecondary + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
          '<g transform="translate(766, 224)"><g class="m-pop" style="--d:1.3s">' +
          (isKleinOsKit(pack)
            ? renderOsWindowFrame(pack, uid, 0, 0, 168, 136, { skin: 'dark', title: 'NOTE.SYS', titleH: 26, shadowOffset: 8 }) +
              '<text x="14" y="56" font-family="' + disp + '" font-size="14" font-weight="800" fill="#FFFFFF">焦点衰减机制</text>' +
              '<text x="14" y="80" font-family="' + disp + '" font-size="12" fill="rgba(255,255,255,0.72)">左卡自动退暗至</text>' +
              '<rect x="14" y="96" width="138" height="24" fill="' + c.accentPrimary + '"/>' +
              '<text x="83" y="112" text-anchor="middle" font-family="' + mono + '" font-size="12" font-weight="900" fill="#FFFFFF">opacity: ' + pack.motion.focusDimOpacity + '</text>'
            : renderShadowRect(pack, uid, 0, 0, 166, 134, r) +
              '<rect x="0" y="0" width="166" height="134" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.accentSecondary + '" stroke-width="' + sw + '"' + wf + '/>' +
              '<rect x="12" y="14" width="84" height="22" rx="' + capR(r, 4) + '" fill="' + c.accentSecondary + '"/>' +
              '<text x="54" y="29" text-anchor="middle" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="' + c.accentText + '">注解气泡</text>' +
              '<text x="12" y="64" font-family="' + disp + '" font-size="14" font-weight="800" fill="' + c.cardText + '">焦点衰减机制</text>' +
              '<text x="12" y="88" font-family="' + disp + '" font-size="12" fill="' + c.cardMuted + '">左卡自动退暗至</text>' +
              '<text x="12" y="110" font-family="' + mono + '" font-size="13" font-weight="800" fill="' + c.accentPrimary + '">opacity: ' + pack.motion.focusDimOpacity + '</text>') +
          '</g></g>') +

      '</g>' +

      // Global Chrome (Outside CameraRig!)
      renderChapterHUD(pack, uid, 30, 24, '02/05', '核心证据与高亮') +
      renderHostPiP(pack, uid, 34, isVert ? 732 : 344, isVert ? 132 : 148, hostImageUrl) +
      renderSubtitle(pack, isVert ? 270 : 535, H - 30, '旧卡自动左移退暗，新卡扫光推镜进场', isVert)
    );
  }

  /* Scene 3: Mode B 量化仪表盘错峰飙升 + 动态时间轴 */
  function sceneMetrics(pack, uid, W, H, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var r = s.radius;
    var wf = wobbleAttr(pack, uid, false);
    var wfAbs = wobbleAttr(pack, uid, true);
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var g1X = isVert ? 34 : 234;
    var g1Y = isVert ? 98 : 88;
    var g1W = isVert ? 226 : 326;
    var g2X = isVert ? 280 : 592;
    var g2Y = isVert ? 98 : 88;
    var g2W = isVert ? 226 : 334;
    var tlX = isVert ? 34 : 234;
    var tlY = isVert ? 360 : 318;
    var tlW = isVert ? 472 : 692;
    var phDist = isVert ? 284 : 440;

    var isOs = isKleinOsKit(pack);

    return (
      renderCanvasBackdrop(pack, uid, W, H) +

      // Gauge 1 (Arc Gauge - starts at 0.2s)
      '<g transform="translate(' + g1X + ',' + g1Y + ')"><g class="m-pop" style="--d:0.1s">' +
      (isOs
        ? renderOsWindowFrame(pack, uid, 0, 0, g1W, 206, { skin: 'light', title: 'METRIC_01.EXE', titleH: 28, striped: true })
        : renderShadowRect(pack, uid, 0, 0, g1W, 206, r) +
          '<rect x="0" y="0" width="' + g1W + '" height="206" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<text x="18" y="28" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentPrimary + '">METRIC 01 // 视觉辨识度</text>') +
      '<g transform="translate(' + Math.round(g1W / 2 - 103) + ', ' + (isOs ? 16 : 10) + ')">' +
      '<path d="M 38 134 A 66 66 0 1 1 168 134" fill="none" stroke="' + c.cardBgAlt + '" stroke-width="14" stroke-linecap="' + (isOs ? 'butt' : 'round') + '"/>' +
      '<path class="m-gauge-arc" style="--d:0.28s;--gauge-end:28" d="M 38 134 A 66 66 0 1 1 168 134" fill="none" stroke="' + c.accentPrimary + '" stroke-width="14" stroke-linecap="' + (isOs ? 'butt' : 'round') + '"' + wfAbs + '/>' +
      '<text x="103" y="114" text-anchor="middle" font-family="' + mono + '" font-size="30" font-weight="900" fill="' + c.cardText + '">94%</text>' +
      '<text x="103" y="140" text-anchor="middle" font-family="' + disp + '" font-size="12" fill="' + c.cardMuted + '">1 秒频道记忆点</text>' +
      '</g>' +
      '<rect x="18" y="168" width="' + (g1W - 36) + '" height="24" rx="' + capR(r, 12) + '" fill="' + (isOs ? c.ink : c.cardBgAlt) + '"/>' +
      '<text x="' + (g1W / 2) + '" y="184" text-anchor="middle" font-size="11" font-weight="700" fill="' + (isOs ? '#FFFFFF' : c.cardText) + '">先发启动 · +0.0s</text>' +
      '</g></g>' +

      // Gauge 2 (Staggered Bar Metrics - delayed +0.42s! 克莱因 OS 模板配黑框蓝底白字 + 斜扫光 OS 窗)
      '<g transform="translate(' + g2X + ',' + g2Y + ')"><g class="m-pop" style="--d:0.48s">' +
      (isOs
        ? renderOsWindowFrame(pack, uid, 0, 0, g2W, 206, { skin: 'blue', title: 'METRIC_02.SYS', titleH: 28, sheen: true })
        : renderShadowRect(pack, uid, 0, 0, g2W, 206, r) +
          '<rect x="0" y="0" width="' + g2W + '" height="206" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<text x="18" y="28" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.accentSecondary + '">METRIC 02 // 错峰飙升</text>') +
      '<text x="18" y="64" font-family="' + disp + '" font-size="13" font-weight="700" fill="' + (isOs ? '#FFFFFF' : c.cardText) + '">复用生产提速</text>' +
      '<text x="' + (g2W - 18) + '" y="64" text-anchor="end" font-family="' + mono + '" font-size="14" font-weight="900" fill="' + (isOs ? '#FFFFFF' : c.accentSecondary) + '">4.6x</text>' +
      '<rect x="18" y="74" width="' + (g2W - 36) + '" height="16" rx="' + capR(r, 8) + '" fill="' + (isOs ? 'rgba(255,255,255,0.16)' : c.cardBgAlt) + '" stroke="' + (isOs ? '#FFFFFF' : c.ink) + '" stroke-width="' + (isOs ? '1.8' : '1.2') + '"/>' +
      '<rect class="m-bar-fill" style="--d:0.68s" x="20" y="76" width="' + Math.round((g2W - 40) * 0.88) + '" height="12" rx="' + capR(r, 6) + '" fill="' + (isOs ? '#FFFFFF' : c.accentSecondary) + '"/>' +

      '<text x="18" y="120" font-family="' + disp + '" font-size="13" font-weight="700" fill="' + (isOs ? '#FFFFFF' : c.cardText) + '">Token 消耗压缩</text>' +
      '<text x="' + (g2W - 18) + '" y="120" text-anchor="end" font-family="' + mono + '" font-size="14" font-weight="900" fill="' + (isOs ? '#00FFFF' : c.accentPrimary) + '">-82%</text>' +
      '<rect x="18" y="130" width="' + (g2W - 36) + '" height="16" rx="' + capR(r, 8) + '" fill="' + (isOs ? 'rgba(255,255,255,0.16)' : c.cardBgAlt) + '" stroke="' + (isOs ? '#FFFFFF' : c.ink) + '" stroke-width="' + (isOs ? '1.8' : '1.2') + '"/>' +
      '<rect class="m-bar-fill" style="--d:0.95s" x="20" y="132" width="' + Math.round((g2W - 40) * 0.82) + '" height="12" rx="' + capR(r, 6) + '" fill="' + (isOs ? '#00FFFF' : c.accentPrimary) + '"/>' +

      '<rect x="18" y="168" width="' + (g2W - 36) + '" height="24" rx="' + capR(r, 12) + '" fill="' + (isOs ? c.cardBg : c.cardBgAlt) + '"/>' +
      '<text x="' + (g2W / 2) + '" y="184" text-anchor="middle" font-size="11" font-weight="800" fill="' + c.cardText + '">错峰启动 · +0.42s（拒绝齐步走）</text>' +
      '</g></g>' +

      // InteractiveTimeline（克莱因 OS 模板配黑顶条纹复古 OS 窗）
      '<g transform="translate(' + tlX + ',' + tlY + ')"><g class="m-pop" style="--d:0.32s">' +
      (isOs
        ? renderOsWindowFrame(pack, uid, 0, 0, tlW, 144, { skin: 'light', barStyle: 'dark', title: 'TIMELINE.SYS // 128 BPM SYNC', titleH: 28, striped: true })
        : renderShadowRect(pack, uid, 0, 0, tlW, 134, r) +
          '<rect x="0" y="0" width="' + tlW + '" height="134" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<text x="18" y="28" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.cardMuted + '">TIMELINE // 动态时间轴与游标区间拉满</text>') +

      '<g transform="translate(0, ' + (isOs ? 12 : 0) + ')">' +
      // Base track
      '<line x1="48" y1="74" x2="' + (tlW - 48) + '" y2="74" stroke="' + c.cardBgAlt + '" stroke-width="8" stroke-linecap="' + (isOs ? 'butt' : 'round') + '"/>' +
      // Active range fill
      '<rect class="m-bar-fill" style="--d:0.48s" x="48" y="70" width="' + phDist + '" height="8" rx="' + capR(r, 4) + '" fill="' + c.accentPrimary + '"/>' +

      // 4 Nodes
      (function () {
        var labels = ['01 放素材', '02 审分镜', '03 换皮肤', '04 出成片'];
        var step = (tlW - 96) / 3;
        var out = '';
        for (var i = 0; i < 4; i++) {
          var nx = Math.round(48 + step * i);
          var active = i <= 2;
          out +=
            '<circle cx="' + nx + '" cy="74" r="10" fill="' + (active ? c.accentPrimary : c.cardBg) + '" stroke="' + c.ink + '" stroke-width="2.2"/>' +
            '<text x="' + nx + '" y="108" text-anchor="middle" font-family="' + disp + '" font-size="12" font-weight="' + (i === 2 ? '800' : '600') + '" fill="' + (i === 2 ? c.accentSecondary : c.cardText) + '">' + labels[i] + '</text>';
        }
        return out;
      })() +

      // Animated Playhead
      '<g class="m-playhead" style="--ph-dist:' + phDist + 'px">' +
      '<polygon points="48,48 56,60 40,60" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="1.5"/>' +
      '<rect x="26" y="34" width="44" height="16" rx="' + capR(r, 4) + '" fill="' + c.accentSecondary + '"/>' +
      '<text x="48" y="45" text-anchor="middle" font-family="' + mono + '" font-size="9.5" font-weight="800" fill="' + c.accentText + '">NOW</text>' +
      '</g>' +
      '</g>' +
      '</g></g>' +

      renderChapterHUD(pack, uid, 30, 24, '03/05', '数据飙升与时间轴') +
      renderHostPiP(pack, uid, 34, isVert ? 732 : 344, isVert ? 132 : 148, hostImageUrl) +
      renderSubtitle(pack, isVert ? 270 : 548, H - 30, '多组指标必须错峰飙升，绝不死板齐步走', isVert)
    );
  }

  /* Scene 4: Mode B 倾斜错峰卡片组 + 泳道架构拆解 + 拟真矢量光标 */
  function sceneGallery(pack, uid, W, H, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var r = s.radius;
    var wf = wobbleAttr(pack, uid, false);
    var wfAbs = wobbleAttr(pack, uid, true);
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var gx = isVert ? 28 : 226;
    var gy = isVert ? 98 : 84;
    var cardW = isVert ? 152 : 206;
    var gap = isVert ? 14 : 26;
    var laneX = isVert ? 30 : 226;
    var laneY = isVert ? 336 : 292;
    var laneW = isVert ? 480 : 694;

    var isOs = isKleinOsKit(pack);
    var cards = isOs
      ? [
          { title: '复古白 OS 窗', sub: '黑框 + #F2F2EE 底', rot: -3.2, delay: '0.08s', tag: 'WIN_01.EXE', skin: 'light' },
          { title: '克莱因蓝窗', sub: '黑框蓝底 + 扫光', rot: 2.0, delay: '0.28s', tag: 'BLUE_02.EXE', skin: 'blue' },
          { title: '暗黑终端窗', sub: '黑框黑底白字', rot: -1.8, delay: '0.48s', tag: 'TERM_03.SYS', skin: 'dark' }
        ]
      : [
          { title: '方案 A · 星海', sub: '护眼暗幕 + 排线', rot: -3.6, delay: '0.08s', tag: 'OVA', skin: 'default' },
          { title: '方案 B · 青灰', sub: '漫稿网点 + 柿红', rot: 2.2, delay: '0.28s', tag: 'MANGA', skin: 'default' },
          { title: '方案 C · 蓝图', sub: '冷暖反差 + 红圈', rot: -2.0, delay: '0.48s', tag: 'RISO', skin: 'default' }
        ];

    var gallerySvg = '';
    for (var i = 0; i < cards.length; i++) {
      var item = cards[i];
      var cx = gx + i * (cardW + gap);
      if (isOs) {
        var isDarkCard = item.skin === 'blue' || item.skin === 'dark';
        var fgTitle = isDarkCard ? '#FFFFFF' : c.cardText;
        var fgSub = isDarkCard ? 'rgba(255,255,255,0.78)' : c.cardMuted;
        var innerFill = item.skin === 'light' ? c.cardBgAlt : (item.skin === 'blue' ? 'rgba(255,255,255,0.14)' : '#141720');
        var innerStroke = isDarkCard ? '#FFFFFF' : c.ink;
        gallerySvg +=
          '<g transform="translate(' + cx + ',' + gy + ') rotate(' + item.rot + ' ' + (cardW / 2) + ' 82)">' +
          '<g class="m-pop" style="--d:' + item.delay + '">' +
          renderOsWindowFrame(pack, uid, 0, 0, cardW, 166, {
            skin: item.skin,
            title: item.tag,
            titleH: 25,
            sheen: item.skin === 'blue',
            shadowOffset: 8
          }) +
          '<rect x="12" y="37" width="' + (cardW - 24) + '" height="64" fill="' + innerFill + '" stroke="' + innerStroke + '" stroke-width="1.6"/>' +
          '<rect x="20" y="47" width="44" height="16" fill="' + (item.skin === 'blue' ? '#FFFFFF' : c.accentPrimary) + '"/>' +
          '<text x="42" y="59" text-anchor="middle" font-family="' + mono + '" font-size="9" font-weight="900" fill="' + (item.skin === 'blue' ? c.accentPrimary : '#FFFFFF') + '">OS ' + (i + 1) + '</text>' +
          '<line x1="20" y1="74" x2="' + (cardW - 32) + '" y2="74" stroke="' + fgTitle + '" stroke-opacity="0.45" stroke-width="3"/>' +
          '<line x1="20" y1="86" x2="' + (cardW - 56) + '" y2="86" stroke="' + fgTitle + '" stroke-opacity="0.28" stroke-width="3"/>' +
          '<text x="14" y="128" font-family="' + disp + '" font-size="14" font-weight="900" fill="' + fgTitle + '">' + item.title + '</text>' +
          '<text x="14" y="149" font-family="' + disp + '" font-size="11.5" fill="' + fgSub + '">' + item.sub + '</text>' +
          '</g></g>';
      } else {
        gallerySvg +=
          '<g transform="translate(' + cx + ',' + gy + ') rotate(' + item.rot + ' ' + (cardW / 2) + ' 82)">' +
          '<g class="m-pop" style="--d:' + item.delay + '">' +
          renderShadowRect(pack, uid, 0, 0, cardW, 162, r) +
          '<rect x="0" y="0" width="' + cardW + '" height="162" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<rect x="10" y="10" width="' + (cardW - 20) + '" height="88" rx="' + Math.max(2, r - 2) + '" fill="' + (i === 1 ? c.accentPrimary : c.cardBgAlt) + '" stroke="' + c.ink + '" stroke-width="1.4"/>' +
          '<rect x="20" y="20" width="54" height="20" rx="10" fill="' + (i === 1 ? c.accentSecondary : c.accentPrimary) + '"/>' +
          '<text x="47" y="34" text-anchor="middle" font-family="' + mono + '" font-size="10" font-weight="800" fill="' + c.accentText + '">' + item.tag + '</text>' +
          '<line x1="20" y1="56" x2="' + (cardW - 32) + '" y2="56" stroke="' + (i === 1 ? c.accentText : c.ink) + '" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round"/>' +
          '<line x1="20" y1="72" x2="' + (cardW - 58) + '" y2="72" stroke="' + (i === 1 ? c.accentText : c.ink) + '" stroke-opacity="0.22" stroke-width="3" stroke-linecap="round"/>' +
          '<text x="14" y="124" font-family="' + disp + '" font-size="14" font-weight="800" fill="' + c.cardText + '">' + item.title + '</text>' +
          '<text x="14" y="146" font-family="' + disp + '" font-size="11.5" fill="' + c.cardMuted + '">' + item.sub + '</text>' +
          '</g></g>';
      }
    }

    var btnX = laneW - 154;
    var btnY = isOs ? 62 : 58;

    return (
      renderCanvasBackdrop(pack, uid, W, H) +
      gallerySvg +

      // MultiLaneStoryboard + Hand-Drawn Arrow + Target Button + VirtualCursor
      '<g transform="translate(' + laneX + ',' + laneY + ')"><g class="m-pop" style="--d:0.55s">' +
      (isOs
        ? renderOsWindowFrame(pack, uid, 0, 0, laneW, 162, { skin: 'light', barStyle: 'dark', title: 'PIPELINE.EXE // 多窗口与拟真光标', titleH: 28, striped: true })
        : renderShadowRect(pack, uid, 0, 0, laneW, 156, r) +
          '<rect x="0" y="0" width="' + laneW + '" height="156" rx="' + r + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
          '<text x="18" y="26" font-family="' + mono + '" font-size="11" font-weight="800" fill="' + c.cardMuted + '">STORYBOARD LANES // 手绘箭头 &amp; 拟真矢量光标</text>') +

      // Lane nodes
      '<rect x="18" y="48" width="' + (isVert ? 120 : 162) + '" height="54" rx="' + r + '" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.8"/>' +
      '<text x="' + (isVert ? 78 : 99) + '" y="71" text-anchor="middle" font-family="' + disp + '" font-size="12.5" font-weight="800" fill="' + c.cardText + '">参考图 + 提示词</text>' +
      '<text x="' + (isVert ? 78 : 99) + '" y="90" text-anchor="middle" font-family="' + mono + '" font-size="10" fill="' + c.cardMuted + '">Prompt IN</text>' +

      '<path class="m-arrow" style="--d:0.85s" d="M ' + (isVert ? 142 : 186) + ' 75 Q ' + (isVert ? 164 : 216) + ' 58 ' + (isVert ? 182 : 244) + ' 75" fill="none" stroke="' + c.ink + '" stroke-width="2.4" stroke-linecap="round"' + wfAbs + '/>' +

      '<rect x="' + (isVert ? 186 : 250) + '" y="48" width="' + (isVert ? 116 : 168) + '" height="54" rx="' + r + '" fill="' + c.accentPrimary + '" stroke="' + c.ink + '" stroke-width="1.8"/>' +
      '<text x="' + (isVert ? 244 : 334) + '" y="71" text-anchor="middle" font-family="' + disp + '" font-size="12.5" font-weight="800" fill="' + c.accentText + '">工坊预览微调</text>' +
      '<text x="' + (isVert ? 244 : 334) + '" y="90" text-anchor="middle" font-family="' + mono + '" font-size="10" fill="' + c.accentText + '" opacity="0.85">0 Token Live</text>' +

      '<path class="m-arrow" style="--d:1.1s" d="M ' + (isVert ? 306 : 424) + ' 75 Q ' + (isVert ? 316 : 478) + ' 92 ' + (btnX - 6) + ' 75" fill="none" stroke="' + c.accentSecondary + '" stroke-width="2.4" stroke-linecap="round"' + wfAbs + '/>' +

      // Target Button clicked by VirtualCursor
      (r === 0 ? '<rect x="' + (btnX + 4) + '" y="' + (btnY + 4) + '" width="136" height="38" fill="' + c.accentPrimary + '"/>' : '') +
      '<rect x="' + btnX + '" y="' + btnY + '" width="136" height="38" rx="' + capR(r, 19) + '" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="' + (r === 0 ? '2.4' : '2') + '"/>' +
      '<text x="' + (btnX + 68) + '" y="' + (btnY + 23) + '" text-anchor="middle" font-family="' + disp + '" font-size="12.5" font-weight="800" fill="' + c.accentText + '">一键导出成片</text>' +

      // Click Ripple
      '<circle class="m-ripple" cx="' + (btnX + 86) + '" cy="' + (btnY + 22) + '" r="16" fill="none" stroke="' + c.accentSecondary + '" stroke-width="3"/>' +

      // VirtualCursor (Vector Arrow gliding to target button!)
      '<g transform="translate(' + (btnX + 86) + ',' + (btnY + 22) + ')">' +
      '<g class="m-cursor">' +
      '<path d="M 0 0 L 0 24 L 6 19 L 11 28 L 15 26 L 10 17 L 18 17 Z" fill="#FFFFFF" stroke="#141619" stroke-width="2" stroke-linejoin="round"/>' +
      '</g></g>' +

      // Bottom dimension bar
      '<rect x="18" y="118" width="' + (laneW - 36) + '" height="24" rx="4" fill="' + c.cardBgAlt + '"/>' +
      '<text x="30" y="134" font-family="' + mono + '" font-size="10.5" font-weight="700" fill="' + c.cardMuted + '">PIPELINE // 倾斜卡片错峰飞入 + 手绘箭头路径 + 贝塞尔光标点击反馈</text>' +
      '</g></g>' +

      renderChapterHUD(pack, uid, 30, 24, '04/05', '卡片组与拟真光标') +
      renderHostPiP(pack, uid, 34, isVert ? 732 : 344, isVert ? 132 : 148, hostImageUrl) +
      renderSubtitle(pack, isVert ? 270 : 548, H - 30, '倾斜贴纸错峰飞入，光标曲线落点带点击临场感', isVert)
    );
  }

  /* Scene 5: Mode C 全屏实测演示 + 跨镜 PiP + 终场印章 */
  function sceneDemo(pack, uid, W, H, hostImageUrl) {
    var c = pack.colors;
    var s = pack.surface;
    var sw = s.strokeWidth;
    var r = s.radius;
    var wf = wobbleAttr(pack, uid, false);
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var fx = isVert ? 24 : 46;
    var fy = isVert ? 74 : 26;
    var fw = W - fx * 2;
    var fh = isVert ? 620 : 446;
    var clipDemo = uid + '-demo-clip';

    var stampContent = pack.svgSlots && pack.svgSlots.stampSvg
      ? pack.svgSlots.stampSvg
      : '<g><rect x="4" y="4" width="112" height="40" rx="6" fill="' + c.accentSecondary + '" stroke="' + c.ink + '" stroke-width="2.2"/>' +
        '<text x="60" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="' + c.accentText + '">实测通过 ✓</text></g>';

    return (
      renderCanvasBackdrop(pack, uid, W, H) +

      // Browser/App Demo Window
      '<g transform="translate(' + fx + ',' + fy + ')"><g class="m-pop" style="--d:0.06s">' +
      renderShadowRect(pack, uid, 0, 0, fw, fh, capR(r, r + 2)) +
      '<rect x="0" y="0" width="' + fw + '" height="' + fh + '" rx="' + capR(r, r + 2) + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + sw + '"' + wf + '/>' +
      // Window Header
      '<rect x="0" y="0" width="' + fw + '" height="34" rx="' + r + '" fill="' + (r === 0 ? c.accentPrimary : c.canvasPanel) + '" stroke="' + c.ink + '" stroke-width="' + (sw * 0.85).toFixed(1) + '"/>' +
      '<circle cx="18" cy="17" r="4.5" fill="' + (r === 0 ? c.accentText : c.accentSecondary) + '"/>' +
      '<circle cx="33" cy="17" r="4.5" fill="' + (r === 0 ? c.accentText : c.accentPrimary) + '"/>' +
      '<circle cx="48" cy="17" r="4.5" fill="' + (r === 0 ? c.accentText : c.canvasMuted) + '"/>' +
      '<rect x="74" y="8" width="' + Math.min(340, fw - 104) + '" height="18" rx="' + capR(r, 9) + '" fill="' + (r === 0 ? c.ink : c.canvasBg) + '"/>' +
      '<text x="88" y="20" font-family="' + mono + '" font-size="10" fill="' + (r === 0 ? c.accentText : c.canvasText) + '">https://ajuai233.com // MODE C 全屏演示</text>' +

      // Scrolling Demo Viewport
      '<clipPath id="' + clipDemo + '"><rect x="3" y="36" width="' + (fw - 6) + '" height="' + (fh - 39) + '" rx="4"/></clipPath>' +
      '<g clip-path="url(#' + clipDemo + ')">' +
      '<g class="m-demo-scroll">' +
      '<rect x="24" y="54" width="' + (fw - 48) + '" height="120" rx="8" fill="' + c.accentPrimary + '"/>' +
      '<text x="44" y="96" font-family="' + disp + '" font-size="' + (isVert ? 18 : 26) + '" font-weight="900" fill="' + c.accentText + '">阿聚AJU · AI 学习搭子实测成品站</text>' +
      '<text x="44" y="128" font-family="' + disp + '" font-size="' + (isVert ? 12 : 13.5) + '" fill="' + c.accentText + '" opacity="0.88">' + (isVert ? 'Mode C 打破画布疲劳，展示真实成品效果' : 'Mode C 打破画布疲劳（Pattern Interrupt），100% 展示真实交付效果') + '</text>' +
      '<rect x="44" y="144" width="110" height="16" rx="8" fill="' + c.accentSecondary + '"/>' +

      // Mock cards scrolling up
      '<rect x="24" y="192" width="' + Math.round((fw - 64) / 2) + '" height="142" rx="8" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.4"/>' +
      '<text x="42" y="226" font-family="' + disp + '" font-size="15" font-weight="800" fill="' + c.cardText + '">① 免费工具横向实测</text>' +
      '<text x="42" y="254" font-family="' + disp + '" font-size="12.5" fill="' + c.cardMuted + '">实拍录屏平滑滚览</text>' +
      '<rect x="42" y="276" width="120" height="36" rx="6" fill="' + c.accentPrimary + '" opacity="0.24"/>' +

      '<rect x="' + (40 + Math.round((fw - 64) / 2)) + '" y="192" width="' + Math.round((fw - 64) / 2) + '" height="142" rx="8" fill="' + c.cardBgAlt + '" stroke="' + c.ink + '" stroke-width="1.4"/>' +
      '<text x="' + (58 + Math.round((fw - 64) / 2)) + '" y="226" font-family="' + disp + '" font-size="15" font-weight="800" fill="' + c.cardText + '">② 代码流工作台复现</text>' +
      '<text x="' + (58 + Math.round((fw - 64) / 2)) + '" y="254" font-family="' + disp + '" font-size="12.5" fill="' + c.cardMuted + '">自动对齐口播字幕节点</text>' +
      '<rect x="' + (58 + Math.round((fw - 64) / 2)) + '" y="276" width="120" height="36" rx="6" fill="' + c.accentSecondary + '" opacity="0.28"/>' +

      '<rect x="24" y="352" width="' + (fw - 48) + '" height="148" rx="8" fill="' + c.canvasPanel + '"/>' +
      '<text x="44" y="394" font-family="' + mono + '" font-size="' + (isVert ? 12 : 14) + '" font-weight="800" fill="' + c.canvasText + '">&gt; render complete · 316/316 frames · 0 warnings</text>' +
      '<text x="44" y="426" font-family="' + disp + '" font-size="' + (isVert ? 12.5 : 14) + '" fill="' + c.canvasMuted + '">无缝跨镜保留左下角 HostPiP，保持主播陪伴感不断线</text>' +
      '<rect x="44" y="452" width="180" height="24" rx="12" fill="' + c.accentSecondary + '"/>' +
      '</g></g>' +
      '</g></g>' +

      // Seamless cross-stage HostPiP
      renderHostPiP(pack, uid, 34, isVert ? 732 : 344, isVert ? 132 : 148, hostImageUrl) +

      // Custom Stamp Slam (bottom-right)
      '<g transform="translate(' + (W - 178) + ',' + (isVert ? 768 : 374) + ')">' +
      '<g class="m-stamp" style="--d:1.05s"><g transform="scale(1.15)">' + stampContent + '</g></g>' +
      '</g>' +

      renderSubtitle(pack, isVert ? 270 : 490, H - 22, '全屏成品演示无缝保留 PiP，终场盖章干脆收尾', isVert)
    );
  }

  /* ========================================================================
     Scene 6: 克莱因 OS 模板专属内置特效库（像素风 / 玻璃棱镜 / 蓝窗扫光 / 窗口变体）
     ======================================================================== */
  function buildVoxelWordSvg(word, startX, startY, cell, gap) {
    var FONT = {
      A: ['01110', '10001', '11111', '10001', '10001'],
      J: ['00111', '00010', '00010', '10010', '01100'],
      U: ['10001', '10001', '10001', '10001', '01110'],
      O: ['01110', '10001', '10001', '10001', '01110'],
      S: ['01111', '10000', '01110', '00001', '11110'],
      '2': ['01110', '10001', '00110', '01000', '11111'],
      '0': ['01110', '10011', '10101', '11001', '01110'],
      '.': ['00000', '00000', '00000', '00100', '00100'],
      ' ': ['000', '000', '000', '000', '000']
    };
    var depth = Math.round(cell * 0.42);
    var out = '<g class="m-voxel-pulse">';
    var cursorX = startX;
    for (var ci = 0; ci < word.length; ci++) {
      var ch = word[ci];
      var grid = FONT[ch] || FONT[' '];
      var cols = grid[0].length;
      for (var row = 0; row < grid.length; row++) {
        for (var col = 0; col < cols; col++) {
          if (grid[row][col] !== '1') continue;
          var vx = cursorX + col * (cell + 2);
          var vy = startY + row * (cell + 2);
          // 顶面（亮蓝高光）
          out += '<polygon points="' + vx + ',' + vy + ' ' + (vx + depth) + ',' + (vy - depth) + ' ' + (vx + cell + depth) + ',' + (vy - depth) + ' ' + (vx + cell) + ',' + vy + '" fill="#3D6BFF" stroke="#081244" stroke-width="0.9"/>';
          // 右侧面（深钴蓝）
          out += '<polygon points="' + (vx + cell) + ',' + vy + ' ' + (vx + cell + depth) + ',' + (vy - depth) + ' ' + (vx + cell + depth) + ',' + (vy + cell - depth) + ' ' + (vx + cell) + ',' + (vy + cell) + '" fill="#00158F" stroke="#081244" stroke-width="0.9"/>';
          // 正面（克莱因蓝）
          out += '<rect x="' + vx + '" y="' + vy + '" width="' + cell + '" height="' + cell + '" fill="#002BFF" stroke="#6B8CFF" stroke-width="0.7"/>';
        }
      }
      cursorX += cols * (cell + 2) + gap;
    }
    return out + '</g>';
  }

  function renderCrosshairSvg(cx, cy, r) {
    return (
      '<g class="m-cross-spin" stroke="#FFFFFF" stroke-width="1.3" fill="none" opacity="0.88">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>' +
      '<line x1="' + (cx - r - 6) + '" y1="' + cy + '" x2="' + (cx + r + 6) + '" y2="' + cy + '"/>' +
      '<line x1="' + cx + '" y1="' + (cy - r - 6) + '" x2="' + cx + '" y2="' + (cy + r + 6) + '"/>' +
      '</g>'
    );
  }

  function sceneFxPixel(pack, uid, W, H) {
    var mono = esc(pack.typography.mono);
    var disp = esc(pack.typography.display);
    var isVert = W < H;

    // 程序化生成边缘闪烁克莱因蓝像素矩阵
    var pxSvg = '';
    var seed = 4219;
    var step = 18;
    for (var i = 0; i < 120; i++) {
      seed = (seed * 16807) % 2147483647;
      var rx = seed % Math.floor(W / step);
      seed = (seed * 16807) % 2147483647;
      var ry = seed % Math.floor(H / step);
      var px = rx * step;
      var py = ry * step;
      // 避开正中心文字主视觉区
      var inCenter = px > W * 0.14 && px < W * 0.86 && py > H * 0.18 && py < H * 0.8;
      if (inCenter) continue;
      var sz = (i % 3 === 0) ? 11 : 7;
      var cls = (i % 5 === 0) ? ' class="m-px-blink"' : ((i % 7 === 0) ? ' class="m-px-blink-2"' : '');
      var op = (0.35 + (i % 5) * 0.14).toFixed(2);
      pxSvg += '<rect' + cls + ' x="' + px + '" y="' + py + '" width="' + sz + '" height="' + sz + '" fill="#002BFF" opacity="' + op + '"/>';
    }

    var vCell = isVert ? 11 : 21;
    var vGap = isVert ? 8 : 16;
    var word = isVert ? 'AJU OS' : 'AJU 2.0';
    var totalW = isVert ? 426 : 754;
    var vStartX = Math.round((W - totalW) / 2);
    var vStartY = isVert ? 338 : 186;
    var boxW = isVert ? 320 : 300;
    var boxX = Math.round((W - boxW) / 2);
    var boxY = isVert ? 510 : 346;

    return (
      '<defs>' +
      '<pattern id="' + uid + '-pxgrid" width="20" height="20" patternUnits="userSpaceOnUse">' +
      '<path d="M 20 0 L 0 0 0 20" fill="none" stroke="#0022FF" stroke-width="0.8" stroke-opacity="0.22"/>' +
      '</pattern>' +
      '</defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="#05060B"/>' +
      '<rect class="m-bg-drift" x="-28" y="-28" width="' + (W + 56) + '" height="' + (H + 56) + '" fill="url(#' + uid + '-pxgrid)"/>' +
      pxSvg +
      // 4 枚白色光学准星
      renderCrosshairSvg(isVert ? 44 : 52, isVert ? 130 : 122, 13) +
      renderCrosshairSvg(W - (isVert ? 44 : 52), isVert ? 130 : 122, 13) +
      renderCrosshairSvg(isVert ? 44 : 52, H - (isVert ? 150 : 108), 13) +
      renderCrosshairSvg(W - (isVert ? 44 : 52), H - (isVert ? 150 : 108), 13) +
      // 顶部 & 中部 HUD 遥测文字
      '<text x="26" y="34" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="#FFFFFF" opacity="0.9">● FIH/2026 — PIXEL SIGNAL</text>' +
      '<text x="' + (W - 26) + '" y="34" text-anchor="end" font-family="' + mono + '" font-size="10.5" font-weight="800" fill="#FFFFFF" opacity="0.9">00:10:03</text>' +
      '<text x="34" y="' + (isVert ? 180 : 146) + '" font-family="' + mono + '" font-size="11" font-weight="700" fill="#DCE4FF" opacity="0.86">CH.02 ▸ SIGNAL LOCKED — AJU.SYS</text>' +
      '<text x="' + (W - 34) + '" y="' + (isVert ? 180 : 146) + '" text-anchor="end" font-family="' + mono + '" font-size="11" font-weight="700" fill="#DCE4FF" opacity="0.86">SYNC 128 BPM · LOCK 98%</text>' +
      // 3D 立体克莱因蓝体素大字
      buildVoxelWordSvg(word, vStartX, vStartY, vCell, vGap) +
      // 下方贯穿细灰线 + 蓝框黑底白字大标题卡
      '<line x1="24" y1="' + (boxY + 40) + '" x2="' + (W - 24) + '" y2="' + (boxY + 40) + '" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="2"/>' +
      '<g class="m-pop" style="--d:0.2s">' +
      '<rect x="' + boxX + '" y="' + boxY + '" width="' + boxW + '" height="58" fill="#05060B" stroke="#0022FF" stroke-width="2"/>' +
      '<text x="' + Math.round(W / 2) + '" y="' + (boxY + 37) + '" text-anchor="middle" font-family="' + disp + '" font-size="24" font-weight="900" letter-spacing="0.06em" fill="#FFFFFF">像素风 · 信号接入</text>' +
      '</g>' +
      // 底部遥测 + 128 BPM 四格节拍灯
      '<text x="26" y="' + (H - 22) + '" font-family="' + mono + '" font-size="10.5" font-weight="700" fill="#B8C4E0">FX 01 // VOXEL MATRIX</text>' +
      '<text x="' + (W - 92) + '" y="' + (H - 22) + '" text-anchor="end" font-family="' + mono + '" font-size="10.5" font-weight="700" fill="#FFFFFF">128 BPM</text>' +
      '<rect class="m-bpm-1" x="' + (W - 82) + '" y="' + (H - 32) + '" width="10" height="10" fill="#FFFFFF"/>' +
      '<rect class="m-bpm-2" x="' + (W - 68) + '" y="' + (H - 32) + '" width="10" height="10" fill="#FFFFFF"/>' +
      '<rect class="m-bpm-3" x="' + (W - 54) + '" y="' + (H - 32) + '" width="10" height="10" fill="#FFFFFF"/>' +
      '<rect class="m-bpm-4" x="' + (W - 40) + '" y="' + (H - 32) + '" width="10" height="10" fill="#002BFF"/>'
    );
  }

  function renderCleanDotsBackdrop(pack, uid, W, H) {
    var c = pack.colors;
    var s = pack.surface;
    var patLayer = '';
    if (s.patternStyle === 'living-dots') {
      patLayer = '<rect class="m-bg-drift" x="-28" y="-28" width="' + (W + 56) + '" height="' + (H + 56) + '" fill="url(#' + uid + '-bgpat)"/>';
    } else if (s.patternStyle !== 'none') {
      patLayer = '<rect width="' + W + '" height="' + H + '" fill="url(#' + uid + '-bgpat)"/>';
    }
    return '<rect width="' + W + '" height="' + H + '" fill="' + c.canvasBg + '"/>' + patLayer;
  }

  function sceneFxPrism(pack, uid, W, H) {
    var c = pack.colors;
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;
    var cx = Math.round(W * (isVert ? 0.5 : 0.45));
    var cy = Math.round(H * (isVert ? 0.42 : 0.49));
    var pr = isVert ? 128 : 148;

    return (
      '<defs>' +
      '<linearGradient id="' + uid + '-prism-f1" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.88"/>' +
      '<stop offset="48%" stop-color="#00FFFF" stop-opacity="0.32"/>' +
      '<stop offset="100%" stop-color="#0022FF" stop-opacity="0.45"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-prism-f2" x1="100%" y1="0%" x2="0%" y2="100%">' +
      '<stop offset="0%" stop-color="#FF2A6D" stop-opacity="0.34"/>' +
      '<stop offset="52%" stop-color="#FFFFFF" stop-opacity="0.58"/>' +
      '<stop offset="100%" stop-color="#0022FF" stop-opacity="0.62"/>' +
      '</linearGradient>' +
      '<linearGradient id="' + uid + '-prism-f3" x1="0%" y1="100%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#0022FF" stop-opacity="0.72"/>' +
      '<stop offset="55%" stop-color="#00FFFF" stop-opacity="0.28"/>' +
      '<stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.78"/>' +
      '</linearGradient>' +
      '</defs>' +
      renderCleanDotsBackdrop(pack, uid, W, H) +
      // 背景巨型超粗排版文字（形成透过玻璃棱镜折射的层次感）
      '<g opacity="0.92" font-family="' + disp + '" font-weight="900" fill="#0A0A0A" letter-spacing="-0.04em">' +
      '<text class="m-wire-float" x="' + Math.round(W / 2) + '" y="' + (isVert ? 250 : 196) + '" text-anchor="middle" font-size="' + (isVert ? 98 : 148) + '">PRISM</text>' +
      '<text class="m-wire-float-rev" x="' + Math.round(W / 2) + '" y="' + (isVert ? 430 : 338) + '" text-anchor="middle" font-size="' + (isVert ? 98 : 148) + '">GLASS</text>' +
      '<text class="m-wire-float" x="' + Math.round(W / 2) + '" y="' + (isVert ? 600 : 478) + '" text-anchor="middle" font-size="' + (isVert ? 98 : 148) + '">2026</text>' +
      '</g>' +
      // 居中悬浮 3D 多面体玻璃棱镜 + RGB 色散轮廓
      '<g class="m-prism-float" transform="translate(' + cx + ',' + cy + ')">' +
      // 色散虚影层（青/品红偏移）
      '<polygon points="0,' + (-pr) + ' ' + Math.round(pr * 0.94) + ',' + (-Math.round(pr * 0.28)) + ' ' + Math.round(pr * 0.62) + ',' + Math.round(pr * 0.88) + ' ' + (-Math.round(pr * 0.72)) + ',' + Math.round(pr * 0.78) + ' ' + (-Math.round(pr * 0.92)) + ',' + (-Math.round(pr * 0.22)) + '" transform="translate(-7, -4)" fill="none" stroke="#00FFFF" stroke-width="3.5" opacity="0.82"/>' +
      '<polygon points="0,' + (-pr) + ' ' + Math.round(pr * 0.94) + ',' + (-Math.round(pr * 0.28)) + ' ' + Math.round(pr * 0.62) + ',' + Math.round(pr * 0.88) + ' ' + (-Math.round(pr * 0.72)) + ',' + Math.round(pr * 0.78) + ' ' + (-Math.round(pr * 0.92)) + ',' + (-Math.round(pr * 0.22)) + '" transform="translate(7, 5)" fill="none" stroke="#FF2A6D" stroke-width="3.5" opacity="0.72"/>' +
      // 主体多面体折射切面
      '<polygon points="0,' + (-pr) + ' ' + Math.round(pr * 0.94) + ',' + (-Math.round(pr * 0.28)) + ' 12,-14 ' + (-Math.round(pr * 0.92)) + ',' + (-Math.round(pr * 0.22)) + '" fill="url(#' + uid + '-prism-f1)" stroke="#FFFFFF" stroke-width="2.2"/>' +
      '<polygon points="12,-14 ' + Math.round(pr * 0.94) + ',' + (-Math.round(pr * 0.28)) + ' ' + Math.round(pr * 0.62) + ',' + Math.round(pr * 0.88) + ' -14,' + Math.round(pr * 0.42) + '" fill="url(#' + uid + '-prism-f2)" stroke="#00FFFF" stroke-width="2"/>' +
      '<polygon points="' + (-Math.round(pr * 0.92)) + ',' + (-Math.round(pr * 0.22)) + ' 12,-14 -14,' + Math.round(pr * 0.42) + ' ' + (-Math.round(pr * 0.72)) + ',' + Math.round(pr * 0.78) + '" fill="url(#' + uid + '-prism-f3)" stroke="#FFFFFF" stroke-width="2"/>' +
      '<polygon points="' + (-Math.round(pr * 0.72)) + ',' + Math.round(pr * 0.78) + ' -14,' + Math.round(pr * 0.42) + ' ' + Math.round(pr * 0.62) + ',' + Math.round(pr * 0.88) + '" fill="#0022FF" fill-opacity="0.52" stroke="#FFFFFF" stroke-width="1.8"/>' +
      // 棱镜中心镜面高光闪条
      '<polygon points="-58,-44 -28,-44 42,68 12,68" fill="#FFFFFF" fill-opacity="0.48"/>' +
      '<circle cx="12" cy="-14" r="5" fill="#FFFFFF"/>' +
      '</g>' +
      // 右侧复古参数规格 OS 窗
      '<g transform="translate(' + (isVert ? 34 : 696) + ',' + (isVert ? 660 : 126) + ')"><g class="m-pop" style="--d:0.2s">' +
      renderOsWindowFrame(pack, uid, 0, 0, isVert ? 228 : 226, 152, { skin: 'light', barStyle: 'dark', title: 'PRISM_SPEC.SYS', titleH: 26, shadowOffset: 8 }) +
      '<text x="12" y="52" font-family="' + mono + '" font-size="11" font-weight="800" fill="#0A0A0A">IOR INDEX</text><text x="212" y="52" text-anchor="end" font-family="' + mono + '" font-size="11" font-weight="900" fill="#0022FF">1.52</text>' +
      '<line x1="0" y1="64" x2="226" y2="64" stroke="#0A0A0A" stroke-width="1.6"/>' +
      '<text x="12" y="86" font-family="' + mono + '" font-size="11" font-weight="800" fill="#0A0A0A">DISPERSION</text><text x="212" y="86" text-anchor="end" font-family="' + mono + '" font-size="11" font-weight="900" fill="#0022FF">0.048</text>' +
      '<line x1="0" y1="98" x2="226" y2="98" stroke="#0A0A0A" stroke-width="1.6"/>' +
      '<text x="12" y="120" font-family="' + mono + '" font-size="11" font-weight="800" fill="#0A0A0A">OPTIC MODE</text><text x="212" y="120" text-anchor="end" font-family="' + mono + '" font-size="11" font-weight="900" fill="#0A0A0A">CHROMA</text>' +
      '<line x1="0" y1="130" x2="226" y2="130" stroke="#0A0A0A" stroke-width="1.6"/>' +
      '<text x="113" y="145" text-anchor="middle" font-family="' + mono + '" font-size="9.5" font-weight="800" fill="#0022FF">FX 02 // GLASS PRISM</text>' +
      '</g></g>' +
      // 左下角黑底白字克莱因蓝投影标识块
      '<g transform="translate(34,' + (H - 102) + ')"><g class="m-pop" style="--d:0.35s">' +
      '<rect x="8" y="8" width="' + (isVert ? 248 : 318) + '" height="64" fill="#0022FF"/>' +
      '<rect x="0" y="0" width="' + (isVert ? 248 : 318) + '" height="64" fill="#0A0A0A" stroke="#0A0A0A" stroke-width="3"/>' +
      '<text x="18" y="42" font-family="' + disp + '" font-size="' + (isVert ? 24 : 30) + '" font-weight="900" fill="#FFFFFF">玻璃棱镜</text>' +
      '<text x="' + (isVert ? 142 : 166) + '" y="42" font-family="' + mono + '" font-size="' + (isVert ? 18 : 22) + '" font-weight="900" fill="#00FFFF">PRISM</text>' +
      '</g></g>'
    );
  }

  function sceneFxSheen(pack, uid, W, H) {
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;
    var wx = isVert ? 24 : 52;
    var wy = isVert ? 132 : 42;
    var ww = W - wx * 2;
    var wh = isVert ? 660 : 454;
    var th = 36;
    var clipId = uid + '-hero-sheen-clip';

    return (
      '<defs>' +
      '<linearGradient id="' + uid + '-sheen-beam" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="#00FFFF" stop-opacity="0"/>' +
      '<stop offset="35%" stop-color="#00FFFF" stop-opacity="0.34"/>' +
      '<stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.88"/>' +
      '<stop offset="65%" stop-color="#00FFFF" stop-opacity="0.34"/>' +
      '<stop offset="100%" stop-color="#00FFFF" stop-opacity="0"/>' +
      '</linearGradient>' +
      '</defs>' +
      renderCleanDotsBackdrop(pack, uid, W, H) +
      // 全景黑框克莱因蓝底白字 OS 窗口（复刻图 4 HappyWan 终场锁屏！）
      '<g class="m-pop" style="--d:0.08s">' +
      renderOsWindowFrame(pack, uid, wx, wy, ww, wh, {
        skin: 'blue',
        barBg: '#0A0A0A',
        title: 'AJU.EXE — 128 BPM · FINAL LOCK',
        titleH: th,
        shadowOffset: 12
      }) +
      // 内部遥测文字 + 超粗白字 + 白底蓝字标签盒 + 白色条形码
      '<text x="' + (wx + 32) + '" y="' + (wy + th + 38) + '" font-family="' + mono + '" font-size="11.5" font-weight="800" fill="#FFFFFF" opacity="0.92">• FIH / 2026 — OFFICIAL TRANSMISSION</text>' +
      '<text x="' + (wx + ww - 32) + '" y="' + (wy + th + 38) + '" text-anchor="end" font-family="' + mono + '" font-size="11.5" font-weight="800" fill="#FFFFFF" opacity="0.92">128 BPM · LOCKED</text>' +
      '<text x="' + Math.round(W / 2) + '" y="' + Math.round(wy + wh * 0.5) + '" text-anchor="middle" font-family="' + disp + '" font-size="' + (isVert ? 64 : 112) + '" font-weight="900" letter-spacing="-0.03em" fill="#FFFFFF">Motion OS</text>' +
      // 白底克莱因蓝字 + 实黑硬阴影标签盒
      '<rect x="' + (Math.round(W / 2) - 110 + 7) + '" y="' + (Math.round(wy + wh * 0.56) + 7) + '" width="220" height="62" fill="#0A0A0A"/>' +
      '<rect x="' + (Math.round(W / 2) - 110) + '" y="' + Math.round(wy + wh * 0.56) + '" width="220" height="62" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="3"/>' +
      '<text x="' + Math.round(W / 2) + '" y="' + (Math.round(wy + wh * 0.56) + 42) + '" text-anchor="middle" font-family="' + disp + '" font-size="28" font-weight="900" fill="#0022FF">斜向扫光</text>' +
      // 底部横线 + 白色条形码 + 右下标识
      '<line x1="' + (wx + 34) + '" y1="' + (wy + wh - 76) + '" x2="' + (wx + ww - 34) + '" y2="' + (wy + wh - 76) + '" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="1.6"/>' +
      '<g fill="#FFFFFF" transform="translate(' + (wx + 34) + ',' + (wy + wh - 58) + ')">' +
      '<rect x="0" y="0" width="6" height="32"/><rect x="9" y="0" width="2" height="32"/><rect x="15" y="0" width="8" height="32"/>' +
      '<rect x="27" y="0" width="3" height="32"/><rect x="34" y="0" width="6" height="32"/><rect x="44" y="0" width="2" height="32"/>' +
      '<rect x="50" y="0" width="9" height="32"/><rect x="63" y="0" width="3" height="32"/><rect x="70" y="0" width="6" height="32"/>' +
      '<rect x="80" y="0" width="2" height="32"/><rect x="86" y="0" width="8" height="32"/><rect x="98" y="0" width="4" height="32"/>' +
      '<rect x="106" y="0" width="6" height="32"/><rect x="116" y="0" width="2" height="32"/><rect x="122" y="0" width="9" height="32"/>' +
      '<rect x="135" y="0" width="3" height="32"/><rect x="142" y="0" width="7" height="32"/><rect x="153" y="0" width="3" height="32"/>' +
      '</g>' +
      '<text x="' + (wx + ww - 34) + '" y="' + (wy + wh - 42) + '" text-anchor="end" font-family="' + mono + '" font-size="11.5" font-weight="800" fill="#FFFFFF">FIH-2026-KLEIN</text>' +
      '<text x="' + (wx + ww - 34) + '" y="' + (wy + wh - 24) + '" text-anchor="end" font-family="' + mono + '" font-size="10.5" font-weight="700" fill="#DCE6FF">SWISS GRID × PRISM ENGINE</text>' +
      // 贯穿整个蓝窗 + 标题的斜向光学扫光束（可重复循环）
      '<clipPath id="' + clipId + '"><rect x="' + (wx + 2) + '" y="' + (wy + 2) + '" width="' + (ww - 4) + '" height="' + (wh - 4) + '"/></clipPath>' +
      '<g clip-path="url(#' + clipId + ')">' +
      '<g class="m-diag-sheen-hero">' +
      '<polygon points="' + (wx - 120) + ',' + (wy + wh + 40) + ' ' + (wx + 60) + ',' + (wy + wh + 40) + ' ' + (wx + 220) + ',' + (wy - 40) + ' ' + (wx + 40) + ',' + (wy - 40) + '" fill="url(#' + uid + '-sheen-beam)"/>' +
      '</g></g>' +
      // 四角光学色差选框角标（青色 #00FFFF + 品红 #FF2A6D，复刻图 4 四角！）
      '<g fill="none" stroke-width="2.6">' +
      '<rect x="' + (wx - 14) + '" y="' + (wy - 14) + '" width="56" height="56" stroke="#00FFFF"/>' +
      '<rect x="' + (wx + ww - 42) + '" y="' + (wy - 14) + '" width="56" height="56" stroke="#FF2A6D"/>' +
      '<rect x="' + (wx - 14) + '" y="' + (wy + wh - 42) + '" width="56" height="56" stroke="#FF2A6D"/>' +
      '<rect x="' + (wx + ww - 42) + '" y="' + (wy + wh - 42) + '" width="56" height="56" stroke="#00FFFF"/>' +
      '</g>' +
      '</g>'
    );
  }

  function sceneFxWindows(pack, uid, W, H) {
    var c = pack.colors;
    var disp = esc(pack.typography.display);
    var mono = esc(pack.typography.mono);
    var isVert = W < H;

    var cols = isVert ? 1 : 2;
    var padX = isVert ? 32 : 44;
    var padY = isVert ? 78 : 74;
    var gapX = 28;
    var gapY = isVert ? 20 : 24;
    var ww = isVert ? (W - padX * 2) : Math.round((W - padX * 2 - gapX) / 2);
    var wh = isVert ? 186 : 196;

    var variants = [
      {
        skin: 'light', title: '01 // RETRO_LIGHT.EXE', striped: true,
        h1: '黑框复古白底（#F2F2EE）',
        desc: '主内容 / 证据卡 / 仪表盘默认窗口，靠 3px 黑框与 10px 实黑硬阴影顶出纸面。',
        tag: 'DEFAULT CARD', tagBg: c.accentPrimary, tagFg: '#FFFFFF',
        h1Col: '#0A0A0A', descCol: '#3D3D3A'
      },
      {
        skin: 'blue', title: '02 // KLEIN_BLUE.EXE', sheen: true,
        h1: '黑框蓝底白字 + 斜向扫光',
        desc: '核心结论 / 重点指标 / 强记忆金句，配合黑标题栏与青白斜扫高光拉满冲击力。',
        tag: 'HERO CALLOUT', tagBg: '#FFFFFF', tagFg: '#0022FF',
        h1Col: '#FFFFFF', descCol: 'rgba(255,255,255,0.88)'
      },
      {
        skin: 'dark', title: '03 // DARK_NOTE.SYS',
        h1: '黑框黑底白字（克莱因蓝投影）',
        desc: '注解气泡 / 关键参数 / 次级辅助卡，与复古白主卡形成极强黑白对比层次。',
        tag: 'ANNOTATION', tagBg: '#0022FF', tagFg: '#FFFFFF',
        h1Col: '#FFFFFF', descCol: 'rgba(255,255,255,0.74)'
      },
      {
        skin: 'invert', title: '04 // TERMINAL_INV.SYS',
        h1: '白框黑底白字（暗黑终端流）',
        desc: '复刻原版 Scene 4 终端窗口：3px 纯白粗框 + 白顶栏 + 蓝投影，专用于代码与实测。',
        tag: 'CODE / DEMO', tagBg: '#FFFFFF', tagFg: '#0A0A0A',
        h1Col: '#FFFFFF', descCol: '#C8D4FF'
      }
    ];

    var gridSvg = '';
    for (var i = 0; i < variants.length; i++) {
      var v = variants[i];
      var col = i % cols;
      var row = Math.floor(i / cols);
      var vx = padX + col * (ww + gapX);
      var vy = padY + row * (wh + gapY);
      gridSvg +=
        '<g transform="translate(' + vx + ',' + vy + ')"><g class="m-pop" style="--d:' + (0.06 + i * 0.1).toFixed(2) + 's">' +
        renderOsWindowFrame(pack, uid, 0, 0, ww, wh, {
          skin: v.skin,
          title: v.title,
          titleH: 30,
          striped: !!v.striped,
          sheen: !!v.sheen,
          shadowOffset: 9
        }) +
        '<text x="18" y="68" font-family="' + disp + '" font-size="' + (isVert ? 18 : 19) + '" font-weight="900" fill="' + v.h1Col + '">' + v.h1 + '</text>' +
        '<text x="18" y="98" font-family="' + disp + '" font-size="12.5" fill="' + v.descCol + '">' + v.desc.slice(0, 26) + '</text>' +
        '<text x="18" y="118" font-family="' + disp + '" font-size="12.5" fill="' + v.descCol + '">' + v.desc.slice(26) + '</text>' +
        '<rect x="18" y="' + (wh - 46) + '" width="128" height="26" fill="' + v.tagBg + '" stroke="' + (v.skin === 'invert' ? '#FFFFFF' : '#0A0A0A') + '" stroke-width="2"/>' +
        '<text x="82" y="' + (wh - 29) + '" text-anchor="middle" font-family="' + mono + '" font-size="10.5" font-weight="900" fill="' + v.tagFg + '">' + v.tag + '</text>' +
        '</g></g>';
    }

    return (
      renderCleanDotsBackdrop(pack, uid, W, H) +
      '<g transform="translate(' + padX + ', 22)">' +
      '<rect x="5" y="5" width="' + (isVert ? 332 : 420) + '" height="34" fill="#0A0A0A"/>' +
      '<rect x="0" y="0" width="' + (isVert ? 332 : 420) + '" height="34" fill="#F2F2EE" stroke="#0A0A0A" stroke-width="2.6"/>' +
      '<rect x="6" y="6" width="8" height="22" fill="#0022FF"/>' +
      '<text x="22" y="21" font-family="' + mono + '" font-size="12" font-weight="900" fill="#0A0A0A">WINDOW VARIANTS // 4 套复古 OS 窗口皮肤规范</text>' +
      '</g>' +
      gridSvg
    );
  }

  function sceneFxLab(pack, uid, W, H, hostImageUrl, fxTab) {
    if (fxTab === 'prism') return sceneFxPrism(pack, uid, W, H);
    if (fxTab === 'sheen') return sceneFxSheen(pack, uid, W, H);
    if (fxTab === 'windows') return sceneFxWindows(pack, uid, W, H);
    return sceneFxPixel(pack, uid, W, H);
  }

  /**
   * 渲染单个演播室舞台 HTML
   */
  function renderStageMarkup(pack, sceneId, aspect, uid, hostImageUrl, fxTab) {
    var isVert = aspect === '9:16';
    var W = isVert ? 540 : 960;
    var H = isVert ? 960 : 540;
    var content = '';

    if (sceneId === 'mode-a') content = sceneModeA(pack, uid, W, H, hostImageUrl);
    else if (sceneId === 'metrics') content = sceneMetrics(pack, uid, W, H, hostImageUrl);
    else if (sceneId === 'gallery') content = sceneGallery(pack, uid, W, H, hostImageUrl);
    else if (sceneId === 'demo') content = sceneDemo(pack, uid, W, H, hostImageUrl);
    else if (sceneId === 'fx-lab' && isKleinOsKit(pack)) content = sceneFxLab(pack, uid, W, H, hostImageUrl, fxTab || 'pixel');
    else content = sceneEvidence(pack, uid, W, H, hostImageUrl);

    var grainUrl = pack.surface.grain > 0.002 ? getGrainTileDataUrl() : '';
    var grainOverlay = grainUrl
      ? '<div class="stage-grain-overlay" style="opacity:' + pack.surface.grain + ';background-image:url(' + grainUrl + ')"></div>'
      : '';

    return (
      '<div class="stage-frame anim-active ' + (isVert ? 'ratio-9-16' : '') + '" style="' + stageInlineVars(pack) + '">' +
      '<svg class="stage-svg" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' +
      buildDefs(pack, uid, W, H) +
      content +
      '</svg>' +
      grainOverlay +
      '</div>'
    );
  }

  /**
   * 渲染下方 4 张视觉规范卡（色板与对比度 / 字体与材质 / 物理动效试弹 / 基因红线与插槽）
   */
  function renderSpecDeck(pack) {
    var c = pack.colors;
    var s = pack.surface;
    var m = pack.motion;
    var cardContrast = window.MSS_SCHEMA.contrastRatio(c.cardText, c.cardBg);
    var canvasContrast = window.MSS_SCHEMA.contrastRatio(c.canvasText, c.canvasBg);
    var cardOk = cardContrast && cardContrast >= 4.5;
    var canvasOk = canvasContrast && canvasContrast >= 4.5;

    var swatches = [
      { role: '舞台底色', hex: c.canvasBg },
      { role: '次级轨道', hex: c.canvasPanel },
      { role: '卡片底色', hex: c.cardBg },
      { role: '卡片次底', hex: c.cardBgAlt },
      { role: '正文墨色', hex: c.cardText },
      { role: '主强调色', hex: c.accentPrimary },
      { role: '高亮副色', hex: c.accentSecondary },
      { role: '阴影墨色', hex: c.shadowColor }
    ];

    var swatchHtml = swatches.map(function (sw) {
      return (
        '<button class="swatch-tile" data-copy-hex="' + esc(sw.hex) + '" title="点击复制 ' + esc(sw.hex) + '">' +
        '<span class="swatch-chip" style="background:' + esc(sw.hex) + '"></span>' +
        '<span class="swatch-role">' + sw.role + '</span>' +
        '<span class="swatch-hex">' + esc(sw.hex.toUpperCase()) + '</span>' +
        '</button>'
      );
    }).join('');

    var shadowNames = { hatch: '45°排线', halftone: '日漫网点', riso: 'Riso错位', hard: '硬边阴影', soft: '柔和投影' };
    var hudNames = { 'ova-pill': 'OVA胶囊', 'manuscript-bar': '漫稿页眉', 'lab-stamp': '实验红章', telemetry: '遥测条', 'minimal-rule': '极简尺规' };
    var pipNames = { porthole: '圆形舷窗', 'manga-panel': '圆角漫框', polaroid: '胶带拍立得', viewfinder: '取景框', 'clean-square': '利落方框' };
    var hlNames = { marker: '荧光笔扫光', underline: '粗笔下划线', circle: '手绘红笔圈注' };

    var testEase = springBezier(m.springBounce);
    var testDur = (1 / (m.speed || 1)).toFixed(2);

    var avoidItems = (pack.dna && pack.dna.avoid ? pack.dna.avoid : []).map(function (item) {
      return '<li>' + esc(item) + '</li>';
    }).join('');

    var hasCanvasSlot = !!(pack.svgSlots && pack.svgSlots.canvasOverlaySvg);
    var hasBadgeSlot = !!(pack.svgSlots && pack.svgSlots.badgeMarkSvg);
    var hasStampSlot = !!(pack.svgSlots && pack.svgSlots.stampSvg);

    return (
      /* Card 1: Palette & Contrast */
      '<article class="spec-card">' +
      '<div class="spec-card-head"><span class="spec-card-title">配色体系（点击色块复制 Hex）</span><span class="spec-card-sub">护眼可读性自动检测</span></div>' +
      '<div class="swatch-grid">' + swatchHtml + '</div>' +
      '<div class="contrast-row">' +
      '<span class="contrast-pill ' + (cardOk ? '' : 'warn') + '">卡片正文对比度 ' + (cardContrast || '-') + ':1 ' + (cardOk ? '✓ 护眼清晰' : '⚠ 偏低') + '</span>' +
      '<span class="contrast-pill ' + (canvasOk ? '' : 'warn') + '">画布字对比度 ' + (canvasContrast || '-') + ':1 ' + (canvasOk ? '✓ 清晰' : '⚠ 偏低') + '</span>' +
      '</div>' +
      '</article>' +

      /* Card 2: Typography & Surface Texture */
      '<article class="spec-card">' +
      '<div class="spec-card-head"><span class="spec-card-title">字体层级 &amp; 手绘材质样本</span><span class="spec-card-sub">描边 / 抖动 / 阴影</span></div>' +
      '<div class="typo-rows">' +
      '<div class="typo-row"><span style="font-family:' + esc(pack.typography.display) + ';font-size:15px;font-weight:800;">标题 · 偷骨架换皮肉</span><span class="typo-label">Display Bold</span></div>' +
      '<div class="typo-row"><span style="font-family:' + esc(pack.typography.mono) + ';font-size:12.5px;font-weight:700;">CH_02 // 30FPS · 94.5%</span><span class="typo-label">Mono Data</span></div>' +
      '<div class="typo-row"><span style="font-family:' + esc(pack.typography.note) + ';font-size:13px;">手写批注：这步最省时间</span><span class="typo-label">Hand Note</span></div>' +
      '</div>' +
      '<div class="material-strip">' +
      '<svg class="material-svg" viewBox="0 0 146 62" xmlns="http://www.w3.org/2000/svg">' +
      buildDefs(pack, 'mat-prev', 146, 62) +
      '<rect width="146" height="62" fill="' + c.canvasBg + '"/>' +
      (s.patternStyle !== 'none' ? '<rect width="146" height="62" fill="url(#mat-prev-bgpat)"/>' : '') +
      renderShadowRect(pack, 'mat-prev', 16, 12, 108, 34, s.radius) +
      '<rect x="16" y="12" width="108" height="34" rx="' + s.radius + '" fill="' + c.cardBg + '" stroke="' + c.ink + '" stroke-width="' + s.strokeWidth + '"' + wobbleAttr(pack, 'mat-prev', false) + '/>' +
      '<text x="70" y="33" text-anchor="middle" font-size="11.5" font-weight="800" fill="' + c.cardText + '">描边 ' + s.strokeWidth + 'px</text>' +
      '</svg>' +
      '<div class="material-meta">' +
      '<span class="meta-chip">阴影：' + (shadowNames[s.shadowStyle] || s.shadowStyle) + '</span>' +
      '<span class="meta-chip">抖动：' + s.wobble + '</span>' +
      '<span class="meta-chip">颗粒：' + Math.round(s.grain * 1000) / 10 + '%</span>' +
      '<span class="meta-chip">HUD：' + (hudNames[pack.chrome.hudVariant] || pack.chrome.hudVariant) + '</span>' +
      '<span class="meta-chip">PiP：' + (pipNames[pack.chrome.pipVariant] || pack.chrome.pipVariant) + '</span>' +
      '<span class="meta-chip">高亮：' + (hlNames[pack.chrome.highlightStyle] || pack.chrome.highlightStyle) + '</span>' +
      '</div></div>' +
      '</article>' +

      /* Card 3: Motion Spring Lab */
      '<article class="spec-card">' +
      '<div class="spec-card-head"><span class="spec-card-title">动效物理手感实验室</span><span class="spec-card-sub">点击右侧按钮试弹曲线</span></div>' +
      '<p style="font-size:12px;color:var(--ui-text-muted);">' + esc(m.feelNote) + '</p>' +
      '<div class="spring-lab">' +
      '<div class="spring-track">' +
      '<div class="spring-puck bounced" id="springTestPuck" style="background:' + esc(c.accentSecondary) + ';color:' + esc(c.accentText) + ';border:1.5px solid ' + esc(c.ink) + ';--test-dur:' + testDur + ';--test-ease:' + testEase + ';">SPRING</div>' +
      '</div>' +
      '<button class="btn btn-subtle btn-sm" id="btnTestSpring">试弹一次</button>' +
      '</div>' +
      '<div class="material-meta">' +
      '<span class="meta-chip">倍速：' + m.speed + 'x</span>' +
      '<span class="meta-chip">回弹：' + m.springBounce + '</span>' +
      '<span class="meta-chip">沸腾线：' + (m.boilingFps ? m.boilingFps + 'fps' : '关闭') + '</span>' +
      '<span class="meta-chip">推镜：' + m.cameraZoom + 'x</span>' +
      '<span class="meta-chip">退暗：' + Math.round(m.focusDimOpacity * 100) + '%</span>' +
      '</div>' +
      '</article>' +

      /* Card 4: Anti-Patterns, SFX & SVG Slots */
      '<article class="spec-card">' +
      '<div class="spec-card-head"><span class="spec-card-title">审美红线 · 音效 · SVG 装饰插槽</span><span class="spec-card-sub">防翻车护栏</span></div>' +
      '<ul class="dna-list">' + avoidItems + '</ul>' +
      '<p style="font-size:11.5px;color:var(--ui-text-muted);margin-top:2px;"><strong>音效气质：</strong>' + esc(pack.dna.sfxStyle) + '</p>' +
      '<div class="slot-badges">' +
      '<span class="slot-badge ' + (hasCanvasSlot ? 'has-svg' : '') + '">canvasOverlaySvg ' + (hasCanvasSlot ? '✓ 已注入' : '空') + '</span>' +
      '<span class="slot-badge ' + (hasBadgeSlot ? 'has-svg' : '') + '">badgeMarkSvg ' + (hasBadgeSlot ? '✓ 已注入' : '空') + '</span>' +
      '<span class="slot-badge ' + (hasStampSlot ? 'has-svg' : '') + '">stampSvg ' + (hasStampSlot ? '✓ 已注入' : '空') + '</span>' +
      '</div>' +
      '</article>'
    );
  }

  window.MSS_SCENES = {
    renderStageMarkup: renderStageMarkup,
    renderSpecDeck: renderSpecDeck
  };
})();
