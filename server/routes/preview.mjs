/**
 * server/routes/preview.mjs — 单引擎 Remotion Studio 热更新预览与 MP4 渲染路由
 */
import crypto from 'node:crypto';
import { sendJson, readJsonBody } from '../utils/http.mjs';

export function createPreviewRouter({ projectStore, remotion, renderStreams }) {
  return async function handlePreview(req, res, { method, pathname }) {
    const match = pathname.match(/^\/api\/projects\/([^/]+)\/(preview|preview\/start|preview\/stop|render)$/);
    if (!match) return false;

    const projectId = decodeURIComponent(match[1]);
    const action = match[2];

    if (method === 'GET' && action === 'preview') {
      return sendJson(res, 200, { preview: remotion.getStatus(projectId) });
    }

    if (method === 'POST' && action === 'preview/start') {
      const detail = projectStore.getProjectDetail(projectId);
      const preview = await remotion.startPreview({
        projectId,
        projectDir: detail.entry.dirPath,
        remotionDir: detail.scan.remotionDir
      });
      return sendJson(res, 200, { preview });
    }

    if (method === 'POST' && action === 'preview/stop') {
      remotion.stopPreview(projectId);
      return sendJson(res, 200, { preview: remotion.getStatus(projectId) });
    }

    if (method === 'POST' && action === 'render') {
      const body = await readJsonBody(req);
      const detail = projectStore.getProjectDetail(projectId);
      const jobId = 'render-' + crypto.randomBytes(4).toString('hex');
      const stream = { events: [], listeners: new Set(), done: false };
      renderStreams.set(jobId, stream);

      const push = (evt) => {
        const stamped = { ...evt, ts: Date.now() };
        stream.events.push(stamped);
        if (stream.events.length > 400) stream.events.shift();
        for (const fn of stream.listeners) fn(stamped);
      };

      try {
        remotion.startRender({
          jobId,
          projectId,
          projectDir: detail.entry.dirPath,
          remotionDir: detail.scan.remotionDir,
          outputDir: body.outputDir,
          fileName: body.fileName,
          onEvent: push,
          onDone: (info) => {
            stream.done = true;
            push({
              type: 'done',
              status: info.ok ? 'done' : 'failed',
              exitCode: info.exitCode,
              outFile: info.outFile,
              outDir: info.outDir,
              text: info.ok
                ? `成片 MP4 渲染完成：${info.outFile}`
                : `渲染失败：${info.error || `exit ${info.exitCode}`}`
            });
            stream.listeners.clear();
          }
        });
      } catch (err) {
        renderStreams.delete(jobId);
        throw err;
      }

      return sendJson(res, 200, { jobId });
    }

    return false;
  };
}
