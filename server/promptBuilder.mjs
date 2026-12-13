/**
 * server/promptBuilder.mjs — 组装给 agy CLI 的四大结构化任务提示词
 * 1) 出带时间轴分镜表（含 B-roll 双向占位槽）
 * 2) 正式开工生成/更新 Remotion 或 HyperFrames 工程（数据驱动热更新）
 * 3) 帧级批注续聊局部改稿
 * 4) 从改稿批注中提炼个人习惯候选
 */
import path from 'node:path';
import { readDocumentPreview } from './docReader.mjs';

function formatScriptDocsBlock(detail) {
  const sb = detail?.storyboard || {};
  const dirPath = detail?.entry?.dirPath || '';
  const allDocs = detail?.scan?.scriptFiles || [];
  const disabled = new Set(Array.isArray(sb.disabledScriptFiles) ? sb.disabledScriptFiles : []);
  const enabledDocs = allDocs.filter((d) => !disabled.has(d.relPath));

  const sections = [];
  let charBudget = 14000;

  if (enabledDocs.length > 0 && dirPath) {
    for (const doc of enabledDocs) {
      const absPath = path.resolve(dirPath, doc.relPath);
      if (doc.kind === 'pdf') {
        sections.push(
          `### 📕 参考 PDF 文档：\`${doc.relPath}\`\n` +
          `> **重要**：请先使用文件读取工具直接阅读当前工程目录下的 \`${doc.relPath}\`，完整吸收其中的口播说明、结构大纲与分镜意图后再规划。`
        );
        continue;
      }
      try {
        const perFileCap = Math.min(6000, Math.max(1200, charBudget));
        const preview = readDocumentPreview(absPath, perFileCap);
        const text = (preview.content || '').trim();
        charBudget -= text.length;
        const icon = doc.kind === 'docx' ? '📘 Word 文档' : doc.kind === 'xlsx' ? '📊 Excel 分镜表' : '📝 脚本文档';
        sections.push(
          `### ${icon}：\`${doc.relPath}\`${preview.truncated ? '（已节选前段，完整内容可直接读取该文件）' : ''}\n` +
          (text || '（文档正文为空）')
        );
      } catch (err) {
        sections.push(`### 📄 文档：\`${doc.relPath}\`\n> 读取正文失败（${err.message}），如需参考请直接检查该文件。`);
      }
    }
  }

  if (sb.scriptNotes && sb.scriptNotes.trim()) {
    sections.push(`### ✍ 导演快捷补充说明\n${sb.scriptNotes.trim().slice(0, 4000)}`);
  }

  if (sections.length === 0) {
    return '（用户未导入额外策划/分镜文档，请完全基于口播字幕内容编排高吸引力视觉分镜）';
  }
  return sections.join('\n\n');
}

function formatPreferencesBlock(prefs) {
  if (!prefs || prefs.length === 0) {
    return '- （当前暂无强制偏好约束——请围绕内容情绪和 StylePack 视觉气质大胆自由发挥！）';
  }
  return prefs
    .map((p) => {
      const scopeTag = p.scope === 'style' ? `[模板专属:${p.stylePackName || p.stylePackId}]` : '[全局习惯]';
      return `- ${scopeTag}[${p.category || '通用'}] **${p.title}**：${p.rule}`;
    })
    .join('\n');
}

function formatTemplateKitBlock(kitManifest) {
  if (!kitManifest || !Array.isArray(kitManifest.assets) || kitManifest.assets.length === 0) {
    return '（当前风格模板暂未沉淀可复用代码素材——请按 StylePack 视觉调性自由创作贴纸、图标、排版和转场组件；完成后用户可把喜欢的组件收割进模板库。）';
  }
  const lines = [
    '> **复用原则**：同类元素**优先直接 `import` / 复用**以下已同步至 `specs/template-kit/` 的确定性代码素材（避免重复造轮子与风格幻觉）；**但当本镜头有新情绪、新比喻或有必要突破时，也完全允许按当前 StylePack 风格自由重画或创作新元素**。',
    ''
  ];
  kitManifest.assets.forEach((a, idx) => {
    const tags = (a.tags || []).length ? ` · 标签: ${a.tags.join('/')}` : '';
    lines.push(
      `${idx + 1}. **${a.name}** [${a.category} | ${a.format.toUpperCase()}] → \`${a.file}\`${tags}${a.description ? ` — ${a.description}` : ''}`
    );
  });
  return lines.join('\n');
}

