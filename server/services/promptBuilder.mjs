/**
 * server/services/promptBuilder.mjs — v2 单引擎（Remotion）高信噪比 Prompt 组装器
 * 创作总原则：把频道风格、沉淀的代码素材库、文案草稿和已命名 B-roll 清楚交给 AI，但不给 AI 套死构图框框，充分鼓励发挥创意！
 */

function formatSubtitlesBlock(subtitles) {
  if (!subtitles || subtitles.length === 0) {
    return '（未检测到 SRT 字幕文件，请直接结合文案草稿与 A-roll 视频进行编排）';
  }
  const maxLines = 180;
  const shown = subtitles.slice(0, maxLines);
  const lines = shown.map(
    (s) => `[${s.startSec.toFixed(2)}s - ${s.endSec.toFixed(2)}s] ${s.text}`
  );
  if (subtitles.length > maxLines) {
    lines.push(`...（共 ${subtitles.length} 句，完整字幕请直接读取工程内的 SRT 原文件）`);
  }
  return lines.join('\n');
}

function formatBrollsBlock(brolls) {
  if (!brolls || brolls.length === 0) {
    return '（本片暂未投料独立 B-roll 文件，请主要围绕 A-roll 口播与风格化动效画面编排）';
  }
  return brolls
    .map(
      (b, idx) =>
        `${idx + 1}. **${b.name}** (${b.kind === 'video' ? '视频/录屏' : '图片/截图'}) → \`${b.relPath}\``
    )
    .join('\n');
}

function formatStyleSummary(stylePack) {
  if (!stylePack) return '请读取工程内 `specs/DESIGN_TOKENS.json`。';
  const c = stylePack.colors || {};
  const s = stylePack.surface || {};
  const m = stylePack.motion || {};
  const avoid = (stylePack.dna?.avoid || []).map((x) => `  - ${x}`).join('\n');
  return [
    `- **风格名称**：${stylePack.name} (\`${stylePack.id}\`)`,
    `- **视觉气质**：${stylePack.tagline || ''}`,
    `- **核心色板**：画布 \`${c.canvasBg}\` · 卡片 \`${c.cardBg}\` · 墨线 \`${c.ink}\` · 主强调 \`${c.accentPrimary}\` · 次强调 \`${c.accentSecondary}\` · 荧光高亮 \`${c.highlightBg}\``,
    `- **质感与边界**：描边 ${s.strokeWidth}px · 圆角 ${s.radius}px · 阴影 ${s.shadowStyle} (${s.shadowOffset}px) · 底纹 ${s.patternStyle}`,
    `- **动效手感**：${m.feelNote || '干净利落、紧贴口播节拍'}`,
    avoid ? `- **视觉避坑**：\n${avoid}` : '',
    '- 完整 Token 与 SVG 特征槽位请直接读取 `specs/DESIGN_TOKENS.json`。'
  ]
    .filter(Boolean)
    .join('\n');
}

function formatKitBlock(kitManifest) {
  if (!kitManifest || !Array.isArray(kitManifest.assets) || kitManifest.assets.length === 0) {
    return '（本风格暂未沉淀代码素材——请按上述 StylePack 视觉调性自由设计贴纸、卡片、标题与转场组件，做好后用户会收割进素材库。）';
  }
  const lines = [
    '> **重要复用原则（防幻觉 + 不设牢笼）**：',
    '> 以下组件/SVG 是创作者在本风格下已沉淀并同步到 `specs/template-kit/` 的高质量积木。',
    '> 同类元素**优先直接 `import` / 复用**以保持频道视觉一致与零幻觉；**但绝不限制你的发挥**——当本片有新话题、新比喻或需要更有冲击力的创意镜头时，完全鼓励你在忠于本风格灵魂的前提下自由设计全新组件与构图！',
    ''
  ];
  kitManifest.assets.forEach((a, idx) => {
    const tags = (a.tags || []).length ? ` · 标签: ${a.tags.join('/')}` : '';
    lines.push(
      `${idx + 1}. **${a.name}** [${a.category} | ${String(a.format).toUpperCase()}] → \`${a.file}\`${tags}${a.description ? ` — ${a.description}` : ''}`
    );
  });
  return lines.join('\n');
}

