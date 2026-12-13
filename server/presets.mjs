/**
 * server/presets.mjs — 内置精选风格模板（仅保留 04 / 06 / 07 三套主力风格）
 */
export const BUILTIN_PRESETS = [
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
      avoid: [
        '全片禁用纯黑 #000000，全部改用深普鲁士蓝 #1A2D52 印刷墨',
        '克制用色只保蓝/陶红双主色'
      ],
      sfxStyle: '印刷滚筒与复古杂志：厚实拍卡 sticker_slap、粗油性笔划线 marker_scribble'
    }
  },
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
      avoid: [
        '禁用花哨渐变与重阴影',
        '严禁超过 2 个强调色',
        '靠留白与红笔手绘下划线拉开重点'
      ],
      sfxStyle: '极简工业触感：阻尼微动 pop_soft、中性笔滑线 marker_scribble'
    }
  },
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
        '<rect class="m-wire-float" x="266" y="72" width="440" height="328" stroke="#0022FF" stroke-width="2" opacity="0.48"/>' +
        '<rect class="m-wire-float-rev" x="328" y="128" width="430" height="292" stroke="#0A0A0A" stroke-width="1.5" stroke-dasharray="7 5" opacity="0.28"/>' +
        '<rect x="16" y="16" width="928" height="508" stroke="#0A0A0A" stroke-width="1" stroke-dasharray="5 6" opacity="0.2"/>' +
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
        '<g class="m-cross-spin"><path d="M 100 94 L 124 94 M 112 82 L 112 106" stroke="#0A0A0A" stroke-width="2.2" opacity="0.72"/></g>' +
        '<g class="m-cross-spin-rev"><path d="M 884 468 L 908 468 M 896 456 L 896 480" stroke="#0022FF" stroke-width="2.2" opacity="0.88"/></g>' +
        '<path d="M 896 122 L 932 122 L 932 158" stroke="#0022FF" stroke-width="2.2" opacity="0.55"/>' +
        '<path d="M 28 310 L 28 282 L 56 282" stroke="#0A0A0A" stroke-width="1.8" opacity="0.4"/>' +
        '</g>',
      badgeMarkSvg:
        '<g fill="none" stroke="#FFFFFF" stroke-width="1.8">' +
        '<rect x="4" y="6" width="18" height="18"/><line x1="8" y1="15" x2="18" y2="15"/>' +
        '<rect x="26" y="6" width="18" height="18"/><rect x="30" y="10" width="10" height="10" stroke-width="1.4"/>' +
        '<rect x="48" y="6" width="18" height="18" fill="#0A0A0A"/><path d="M 52 10 L 62 20 M 62 10 L 52 20" stroke-width="1.8"/>' +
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

export const DEFAULT_STYLE_ID = 'preset-klein-os-128bpm';

export function normalizeStylePack(raw, fallback = BUILTIN_PRESETS[2]) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    version: '1.0',
    builtin: Boolean(src.builtin),
    ...(src.featureKit ? { featureKit: String(src.featureKit) } : {}),
    id: String(src.id || `custom-${Date.now().toString(36)}`).trim(),
    name: String(src.name || '未命名风格模板').trim().slice(0, 64),
    tagline: String(src.tagline || '').trim().slice(0, 180),
    moodTags: Array.isArray(src.moodTags) ? src.moodTags.map(String).filter(Boolean).slice(0, 8) : [],
    colors: { ...fallback.colors, ...(src.colors || {}) },
    typography: { ...fallback.typography, ...(src.typography || {}) },
    surface: { ...fallback.surface, ...(src.surface || {}) },
    chrome: { ...fallback.chrome, ...(src.chrome || {}) },
    motion: { ...fallback.motion, ...(src.motion || {}) },
    svgSlots: { ...fallback.svgSlots, ...(src.svgSlots || {}) },
    dna: {
      avoid: Array.isArray(src.dna?.avoid) ? src.dna.avoid.map(String).filter(Boolean) : [...fallback.dna.avoid],
      sfxStyle: String(src.dna?.sfxStyle || fallback.dna.sfxStyle)
    }
  };
}
