/**
 * server/docReader.mjs — 零第三方依赖读取工程内文档（.md / .txt / .csv / .json / .docx / .xlsx）与基础 PDF 提示
 * 使用 Node 内置 zlib 解析 .docx（word/document.xml）与 .xlsx（xl/worksheets/*.xml + sharedStrings.xml），保留段落与表格结构。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const TEXT_EXTS = new Set(['.md', '.txt', '.csv', '.json']);

/**
 * 读取 ZIP Buffer 中全部条目 -> Map<entryName, () => Buffer | null>（支持 Stored=0 与 Deflate=8）
 */
function indexZipEntries(buf) {
  const entries = new Map();
  const minPos = Math.max(0, buf.length - 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return entries;

  const cdCount = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  let pos = cdOffset;

  for (let idx = 0; idx < cdCount; idx++) {
    if (pos + 46 > buf.length || buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const entryName = buf.toString('utf8', pos + 46, pos + 46 + nameLen).replace(/\\/g, '/');

    entries.set(entryName, () => {
      if (buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) return null;
      const lhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const slice = buf.subarray(dataStart, dataStart + compSize);
      if (method === 0) return slice;
      if (method === 8) return zlib.inflateRawSync(slice);
      return null;
    });

    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function extractZipEntry(buf, targetName) {
  const entries = indexZipEntries(buf);
  const getter = entries.get(targetName);
  return getter ? getter() : null;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

/**
 * 解析 word/document.xml -> 保留段落换行与表格管道分隔符，非常适合 Word 分镜表！
 */
function parseDocxXml(xml) {
  let s = String(xml || '');
  // 表格行优先结构化：同一行内单元格用 " | " 拼接，单元内多段落用空格连接
  s = s.replace(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g, (_, trInner) => {
    const cells = [];
    trInner.replace(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g, (__, tcInner) => {
      const cellText = decodeXmlEntities(
        tcInner
          .replace(/<w:br\b[^>]*\/>/g, ' ')
          .replace(/<\/w:p>/g, ' ')
          .replace(/<[^>]+>/g, '')
      )
        .replace(/\s+/g, ' ')
        .trim();
      cells.push(cellText);
      return '';
    });
    return cells.some(Boolean) ? `\n${cells.join(' | ')}\n` : '\n';
  });
  // 普通段落与换行
  s = s.replace(/<\/w:p>/g, '\n');
  s = s.replace(/<w:br\b[^>]*\/>/g, '\n');
  s = s.replace(/<w:tab\b[^>]*\/>/g, '\t');
  s = s.replace(/<[^>]+>/g, '');
  s = decodeXmlEntities(s);
  return s
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .filter((line, i, arr) => line.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .trim();
}

export function extractDocxText(absPath) {
  const buf = fs.readFileSync(absPath);
  const xmlBuf = extractZipEntry(buf, 'word/document.xml');
  if (!xmlBuf) {
    throw new Error('未能从该 .docx 文件中读取正文（word/document.xml）');
  }
  return parseDocxXml(xmlBuf.toString('utf8'));
}

function colLettersToIndex(letters) {
  let idx = 0;
  const up = String(letters || '').toUpperCase();
  for (let i = 0; i < up.length; i++) {
    idx = idx * 26 + (up.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function parseSharedStrings(xml) {
  const list = [];
  if (!xml) return list;
  String(xml).replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g, (_, siInner) => {
    const parts = [];
    siInner.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (__, tText) => {
      parts.push(decodeXmlEntities(tText));
      return '';
    });
    list.push(parts.join('').replace(/\r\n/g, '\n').trim());
    return '';
  });
  return list;
}

function parseXlsxSheet(xml, sharedStrings) {
  const lines = [];
  String(xml || '').replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, (_, rowInner) => {
    const cells = [];
    let autoCol = 0;
    rowInner.replace(/<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g, (__, attrs, cInner) => {
      const refMatch = attrs.match(/\br="([A-Za-z]+)\d+"/);
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : autoCol;
      autoCol = colIdx + 1;

      const cellType = typeMatch ? typeMatch[1] : '';
      let val = '';
      if (cellType === 'inlineStr') {
        const parts = [];
        String(cInner || '').replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g, (___, tText) => {
          parts.push(decodeXmlEntities(tText));
          return '';
        });
        val = parts.join('');
      } else {
        const vMatch = String(cInner || '').match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const si = Number(rawV);
          val = Number.isInteger(si) && sharedStrings[si] !== undefined ? sharedStrings[si] : '';
        } else if (cellType === 'b') {
          val = rawV === '1' ? 'TRUE' : 'FALSE';
        } else {
          val = rawV;
        }
      }

      const cleanVal = String(val || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
      while (cells.length < colIdx) cells.push('');
      cells[colIdx] = cleanVal;
      return '';
    });

    while (cells.length > 0 && !cells[cells.length - 1]) cells.pop();
    if (cells.some(Boolean)) {
      lines.push(cells.join(' | '));
    }
    return '';
  });
  return lines.join('\n');
}

export function extractXlsxText(absPath) {
  const buf = fs.readFileSync(absPath);
  const entries = indexZipEntries(buf);

  const ssGetter = entries.get('xl/sharedStrings.xml');
  const sharedStrings = ssGetter ? parseSharedStrings(ssGetter()?.toString('utf8')) : [];

  // 解析工作表名称与对应路径
  const relMap = new Map();
  const relsGetter = entries.get('xl/_rels/workbook.xml.rels');
  if (relsGetter) {
    const relsXml = relsGetter()?.toString('utf8') || '';
    relsXml.replace(/<Relationship\b([^>]+)\/?>/g, (_, attrs) => {
      const idM = attrs.match(/\bId="([^"]+)"/);
      const tgtM = attrs.match(/\bTarget="([^"]+)"/);
      if (idM && tgtM) {
        const cleanTarget = tgtM[1].replace(/^\/+/, '');
        const fullTarget = cleanTarget.startsWith('xl/') ? cleanTarget : 'xl/' + cleanTarget.replace(/^\.\.\//, '');
        relMap.set(idM[1], fullTarget);
      }
      return '';
    });
  }

  const sheets = [];
  const wbGetter = entries.get('xl/workbook.xml');
  if (wbGetter) {
    const wbXml = wbGetter()?.toString('utf8') || '';
    wbXml.replace(/<sheet\b([^>]+)\/?>/g, (_, attrs) => {
      const nameM = attrs.match(/\bname="([^"]+)"/);
      const ridM = attrs.match(/\br:id="([^"]+)"/);
      const target = ridM ? relMap.get(ridM[1]) : '';
      if (target && entries.has(target)) {
        sheets.push({ name: decodeXmlEntities(nameM ? nameM[1] : path.basename(target)), entry: target });
      }
      return '';
    });
  }

  // 兜底：直接扫描 xl/worksheets/sheet*.xml
  if (sheets.length === 0) {
    const fallbackKeys = Array.from(entries.keys())
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    fallbackKeys.forEach((k, idx) => sheets.push({ name: `Sheet${idx + 1}`, entry: k }));
  }

  if (sheets.length === 0) {
    throw new Error('未能从该 .xlsx 文件中读取工作表内容');
  }

  const out = [];
  for (const sh of sheets) {
    const getter = entries.get(sh.entry);
    const xml = getter ? getter()?.toString('utf8') : '';
    const tableText = parseXlsxSheet(xml, sharedStrings);
    if (tableText) {
      out.push(sheets.length > 1 ? `=== 工作表：${sh.name} ===\n${tableText}` : tableText);
    }
  }
  return out.join('\n\n').trim();
}

/**
 * 统一读取文档内容，供前端预览弹窗与 AI Prompt 注入共用
 */
export function readDocumentPreview(absPath, maxChars = 16000) {
  const ext = path.extname(absPath).toLowerCase();
  if (TEXT_EXTS.has(ext)) {
    const raw = fs.readFileSync(absPath, 'utf8').replace(/^\uFEFF/, '');
    const truncated = raw.length > maxChars;
    return {
      kind: 'text',
      ext,
      content: truncated ? raw.slice(0, maxChars) : raw,
      truncated,
      totalChars: raw.length
    };
  }
  if (ext === '.docx') {
    const text = extractDocxText(absPath);
    const truncated = text.length > maxChars;
    return {
      kind: 'docx',
      ext,
      content: truncated ? text.slice(0, maxChars) : text,
      truncated,
      totalChars: text.length
    };
  }
  if (ext === '.xlsx') {
    const text = extractXlsxText(absPath);
    const truncated = text.length > maxChars;
    return {
      kind: 'xlsx',
      ext,
      content: truncated ? text.slice(0, maxChars) : text,
      truncated,
      totalChars: text.length
    };
  }
  if (ext === '.pdf') {
    return {
      kind: 'pdf',
      ext,
      content: '',
      truncated: false,
      totalChars: 0
    };
  }
  throw new Error(`暂不支持预览此文档格式：${ext}`);
}
