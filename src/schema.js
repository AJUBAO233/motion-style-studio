/**
 * src/schema.js — StylePack v1 协议校验、JSON 容错提取、默认值补全与 SVG 安全清洗
 * 挂载全局变量: window.MSS_SCHEMA
 */
(function () {
  'use strict';

  var ENUMS = {
    shadowStyle: ['hatch', 'halftone', 'riso', 'hard', 'soft'],
    patternStyle: ['stars-grid', 'manuscript', 'blueprint', 'riso-dots', 'oscilloscope', 'swiss-dots', 'living-dots', 'none'],
    hudVariant: ['ova-pill', 'manuscript-bar', 'lab-stamp', 'telemetry', 'minimal-rule'],
    pipVariant: ['porthole', 'manga-panel', 'polaroid', 'viewfinder', 'clean-square'],
    highlightStyle: ['marker', 'underline', 'circle']
  };

  var DEFAULT_PACK = {
    version: '1.0',
    id: 'custom-style',
    name: '未命名自定义方案',
    tagline: '由 AI 或手动微调生成的动效视觉皮肤',
    moodTags: ['自定义', '手绘动效'],
    colors: {
      canvasBg: '#1E2023',
      canvasPanel: '#2A2E34',
      canvasText: '#ECE6D9',
      canvasMuted: '#B4ADA0',
      cardBg: '#F1ECE0',
      cardBgAlt: '#E3DCCA',
      cardText: '#24211E',
      cardMuted: '#575148',
      ink: '#24211E',
      accentPrimary: '#46737A',
      accentSecondary: '#D96E57',
      accentText: '#F8F6F0',
      highlightBg: 'rgba(217, 110, 87, 0.34)',
      shadowColor: '#141619',
      subtitleFill: '#F5F0E4',
      subtitleStroke: '#1B1917'
    },
    typography: {
      display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
      mono: "'Space Mono', 'JetBrains Mono', 'Consolas', monospace",
      note: "'KaiTi', 'STKaiti', 'Georgia', serif"
    },
    surface: {
      strokeWidth: 2.4,
      radius: 6,
      wobble: 1.5,
      grain: 0.045,
      shadowStyle: 'hatch',
      shadowOffset: 7,
      patternStyle: 'stars-grid'
    },
    chrome: {
      hudVariant: 'ova-pill',
      pipVariant: 'porthole',
      highlightStyle: 'marker'
    },
    motion: {
      speed: 1.0,
      springBounce: 1.35,
      boilingFps: 12,
      focusDimOpacity: 0.35,
      cameraZoom: 1.08,
      feelNote: '克制干脆的弹性落位，拒绝生硬 linear 匀速位移'
    },
    svgSlots: {
      canvasOverlaySvg: '',
      badgeMarkSvg: '',
      stampSvg: ''
    },
    dna: {
      avoid: [
        '禁止高仿米黄黑框手账风',
        '禁止廉价蓝紫发光 AI 渐变',
        '禁止僵硬 linear 位移与千篇一律淡入淡出'
      ],
      sfxStyle: '清脆纸质/模拟按键：pop_soft、marker_scribble、mouse_click、whoosh_subtle、meter_riser'
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function clamp(num, min, max, fallback) {
    var n = Number(num);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function isSafeColor(val) {
    if (typeof val !== 'string') return false;
    var s = val.trim();
    if (!s || s.length > 60) return false;
    return /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.\s,%]+\)|hsla?\(\s*[\d.\s,%deg]+\))$/.test(s);
  }

  function sanitizeFont(val, fallback) {
    if (typeof val !== 'string' || !val.trim()) return fallback;
    return val.replace(/[<>;{}]/g, '').trim().slice(0, 180) || fallback;
  }

  function slugify(str) {
    var base = String(str || 'custom')
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    return base || ('style-' + Date.now().toString(36));
  }

  /**
   * 清洗 AI 输出的 SVG 内部片段：仅允许安全绘图标签与属性，剥离 script/foreignObject/事件/外部链接
   */
  function sanitizeSvgFragment(raw) {
    if (typeof raw !== 'string') return '';
    var text = raw.trim();
    if (!text) return '';

    // 如果 AI 包了外层 <svg ...>...</svg>，提取内部元素
    text = text.replace(/^<svg\b[^>]*>/i, '').replace(/<\/svg>\s*$/i, '').trim();
    if (!text) return '';

    // 粗过滤明显危险块
    text = text
      .replace(/<script\b[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[\s\S]*?<\/style>/gi, '')
      .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
      .replace(/<image\b[^>]*\/?>/gi, '');

    var ALLOWED_TAGS = {
      g: 1, path: 1, rect: 1, circle: 1, ellipse: 1, line: 1,
      polyline: 1, polygon: 1, text: 1, tspan: 1, defs: 1,
      lineargradient: 1, radialgradient: 1, stop: 1, pattern: 1, clippath: 1
    };

    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(
        '<svg xmlns="http://www.w3.org/2000/svg">' + text + '</svg>',
        'image/svg+xml'
      );
      if (doc.querySelector('parsererror')) {
        return '';
      }

      function cleanNode(node) {
        var children = Array.prototype.slice.call(node.childNodes);
        for (var i = 0; i < children.length; i++) {
          var ch = children[i];
          if (ch.nodeType === 1) {
            var tag = ch.tagName.toLowerCase();
            if (!ALLOWED_TAGS[tag]) {
              node.removeChild(ch);
              continue;
            }
            var attrs = Array.prototype.slice.call(ch.attributes);
            for (var j = 0; j < attrs.length; j++) {
              var an = attrs[j].name.toLowerCase();
              var av = attrs[j].value || '';
              if (
                an.indexOf('on') === 0 ||
                an === 'href' ||
                an === 'xlink:href' ||
                /javascript:|data:|http:|https:/i.test(av) ||
                /expression\s*\(/i.test(av)
              ) {
                ch.removeAttribute(attrs[j].name);
              }
            }
            cleanNode(ch);
          } else if (ch.nodeType === 8) {
            node.removeChild(ch);
          }
        }
      }

      var root = doc.documentElement;
      cleanNode(root);
      var serializer = new XMLSerializer();
      var out = '';
      for (var k = 0; k < root.childNodes.length; k++) {
        out += serializer.serializeToString(root.childNodes[k]);
      }
      return out.replace(/\s+xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '').trim();
    } catch (e) {
      return '';
    }
  }

  /**
   * 从用户粘贴的杂乱文本中智能提取 JSON（自动剥离 ```json 围栏和前后闲聊）
   */
  function extractJsonText(rawInput) {
    if (typeof rawInput !== 'string') return '';
    var s = rawInput.trim();
    if (!s) return '';

    // 优先匹配 markdown fenced code block
    var fenceMatch = s.match(/```(?:json|js|javascript)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      s = fenceMatch[1].trim();
    }

    var firstBrace = s.indexOf('{');
    var lastBrace = s.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return s.slice(firstBrace, lastBrace + 1);
    }
    return s;
  }

  /**
   * 规范化并校验任意 StylePack 对象，返回 { ok, pack, warnings, error }
   */
  function parseAndNormalize(rawInput) {
    var warnings = [];
    var parsed;

    if (typeof rawInput === 'string') {
      var jsonStr = extractJsonText(rawInput);
      if (!jsonStr) {
        return { ok: false, error: '粘贴内容为空，请粘贴 Agent 输出的 StylePack JSON 代码。' };
      }
      try {
        parsed = JSON.parse(jsonStr);
      } catch (err) {
        return {
          ok: false,
          error: 'JSON 语法解析失败：' + err.message + '（请检查是否有多余逗号或未闭合引号）'
        };
      }
    } else if (rawInput && typeof rawInput === 'object') {
      parsed = rawInput;
    } else {
      return { ok: false, error: '无效的输入格式。' };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: '顶层必须是一个 JSON 对象 `{ ... }`。' };
    }

    var pack = deepClone(DEFAULT_PACK);
    pack.version = '1.0';
    pack.name = typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, 60)
      : (warnings.push('缺少 name，已使用默认名称'), pack.name);
    pack.id = typeof parsed.id === 'string' && parsed.id.trim()
      ? slugify(parsed.id)
      : slugify(pack.name);
    pack.tagline = typeof parsed.tagline === 'string' && parsed.tagline.trim()
      ? parsed.tagline.trim().slice(0, 120)
      : pack.tagline;

    if (Array.isArray(parsed.moodTags) && parsed.moodTags.length) {
      pack.moodTags = parsed.moodTags
        .filter(function (t) { return typeof t === 'string' && t.trim(); })
        .slice(0, 5)
        .map(function (t) { return t.trim().slice(0, 16); });
    }

    // Colors
    var inColors = parsed.colors && typeof parsed.colors === 'object' ? parsed.colors : {};
    if (!parsed.colors) warnings.push('缺少 colors 字段，已补全默认色板');
    Object.keys(DEFAULT_PACK.colors).forEach(function (k) {
      if (isSafeColor(inColors[k])) {
        pack.colors[k] = inColors[k].trim();
      } else if (inColors[k] !== undefined) {
        warnings.push('色值 colors.' + k + ' 格式异常，已回退默认');
      }
    });

    // Typography
    var inTypo = parsed.typography && typeof parsed.typography === 'object' ? parsed.typography : {};
    Object.keys(DEFAULT_PACK.typography).forEach(function (k) {
      pack.typography[k] = sanitizeFont(inTypo[k], DEFAULT_PACK.typography[k]);
    });

    // Surface
    var inSurf = parsed.surface && typeof parsed.surface === 'object' ? parsed.surface : {};
    pack.surface.strokeWidth = clamp(inSurf.strokeWidth, 0.8, 5, DEFAULT_PACK.surface.strokeWidth);
    pack.surface.radius = clamp(inSurf.radius, 0, 24, DEFAULT_PACK.surface.radius);
    pack.surface.wobble = clamp(inSurf.wobble, 0, 3.6, DEFAULT_PACK.surface.wobble);
    pack.surface.grain = clamp(inSurf.grain, 0, 0.14, DEFAULT_PACK.surface.grain);
    pack.surface.shadowOffset = clamp(inSurf.shadowOffset, 0, 14, DEFAULT_PACK.surface.shadowOffset);
    pack.surface.shadowStyle = ENUMS.shadowStyle.indexOf(inSurf.shadowStyle) !== -1
      ? inSurf.shadowStyle : DEFAULT_PACK.surface.shadowStyle;
    pack.surface.patternStyle = ENUMS.patternStyle.indexOf(inSurf.patternStyle) !== -1
      ? inSurf.patternStyle : DEFAULT_PACK.surface.patternStyle;

    // Chrome
    var inChrome = parsed.chrome && typeof parsed.chrome === 'object' ? parsed.chrome : {};
    pack.chrome.hudVariant = ENUMS.hudVariant.indexOf(inChrome.hudVariant) !== -1
      ? inChrome.hudVariant : DEFAULT_PACK.chrome.hudVariant;
    pack.chrome.pipVariant = ENUMS.pipVariant.indexOf(inChrome.pipVariant) !== -1
      ? inChrome.pipVariant : DEFAULT_PACK.chrome.pipVariant;
    pack.chrome.highlightStyle = ENUMS.highlightStyle.indexOf(inChrome.highlightStyle) !== -1
      ? inChrome.highlightStyle : DEFAULT_PACK.chrome.highlightStyle;

    // Motion
    var inMotion = parsed.motion && typeof parsed.motion === 'object' ? parsed.motion : {};
    pack.motion.speed = clamp(inMotion.speed, 0.5, 1.8, DEFAULT_PACK.motion.speed);
    pack.motion.springBounce = clamp(inMotion.springBounce, 1.0, 1.65, DEFAULT_PACK.motion.springBounce);
    pack.motion.boilingFps = clamp(inMotion.boilingFps, 0, 24, DEFAULT_PACK.motion.boilingFps);
    pack.motion.focusDimOpacity = clamp(inMotion.focusDimOpacity, 0.2, 0.65, DEFAULT_PACK.motion.focusDimOpacity);
    pack.motion.cameraZoom = clamp(inMotion.cameraZoom, 1.0, 1.2, DEFAULT_PACK.motion.cameraZoom);
    if (typeof inMotion.feelNote === 'string' && inMotion.feelNote.trim()) {
      pack.motion.feelNote = inMotion.feelNote.trim().slice(0, 140);
    }

    // SVG Slots (带安全清洗)
    var inSlots = parsed.svgSlots && typeof parsed.svgSlots === 'object' ? parsed.svgSlots : {};
    ['canvasOverlaySvg', 'badgeMarkSvg', 'stampSvg'].forEach(function (slotKey) {
      if (typeof inSlots[slotKey] === 'string' && inSlots[slotKey].trim()) {
        var cleaned = sanitizeSvgFragment(inSlots[slotKey]);
        if (!cleaned) {
          warnings.push('svgSlots.' + slotKey + ' 未通过安全/语法检查，已忽略');
        }
        pack.svgSlots[slotKey] = cleaned;
      }
    });

    // DNA
    var inDna = parsed.dna && typeof parsed.dna === 'object' ? parsed.dna : {};
    if (Array.isArray(inDna.avoid) && inDna.avoid.length) {
      pack.dna.avoid = inDna.avoid
        .filter(function (x) { return typeof x === 'string' && x.trim(); })
        .slice(0, 8)
        .map(function (x) { return x.trim().slice(0, 90); });
    }
    if (typeof inDna.sfxStyle === 'string' && inDna.sfxStyle.trim()) {
      pack.dna.sfxStyle = inDna.sfxStyle.trim().slice(0, 160);
    }

    // Optional built-in feature kit (e.g. 'klein-os-128bpm')
    if (typeof parsed.featureKit === 'string' && /^[a-z0-9_-]{2,32}$/i.test(parsed.featureKit.trim())) {
      pack.featureKit = parsed.featureKit.trim();
    }

    return { ok: true, pack: pack, warnings: warnings };
  }

  /**
   * 计算两个 Hex 颜色的 WCAG 对比度（帮助判断文案是否护眼清晰）
   */
  function hexToRgb(hex) {
    if (typeof hex !== 'string') return null;
    var h = hex.trim().replace('#', '');
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16)
    };
  }

  function luminance(rgb) {
    var a = [rgb.r, rgb.g, rgb.b].map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
  }

  function contrastRatio(hex1, hex2) {
    var c1 = hexToRgb(hex1);
    var c2 = hexToRgb(hex2);
    if (!c1 || !c2) return null;
    var l1 = luminance(c1);
    var l2 = luminance(c2);
    var bright = Math.max(l1, l2);
    var dark = Math.min(l1, l2);
    return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
  }

  function hexToRgba(hex, alpha) {
    var c = hexToRgb(hex);
    if (!c) return 'rgba(217, 110, 87, ' + alpha + ')';
    return 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + alpha + ')';
  }

  window.MSS_SCHEMA = {
    ENUMS: ENUMS,
    DEFAULT_PACK: DEFAULT_PACK,
    deepClone: deepClone,
    parseAndNormalize: parseAndNormalize,
    sanitizeSvgFragment: sanitizeSvgFragment,
    contrastRatio: contrastRatio,
    hexToRgba: hexToRgba,
    slugify: slugify
  };
})();
