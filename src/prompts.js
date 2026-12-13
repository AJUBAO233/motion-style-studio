/**
 * src/prompts.js — 双向提示词模板（入口：参考图转 StylePack；出口：Remotion / HyperFrames 成片指令包）
 * 挂载全局变量: window.MSS_PROMPTS
 */
(function () {
  'use strict';

  /**
   * 入口提示词：把「参考图 + 这段提示词」发给任意多模态 Agent，输出 100% 可导入本工坊的 StylePack JSON
   * @param {'faithful'|'remix'} mode - faithful=忠实复刻参考图，remix=偷骨架换皮肉原创二创
   * @param {string} extraNote - 用户额外补充的审美要求
   */
  function buildImportPrompt(mode, extraNote) {
    var isRemix = mode === 'remix';
    var goalBlock = isRemix
      ? [
          '### 任务模式：偷骨架、换皮肉（灵感二创防撞脸）',
          '- 请仔细分析我附上的参考图：吸收它的**质感肌理、排版层次、手绘/印刷温度与对比度节奏**；',
          '- **严禁直接照抄原图配色或做成高仿模板**，请结合「阿聚AJU（养成系 AI 博主 / AI 学习搭子：实操实验感、清爽护眼、活人温度、零 AI 塑料味）」频道气质，重新调配一套耐看不刺眼、1 秒有辨识度的原创视觉方案。'
        ].join('\n')
      : [
          '### 任务模式：忠实提炼参考图风格（精准复刻）',
          '- 请精准提取我附上的参考图中的**背景色板、卡片底色、墨线/字体色、主副强调色、描边粗细、阴影形态（排线/网点/错位套色/硬阴影）与纹理笔触**；',
          '- 在忠实还原参考图审美灵魂的同时，保证中文字幕和信息卡正文有足够可读对比度（正文对比度 ≥ 4.5:1），整体配色舒服不刺眼。'
        ].join('\n');

    var noteLine = extraNote && extraNote.trim()
      ? '\n### 我的额外偏好补充\n- ' + extraNote.trim() + '\n'
      : '';

    return [
      '# 角色与任务：口播动效包装视觉方案生成器（StylePack v1）',
      '',
      '你是一位精通复古平面印刷、动画原画美术与 Web/SVG 动效设计的视觉导演。请结合我提供的参考图，直接输出 **1 份** 严格符合 `StylePack v1` 协议的纯 JSON 方案代码，我将直接粘贴进本地「动效风格工坊」实时预览。',
      '',
      goalBlock,
      noteLine,
      '### 绝对负面清单（Anti-Patterns）',
      '- ❌ 严禁输出千篇一律的“暗黑紫蓝发光霓虹渐变 / 玻璃拟态”廉价 AI 模板味；',
      '- ❌ 严禁高饱和刺眼撞色（高饱和强调色面积必须克制，耐看护眼优先）；',
      '- ❌ 严禁在 `svgSlots` 中使用 `<script>`、`on*=` 事件、`<foreignObject>` 或外部图片链接，仅用纯矢量 `<g>/<path>/<rect>/<circle>/<line>/<text>`。',
      '',
      '### 必须严格遵守的输出格式',
      '请只输出 **一个合法 JSON 代码块**（不要加多余解释），字段与枚举值必须严格匹配下方 Schema：',
      '',
      '```json',
      '{',
      '  "version": "1.0",',
      '  "id": "english-slug-name",',
      '  "name": "方案中文名（如：暖灰版画 · 复古漫绘）",',
      '  "tagline": "一句话概括底色 × 卡片 × 墨线与核心质感",',
      '  "moodTags": ["标签1", "标签2", "标签3"],',
      '  "colors": {',
      '    "canvasBg": "#HEX（舞台主底色）",',
      '    "canvasPanel": "#HEX（画布次级轨道/底块色）",',
      '    "canvasText": "#HEX（直接写在画布上的字色）",',
      '    "canvasMuted": "#HEX（画布辅助说明字色）",',
      '    "cardBg": "#HEX（主信息卡片背景色）",',
      '    "cardBgAlt": "#HEX（卡片顶部标题条或次级区块色）",',
      '    "cardText": "#HEX（卡片正文墨色，与 cardBg 对比度需 ≥ 4.5）",',
      '    "cardMuted": "#HEX（卡片次级说明字色）",',
      '    "ink": "#HEX（边框、箭头、坐标轴墨线色）",',
      '    "accentPrimary": "#HEX（主强调色：仪表盘/主标签/进度条）",',
      '    "accentSecondary": "#HEX（副强调色：荧光笔/重点批注/印章）",',
      '    "accentText": "#HEX（写在主副强调色块上的文字色）",',
      '    "highlightBg": "rgba(R, G, B, 0.28)（荧光笔半透明扫光色）",',
      '    "shadowColor": "#HEX（排线/网点/错位阴影着色）",',
      '    "subtitleFill": "#HEX（口播字幕主填充色）",',
      '    "subtitleStroke": "#HEX（口播字幕外描边色）"',
      '  },',
      '  "typography": {',
      '    "display": "\'Source Han Sans SC\', \'Noto Sans SC\', \'PingFang SC\', \'Microsoft YaHei\', sans-serif",',
      '    "body": "\'Source Han Sans SC\', \'Noto Sans SC\', \'PingFang SC\', \'Microsoft YaHei\', sans-serif",',
      '    "mono": "\'Space Mono\', \'Consolas\', monospace",',
      '    "note": "\'KaiTi\', \'STKaiti\', serif"',
      '  },',
      '  "surface": {',
      '    "strokeWidth": 2.4,',
      '    "radius": 6,',
      '    "wobble": 1.6,',
      '    "grain": 0.045,',
      '    "shadowStyle": "hatch | halftone | riso | hard | soft（五选一）",',
      '    "shadowOffset": 7,',
      '    "patternStyle": "stars-grid | manuscript | blueprint | riso-dots | oscilloscope | swiss-dots | none（七选一）"',
      '  },',
      '  "chrome": {',
      '    "hudVariant": "ova-pill | manuscript-bar | lab-stamp | telemetry | minimal-rule（五选一）",',
      '    "pipVariant": "porthole | manga-panel | polaroid | viewfinder | clean-square（五选一）",',
      '    "highlightStyle": "marker | underline | circle（三选一）"',
      '  },',
      '  "motion": {',
      '    "speed": 1.0,',
      '    "springBounce": 1.35,',
      '    "boilingFps": 12,',
      '    "focusDimOpacity": 0.35,',
      '    "cameraZoom": 1.08,',
      '    "feelNote": "用一句话描述专属动效物理手感"',
      '  },',
      '  "svgSlots": {',
      '    "canvasOverlaySvg": "<g>可选：viewBox 0 0 960 540 的专属画布装饰（裁切角标/星尘/尺规刻度/涂鸦）</g>",',
      '    "badgeMarkSvg": "<g>可选：viewBox 0 0 80 32 的卡片角标或主题贴纸</g>",',
      '    "stampSvg": "<g>可选：viewBox 0 0 120 48 的终场盖章或结论徽章</g>"',
      '  },',
      '  "dna": {',
      '    "avoid": ["本风格防翻车要点1", "防翻车要点2"],',
      '    "sfxStyle": "适配本风格的卡点音效气质描述"',
      '  }',
      '}',
      '```'
    ].join('\n');
  }

  /**
   * 出口提示词：按用户选定的渲染引擎（Remotion / HyperFrames）生成「一键贴进对话即开工」的成片施工包
   * @param {object} pack - 当前敲定并微调后的 StylePack
   * @param {'remotion'|'hyperframes'} engine
   */
  function buildExportPrompt(pack, engine) {
    var cleanPack = window.MSS_SCHEMA.deepClone(pack);
    delete cleanPack.builtin;
    var packJson = JSON.stringify(cleanPack, null, 2);

    var isRemotion = engine !== 'hyperframes';
    var engineTitle = isRemotion ? 'Remotion（React + TSX 主力引擎）' : 'HyperFrames（HTML/CSS/GSAP 引擎）';

    var engineDirectives = isRemotion
      ? [
          '### 渲染引擎施工规范：Remotion',
          '1. **工程结构**：将下方 `StylePack JSON` 固化为 `specs/DESIGN_TOKENS.json`，所有组件严格读取 Token，禁止硬编码色值或手写几千行裸帧数。',
          '2. **单视频连续缩放 PiP**：Mode A 真人全屏口播切入 Mode B/C 的常驻 `HostPiP` 时，使用同一个 `@remotion/media` `<Video objectFit="cover" />` 配合 `spring()` 连续平滑缩入角落安全区（`objectFit` 必须作为 JSX prop 传入，严禁只放 `style` 里）。',
          '3. **手绘线条与荧光笔防坑**：',
          '   - SVG 荧光笔扫光滤镜必须设 `filterUnits="userSpaceOnUse"`（避免近水平 `<path>` 被默认 `objectBoundingBox` 裁切成细线）；',
          '   - 启用 `boilingFps > 0` 时，按 `Math.floor(frame / Math.round(fps / boilingFps))` 驱动 `feTurbulence` 的 `seed` 实现确定性 12fps 沸腾手绘线。',
          '4. **转码与质检**：若源素材为 HEVC/H.265，先转码为 H.264 `yuv420p` 保障无头浏览器稳定解码；渲染完成后抽检关键帧画面确认无遮挡、无文字重叠再交付。'
        ].join('\n')
      : [
          '### 渲染引擎施工规范：HyperFrames',
          '1. **工程结构**：遵循 HyperFrames 多组合（`compositions/`）架构，将下方 `StylePack JSON` 映射为全局 CSS 变量与 `STYLE_DNA.md`，按场景拆分独立 HTML/SVG/GSAP 子组合。',
          '2. **音画同步与渲染**：口播音频优先提取无损 WAV（`assets/voice.wav`）挂主时间轴并做响度校验（`hyperframes audio --json`）；正式渲染前必须通过 `hyperframes check --json`（0 errors）。',
          '3. **手绘线条与荧光笔防坑**：',
          '   - SVG 荧光笔扫光滤镜必须设 `filterUnits="userSpaceOnUse"`，防止被裁切成细下划线；',
          '   - GSAP 严禁使用 `linear` 匀速位移（除滚动条/扫描线外），统一按下方 `motion.speed` 与 `springBounce` 换算弹性缓动曲线；多元素切换前必须先在 CSS 中设定初始 `opacity/visibility` 基线，避免 `gsap_repeated_fromto_without_baseline` 警告。',
          '4. **质检交付**：渲染完成后抽取 6 个关键时间点帧图目检排版、对比度与 PiP 裁切，确认无误再交付。'
        ].join('\n');

    var kitSection = '';
    if (cleanPack.featureKit === 'klein-os-128bpm') {
      kitSection = [
        '',
        '## 三、克莱因 OS 专属内置资产库（按镜头节奏按需调用，不必同屏全开）',
        '1. **活点阵微动背景（`living-dots`）**：底色 `#F2F2EE`，`28px × 28px` 墨黑点阵沿斜对角持续微微漂移（`translate3d(0,0,0) -> translate3d(28px,28px,0)` 无限循环，保证画面呼吸感而不抢正文）。',
        '2. **四套复古 OS 窗口变体（0px 纯直角 + 3px 硬框 + `[×] 居中标题 [□][■]` + 10px 实黑/蓝硬投影）**：',
        '   - **黑框复古白底（默认主卡）**：窗口底 `#F2F2EE` + 克莱因蓝 `#0022FF` 或黑条纹标题栏 + 实黑硬阴影；',
        '   - **黑框克莱因蓝底白字（重点/金句/核心指标）**：窗口底 `#0022FF` + 纯黑标题栏 + 纯白粗体文字 + 可选斜向青白扫光；',
        '   - **黑框纯黑底白字（注解气泡/参数卡）**：窗口底 `#0A0A0A` + 克莱因蓝标题栏 + 白字 + 克莱因蓝硬投影；',
        '   - **白框纯黑底白字（代码流/暗黑终端）**：`3px` 纯白粗框 + 白标题栏 + 克莱因蓝硬投影。',
        '3. **圆形硬件口播画中画（HostPiP）**：正圆 `3px` 实黑外框 + `#F2F2EE` 缓冲圈 + 克莱因蓝内环 + 纯实黑硬偏移圆形阴影 + 锐利黑底铭牌。',
        '4. **三大按需调用招牌特效（适合在转场、章节锁屏、高潮金句节点穿插使用）**：',
        '   - **像素风信号接入（Pixel/Voxel）**：纯黑 `#05060B` 深蓝网格底 + 四周动态闪烁克莱因蓝像素矩阵 + 四角旋转白色准星 + 3D 立体体素蓝字 + 蓝框黑底白字标题卡；',
        '   - **玻璃棱镜折射（Glass Prism）**：复古点阵底 + 背景巨型黑字 + 悬浮多面体玻璃棱镜（青 `#00FFFF` / 品红 `#FF2A6D` / 克莱因蓝光学色散边）+ 复古参数规格 OS 窗；',
        '   - **蓝窗斜向扫光（Diagonal Sheen）**：黑框克莱因蓝底白字 OS 大窗 + 贯穿窗口的青白光学斜向扫光束 + 白底蓝字硬阴影标签盒 + 四角青/品红光学色差选框。'
      ].join('\n');
    }

    return [
      '# 动效包装成片生成指令包（' + engineTitle + '）',
      '',
      '> **使用方式**：直接将本段粘贴给视频制作 Agent，并在开头补充 `@你的粗剪视频.mp4` 和 `@字幕.srt` 即可开始按此视觉方案制作成片。',
      '',
      '请基于我附上的 **口播粗剪视频** 与 **SRT 字幕**，严格使用下方已拍板的视觉皮肤方案 **`' + cleanPack.name + '`**，采用 **' + engineTitle + '** 为我制作动效包装成片。',
      '',
      '## 一、底层包装骨架（必须 100% 遵循）',
      '1. **三态舞台状态机**：',
      '   - `Mode A`（全屏口播 + 安全区轻贴片，绝不遮挡人脸与手势）；',
      '   - `Mode B`（专属视觉画布 + `ChapterHUD` + 常驻 `HostPiP` + 主信息图舞台，连续停留 10–15 秒需穿插 Mode A/C 打破疲劳）；',
      '   - `Mode C`（全屏录屏/案例演示 + 可选常驻 `HostPiP`）。',
      '2. **四条导演级编排铁律**：',
      '   - **焦点衰减（Focus Dimming）**：非当前焦点卡自动降至 `opacity: ' + cleanPack.motion.focusDimOpacity + '; filter: saturate(0.7)`；',
      '   - **2.5D 虚拟镜头（`<CameraRig />`）**：强调节点平滑推近至 `scale: ' + cleanPack.motion.cameraZoom + '` 后拉回；',
      '   - **拟真矢量光标（`<VirtualCursor />`）**：屏幕演示与切镜采用贝塞尔曲线移动 + 悬停手型 + 点击缩放反馈；',
      '   - **口播驱动逐项揭示**：严禁提前剧透，元素入场帧对齐口播关键词起音（误差 `±150ms` 内），先产出结构化 `storyboard.json` 分镜表再驱动组件渲染。',
      '3. **视觉与音效红线**：',
      '   - 负面清单：' + (cleanPack.dna.avoid || []).join('；'),
      '   - 动效手感：' + cleanPack.motion.feelNote,
      '   - 音效映射风格：' + cleanPack.dna.sfxStyle,
      '',
      engineDirectives,
      '',
      '## 二、已锁定视觉基因配置（StylePack v1）',
      '',
      '```json',
      packJson,
      '```',
      kitSection
    ].join('\n');
  }

  /**
   * 出口纯代码配置（供开发者直接拷贝进工程：Remotion tokens.ts 或 HyperFrames theme-tokens.css）
   */
  function buildCodeSnippet(pack, engine) {
    var cleanPack = window.MSS_SCHEMA.deepClone(pack);
    delete cleanPack.builtin;

    if (engine === 'hyperframes') {
      var c = cleanPack.colors;
      var s = cleanPack.surface;
      var m = cleanPack.motion;
      return [
        '/* ' + cleanPack.name + ' — HyperFrames CSS Variables */',
        ':root {',
        '  --canvas-bg: ' + c.canvasBg + ';',
        '  --canvas-panel: ' + c.canvasPanel + ';',
        '  --canvas-text: ' + c.canvasText + ';',
        '  --canvas-muted: ' + c.canvasMuted + ';',
        '  --card-bg: ' + c.cardBg + ';',
        '  --card-bg-alt: ' + c.cardBgAlt + ';',
        '  --card-text: ' + c.cardText + ';',
        '  --card-muted: ' + c.cardMuted + ';',
        '  --ink: ' + c.ink + ';',
        '  --accent-primary: ' + c.accentPrimary + ';',
        '  --accent-secondary: ' + c.accentSecondary + ';',
        '  --accent-text: ' + c.accentText + ';',
        '  --highlight-bg: ' + c.highlightBg + ';',
        '  --shadow-color: ' + c.shadowColor + ';',
        '  --subtitle-fill: ' + c.subtitleFill + ';',
        '  --subtitle-stroke: ' + c.subtitleStroke + ';',
        '  --stroke-width: ' + s.strokeWidth + 'px;',
        '  --radius: ' + s.radius + 'px;',
        '  --shadow-offset: ' + s.shadowOffset + 'px;',
        '  --grain-opacity: ' + s.grain + ';',
        '  --focus-dim-opacity: ' + m.focusDimOpacity + ';',
        '  --camera-zoom: ' + m.cameraZoom + ';',
        '  --font-display: ' + cleanPack.typography.display + ';',
        '  --font-body: ' + cleanPack.typography.body + ';',
        '  --font-mono: ' + cleanPack.typography.mono + ';',
        '  --font-note: ' + cleanPack.typography.note + ';',
        '}'
      ].join('\n');
    }

    // Remotion TypeScript module
    var damping = Math.round(30 - (cleanPack.motion.springBounce - 1) * 18);
    var stiffness = Math.round(220 * cleanPack.motion.speed);
    return [
      '// ' + cleanPack.name + ' — Remotion Design Tokens (StylePack v1)',
      'export const STYLE_PACK = ' + JSON.stringify(cleanPack, null, 2) + ' as const;',
      '',
      'export const REMOTION_SPRING = {',
      '  card: { stiffness: ' + stiffness + ', damping: ' + Math.max(12, damping) + ', mass: 0.9 },',
      '  badge: { stiffness: ' + Math.round(stiffness * 1.15) + ', damping: ' + Math.max(10, damping - 3) + ', mass: 0.8 },',
      '  boilingFps: ' + cleanPack.motion.boilingFps + ',',
      '  focusDimOpacity: ' + cleanPack.motion.focusDimOpacity + ',',
      '  cameraZoom: ' + cleanPack.motion.cameraZoom,
      '} as const;'
    ].join('\n');
  }

  window.MSS_PROMPTS = {
    buildImportPrompt: buildImportPrompt,
    buildExportPrompt: buildExportPrompt,
    buildCodeSnippet: buildCodeSnippet
  };
})();
