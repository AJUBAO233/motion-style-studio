/**
 * server/utils/srtParser.mjs — 标准 SRT 字幕解析
 */
export function parseSrt(srtText) {
  if (!srtText || typeof srtText !== 'string') return [];
  const normalized = srtText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const result = [];

  const toSec = (h, m, s, ms) =>
    Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;

    const match = lines[timeLineIdx].match(
      /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/
    );
    if (!match) continue;

    const startSec = Number(toSec(match[1], match[2], match[3], match[4].padEnd(3, '0')).toFixed(3));
    const endSec = Number(toSec(match[5], match[6], match[7], match[8].padEnd(3, '0')).toFixed(3));
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();
    if (!text) continue;

    result.push({
      id: result.length + 1,
      startSec,
      endSec,
      text
    });
  }
  return result;
}
