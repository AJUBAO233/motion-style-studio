/**
 * 前端 DOMParser 白名单 SVG 清洗（不可破坏红线之一，与服务端双层防护）
 * 严格拦截 <script> / <foreignObject> / <iframe> / on*= 事件 / 外部 URL / javascript:
 */
const ALLOWED_TAGS = new Set([
  'svg', 'g', 'defs', 'clippath', 'mask', 'pattern', 'lineargradient', 'radialgradient', 'stop',
  'filter', 'feturbulence', 'fedisplacementmap', 'fegaussianblur', 'feoffset', 'femerge', 'femergenode',
  'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path', 'text', 'tspan'
]);

const URL_ATTRS = new Set(['href', 'xlink:href', 'src']);

export function sanitizeSvgClient(rawSvg: string): string {
  if (!rawSvg || typeof rawSvg !== 'string') return '';
  const match = rawSvg.trim().match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return '';

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(match[0], 'image/svg+xml');
    if (doc.querySelector('parsererror')) return '';
    const svgEl = doc.documentElement;
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') return '';

    const cleanNode = (node: Element) => {
      const children = Array.from(node.children);
      for (const child of children) {
        const tag = child.tagName.toLowerCase();
        if (!ALLOWED_TAGS.has(tag)) {
          child.remove();
          continue;
        }
        for (const attr of Array.from(child.attributes)) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim();
          if (name.startsWith('on')) {
            child.removeAttribute(attr.name);
            continue;
          }
          if (URL_ATTRS.has(name) && !val.startsWith('#')) {
            child.removeAttribute(attr.name);
            continue;
          }
          if (/url\(\s*['"]?\s*(?:https?:|\/\/|javascript:|data:)/i.test(val)) {
            child.removeAttribute(attr.name);
            continue;
          }
        }
        cleanNode(child);
      }
    };

    for (const attr of Array.from(svgEl.attributes)) {
      if (attr.name.toLowerCase().startsWith('on')) svgEl.removeAttribute(attr.name);
    }
    cleanNode(svgEl);

    if (!svgEl.getAttribute('xmlns')) {
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    }
    return new XMLSerializer().serializeToString(svgEl);
  } catch {
    return '';
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export function formatSec(sec: number): string {
  const s = Math.max(0, Number(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}
