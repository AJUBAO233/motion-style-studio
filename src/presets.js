/**
 * src/presets.js — 7 套内置保护预设（跨风格精选，零 AI 塑料感）
 * 挂载全局变量: window.MSS_PRESETS
 */
(function () {
  'use strict';

  var PRESETS = [
    /* 01 · 星海原画（Phase 1 方案 A，已双引擎实测锁定） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-starlight-cel',
      name: '01 · 星海原画（90s OVA 护眼暗幕）',
      tagline: '炭黑赛璐璐星幕 × 象牙漫卡 × 护目镜青灰 & 暖珊瑚荧光笔，带经典三色宇航徽章',
      moodTags: ['90s OVA', '护眼暗底', '45°排线阴影', '手绘G笔'],
      colors: {
        canvasBg: '#1E2023',
        canvasPanel: '#2A2E34',
        canvasText: '#ECE6D9',
        canvasMuted: '#B8B1A3',
        cardBg: '#F1ECE0',
        cardBgAlt: '#E3DCCA',
        cardText: '#24211E',
        cardMuted: '#575148',
        ink: '#24211E',
        accentPrimary: '#46737A',
        accentSecondary: '#D96E57',
        accentText: '#F8F5EE',
        highlightBg: 'rgba(217, 110, 87, 0.34)',
        shadowColor: '#121316',
        subtitleFill: '#F6F1E6',
        subtitleStroke: '#1B1917'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'Space Mono', 'Consolas', monospace",
        note: "'KaiTi', 'STKaiti', 'SimSun', serif"
      },
      surface: {
        strokeWidth: 2.6,
        radius: 6,
        wobble: 1.7,
        grain: 0.045,
        shadowStyle: 'hatch',
        shadowOffset: 8,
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
        feelNote: '12fps 手绘原画微沸质感 + 干脆过冲 Spring，克制不拖泥带水'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g opacity="0.55" fill="#ECE6D9">' +
          '<circle cx="118" cy="96" r="1.4"/><circle cx="284" cy="64" r="1.8"/>' +
          '<circle cx="512" cy="48" r="1.2"/><circle cx="764" cy="82" r="1.7"/>' +
          '<circle cx="888" cy="144" r="1.3"/><circle cx="842" cy="448" r="1.6"/>' +
          '<circle cx="164" cy="462" r="1.3"/><path d="M896 56 L902 56 M899 53 L899 59" stroke="#ECE6D9" stroke-width="1.2"/>' +
          '<path d="M96 292 L104 292 M100 288 L100 296" stroke="#9BBBC0" stroke-width="1.2"/>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<rect x="2" y="4" width="60" height="22" rx="4" fill="#F1ECE0" stroke="#24211E" stroke-width="2"/>' +
          '<rect x="7" y="9" width="14" height="12" rx="1.5" fill="#C84C42" stroke="#24211E" stroke-width="1.2"/>' +
          '<rect x="25" y="9" width="14" height="12" rx="1.5" fill="#DBAB42" stroke="#24211E" stroke-width="1.2"/>' +
          '<rect x="43" y="9" width="14" height="12" rx="1.5" fill="#3E72A8" stroke="#24211E" stroke-width="1.2"/>' +
          '</g>',
        stampSvg:
          '<g transform="rotate(-5 60 24)">' +
          '<rect x="4" y="4" width="112" height="40" rx="5" fill="#F1ECE0" stroke="#D96E57" stroke-width="2.6"/>' +
          '<rect x="9" y="9" width="102" height="30" rx="2.5" fill="none" stroke="#D96E57" stroke-width="1.1" stroke-dasharray="3 2"/>' +
          '<text x="60" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="#D96E57">实测通过 ✓</text>' +
          '</g>'
      },
      dna: {
        avoid: ['严禁米黄黑框高仿手账', '严禁廉价发光蓝紫 AI 渐变', '三色徽章面积严格小于 5%'],
        sfxStyle: '模拟赛璐璐机械感：柔和纸片落位 pop_soft、马克笔刷亮 marker_scribble、复古微动开关 mouse_click'
      }
    },

    /* 02 · 青灰原稿（Phase 1 方案 B） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-mist-manuscript',
      name: '02 · 青灰原稿（赛璐璐暖灰手绘稿）',
      tagline: '雾青灰原稿纸 × 柔白漫卡 × 日漫网点阴影 & 钢笔蓝/温润柿红撞色，久看不累眼',
      moodTags: ['日漫原稿', '网点阴影', '温和亮底', '钢笔手绘'],
      colors: {
        canvasBg: '#E3EAE4',
        canvasPanel: '#D3E0D7',
        canvasText: '#212C30',
        canvasMuted: '#546863',
        cardBg: '#F8FAF7',
        cardBgAlt: '#D9E5DD',
        cardText: '#212C30',
        cardMuted: '#4A5D62',
        ink: '#212C30',
        accentPrimary: '#3C6E8B',
        accentSecondary: '#D66847',
        accentText: '#F8FAF7',
        highlightBg: 'rgba(214, 104, 71, 0.28)',
        shadowColor: '#3C544B',
        subtitleFill: '#FFFFFF',
        subtitleStroke: '#212C30'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'Space Mono', 'Consolas', monospace",
        note: "'KaiTi', 'STKaiti', serif"
      },
      surface: {
        strokeWidth: 2.3,
        radius: 7,
        wobble: 1.5,
        grain: 0.04,
        shadowStyle: 'halftone',
        shadowOffset: 8,
        patternStyle: 'manuscript'
      },
      chrome: {
        hudVariant: 'manuscript-bar',
        pipVariant: 'manga-panel',
        highlightStyle: 'marker'
      },
      motion: {
        speed: 1.0,
        springBounce: 1.28,
        boilingFps: 10,
        focusDimOpacity: 0.36,
        cameraZoom: 1.07,
        feelNote: '如漫画原稿翻页落墨，柔和回弹，不跳脱不刺眼'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g stroke="#7A9284" stroke-width="1.4" opacity="0.6" fill="none">' +
          '<path d="M18 36 L18 18 L36 18"/><path d="M924 18 L942 18 L942 36"/>' +
          '<path d="M18 504 L18 522 L36 522"/><path d="M924 522 L942 522 L942 504"/>' +
          '<path d="M472 14 L488 14 M480 8 L480 20"/><path d="M472 526 L488 526 M480 520 L480 532"/>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<rect x="2" y="4" width="66" height="22" rx="11" fill="#5C876E" stroke="#212C30" stroke-width="1.6"/>' +
          '<text x="35" y="19" text-anchor="middle" font-size="10.5" font-weight="800" fill="#F8FAF7">原稿实测</text>' +
          '</g>',
        stampSvg:
          '<g transform="rotate(-4 60 24)">' +
          '<rect x="5" y="5" width="110" height="38" rx="19" fill="#3C6E8B" stroke="#212C30" stroke-width="2.2"/>' +
          '<text x="60" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="#F8FAF7">共学笔记 ✓</text>' +
          '</g>'
      },
      dna: {
        avoid: ['禁用泛黄牛皮纸底（避免撞脸手账风）', '禁用高饱和荧光绿/亮黄', '保持雾青原稿通透呼吸感'],
        sfxStyle: '清新纸张与钢笔落墨：轻快翻页 pop_soft、水彩刷亮 marker_scribble、清脆铅笔勾选'
      }
    },

    /* 03 · 旧刊蓝图（Phase 1 方案 C） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-vintage-blueprint',
      name: '03 · 旧刊蓝图（复古漫绘实验志）',
      tagline: '冷暖精致层次：复古淡蓝灰设定纸 × 暖棉白漫卡 × 普鲁士墨线 & 朱砂红笔徒手圈注',
      moodTags: ['实验日志', 'Riso微套色', '红笔圈注', '拍立得PiP'],
      colors: {
        canvasBg: '#DCE4EC',
        canvasPanel: '#CBD7E3',
        canvasText: '#1D2C3C',
        canvasMuted: '#4F6375',
        cardBg: '#FAF7F0',
        cardBgAlt: '#E5ECF1',
        cardText: '#1D2C3C',
        cardMuted: '#45596B',
        ink: '#1D2C3C',
        accentPrimary: '#47788A',
        accentSecondary: '#C45846',
        accentText: '#FAF7F0',
        highlightBg: 'rgba(71, 120, 138, 0.24)',
        shadowColor: '#47788A',
        subtitleFill: '#FAF7F0',
        subtitleStroke: '#1D2C3C'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'Space Mono', 'Consolas', monospace",
        note: "'KaiTi', 'STKaiti', 'Georgia', serif"
      },
      surface: {
        strokeWidth: 2.2,
        radius: 5,
        wobble: 1.6,
        grain: 0.048,
        shadowStyle: 'riso',
        shadowOffset: 6,
        patternStyle: 'blueprint'
      },
      chrome: {
        hudVariant: 'lab-stamp',
        pipVariant: 'polaroid',
        highlightStyle: 'circle'
      },
      motion: {
        speed: 1.0,
        springBounce: 1.32,
        boilingFps: 10,
        focusDimOpacity: 0.36,
        cameraZoom: 1.09,
        feelNote: '印章落纸 + 红笔徒手画圈的利落实验志节奏'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g stroke="#7A93AA" stroke-width="1" opacity="0.52">' +
          '<line x1="260" y1="16" x2="932" y2="16"/>' +
          '<line x1="320" y1="11" x2="320" y2="21"/><line x1="440" y1="11" x2="440" y2="21"/>' +
          '<line x1="560" y1="11" x2="560" y2="21"/><line x1="680" y1="11" x2="680" y2="21"/>' +
          '<line x1="800" y1="11" x2="800" y2="21"/><line x1="920" y1="11" x2="920" y2="21"/>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<rect x="2" y="4" width="68" height="22" rx="3" fill="#FAF7F0" stroke="#C45846" stroke-width="1.8"/>' +
          '<text x="36" y="19" text-anchor="middle" font-family="monospace" font-size="10" font-weight="800" fill="#C45846">LAB #04</text>' +
          '</g>',
        stampSvg:
          '<g transform="rotate(-6 60 24)">' +
          '<rect x="6" y="6" width="108" height="36" rx="4" fill="#C45846" fill-opacity="0.14" stroke="#C45846" stroke-width="2.4"/>' +
          '<text x="60" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="#C45846">实验归档 ✓</text>' +
          '</g>'
      },
      dna: {
        avoid: ['禁止高饱和纯红/纯蓝', '保持冷底暖卡的高级层次反差', '红笔圈注仅用于每卡 1 处核心词'],
        sfxStyle: '胶带粘贴 + 盖章质感：sticker_slap、红笔沙沙圈画 marker_scribble、相机快门 click'
      }
    },

    /* 04 · Risograph 双色胶印（独立艺术杂志风） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-riso-zine',
      name: '04 · Risograph 双色杂志（孔版印刷风）',
      tagline: '暖灰新闻纸 × 钴蓝与朱陶红双版叠印 × 复古独立刊物网点颗粒，辨识度拉满',
      moodTags: ['Risograph', '孔版双色', '杂志海报', '高辨识'],
      colors: {
        canvasBg: '#EFEBE2',
        canvasPanel: '#E2DCCE',
        canvasText: '#1A2D52',
        canvasMuted: '#4C5E7D',
        cardBg: '#FBF8F1',
        cardBgAlt: '#DCE5F2',
        cardText: '#1A2D52',
        cardMuted: '#495C7A',
        ink: '#1A2D52',
        accentPrimary: '#24589C',
        accentSecondary: '#D9543E',
        accentText: '#FBF8F1',
        highlightBg: 'rgba(217, 84, 62, 0.24)',
        shadowColor: '#24589C',
        subtitleFill: '#FBF8F1',
        subtitleStroke: '#1A2D52'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'Space Mono', 'Consolas', monospace",
        note: "'Georgia', 'KaiTi', serif"
      },
      surface: {
        strokeWidth: 2.5,
        radius: 3,
        wobble: 1.2,
        grain: 0.062,
        shadowStyle: 'riso',
        shadowOffset: 7,
        patternStyle: 'riso-dots'
      },
      chrome: {
        hudVariant: 'lab-stamp',
        pipVariant: 'clean-square',
        highlightStyle: 'underline'
      },
      motion: {
        speed: 1.08,
        springBounce: 1.42,
        boilingFps: 8,
        focusDimOpacity: 0.34,
        cameraZoom: 1.09,
        feelNote: '滚筒套印的干脆咔嗒感，弹性鲜明、节拍感强'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g opacity="0.4" fill="none">' +
          '<circle cx="908" cy="48" r="14" stroke="#24589C" stroke-width="1.4"/>' +
          '<line x1="890" y1="48" x2="926" y2="48" stroke="#D9543E" stroke-width="1.2"/>' +
          '<line x1="908" y1="30" x2="908" y2="66" stroke="#D9543E" stroke-width="1.2"/>' +
          '<rect x="20" y="20" width="920" height="500" stroke="#1A2D52" stroke-width="0.9" stroke-dasharray="6 6" opacity="0.35"/>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<circle cx="16" cy="15" r="9" fill="#24589C" opacity="0.82"/>' +
          '<circle cx="28" cy="15" r="9" fill="#D9543E" opacity="0.78"/>' +
          '<text x="58" y="19" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="800" fill="#1A2D52">RISO</text>' +
          '</g>',
        stampSvg:
          '<g transform="rotate(-3 60 24)">' +
          '<rect x="8" y="8" width="104" height="32" rx="2" fill="#24589C" opacity="0.28"/>' +
          '<rect x="4" y="4" width="104" height="32" rx="2" fill="#D9543E" stroke="#1A2D52" stroke-width="2"/>' +
          '<text x="56" y="25" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FBF8F1">ISSUE #01</text>' +
          '</g>'
      },
      dna: {
        avoid: ['全片禁用纯黑 #000000，全部改用深普鲁士蓝 #1A2D52 印刷墨', '克制用色只保蓝/陶红双主色'],
        sfxStyle: '印刷滚筒与复古杂志：厚实拍卡 sticker_slap、粗油性笔划线 marker_scribble'
      }
    },

    /* 05 · 90s 琥珀实验终端（护眼暖黑硬件示波器 HUD） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-amber-hud',
      name: '05 · 90s 琥珀实验终端（复古硬件 HUD）',
      tagline: '暖黑示波器底盘 × 深苔灰面板 × 温润琥珀磷光 & 鼠尾草绿刻度，硬核评测专属（零赛博蓝紫）',
      moodTags: ['暗黑卡片', '复古硬件', '硬核实测', '零蓝紫光'],
      colors: {
        canvasBg: '#171916',
        canvasPanel: '#222620',
        canvasText: '#EAE4D3',
        canvasMuted: '#999E8D',
        cardBg: '#232721',
        cardBgAlt: '#2E342B',
        cardText: '#ECE6D6',
        cardMuted: '#A5AA99',
        ink: '#7F8A74',
        accentPrimary: '#D99B38',
        accentSecondary: '#6EA37B',
        accentText: '#171916',
        highlightBg: 'rgba(217, 155, 56, 0.28)',
        shadowColor: '#0C0D0B',
        subtitleFill: '#F2ECDC',
        subtitleStroke: '#121411'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'JetBrains Mono', 'Space Mono', 'Consolas', monospace",
        note: "'Consolas', monospace"
      },
      surface: {
        strokeWidth: 1.8,
        radius: 3,
        wobble: 0.4,
        grain: 0.052,
        shadowStyle: 'hard',
        shadowOffset: 6,
        patternStyle: 'oscilloscope'
      },
      chrome: {
        hudVariant: 'telemetry',
        pipVariant: 'viewfinder',
        highlightStyle: 'marker'
      },
      motion: {
        speed: 1.12,
        springBounce: 1.15,
        boilingFps: 0,
        focusDimOpacity: 0.32,
        cameraZoom: 1.08,
        feelNote: '精密仪器的干脆磁吸落位，轻微过冲即停，效率爆棚'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g stroke="#6EA37B" stroke-width="1" opacity="0.28" fill="none">' +
          '<path d="M22 22 L46 22 M22 22 L22 46"/><path d="M938 22 L914 22 M938 22 L938 46"/>' +
          '<path d="M22 518 L46 518 M22 518 L22 494"/><path d="M938 518 L914 518 M938 518 L938 494"/>' +
          '<text x="860" y="34" font-family="monospace" font-size="10" fill="#D99B38" stroke="none" opacity="0.75">REC ● 30FPS</text>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<rect x="2" y="5" width="66" height="20" rx="2" fill="#2E342B" stroke="#D99B38" stroke-width="1.4"/>' +
          '<circle cx="13" cy="15" r="3.5" fill="#6EA37B"/>' +
          '<text x="42" y="19" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="#D99B38">BENCH</text>' +
          '</g>',
        stampSvg:
          '<g>' +
          '<rect x="4" y="6" width="112" height="36" rx="2" fill="#232721" stroke="#D99B38" stroke-width="2"/>' +
          '<text x="60" y="29" text-anchor="middle" font-family="monospace" font-size="12" font-weight="800" fill="#D99B38">[ VERIFIED ]</text>' +
          '</g>'
      },
      dna: {
        avoid: ['严禁赛博蓝紫/霓虹青发光滤镜', '严禁玻璃拟态模糊背景', '琥珀色仅用于重点与数据高亮'],
        sfxStyle: '复古机械拨动开关与磁带机：干脆键击 mouse_click、低频脉冲 meter_riser'
      }
    },

    /* 06 · 瑞士工业手绘白板（极简硬核评测风） */
    {
      version: '1.0',
      builtin: true,
      id: 'preset-swiss-braun',
      name: '06 · 瑞士工业白板（博朗手绘批注风）',
      tagline: '冷暖平衡美术馆浅灰 × 极简点阵白卡 × 工业钢蓝 & 博朗信号朱红手绘批注，清爽利落',
      moodTags: ['极简白板', '工业设计', '清爽利落', '博朗红'],
      colors: {
        canvasBg: '#ECEEEB',
        canvasPanel: '#DFE3DF',
        canvasText: '#1A1D1F',
        canvasMuted: '#5A6168',
        cardBg: '#FFFFFF',
        cardBgAlt: '#F3F5F3',
        cardText: '#1A1D1F',
        cardMuted: '#586067',
        ink: '#1E2328',
        accentPrimary: '#2D5275',
        accentSecondary: '#D84730',
        accentText: '#FFFFFF',
        highlightBg: 'rgba(216, 71, 48, 0.2)',
        shadowColor: '#252B30',
        subtitleFill: '#FFFFFF',
        subtitleStroke: '#1A1D1F'
      },
      typography: {
        display: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        body: "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
        mono: "'JetBrains Mono', 'Space Mono', 'Consolas', monospace",
        note: "'KaiTi', 'STKaiti', serif"
      },
      surface: {
        strokeWidth: 1.9,
        radius: 8,
        wobble: 0.7,
        grain: 0.02,
        shadowStyle: 'soft',
        shadowOffset: 6,
        patternStyle: 'swiss-dots'
      },
      chrome: {
        hudVariant: 'minimal-rule',
        pipVariant: 'clean-square',
        highlightStyle: 'underline'
      },
      motion: {
        speed: 1.05,
        springBounce: 1.2,
        boilingFps: 0,
        focusDimOpacity: 0.34,
        cameraZoom: 1.06,
        feelNote: '博朗工业旋钮般的精准阻尼感，干净不花哨'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g stroke="#9AA3AB" stroke-width="1" opacity="0.45">' +
          '<line x1="36" y1="496" x2="924" y2="496"/>' +
          '<circle cx="918" cy="34" r="5" fill="#D84730" stroke="none" opacity="0.85"/>' +
          '<circle cx="902" cy="34" r="5" fill="#2D5275" stroke="none" opacity="0.7"/>' +
          '</g>',
        badgeMarkSvg:
          '<g>' +
          '<circle cx="14" cy="15" r="5" fill="#D84730"/>' +
          '<text x="44" y="19" text-anchor="middle" font-family="monospace" font-size="10" font-weight="800" fill="#1A1D1F">SPEC</text>' +
          '</g>',
        stampSvg:
          '<g>' +
          '<rect x="6" y="6" width="108" height="36" rx="18" fill="#1A1D1F"/>' +
          '<circle cx="24" cy="24" r="5" fill="#D84730"/>' +
          '<text x="68" y="29" text-anchor="middle" font-size="12.5" font-weight="700" fill="#FFFFFF">结论清晰</text>' +
          '</g>'
      },
      dna: {
        avoid: ['禁用花哨渐变与重阴影', '严禁超过 2 个强调色', '靠留白与红笔手绘下划线拉开重点'],
        sfxStyle: '极简工业触感：阻尼微动 pop_soft、中性笔滑线 marker_scribble'
      }
    },

    /* 07 · 克莱因 OS（忠实复刻 FIH/2026 — HAPPYWAN 128 BPM 复古 OS × 活点阵瑞士网格 × 特效资产库） */
    {
      version: '1.0',
      builtin: true,
      featureKit: 'klein-os-128bpm',
      id: 'preset-klein-os-128bpm',
      name: '07 · 克莱因 OS（FIH/2026 瑞士 128 BPM）',
      tagline: '复古 #F2F2EE 活点阵与同色 OS 窗口 × 多套黑/蓝/白复古窗口变体 × 圆形硬件 PiP，内置像素风 / 玻璃棱镜 / 蓝窗扫光',
      moodTags: ['克莱因蓝', '活点阵背景', '复古OS多窗', '像素/棱镜/扫光'],
      colors: {
        canvasBg: '#F2F2EE',
        canvasPanel: '#E2E2DC',
        canvasText: '#0A0A0A',
        canvasMuted: '#444440',
        cardBg: '#F2F2EE',
        cardBgAlt: '#E2E2DC',
        cardText: '#0A0A0A',
        cardMuted: '#3D3D3A',
        ink: '#0A0A0A',
        accentPrimary: '#0022FF',
        accentSecondary: '#0A0A0A',
        accentText: '#FFFFFF',
        highlightBg: 'rgba(0, 34, 255, 0.24)',
        shadowColor: '#0A0A0A',
        subtitleFill: '#FFFFFF',
        subtitleStroke: '#0A0A0A'
      },
      typography: {
        display: "'Arial Black', 'Helvetica Neue', 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif",
        body: "'Helvetica Neue', 'PingFang SC', 'Noto Sans SC', 'Microsoft YaHei', sans-serif",
        mono: "'JetBrains Mono', 'SF Mono', 'Fira Code', 'Consolas', monospace",
        note: "'JetBrains Mono', 'Consolas', monospace"
      },
      surface: {
        strokeWidth: 3.0,
        radius: 0,
        wobble: 0,
        grain: 0.012,
        shadowStyle: 'hard',
        shadowOffset: 10,
        patternStyle: 'living-dots'
      },
      chrome: {
        hudVariant: 'telemetry',
        pipVariant: 'porthole',
        highlightStyle: 'marker'
      },
      motion: {
        speed: 1.22,
        springBounce: 1.12,
        boilingFps: 0,
        focusDimOpacity: 0.32,
        cameraZoom: 1.1,
        feelNote: '活点阵微动背景 + 128 BPM 强节拍卡点瞬切 + 复古 OS 弹窗硬朗砸落，干脆爆发不拖泥带水'
      },
      svgSlots: {
        canvasOverlaySvg:
          '<g fill="none">' +
          // 瑞士视差双选框（克莱因蓝实框 + 墨黑虚线框微幅反向漂移）
          '<rect class="m-wire-float" x="266" y="72" width="440" height="328" stroke="#0022FF" stroke-width="2" opacity="0.48"/>' +
          '<rect class="m-wire-float-rev" x="328" y="128" width="430" height="292" stroke="#0A0A0A" stroke-width="1.5" stroke-dasharray="7 5" opacity="0.28"/>' +
          // 画面外框安全虚线
          '<rect x="16" y="16" width="928" height="508" stroke="#0A0A0A" stroke-width="1" stroke-dasharray="5 6" opacity="0.2"/>' +
          // 右上角 FIH/2026 遥测条形码硬阴影卡（含 4 格 128 BPM 节拍脉冲灯 + 动态扫描激光线）
          '<g transform="translate(726, 20)">' +
          '<rect x="6" y="6" width="212" height="52" fill="#0A0A0A"/>' +
          '<rect x="0" y="0" width="212" height="52" fill="#F2F2EE" stroke="#0A0A0A" stroke-width="2.4"/>' +
          '<rect x="0" y="0" width="212" height="19" fill="#0A0A0A"/>' +
          '<text x="8" y="13" font-family="monospace" font-size="9.5" font-weight="800" fill="#FFFFFF">FIH/2026 // 128 BPM</text>' +
          '<rect class="m-bpm-1" x="158" y="5" width="9" height="9" fill="#0022FF"/>' +
          '<rect class="m-bpm-2" x="170" y="5" width="9" height="9" fill="#0022FF"/>' +
          '<rect class="m-bpm-3" x="182" y="5" width="9" height="9" fill="#0022FF"/>' +
          '<rect class="m-bpm-4" x="194" y="5" width="9" height="9" fill="#0022FF"/>' +
          '<g fill="#0A0A0A">' +
          '<rect x="10" y="25" width="3" height="20"/><rect x="15" y="25" width="1.5" height="20"/>' +
          '<rect x="19" y="25" width="4" height="20"/><rect x="26" y="25" width="2" height="20"/>' +
          '<rect x="30" y="25" width="5" height="20"/><rect x="38" y="25" width="1.5" height="20"/>' +
          '<rect x="42" y="25" width="3" height="20"/><rect x="48" y="25" width="4" height="20"/>' +
          '<rect x="55" y="25" width="2" height="20"/><rect x="60" y="25" width="5" height="20"/>' +
          '<rect x="68" y="25" width="2" height="20"/><rect x="73" y="25" width="3" height="20"/>' +
          '<rect x="79" y="25" width="4" height="20"/><rect x="86" y="25" width="1.5" height="20"/>' +
          '<rect x="90" y="25" width="3" height="20"/><rect x="96" y="25" width="5" height="20"/>' +
          '<rect x="104" y="25" width="2" height="20"/><rect x="109" y="25" width="3" height="20"/>' +
          '<rect x="115" y="25" width="4" height="20"/><rect x="122" y="25" width="2" height="20"/>' +
          '<rect x="127" y="25" width="5" height="20"/><rect x="135" y="25" width="2" height="20"/>' +
          '</g>' +
          '<line class="m-laser-scan" x1="7" y1="35" x2="142" y2="35" stroke="#0022FF" stroke-width="2.4"/>' +
          '<text x="150" y="34" font-family="monospace" font-size="9" font-weight="900" fill="#0022FF">SYS.OK</text>' +
          '<text x="150" y="45" font-family="monospace" font-size="8" font-weight="700" fill="#0A0A0A">LIVE</text>' +
          '</g>' +
          // 瑞士十字准星（128 BPM 节拍停顿旋转 90°）
          '<g class="m-cross-spin">' +
          '<path d="M 100 94 L 124 94 M 112 82 L 112 106" stroke="#0A0A0A" stroke-width="2.2" opacity="0.72"/>' +
          '</g>' +
          '<g class="m-cross-spin-rev">' +
          '<path d="M 884 468 L 908 468 M 896 456 L 896 480" stroke="#0022FF" stroke-width="2.2" opacity="0.88"/>' +
          '</g>' +
          '<path d="M 896 122 L 932 122 L 932 158" stroke="#0022FF" stroke-width="2.2" opacity="0.55"/>' +
          '<path d="M 28 310 L 28 282 L 56 282" stroke="#0A0A0A" stroke-width="1.8" opacity="0.4"/>' +
          '</g>',
        badgeMarkSvg:
          '<g fill="none" stroke="#FFFFFF" stroke-width="1.8">' +
          '<rect x="4" y="6" width="18" height="18"/>' +
          '<line x1="8" y1="15" x2="18" y2="15"/>' +
          '<rect x="26" y="6" width="18" height="18"/>' +
          '<rect x="30" y="10" width="10" height="10" stroke-width="1.4"/>' +
          '<rect x="48" y="6" width="18" height="18" fill="#0A0A0A"/>' +
          '<path d="M 52 10 L 62 20 M 62 10 L 52 20" stroke-width="1.8"/>' +
          '</g>',
        stampSvg:
          '<g>' +
          '<rect x="10" y="10" width="106" height="34" fill="#0A0A0A"/>' +
          '<rect x="4" y="4" width="106" height="34" fill="#0022FF" stroke="#0A0A0A" stroke-width="3"/>' +
          '<text x="57" y="26" text-anchor="middle" font-family="monospace" font-size="11.5" font-weight="900" fill="#FFFFFF">EXE // OK</text>' +
          '</g>'
      },
      dna: {
        avoid: [
          '严禁圆角软萌卡片（坚持 0px 锐利直角窗口与按钮）',
          '严禁柔和模糊渐变阴影（只用 10px 纯黑实色硬偏移阴影）',
          '严守复古白 #F2F2EE / 墨黑 #0A0A0A / 克莱因蓝 #0022FF 三色铁律，保持背景活点阵微微漂移'
        ],
        sfxStyle: '128 BPM 复古系统电子节拍：清脆机械键击 mouse_click、90s OS 弹窗提示音、像素光标点击、干脆卡点鼓组'
      }
    }
  ];

  window.MSS_PRESETS = PRESETS;
})();
