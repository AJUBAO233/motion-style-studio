/**
 * server/routes/preferences.mjs — 导演偏好库 CRUD 路由
 */
import { sendJson, readJsonBody } from '../utils/http.mjs';

export function createPreferencesRouter({ prefStore }) {
  return async function handlePreferences(req, res, { method, pathname }) {
    if (pathname === '/api/preferences') {
      if (method === 'GET') {
        return sendJson(res, 200, { items: prefStore.listPreferences() });
      }
      if (method === 'POST') {
        const body = await readJsonBody(req);
        const items = prefStore.addPreferences(body.items || body.item || body);
        return sendJson(res, 200, { items });
      }
    }

    const match = pathname.match(/^\/api\/preferences\/([^/]+)$/);
    if (match) {
      const id = decodeURIComponent(match[1]);
      if (method === 'PATCH') {
        const body = await readJsonBody(req);
        const items = prefStore.updatePreference(id, body);
        return sendJson(res, 200, { items });
      }
      if (method === 'DELETE') {
        const items = prefStore.deletePreference(id);
        return sendJson(res, 200, { items });
      }
    }

    return false;
  };
}
