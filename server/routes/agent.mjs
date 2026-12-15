/**
 * server/routes/agent.mjs — agy.exe 订阅直连任务（规划 / 开工 / 续聊改稿 / 提炼偏好 / 收割素材）与统一 SSE 流
 */
import { sendJson, readJsonBody, initSse, extractJsonCandidates } from '../utils/http.mjs';
import { sanitizeSvgServer } from '../services/styleStore.mjs';
import {
  PLAN_BUILTIN_PROMPT,
  buildPlanPrompt,
  buildProductionPrompt,
  buildRevisionPrompt,
  buildDistillPreferencesPrompt,
  DISTILL_JSON_SCHEMA,
  buildHarvestAssetsPrompt,
  HARVEST_JSON_SCHEMA
} from '../services/promptBuilder.mjs';

export function createAgentRouter({ projectStore, styleStore, prefStore, agy, remotion, renderStreams }) {
  return async function handleAgent(req, res, { method, pathname, urlObj }) {
    if (method === 'GET' && pathname === '/api/agy/models') {
      const force = urlObj.searchParams.get('refresh') === '1';
      const models = await agy.listModels(force);
      return sendJson(res, 200, { models });
    }

    if (method === 'GET' && pathname === '/api/agent/prompts/plan') {
      return sendJson(res, 200, {
        title: '「先出方案」内置导演提示词（内容驱动 · Agent 友好型分镜表）',
        prompt: PLAN_BUILTIN_PROMPT
      });
    }

    // 统一 SSE 流（兼容 agy 任务与 Remotion 渲染任务）
    const streamMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/stream$/);
    if (method === 'GET' && streamMatch) {
      const jobId = decodeURIComponent(streamMatch[1]);
      const renderJob = renderStreams.get(jobId);
      if (renderJob) {
        const send = initSse(res);
        for (const evt of renderJob.events) send(evt);
        if (renderJob.done) {
          res.end();
          return true;
        }
        renderJob.listeners.add(send);
        req.on('close', () => renderJob.listeners.delete(send));
        return true;
      }

      const agyJob = agy.getJob(jobId);
      if (!agyJob) {
        return sendJson(res, 404, { error: '任务不存在或已过期' });
      }
      const send = initSse(res);
      const unsub = agy.subscribe(jobId, (evt) => {
        send(evt);
        if (evt.type === 'done') res.end();
      });
      req.on('close', () => {
        if (unsub) unsub();
      });
      return true;
    }

    const stopMatch = pathname.match(/^\/api\/jobs\/([^/]+)\/stop$/);
    if (method === 'POST' && stopMatch) {
      const jobId = decodeURIComponent(stopMatch[1]);
      const stoppedAgy = agy.stopJob(jobId);
      const stoppedRender = remotion.stopRender(jobId);
      return sendJson(res, 200, { stopped: stoppedAgy || stoppedRender });
    }

    const actionMatch = pathname.match(/^\/api\/projects\/([^/]+)\/agent\/(plan|build|revise|distill|harvest)$/);
    if (method !== 'POST' || !actionMatch) return false;

    const projectId = decodeURIComponent(actionMatch[1]);
    const action = actionMatch[2];
    const body = await readJsonBody(req);

    // 每次开工/规划/改稿前自动同步 DESIGN_TOKENS.json 与 specs/template-kit/
    const { detail, kitSync } = projectStore.syncProjectSpecs(projectId);
    const stylePack = detail.stylePack;
    const preferences = prefStore.getActivePreferences(detail.entry.stylePackId);
    const model = body.model || '';
    const permissionMode = body.permissionMode === 'accept-edits' ? 'accept-edits' : 'full';

    if (action === 'plan') {
      const prompt = buildPlanPrompt({
        detail,
        stylePack,
        kitManifest: kitSync.manifest,
        preferences,
        extraInstruction: body.extraInstruction || '',
        customPlanInstruction: typeof body.customPlanInstruction === 'string' ? body.customPlanInstruction : ''
      });
      const job = agy.startJob({
        projectId,
        kind: 'plan',
        cwd: detail.entry.dirPath,
        prompt,
        model,
        permissionMode,
        onComplete: (finished) => {
          if (finished.conversationId) {
            try {
              projectStore.updateProjectEntry(projectId, { conversationId: finished.conversationId });
            } catch {}
          }
        }
      });
      return sendJson(res, 200, { jobId: job.id, kitSyncedCount: kitSync.count });
    }

    if (action === 'build') {
      // 如果尚无 Remotion 目录，自动初始化轻量标准脚手架，减少环境折腾
      if (!detail.scan.remotionDir) {
        const scaffold = remotion.ensureScaffold(detail.entry.dirPath, {
          aspectRatio: detail.entry.aspectRatio,
          durationSec: detail.scan.durationSec
        });
        if (scaffold.relDir) detail.scan.remotionDir = scaffold.relDir;
      }

      const prompt = buildProductionPrompt({
        detail,
        stylePack,
        kitManifest: kitSync.manifest,
        preferences,
        extraInstruction: body.extraInstruction || ''
      });
      const job = agy.startJob({
        projectId,
        kind: 'build',
        cwd: detail.entry.dirPath,
        prompt,
        model,
        permissionMode,
        conversationId: body.resume && detail.entry.conversationId ? detail.entry.conversationId : '',
        onComplete: (finished) => {
          if (finished.conversationId) {
            try {
              projectStore.updateProjectEntry(projectId, { conversationId: finished.conversationId });
            } catch {}
          }
        }
      });
      return sendJson(res, 200, { jobId: job.id, kitSyncedCount: kitSync.count });
    }

    if (action === 'revise') {
      const openPins = detail.reviewPins.filter((p) => p.status !== 'resolved');
      const prompt = buildRevisionPrompt({
        detail,
        stylePack,
        pins: openPins,
        preferences,
        extraInstruction: body.extraInstruction || ''
      });
      const job = agy.startJob({
        projectId,
        kind: 'revise',
        cwd: detail.entry.dirPath,
        prompt,
        model,
        permissionMode,
        conversationId: detail.entry.conversationId || '',
        onComplete: (finished) => {
          if (finished.conversationId) {
            try {
              projectStore.updateProjectEntry(projectId, { conversationId: finished.conversationId });
            } catch {}
          }
        }
      });
      return sendJson(res, 200, { jobId: job.id, pinCount: openPins.length });
    }

    if (action === 'distill') {
      const pins = detail.reviewPins || [];
      if (pins.length === 0) {
        return sendJson(res, 400, { error: '当前工程还没有审片批注记录，无法提炼个人习惯' });
      }
      const prompt = buildDistillPreferencesPrompt({
        projectName: detail.entry.name,
        stylePack,
        pins,
        existingPreferences: prefStore.listPreferences()
      });
      const candidates = await new Promise((resolve) => {
        agy.startJob({
          projectId,
          kind: 'distill',
          cwd: detail.entry.dirPath,
          prompt,
          model,
          jsonSchema: DISTILL_JSON_SCHEMA,
          onComplete: (finished) => {
            const parsed = extractJsonCandidates(finished.finalResult?.response || '');
            resolve(parsed.candidates || []);
          }
        });
      });
      return sendJson(res, 200, { candidates });
    }

    if (action === 'harvest') {
      if (!detail.scan.remotionDir) {
        return sendJson(res, 400, { error: '当前工程尚未生成 Remotion 源码，请先施工完成后再收割素材' });
      }
      const existingKit = styleStore.listKit(detail.entry.stylePackId);
      const prompt = buildHarvestAssetsPrompt({
        detail,
        stylePack,
        existingAssetNames: existingKit.assets.map((a) => a.name),
        userFocus: body.userFocus || ''
      });
      const rawCandidates = await new Promise((resolve) => {
        agy.startJob({
          projectId,
          kind: 'harvest',
          cwd: detail.entry.dirPath,
          prompt,
          model,
          jsonSchema: HARVEST_JSON_SCHEMA,
          onComplete: (finished) => {
            const parsed = extractJsonCandidates(finished.finalResult?.response || '');
            resolve(parsed.candidates || []);
          }
        });
      });
      // 服务端统一清洗缩略图与纯 SVG 源码
      const candidates = rawCandidates
        .map((c) => {
          const format = c.format === 'tsx' ? 'tsx' : 'svg';
          const previewSvg = sanitizeSvgServer(c.previewSvg || (format === 'svg' ? c.code : ''));
          const code = format === 'svg' ? sanitizeSvgServer(c.code || previewSvg) : String(c.code || '').trim();
          if (!code) return null;
          return {
            name: String(c.name || '未命名素材').slice(0, 48),
            category: c.category || 'sticker',
            format,
            tags: Array.isArray(c.tags) ? c.tags.slice(0, 8) : [],
            description: String(c.description || '').slice(0, 240),
            sourceFile: String(c.sourceFile || ''),
            previewSvg: previewSvg || (format === 'svg' ? code : ''),
            code
          };
        })
        .filter(Boolean);
      return sendJson(res, 200, { candidates });
    }

    return false;
  };
}
