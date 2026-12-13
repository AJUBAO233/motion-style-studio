import type { KitAsset, StylePack } from '@shared/types';

/**
 * 复制给任意 AI Agent 的提示词：将参考截图 / 视频截帧 / 网页链接提炼为可直接导入工作台的 StylePack + 初始代码素材 JSON
 */
export const STYLE_IMPORT_PROMPT = `你是顶级动态视觉导演与前端设计系统专家。请深度解析我附上的【参考视觉截图 / 视频截帧 / 参考网址】，提炼出它的视觉灵魂与可复用组件，并**严格只输出一个可直接导入「阿聚动效导演工作台 v2」的 JSON 对象**（不要在 JSON 之外写多余解释）。

## 提炼原则
1. **忠实还原参考气质**：从参考图/网页中真实取色，精准还原背景底色、卡片底色、墨线、主/次强调色、高亮色、圆角、描边、阴影与底纹质感；确保文字与背景具备清晰可读的高对比度，杜绝违和的廉价霓虹渐变。
2. **只定风格灵魂，不限制视频构图**：\`dna.avoid\` 与 \`motion.feelNote\` 用来守住审美底线和动效手感，不要写死画面坐标或三态套路。
3. **顺带产出 2~4 件配套初始代码素材（\`kitAssets\`）**：挑选该参考风格最具辨识度的视觉积木（例如特色窗口/卡片壳、角标贴纸、指示箭头、冲击标题条或背景装饰），生成自包含的 \`svg\` 或 Remotion \`tsx\` 代码，让工作台导入后即可开箱复用。
4. **安全与 SVG 红线**：
   - 所有 SVG（含 \`svgSlots\` 与 \`previewSvg\`）严禁出现 \`<script>\`、\`<foreignObject>\`、\`<iframe>\`、\`on*=\` 事件或任何外部 http/https 图片/字体链接；
   - 若使用近水平 SVG 滤镜（如荧光笔/手绘线），必须声明 \`filterUnits="userSpaceOnUse"\`。

## 必须严格遵循的输出 JSON 结构
\`\`\`json
{
  "name": "风格名称（简洁有辨识度，例如：复古终端杂志风）",
  "tagline": "一句话概括：底色质感 × 主次撞色 × 核心标志特征",
  "moodTags": ["标签1", "标签2", "标签3", "标签4"],
  "colors": {
    "canvasBg": "#F4F1EA",
    "canvasPanel": "#E7E2D6",
    "canvasText": "#181818",
    "canvasMuted": "#59554E",
    "cardBg": "#FFFFFF",
    "cardBgAlt": "#EFECE4",
    "cardText": "#181818",
    "cardMuted": "#5E5A52",
    "ink": "#181818",
    "accentPrimary": "#0047FF",
    "accentSecondary": "#E5482E",
    "accentText": "#FFFFFF",
    "highlightBg": "rgba(229, 72, 46, 0.22)",
    "shadowColor": "#181818",
    "subtitleFill": "#FFFFFF",
    "subtitleStroke": "#181818"
  },
  "typography": {
    "display": "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    "body": "'Source Han Sans SC', 'Noto Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif",
    "mono": "'JetBrains Mono', 'Consolas', monospace",
    "note": "'Georgia', 'KaiTi', serif"
  },
  "surface": {
    "strokeWidth": 2.5,
    "radius": 4,
    "wobble": 0,
    "grain": 0.02,
    "shadowStyle": "hard",
    "shadowOffset": 8,
    "patternStyle": "swiss-dots"
  },
  "chrome": {
    "hudVariant": "telemetry",
    "pipVariant": "clean-square",
    "highlightStyle": "marker"
  },
  "motion": {
    "speed": 1.1,
    "springBounce": 1.2,
    "boilingFps": 0,
    "focusDimOpacity": 0.34,
    "cameraZoom": 1.08,
    "feelNote": "描述该风格专属的动画节奏、弹性和转场手感"
  },
  "svgSlots": {
    "canvasOverlaySvg": "<g fill=\\"none\\"><!-- 适配 960x540 的极简背景装饰线框/准星/刻度片段 --></g>",
    "badgeMarkSvg": "<g><!-- 适配 80x30 的风格小徽标片段 --></g>",
    "stampSvg": "<g><!-- 适配 120x48 的风格印章/胶囊标签片段 --></g>"
  },
  "dna": {
    "avoid": [
      "列出 2~3 条本风格绝对不能破坏的视觉避坑红线"
    ],
    "sfxStyle": "描述适配该视觉气质的音效手感（如机械按键/胶片咔嗒/荧光笔划线）"
  },
  "kitAssets": [
    {
      "name": "配套素材名称（如：复古硬阴影角标贴纸）",
      "category": "sticker",
      "format": "svg",
      "tags": ["标签1", "标签2"],
      "description": "说明何时在视频中复用该积木",
      "previewSvg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 240 160\\">...</svg>",
      "code": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 240 160\\">...</svg>"
    }
  ]
}
\`\`\`

字段说明：
- \`surface.shadowStyle\` 可选：\`"hard"\` | \`"soft"\` | \`"riso"\` | \`"none"\`
- \`surface.patternStyle\` 可选：\`"living-dots"\` | \`"swiss-dots"\` | \`"riso-dots"\` | \`"grid"\` | \`"none"\`
- \`kitAssets[].category\` 可选：\`"sticker"\` | \`"icon"\` | \`"card"\` | \`"title"\` | \`"transition"\` | \`"bg"\`
- \`kitAssets[].format\` 可选：\`"svg"\`（纯矢量图形）或 \`"tsx"\`（Remotion 动画组件，自包含无私有路径依赖，且必须另附忠实呈现外观的 \`previewSvg\`）

现在请结合我接下来发给你的参考截图或网址，直接输出完整 JSON。`;

export interface ParsedStyleImport {
  style: Partial<StylePack>;
  kitAssets: Partial<KitAsset>[];
}

/**
 * 容错提取 AI 回复中的 JSON（自动剥离前后说明文字与 Markdown 代码围栏），兼容纯 StylePack 或 { style, kitAssets }
 */
export function parseStyleImportJson(rawText: string): ParsedStyleImport {
  let cleaned = String(rawText || '').trim();
  if (!cleaned) throw new Error('请先粘贴 Agent 生成的 JSON');

  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) cleaned = fenced[1].trim();

  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first !== -1 && last > first) {
    cleaned = cleaned.slice(first, last + 1);
  }

  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON 根节点必须是一个对象');
  }

  const rawStyle = (parsed.style || parsed.stylePack || parsed) as Partial<StylePack> & {
    kitAssets?: Partial<KitAsset>[];
  };
  const kitAssets = Array.isArray(parsed.kitAssets)
    ? parsed.kitAssets
    : Array.isArray(rawStyle.kitAssets)
      ? rawStyle.kitAssets
      : [];

  const styleCopy = { ...rawStyle };
  delete styleCopy.kitAssets;

  if (!styleCopy.name && !styleCopy.colors) {
    throw new Error('缺少必要的风格字段（至少应包含 name 或 colors）');
  }

  return { style: styleCopy, kitAssets };
}