function formatStyleSummary(stylePack) {
  if (!stylePack || typeof stylePack !== 'object') {
    return '（未指定自定义 StylePack，沿用工程目录 specs/DESIGN_TOKENS.json 中的现有视觉规范）';
  }
  const c = stylePack.colors || {};
  const s = stylePack.surface || {};
  const ch = stylePack.chrome || {};
  const m = stylePack.motion || {};
  return [
    `- **风格名称**：${stylePack.name || stylePack.id || '未命名方案'}`,
    `- **氛围概述**：${stylePack.tagline || '-'}`,
    `- **核心色板**：画布底色 \`${c.canvasBg || ''}\` / 卡片底 \`${c.cardBg || ''}\` / 墨线 \`${c.ink || ''}\` / 主强调 \`${c.accentPrimary || ''}\` / 副强调 \`${c.accentSecondary || ''}\` / 荧光笔 \`${c.highlightBg || ''}\``,
    `- **表面质感**：描边 ${s.strokeWidth ?? 2.4}px · 圆角 ${s.radius ?? 6}px · 阴影 \`${s.shadowStyle || 'hatch'}\` · 纹理 \`${s.patternStyle || 'stars-grid'}\``,
    `- **UI 外壳**：HUD \`${ch.hudVariant || 'ova-pill'}\` · PiP \`${ch.pipVariant || 'porthole'}\` · 荧光笔 \`${ch.highlightStyle || 'marker'}\``,
    `- **动效手感**：速度 ${m.speed ?? 1.0}x · 弹性 ${m.springBounce ?? 1.35} · 焦点衰减 ${m.focusDimOpacity ?? 0.35} · ${m.feelNote || ''}`,
    `- **完整 Tokens 文件**：已同步保存至工程内 \`specs/DESIGN_TOKENS.json\`，请直接读取使用。`
  ].join('\n');
}

function formatBrollTable(brollTrack) {
  if (!Array.isArray(brollTrack) || brollTrack.length === 0) {
    return '（当前时间轴上暂无用户预先摆放的 B-roll）';
  }
  return brollTrack
    .map((b, i) => {
      const status = b.isPlaceholder ? `占位槽（待填：${b.placeholderDesc || b.label}）` : `真实素材 \`${b.assetPath}\``;
      const lock = b.lockedByUser ? '【用户已锁定位置，禁止移动起止时间】' : '';
      return `${i + 1}. \`${b.startSec}s -> ${b.endSec}s\` | ${status} | 展示形态: \`${b.displayMode || 'card'}\` | 入点裁剪: \`${b.sourceStartSec || 0}s\` ${lock}`;
    })
    .join('\n');
}

/**
 * 任务 1：AI 生成 / 补全带时间轴的分镜表（直接更新 specs/storyboard.json）
 */
