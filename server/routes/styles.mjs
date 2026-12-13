/**
 * server/routes/styles.mjs — 风格模板（内置 04/06/07 + 自定义）与代码素材库路由
 */
import { sendJson, readJsonBody } from '../utils/http.mjs';

export function createStylesRouter({ styleStore }) {
  return async function handleStyles(req, res, { method, pathname }) {
    if (method === 'GET' && pathname === '/api/styles') {
      return sendJson(res, 200, { styles: styleStore.listStyles() });
    }

    if (method === 'POST' && pathname === '/api/styles') {
      const body = await readJsonBody(req);
      const rawStyle = body.style || body.stylePack || body;
      const style = styleStore.saveCustomStyle(rawStyle);
      const rawKitAssets = Array.isArray(body.kitAssets)
        ? body.kitAssets
        : Array.isArray(rawStyle?.kitAssets)
          ? rawStyle.kitAssets
          : [];
      let addedKitCount = 0;
      if (rawKitAssets.length > 0) {
        const resKit = styleStore.addKitAssets(style.id, style.name, rawKitAssets);
        addedKitCount = resKit.added.length;
      }
      return sendJson(res, 200, { style, styles: styleStore.listStyles(), addedKitCount });
    }

    const styleMatch = pathname.match(/^\/api\/styles\/([^/]+)$/);
    if (styleMatch && method === 'DELETE') {
      const styleId = decodeURIComponent(styleMatch[1]);
      const styles = styleStore.deleteCustomStyle(styleId);
      return sendJson(res, 200, { styles });
    }

    const kitBaseMatch = pathname.match(/^\/api\/styles\/([^/]+)\/kit$/);
    if (kitBaseMatch) {
      const styleId = decodeURIComponent(kitBaseMatch[1]);
      if (method === 'GET') {
        return sendJson(res, 200, { kit: styleStore.listKit(styleId) });
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const items = body.assets || body.asset || body;
        const styleName = body.stylePackName || styleStore.getStyle(styleId)?.name || '';
        const result = styleStore.addKitAssets(styleId, styleName, items);
        return sendJson(res, 200, result);
      }
    }

    const kitItemMatch = pathname.match(/^\/api\/styles\/([^/]+)\/kit\/([^/]+)$/);
    if (kitItemMatch) {
      const styleId = decodeURIComponent(kitItemMatch[1]);
      const assetId = decodeURIComponent(kitItemMatch[2]);
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const kit = styleStore.updateKitAsset(styleId, assetId, body);
        return sendJson(res, 200, { kit });
      }
      if (method === 'DELETE') {
        const kit = styleStore.deleteKitAsset(styleId, assetId);
        return sendJson(res, 200, { kit });
      }
    }

    return false;
  };
}