function formatPreferencesBlock(prefs) {
  if (!prefs || prefs.length === 0) {
    return '- （当前暂无额外个人偏好限制，请完全围绕内容节奏与风格灵魂大胆发挥！）';
  }
  return prefs
    .map((p) => {
      const tag = p.scope === 'style' ? `[风格专属:${p.stylePackName || p.stylePackId}]` : '[全局习惯]';
      return `- ${tag}[${p.category || '通用'}] **${p.title}**：${p.rule}`;
    })
    .join('\n');
}

function buildContextHeader({ detail, stylePack, kitManifest, preferences }) {
  const entry = detail.entry;
  const scan = detail.scan;
  const dims = entry.aspectRatio === '9:16' ? '1080×1920（竖屏 9:16）' : '1920×1080（横屏 16:9）';
  const brief = (detail.brief || '').trim();

  return [
    '## 1. 工程与媒体投料',
    `- **本期视频**：${entry.name}`,
    `- **目标画幅**：${dims} · 30fps`,
    `- **主口播 A-roll**：${scan.aRoll ? `\`${scan.aRoll.relPath}\`` : '（暂未放入口播视频，可先用纯画布/占位模拟）'}`,
    `- **SRT 字幕文件**：${scan.srtPath ? `\`${scan.srtPath}\`（共 ${scan.srtCount} 句，约 ${scan.durationSec.toFixed(1)}s）` : '（暂无）'}`,
    '',
    '## 2. 导演文案草稿（理解内容与补全屏幕原文的核心依据）',
    brief
      ? `> 注意：口播里没念全、但草稿中写出的完整提示词/代码/清单/数据原文，在对应画面中务必原样精准呈现。\n\n${brief}`
      : '（用户未填写额外文案草稿，请直接以 SRT 字幕为核心依据自由编排。）',
    '',
    '## 3. 已命名的 B-roll 投料清单',
    '> 用户已按画面内容给每个 B-roll 文件起好语义文件名。请结合文案草稿与 SRT 字幕，自然安排它们的切入时机、时长和本风格的窗口/相框包装方式（无需强行用死坐标）。',
    formatBrollsBlock(scan.brolls),
    '',
    '## 4. SRT 字幕时间轴参考',
    formatSubtitlesBlock(detail.subtitles),
    '',
    '## 5. 频道风格灵魂（StylePack）',
    formatStyleSummary(stylePack),
    '',
    '## 6. 本风格已沉淀代码素材库（优先复用，不限发挥）',
    formatKitBlock(kitManifest),
    '',
    '## 7. 导演长期审美偏好',
    formatPreferencesBlock(preferences)
  ].join('\n');
}

/**
 * 任务 1（先出方案）：内置「内容驱动 · Agent 友好型分镜表」导演提示词
 */
export const PLAN_BUILTIN_PROMPT = [
  '## 内置导演规划指令（内容驱动 · Agent 友好型分镜表）',
  '',
  '你现在担任本期口播视频的**首席内容理解官 + 动效包装导演**。你的唯一产出是把一份结构清晰、可直接驱动下游 Remotion 编程 Agent 高质量施工的分镜方案写入 `specs/PLAN.md`（本阶段**只做规划与分镜，不写代码**）。',
  '',
  '### 核心创作铁律（必须贯穿全片）',
  '1. **先彻底读懂内容，再动笔设计画面**：在构思任何动效之前，必须先通读已投料的全部素材（文案草稿 `specs/BRIEF.md`、SRT 字幕时间轴、已命名的 B-roll 清单、主口播时长、StylePack 风格灵魂、代码素材库与导演偏好），拆清本片讲了什么、叙事主线如何推进、观众在每一段的核心认知需求是什么。',
  '2. **动效、包装与动画必须绝对服务于内容（两大核心目标）**：',
  '   - **动效、包装与动画的核心目标：一是为了让观众更好地理解视频内容，二是为了完播率让观众留下来看完。**',
  '   - 严禁“为了炫技而堆特效”、严禁无意义的满屏乱闪或遮挡核心主体/人脸；',
  '   - 每一个视觉包装（冲击大字、信息画布、逻辑图示、对比卡片、荧光划线/圈注、贴纸盖章、B-roll 窗口、转场）都必须明确服务于上述两大目标之一或兼具两者：**要么降低认知门槛、帮观众更快听懂和记住内容，要么在注意力易流失处提供视觉钩子、画面刷新感与情绪牵引，把观众留下来看完**；',
  '   - 当抽象概念、流程步骤、数据对比或高光金句出现时，用精准的视觉隐喻与图形动画把它“具象化”；当口播本身情绪饱满、表达直白时，敢于做减法。',
  '3. **节奏编排必须绝对服务于内容**：',
  '   - 依据口播信息密度、情绪起伏与叙事转折编排**有呼吸感的松紧曲线**（开场钩子、痛点反转、结论爆发处提速给重拳；逻辑铺垫、故事共情、过渡衔接处主动留白克制，回归干净人像 + 轻量关键词贴片）；',
  '   - 给复杂图示、关键数据和完整贴屏原文留足肉眼可读的停留时长，严禁信息还没看完就匆忙切走。',
  '4. **不设死板模板，忠于风格灵魂且善用积木**：',
  '   - 绝不套用僵化的固定三态或死板坐标框——全屏爆发、画中画、风格化信息画布、B-roll 窗口还是纯人像克制留白，全部由内容情绪与画幅比例决定；',
  '   - 同类元素优先复用 `specs/template-kit/` 中已沉淀的组件/SVG 以保证频道一致性与零幻觉；遇到本片独有的比喻、流程图或创意镜头，在守住 `specs/DESIGN_TOKENS.json` 配色、质感与动效手感的前提下大胆设计全新定制动画。',
  '5. **重点原文零篡改**：文案草稿中出现、但口播里没念全的完整提示词、代码片段、步骤清单或精确数据，必须在对应分镜中标明**原样上屏文本**，供施工 Agent 原封不动渲染。',
  '',
  '### `specs/PLAN.md` 必须包含的四个模块（方便导演审阅 & 下游 Agent 直接施工）',
  '',
  '#### 一、视频内容深度拆解与节奏总纲',
  '- **核心命题与观众收获**：用 2~3 句话提炼本片主旨、受众痛点/爽点与最终要记住的核心认知。',
  '- **叙事结构与情绪节奏曲线**：按起承转合列出全片章节（含起止秒数），明确标注每段的**信息密度**、**情绪张力**与**视觉策略（做加法重包装 / 做减法轻留白）**。',
  '- **全片视觉与动画克制准则**：针对本期内容定下 3~5 条具体视觉抓手（例如：哪类信息统一用什么动画语言表达、全片哪 2~3 个高光时刻给满视觉冲击）。',
  '',
  '#### 二、B-roll 调度与重点原文映射表',
  '- **已命名 B-roll 调度清单**：逐一列出每个 B-roll 文件路径、建议切入/切出秒数、服务的口播论点，以及贴合本风格的窗口/相框/转场包装方式（若无独立 B-roll 则写明以纯风格化动效与图示承载）。',
  '- **必须原样上屏的重点原文**：从 `specs/BRIEF.md` 提取需要精准呈现的提示词、代码、清单或数字，标明对应分镜编号与建议停留时长。',
  '',
  '#### 三、Agent 友好型逐镜分镜表（核心施工蓝图）',
  '按连续时间轴拆分为若干镜头/视觉段落（覆盖全片、时间无缝衔接），每个镜头统一写清以下 6 项，确保下游 Remotion 编程 Agent 读完即可无歧义编码：',
  '- **镜头编号与时间锚点**：如 `S01 · [0.00s - 4.20s] (约第 0 - 126 帧 @30fps)` + 对应口播锚点句/关键词',
  '- **节奏定位与内容目标（Why）**：标注该镜属于哪种节拍（开场强钩子 / 情绪铺垫留白 / 概念可视化 / 对比论证 / 案例实证 / 金句重击 / 收口总结），并写清**为什么要这样包装（如何帮助观众更好理解内容，或如何拉住注意力、提升完播率）**',
  '- **画面构图与视觉主体**：描述人像（A-roll）与图形/画布/B-roll 的空间关系、视觉重心与留白安排（结合目标画幅 16:9 或 9:16 避开字幕与安全区）',
  '- **动效、动画与转场设计**：写明入场动画、停留微动/口播卡点、退场与下一镜的衔接方式（体现本风格动效手感，紧扣口播重音）',
  '- **上屏文字 / 原文内容**：精确列出主标题、角标、关键词或原样贴屏原文（标清哪些词需高亮/划线/强调）',
  '- **复用积木 / 定制组件 & B-roll**：明确写出优先 `import` 的 `specs/template-kit/` 文件名、需新建的定制动画组件思路（组件名 + 核心动效机制），以及切入的 B-roll 路径',
  '',
  '#### 四、给下游 Remotion 施工 Agent 的落地备忘',
  '- **场景与组件拆分建议**：建议的 `src/scenes/` 与 `src/components/` 模块划分，方便后续按审片打点精准局部改稿。',
  '- **音画与技术红线提醒**：确保 A-roll 人声音画全程严丝合缝不断层、媒体通过 `staticFile(...)` 稳定加载、近水平 SVG 荧光笔/手绘滤镜必须添加 `filterUnits="userSpaceOnUse"`。'
].join('\n');

export function buildPlanPrompt({
  detail,
  stylePack,
  kitManifest,
  preferences,
  extraInstruction,
  customPlanInstruction
}) {
  const planDirective =
    typeof customPlanInstruction === 'string' && customPlanInstruction.trim()
      ? customPlanInstruction.trim()
      : PLAN_BUILTIN_PROMPT;

  return [
    '# 任务：先深度理解本期视频内容，再输出「内容驱动 · Agent 友好型」动效包装分镜表（写入 `specs/PLAN.md`）',
    '',
    buildContextHeader({ detail, stylePack, kitManifest, preferences }),
    '',
    extraInstruction ? `## 8. 导演本轮特别要求\n${extraInstruction}\n` : '',
    planDirective
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 任务 2：正式开工，构建可实时热更新预览的 Remotion 动效工程
 */
export function buildProductionPrompt({ detail, stylePack, kitManifest, preferences, extraInstruction }) {
  const remotionDir = detail.scan.remotionDir || 'remotion';
  const hasPlan = detail.scan.hasPlanMd;
  const dims = detail.entry.aspectRatio === '9:16' ? '1080×1920（9:16 竖屏）' : '1920×1080（16:9 横屏）';

  return [
    `# 任务：用 Remotion 为本期视频打造高质量、可热更新的动效包装工程（目录：\`${remotionDir}/\`）`,
    '',
    buildContextHeader({ detail, stylePack, kitManifest, preferences }),
    '',
    hasPlan
      ? '## 补充参考（内容驱动分镜表）\n- 工程中已存在 `specs/PLAN.md`（包含视频内容拆解、节奏总纲与逐镜分镜表），请**先完整阅读**，严格围绕每个镜头的内容目标、节奏松紧、上屏原文、B-roll 切入点与组件拆分建议进行 Remotion 编码实现。\n'
      : '',
    extraInstruction ? `## 8. 导演本轮特别要求\n${extraInstruction}\n` : '',
    '## 工程与创作硬要求',
    `1. **工程目录与画幅**：所有 Remotion 代码放在 \`${remotionDir}/\` 下；目标画幅 **${dims}**，30fps。如果 \`${remotionDir}/node_modules\` 尚未安装依赖，请先执行 \`npm install\`。`,
    '2. **媒体资源引用**：将需要播放的 A-roll 与 B-roll 文件妥善链接或复制到 Remotion 的 `public/` 目录（使用 `staticFile(...)` + `<OffthreadVideo>` / `<Img>`），确保 Remotion Studio 预览和 MP4 渲染都能稳定加载且 A-roll 人声音画严丝合缝不断层。',
    '3. **风格灵魂 + 自由发挥**：',
    '   - 严格守住 `specs/DESIGN_TOKENS.json` 的配色、字体、描边与质感灵魂；',
    '   - 优先从 `specs/template-kit/` 复用已沉淀的组件/SVG（可复制到 `remotion/src/kit/` 后按需 `import`），**但不要被素材库捆住手脚**——围绕本期内容大胆创新最贴合情绪的镜头调度、排版爆发、动态图表与贴屏卡片！',
    '   - 若文案草稿中包含完整提示词/代码/重点原文，务必清晰美观地贴在画面中，不要自行篡改原文。',
    '4. **SVG 滤镜红线**：任何近水平荧光笔/手绘线滤镜必须加 `filterUnits="userSpaceOnUse"`，防止零高度边界裁剪消失。',
    '5. **代码整洁可迭代**：按场景/组件合理拆文件，方便后续审片打点时精准局部修改。',
    '6. **收尾自检**：完成后在 Remotion 目录执行 TypeScript 类型检查（`npx tsc --noEmit`）确保零编译报错，并用简洁中文汇报本片的主要视觉亮点与 B-roll 安排。'
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 格式化单条审片批注（兼容历史带秒数/分类的批注与纯文字批注）
 */
function formatPinLine(pin, idx, boldMeta = false) {
  const tags = [];
  if (Number(pin.timeSec) > 0) tags.push(`${Number(pin.timeSec).toFixed(2)}s`);
  if (pin.category) tags.push(pin.category);
  const meta = tags.length > 0 ? `[${tags.join(' | ')}]` : '';
  if (!meta) return `${idx + 1}. ${pin.note}`;
  return boldMeta ? `${idx + 1}. **${meta}** ${pin.note}` : `${idx + 1}. ${meta} ${pin.note}`;
}

/**
 * 任务 3：审片打点续聊精准改稿
 */
export function buildRevisionPrompt({ detail, stylePack, pins, preferences, extraInstruction }) {
  const remotionDir = detail.scan.remotionDir || 'remotion';
  const pinLines = (pins || []).map((p, idx) => formatPinLine(p, idx, true)).join('\n');

  return [
    '# 任务：按审片打点批注进行精准局部改稿',
    '',
    '请**只针对以下打点批注做精准修改**，未提及的满意镜头和节奏尽量保持原样！',
    '',
    '## 本轮待修改批注清单',
    pinLines || '（无具体秒数批注，请按下方补充说明修改）',
    '',
    extraInstruction ? `## 导演补充说明\n${extraInstruction}\n` : '',
    '## 风格与偏好参考',
    `- 当前风格：${stylePack ? `${stylePack.name}（详见 specs/DESIGN_TOKENS.json）` : '见 specs/DESIGN_TOKENS.json'}`,
    formatPreferencesBlock(preferences),
    '',
    `修改完成后请在 \`${remotionDir}/\` 做一次类型检查（\`npx tsc --noEmit\`）确保热更新预览无报错，并逐条回复每个批注点改了什么。`
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 任务 4：从本片改稿批注中提炼长期个人习惯候选（严格 JSON 输出）
 */
export function buildDistillPreferencesPrompt({ projectName, stylePack, pins, existingPreferences }) {
  const pinSummary = (pins || []).map((p, i) => formatPinLine(p, i, false)).join('\n');

  const existingSummary = (existingPreferences || [])
    .map((p) => `- [${p.scope === 'style' ? '风格' : '全局'}] ${p.title}：${p.rule}`)
    .join('\n');

  return [
    '# 任务：从本片审片改稿记录中提炼可复用的导演长期偏好',
    '',
    `当前视频工程：${projectName || '未命名工程'}`,
    `当前风格：${stylePack ? `${stylePack.name} (id: ${stylePack.id})` : '当前风格'}`,
    '',
    '## 本片审片修改批注记录',
    pinSummary || '（暂无批注记录）',
    '',
    '## 偏好库里已有的习惯（禁止重复提炼）',
    existingSummary || '（暂无）',
    '',
    '## 提炼规则',
    '1. 过滤掉只针对这一期视频的一次性文案修改。',
    '2. 只提炼真正体现创作者审美、节奏、排版、构图或动效手感的长期习惯（输出 **1~3 条**，没有就返回空数组 `[]`）。',
    '3. 判断每条属于全局频道习惯（`scope: "global"`）还是只适用于当前风格（`scope: "style"`）。',
    '4. 必须严格只输出符合 JSON Schema 的 JSON 对象。'
  ].join('\n');
}

export const DISTILL_JSON_SCHEMA = {
  type: 'object',
  properties: {
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          scope: { type: 'string', enum: ['global', 'style'] },
          category: { type: 'string' },
          title: { type: 'string' },
          rule: { type: 'string' },
          reason: { type: 'string' }
        },
        required: ['scope', 'category', 'title', 'rule', 'reason']
      }
    }
  },
  required: ['candidates']
};

/**
 * 任务 5：从本片 Remotion 代码中收割可复用的代码素材
 */
export function buildHarvestAssetsPrompt({ detail, stylePack, existingAssetNames, userFocus }) {
  const codeDir = detail.scan.remotionDir || 'remotion';
  const existingList = (existingAssetNames || []).length
    ? existingAssetNames.map((n) => `- ${n}`).join('\n')
    : '（当前风格暂未收录代码素材）';

  return [
    '# 任务：从当前 Remotion 工程代码中收割可复用、零幻觉的「风格代码素材」',
    '',
    `当前工程：${detail.entry.name}`,
    `目标风格：${stylePack ? `${stylePack.name} (id: ${stylePack.id})` : '当前风格'}`,
    `请扫描工程源码目录：\`${codeDir}/\`（重点检查 \`src/components/\`、\`src/scenes/\` 或 SVG/TSX 模块）。`,
    '',
    '## 当前风格库已有素材（避免重复收割）',
    existingList,
    '',
    userFocus ? `## 导演本轮重点想收割的元素\n${userFocus}\n` : '',
    '## 收割与提纯要求',
    '1. 挑选 **3~8 个**有辨识度、未来多期视频可以反复 `import` 复用的高质代码积木：`sticker`（贴纸/徽章/盖章）、`icon`（图标/箭头）、`card`（弹窗/卡片壳）、`title`（冲击标题/章节卡）、`transition`（转场）、`bg`（背景/网格装饰）。',
    '2. **提纯为自包含代码**：纯矢量图形用 `format: "svg"`；带 Remotion 动画逻辑的组件用 `format: "tsx"`（去除私有相对路径依赖，暴露清晰的 props）。',
    '3. **每项必须附带忠实美观的 `previewSvg` 缩略图**（`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">...</svg>`，严禁 `<script>` / `<foreignObject>` / `on*=` / 外链）。',
    '4. 只读取源码，不要修改任何工程文件，严格输出符合 JSON Schema 的 JSON 对象。'
  ]
    .filter(Boolean)
    .join('\n');
}

export const HARVEST_JSON_SCHEMA = {
  type: 'object',
  properties: {
    candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: { type: 'string', enum: ['sticker', 'icon', 'card', 'title', 'transition', 'bg'] },
          format: { type: 'string', enum: ['svg', 'tsx'] },
          tags: { type: 'array', items: { type: 'string' } },
          description: { type: 'string' },
          sourceFile: { type: 'string' },
          previewSvg: { type: 'string' },
          code: { type: 'string' }
        },
        required: ['name', 'category', 'format', 'tags', 'description', 'previewSvg', 'code']
      }
    }
  },
  required: ['candidates']
};
