/**
 * server/routes/projects.mjs — 工程管理、投料上传/删除、206 媒体流、BRIEF.md 与批注路由
 */
import path from 'node:path';
import { spawn } from 'node:child_process';
import { sendJson, readJsonBody, streamRequestToFile, serveFileWithRange } from '../utils/http.mjs';
import { safePathWithin } from '../utils/fs.mjs';

export function createProjectsRouter({ projectStore, remotion }) {
  return async function handleProjects(req, res, { method, pathname, urlObj }) {
    if (method === 'GET' && pathname === '/api/projects') {
      return sendJson(res, 200, { projects: projectStore.listProjects() });
    }

    if (method === 'POST' && pathname === '/api/projects') {
      const body = await readJsonBody(req);
      const detail = projectStore.createProject({
        name: body.name,
        parentDir: body.parentDir,
        stylePackId: body.stylePackId,
        aspectRatio: body.aspectRatio
      });
      return sendJson(res, 201, { detail, projects: projectStore.listProjects() });
    }

    if (method === 'POST' && pathname === '/api/projects/mount') {
      const body = await readJsonBody(req);
      const detail = projectStore.mountProject({
        dirPath: body.dirPath,
        name: body.name,
        stylePackId: body.stylePackId,
        aspectRatio: body.aspectRatio
      });
      return sendJson(res, 200, { detail, projects: projectStore.listProjects() });
    }

    const match = pathname.match(/^\/api\/projects\/([^/]+)(?:\/(.*))?$/);
    if (!match) return false;
    const projectId = decodeURIComponent(match[1]);
    const sub = match[2] || '';

    if (method === 'GET' && !sub) {
      return sendJson(res, 200, { detail: projectStore.getProjectDetail(projectId) });
    }

    if (method === 'PATCH' && !sub) {
      const body = await readJsonBody(req);
      const entry = projectStore.updateProjectEntry(projectId, body);
      return sendJson(res, 200, { entry, detail: projectStore.getProjectDetail(projectId), projects: projectStore.listProjects() });
    }

    if (method === 'DELETE' && !sub) {
      remotion.stopPreview(projectId);
      const projects = projectStore.removeProjectFromIndex(projectId);
      return sendJson(res, 200, { projects });
    }

    if (method === 'PUT' && sub === 'brief') {
      const body = await readJsonBody(req);
      const saved = projectStore.saveBrief(projectId, body.brief || '');
      return sendJson(res, 200, saved);
    }

    if (method === 'PUT' && sub === 'pins') {
      const body = await readJsonBody(req);
      const reviewPins = projectStore.saveReviewPins(projectId, body.reviewPins || []);
      return sendJson(res, 200, { reviewPins });
    }

    if (method === 'POST' && sub === 'upload') {
      const kind = urlObj.searchParams.get('kind') || 'broll';
      const fileName = urlObj.searchParams.get('name') || 'file.bin';
      const destFile = projectStore.getUploadTarget(projectId, kind, fileName);
      await streamRequestToFile(req, destFile);
      return sendJson(res, 200, { detail: projectStore.getProjectDetail(projectId) });
    }

    if (method === 'GET' && sub === 'file') {
      const rel = urlObj.searchParams.get('path') || '';
      const entry = projectStore.getEntry(projectId);
      const abs = safePathWithin(entry.dirPath, rel);
      serveFileWithRange(req, res, abs);
      return true;
    }

    if (method === 'DELETE' && sub === 'file') {
      const rel = urlObj.searchParams.get('path') || '';
      const detail = projectStore.deleteProjectFile(projectId, rel);
      return sendJson(res, 200, { detail });
    }

    if (method === 'POST' && sub === 'open-folder') {
      const body = await readJsonBody(req);
      const entry = projectStore.getEntry(projectId);
      const target = body.subPath ? safePathWithin(entry.dirPath, body.subPath) : path.resolve(entry.dirPath);
      if (process.platform === 'win32') {
        spawn('explorer.exe', [target], { detached: true, stdio: 'ignore' }).unref();
      }
      return sendJson(res, 200, { ok: true, path: target });
    }

    return false;
  };
}