export function buildStoryboardPrompt({ detail, stylePack, preferences, templateKit, userInstruction }) {
  const sb = detail.storyboard || {};
  const assetsList = (detail.scan?.assets || [])
    .map((a) => `- \`${a.relPath}\` (${a.kind})`)
    .join('\n');

  const subsText = (sb.subtitles || [])
    .map((s) => `#${s.id} [${s.startSec}s - ${s.endSec}s] ${s.text}`)
    .join('\n');

  return [
    '# 任务：自由创意导演分镜设计（更新 `specs/storyboard.json`）',
    '',
    '你现在是「阿聚动效导演工作台」的王牌口播视觉导演（对标顶流 B 站 / YouTube 创意剪辑师）。请通读当前工程的口播字幕、策划文档、已有素材、视觉风格灵魂与创作者个人习惯，**直接编辑写入当前目录下的 `specs/storyboard.json`**（合法 JSON，UTF-8 无注释）。',
    '',
    '> **创作总原则（放飞创意，拒绝呆板套路）**：',
    '> - 不设固定“三态框框”或角落坐标限制！请顺着口播的情绪起伏，大胆设计**开场高能视觉钩子、满屏动态大字、趣味表情/贴纸弹出、夸张缩放推拉、创意转场、情绪对比画布、分屏实操**等丰富玩法。',
    '> - 只需守住四件事：① 视觉气质统一于选定的 StylePack；② 切点紧贴口播起音节奏；③ 严格尊重用户已锁定的 B-roll 时间段；④ 遵守创作者亲手启用的个人习惯。',
    '',
    '## 一、当前视频基础信息',
    `- **A-roll 口播主视频**：\`${sb.aRollPath || '（尚未上传）'}\``,
    `- **视频总时长**：\`${sb.durationSec || 15}s\` · **帧率**：\`${sb.fps || 30} fps\``,
    '',
    '## 二、工程内已有实拍/录屏素材清单',
    assetsList || '（暂无额外素材文件）',
    '',
    '## 三、口播字幕精确时间轴（SRT）',
    subsText || '（暂无 SRT 字幕，请根据下方口播脚本按自然语速估算切分 subtitles 与 scenes 时间段）',
    '',
    '## 四、用户脚本 / 策划文档与补充说明（极其重要的内容上下文）',
    formatScriptDocsBlock(detail),
    '',
    '## 五、时间轴上已有的 B-roll 轨道（必须严格尊重已锁定项）',
    formatBrollTable(sb.brollTrack),
    '',
    '## 六、选定的视觉风格灵魂（StylePack）',
    formatStyleSummary(stylePack),
    '',
    '## 七、当前模板已沉淀的代码素材库（可优先选用，也可按需新创）',
    formatTemplateKitBlock(templateKit),
    '',
    '## 八、创作者亲手沉淀的个人偏好',
    formatPreferencesBlock(preferences),
    '',
    userInstruction ? `## 九、用户本轮补充指令\n${userInstruction}\n` : '',
    '## 执行要求',
    '1. **直接写入 `specs/storyboard.json`**，完整保留现有的 `aRollPath`、`srtPath`、`subtitles`、`reviewPins`、`scriptNotes`、`disabledScriptFiles`、`fps`、`durationSec` 字段。',
    '2. **生成富有表现力的 `scenes` 数组**：每个 scene 包含 `scene_id`、`stage_mode`（自由标记画面类型，如 `HOOK_IMPACT` / `TALKING_HEAD` / `KINETIC_TYPE` / `CANVAS_VISUAL` / `DEMO_SPLIT` 等，不局限于固定三态）、`chapter` (`{ current, total, title }`)、`start_sec`、`end_sec`、`summary`（具体的视觉创意与情绪表达）、`events`（精确到 `at_sec` 的入场、贴纸/表情、大字冲击、镜头推拉或转场事件，若计划复用 `specs/template-kit/` 里的某件素材可直接注明）。',
    '3. **智能补全 `brollTrack` 数组**：',
    '   - 凡是已有的 `lockedByUser: true` 项，必须原封不动保留其 `id/startSec/endSec/assetPath/sourceStartSec/displayMode`；',
    '   - 若已有素材清单里有适合展示的截图/录屏，直接绑定其 `assetPath` 并设 `isPlaceholder: false`；',
    '   - 若口播讲到某处非常需要实操录屏/案例截图但素材清单里还没有，可创建 **B-roll 占位槽**：`{ "id": "br-slot-1", "label": "建议素材名", "assetPath": "", "assetKind": "video", "startSec": ..., "endSec": ..., "sourceStartSec": 0, "displayMode": "browser-frame", "isPlaceholder": true, "placeholderDesc": "具体说明这里建议录什么/截什么图", "lockedByUser": false }`。',
    '4. 写完 `specs/storyboard.json` 后校验 JSON 语法无误，并简短汇报你的视觉创意亮点、镜头规划以及计划复用/新画的亮点元素。'
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 任务 2：正式开工生成 / 更新 Remotion 或 HyperFrames 成片工程
 */
export function buildProductionPrompt({ detail, stylePack, preferences, templateKit, engine, extraNote }) {
  const sb = detail.storyboard || {};
  const isHf = engine === 'hyperframes';
  const existingEngineDir = isHf ? detail.scan?.hyperframesDir : detail.scan?.remotionDir;
  const targetDirHint = existingEngineDir
    ? `检测到当前工程已有 ${isHf ? 'HyperFrames' : 'Remotion'} 目录：\`${existingEngineDir}/\`，请优先在其基础上增量升级与优化（避免重复安装依赖）。`
    : `当前工程尚未创建 ${isHf ? 'HyperFrames' : 'Remotion'} 目录，请在当前工程下创建 \`${isHf ? 'hyperframes' : 'remotion'}/\` 工程目录并完成初始化。`;

  return [
    `# 任务：正式开工制作高表现力口播动效包装（渲染引擎：${isHf ? 'HyperFrames' : 'Remotion'}）`,
    '',
    '你是「阿聚动效导演工作台」的主程兼创意视觉导演。请通读当前工程目录下的：',
    '- `specs/storyboard.json`（时间轴分镜 `scenes` + 精确 `brollTrack` + `subtitles` + `aRollPath`）',
    '- `specs/DESIGN_TOKENS.json`（StylePack 视觉配色、字体、质感与动效基因）',
    '- `specs/template-kit/manifest.json`（若存在：当前模板已沉淀的可复用代码素材）',
    '',
    '## 一、工程目标与目录说明',
    `- ${targetDirHint}`,
    `- **A-roll 主口播视频**：\`${sb.aRollPath || '请检查 specs/storyboard.json'}\``,
    `- **画布规格**：\`1920x1080\` @ \`${sb.fps || 30}fps\`，总时长 \`${sb.durationSec || 15}s\``,
    '',
    '## 二、创作自由度与工程底线',
    '1. **放开手脚做高观赏性动效（告别呆板 PPT）**：不限制固定三态或角落安全区！你可以自由使用满屏动态大字、节奏切镜、手绘表情/贴纸、夸张缩放冲击、创意遮罩转场、局部聚焦、数据可视化与分屏玩法，让成片每一段都有“想继续看下去”的节奏感与记忆点。',
    '2. **优先数据联动（支持快速微调）**：尽量让时间轴、字幕、配色和 B-roll 读取 `specs/storyboard.json` 与 `specs/DESIGN_TOKENS.json`，但**绝不要为了“过度模板化”而牺牲定制镜头的视觉表现力**——精彩镜头完全可以写专属创意组件！',
    '3. **严格对齐真实 B-roll 轨道**：以下时间轴上已绑定的真实素材必须精准落在对应秒数、裁剪入点与展示形态上：',
    formatBrollTable((sb.brollTrack || []).filter((b) => !b.isPlaceholder && b.assetPath)),
    '4. **人声音频连贯不断层**：确保主口播音轨全程顺滑播放不跳音；视觉画面上可自由调度（全屏口播、全屏动效画布、分屏、画中画、缩放特写等皆可灵活切换）。',
    isHf
      ? '5. **HyperFrames 规范**：遵循已安装的 HyperFrames 技能规范，确保 `hyperframes.json` 与 `index.html` 可通过预览与渲染验证。'
      : '5. **Remotion 规范**：确保 `package.json` 包含 `"dev": "remotion studio"` 与 `"render"` 脚本，所有本地视频/图片正确拷贝或链接到 `public/` 目录并用 `staticFile()` 引用，防止媒体 404；把可复用的 SVG 表情/图标/贴纸/动效小组件尽量写得模块化清晰（方便完工后一键收割进模板库）；完成后做 TypeScript / 打包自检确保零报错。',
    '',
    '## 三、选定的视觉风格灵魂（StylePack）',
    formatStyleSummary(stylePack),
    '',
    '## 四、当前模板已沉淀的代码素材库（`specs/template-kit/`）',
    formatTemplateKitBlock(templateKit),
    '',
    '## 五、用户策划文档与导演补充说明',
    formatScriptDocsBlock(detail),
    '',
    '## 六、创作者亲手沉淀的个人偏好（必须遵守）',
    formatPreferencesBlock(preferences),
    '',
    extraNote ? `## 七、本轮开工额外说明\n${extraNote}\n` : '',
    '## 验收收尾',
    '- 确保代码可直接被预览服务器加载，无白屏、无语法/打包报错、无媒体 404。',
    '- 完成后用简洁的中文列出：视觉亮点设计、复用了哪些模板素材/新创了哪些亮点小组件、B-roll 对齐情况以及自检结果。'
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 任务 3：基于帧级批注（Review Pins）的续聊局部改稿
 */
export function buildRevisionPrompt({ detail, pins, stylePack, preferences, engine, extraNote }) {
  const pinLines = (pins || [])
    .map((p, i) => {
      const shotTag = p.shotId ? ` | 镜头 ${p.shotId}` : '';
      const catTag = p.category ? ` | ${p.category}` : '';
      return `${i + 1}. **[${Number(p.timeSec || 0).toFixed(2)}s${shotTag}${catTag}]** ${p.note}`;
    })
    .join('\n');

  return [
    '# 任务：审片打点批注 · 精准局部改稿',
    '',
    `当前渲染引擎：\`${engine === 'hyperframes' ? 'HyperFrames' : 'Remotion'}\`。`,
    '请**只针对以下审片批注点位进行精准修改**，未提及的镜头和已满意的节奏尽量保持不动！',
    '',
    '## 本轮待修改批注清单',
    pinLines || '（无具体批注点，请按下方额外说明修改）',
    '',
    extraNote ? `## 额外补充说明\n${extraNote}\n` : '',
    '## 同步提醒',
    '- 如本次修改涉及分镜时间、文案或 B-roll 参数，请同步更新 `specs/storyboard.json` 与代码，保持两者一致。',
    '- 如本次修改涉及视觉配色/描边，请同步参考当前 `specs/DESIGN_TOKENS.json`。',
    '',
    '## 导演个人偏好提醒',
    formatPreferencesBlock(preferences),
    '',
    '改完请做一次快速语法/编译检查，并逐条回复每个批注点具体改了什么。'
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * 任务 4：从本片改稿批注中提炼长期个人习惯候选（严格 JSON 输出）
 */
export function buildDistillPreferencesPrompt({ projectName, stylePack, pins, existingPreferences }) {
  const pinSummary = (pins || [])
    .map((p, i) => `${i + 1}. [${Number(p.timeSec || 0).toFixed(2)}s | ${p.category || '综合'}] ${p.note}`)
    .join('\n');

  const existingSummary = (existingPreferences || [])
    .map((p) => `- [${p.scope === 'style' ? '模板' : '全局'}] ${p.title}：${p.rule}`)
    .join('\n');

  return [
    '# 任务：从本片改稿记录中提炼可复用的导演个人习惯',
    '',
    `当前视频工程：${projectName || '未命名工程'}`,
    `当前模板：${stylePack ? `${stylePack.name} (id: ${stylePack.id})` : '默认模板'}`,
    '',
    '## 本片审片修改批注记录',
    pinSummary || '（暂无批注记录）',
    '',
    '## 导演偏好库里已有的习惯（禁止重复提炼）',
    existingSummary || '（暂无）',
    '',
    '## 提炼规则',
    '1. 过滤掉“只针对这一期视频的临时一次性改动”（例如“把这句话里的2026改成2027”）。',
    '2. 只提炼真正反映创作者审美、构图安全区、字体字号、B-roll 节奏、配色克制或动效手感的长期习惯，输出 **1 到 3 条**高质量候选（如果确实没有值得沉淀的长期习惯，返回空数组 `[]`）。',
    '3. 判断每条属于全局频道习惯（`scope: "global"`）还是只适用于当前视觉模板（`scope: "style"`）。',
    '4. 必须严格输出单个 JSON 对象（不要多余文字），格式为：`{ "candidates": [{ "scope": "global" | "style", "category": "构图安全区|节奏编排|字幕排版|B-roll呈现|视觉避坑|动效手感", "title": "15字以内短标题", "rule": "清晰可执行的规则描述", "reason": "从哪条修改批注中提炼出来的" }] }`。'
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
 * 任务 5：一键从当前工程的生成代码中收割可复用的代码素材（SVG 表情/图标/贴纸/卡片/转场）
 */
export function buildHarvestAssetsPrompt({ detail, stylePack, existingAssetNames, userFocus }) {
  const scan = detail?.scan || {};
  const codeDir = scan.remotionDir || scan.hyperframesDir || 'remotion';
  const existingList = (existingAssetNames || []).length
    ? existingAssetNames.map((n) => `- ${n}`).join('\n')
    : '（当前模板库尚无已收录素材）';

  return [
    '# 任务：从当前视频工程代码中收割可复用、零幻觉的「模板代码素材」',
    '',
    `当前工程：${detail?.entry?.name || '未命名工程'}`,
    `目标风格模板：${stylePack ? `${stylePack.name} (id: ${stylePack.id})` : '当前模板'}`,
    `请优先扫描当前工程下的源码目录：\`${codeDir}/\`（尤其是 \`components/\`、\`scenes/\`、\`primitives\` 或 SVG/HTML 模块）。`,
    '',
    '## 当前模板库已有的素材名称（避免重复收割）',
    existingList,
    '',
    userFocus ? `## 用户特别想收割的方向\n${userFocus}\n` : '',
    '## 收割与提纯要求（极其重要）',
    '1. 挑选 **3 到 8 个**真正有辨识度、下一期视频可以反复复用的视觉代码积木，例如：',
    '   - `sticker`：表情贴纸、情绪徽章、盖章、警示标、惊叹号/点赞/思考贴纸',
    '   - `icon`：手绘箭头、指示图标、小徽标、装饰星标/分隔符',
    '   - `card`：特征信息卡片、弹窗窗口壳、终端/浏览器框',
    '   - `title`：开场冲击标题条、章节标题卡、金句高亮块',
    '   - `transition`：转场遮罩、扫光/翻页/网格切场组件',
    '   - `bg`：背景纹理、氛围装饰图层',
    '2. **尽量提纯为自包含代码**：',
    '   - 若元素本质是矢量图形（贴纸/表情/图标/箭头/徽章/背景装饰），请设 `format: "svg"`，`code` 为完整可独立渲染的 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="...">...</svg>`；',
    '   - 若元素包含 Remotion / HyperFrames 专属动画逻辑（卡片/标题/转场），请设 `format: "tsx"` 或 `"html"`，`code` 为干净、无外部工程私有相对路径依赖的自包含组件代码（可传 props 自定义文案/尺寸）。',
    '3. **必须为每一项提供清晰的 `previewSvg` 缩略图**：',
    '   - 合法自包含 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160">...</svg>`，忠实呈现该素材在这个模板配色下的视觉外观（含真实颜色、描边、图形细节，不要只画空白方框）；',
    '   - 严禁包含 `<script>`、`<foreignObject>`、`on*=` 事件或外部 http/https 链接。',
    '4. 不要修改工程里的任何文件，只读取源码并严格输出符合 JSON Schema 的 JSON 对象。'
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
          format: { type: 'string', enum: ['svg', 'tsx', 'html'] },
          engine: { type: 'string', enum: ['universal', 'remotion', 'hyperframes'] },
          tags: { type: 'array', items: { type: 'string' } },
          description: { type: 'string' },
          sourceFile: { type: 'string' },
          previewSvg: { type: 'string' },
          code: { type: 'string' }
        },
        required: ['name', 'category', 'format', 'engine', 'tags', 'description', 'previewSvg', 'code']
      }
    }
  },
  required: ['candidates']
};
