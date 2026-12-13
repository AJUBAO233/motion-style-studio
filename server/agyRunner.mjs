/**
 * server/agyRunner.mjs — 本机 agy.exe（Antigravity 订阅）调度器
 * 支持：模型枚举、stream-json 实时事件流、--resume 续聊改稿、--json-schema 偏好提炼、任务中止。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';

function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGTERM');
    }
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {}
  }
}

export function createAgyRunner() {
  // jobId -> { id, projectId, kind, proc, status, conversationId, events[], listeners: Set, finalResult }
  const jobs = new Map();
  let cachedModels = null;
  let cachedModelsAt = 0;

  function listModels(forceRefresh = false) {
    if (!forceRefresh && cachedModels && Date.now() - cachedModelsAt < 5 * 60 * 1000) {
      return Promise.resolve(cachedModels);
    }
    return new Promise((resolve) => {
      execFile('agy', ['models'], { windowsHide: true, timeout: 15000 }, (err, stdout) => {
        if (err || !stdout) {
          resolve(
            cachedModels || [
              { id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' },
              { id: 'gemini-4-carbon-medium', label: 'Gemini 4 Carbon (Medium)' },
              { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5 (Medium)' }
            ]
          );
          return;
        }
        const models = [];
        for (const rawLine of stdout.split(/\r?\n/)) {
          const line = rawLine.trim();
          if (!line || line.startsWith('Fetching')) continue;
          const parts = line.split(/\t+/);
          if (parts.length >= 2) {
            models.push({ id: parts[0].trim(), label: parts[1].trim() });
          }
        }
        if (models.length > 0) {
          cachedModels = models;
          cachedModelsAt = Date.now();
        }
        resolve(cachedModels || []);
      });
    });
  }

  function emit(job, evt) {
    const stamped = { ...evt, ts: Date.now() };
    job.events.push(stamped);
    if (job.events.length > 400) job.events.shift();
    for (const fn of job.listeners) {
      try {
        fn(stamped);
      } catch {}
    }
  }

  function startJob({
    projectId,
    kind, // 'storyboard' | 'build' | 'revise' | 'distill'
    cwd,
    prompt,
    model,
    permissionMode = 'full', // 'full' (--dangerously-skip-permissions) | 'accept-edits' (--mode accept-edits)
    conversationId,
    jsonSchema,
    onComplete
  }) {
    const jobId = 'job-' + crypto.randomBytes(4).toString('hex');
    const tmpDir = path.join(cwd, '.studio-tmp');
    fs.mkdirSync(tmpDir, { recursive: true });
    const promptRel = `.studio-tmp/prompt-${jobId}.md`;
    const promptAbs = path.join(cwd, promptRel);
    fs.writeFileSync(promptAbs, prompt, 'utf8');

    const args = [];
    if (conversationId) {
      args.push('--resume', conversationId);
    }
    if (model) {
      args.push('--model', model);
    }

    if (jsonSchema) {
      const schemaAbs = path.join(tmpDir, `schema-${jobId}.json`);
      fs.writeFileSync(schemaAbs, JSON.stringify(jsonSchema), 'utf8');
      args.push('--json-schema', schemaAbs);
      args.push('--disable-slash-commands');
      if (kind === 'harvest') {
        // harvest 需要读取工程源码目录来提取可复用组件，使用无头只读/全自动执行并读取 prompt 文件
        args.push('--dangerously-skip-permissions');
        args.push(
          '-p',
          `请读取当前工作目录下的 ${promptRel} 文件并严格按其要求扫描本工程的动效源码，最终只输出符合 JSON Schema 的严格 JSON。`
        );
      } else {
        args.push('-p', prompt);
      }
    } else {
      // Windows 无头 print 模式下 --mode auto 需 Win11 24H2 2026-08+ 沙箱并会回退拒批命令；
      // 按用户选定的权限模式使用官方 CLI 参数：full -> --dangerously-skip-permissions，accept-edits -> --mode accept-edits
      if (permissionMode === 'accept-edits') {
        args.push('--mode', 'accept-edits');
      } else {
        args.push('--dangerously-skip-permissions');
      }
      args.push(
        '-p',
        `请先读取当前工作目录下的 ${promptRel} 文件，并严格按照其中全部要求执行任务；完成后用简洁中文总结执行结果。`
      );
    }
    args.push('--output-format', 'stream-json');

    const job = {
      id: jobId,
      projectId,
      kind,
      cwd,
      status: 'running',
      conversationId: conversationId || '',
      events: [],
      listeners: new Set(),
      finalResult: null,
      proc: null,
      startedAt: new Date().toISOString()
    };
    jobs.set(jobId, job);

    const permLabel = jsonSchema ? '只读分析' : (permissionMode === 'accept-edits' ? '仅改文件' : '全自动读写+命令');
    emit(job, {
      type: 'status',
      text: `已启动 agy 任务（${kind}${conversationId ? ' · 续聊模式' : ''}${model ? ' · ' + model : ''} · ${permLabel}）`
    });

    const proc = spawn('agy', args, {
      cwd,
      shell: false,
      windowsHide: true,
      env: { ...process.env }
    });
    job.proc = proc;

    let stdoutBuf = '';
    const processLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let parsed = null;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        emit(job, { type: 'log', text: trimmed });
        return;
      }

      if (parsed.conversation_id && !job.conversationId) {
        job.conversationId = parsed.conversation_id;
      }
      if (parsed.step_update?.conversation_id && !job.conversationId) {
        job.conversationId = parsed.step_update.conversation_id;
      }
      if (parsed.result?.conversation_id) {
        job.conversationId = parsed.result.conversation_id;
      }

      if (parsed.event === 'init') {
        emit(job, {
          type: 'init',
          conversationId: job.conversationId,
          model: parsed.init?.model || model || '',
          text: `会话已建立 (${(job.conversationId || '').slice(0, 8)}...) · 模型 ${parsed.init?.model || model || '默认'}`
        });
        return;
      }

      if (parsed.event === 'step_update' && parsed.step_update) {
        const su = parsed.step_update;
        if (su.text_delta) {
          emit(job, {
            type: 'delta',
            stepIndex: su.step_index,
            stepType: su.step_type,
            state: su.state,
            text: su.text_delta
          });
        } else if (su.step_type && su.step_type !== 'user_input') {
          emit(job, {
            type: 'step',
            stepIndex: su.step_index,
            stepType: su.step_type,
            state: su.state,
            toolName: su.tool_name || su.name || '',
            text: `[步骤 #${su.step_index}] ${su.step_type}${su.tool_name ? ' · ' + su.tool_name : ''} (${su.state || ''})`
          });
        }
        return;
      }

      if (parsed.event === 'result' && parsed.result) {
        job.finalResult = parsed.result;
        emit(job, {
          type: 'result',
          conversationId: job.conversationId,
          status: parsed.result.status,
          response: parsed.result.response || '',
          durationSeconds: parsed.result.duration_seconds || 0,
          usage: parsed.result.usage || null
        });
        return;
      }

      emit(job, { type: 'log', text: trimmed.slice(0, 400) });
    };

    proc.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      const lines = stdoutBuf.split('\n');
      stdoutBuf = lines.pop() || '';
      for (const line of lines) processLine(line);
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8').trim();
      if (text) emit(job, { type: 'stderr', text });
    });

    proc.on('error', (err) => {
      job.status = 'failed';
      emit(job, { type: 'error', text: `启动 agy 失败：${err.message}` });
      emit(job, { type: 'done', status: 'failed', conversationId: job.conversationId });
      if (onComplete) onComplete(job);
    });

    proc.on('close', (code) => {
      if (stdoutBuf.trim()) processLine(stdoutBuf);
      if (job.status === 'running') {
        job.status = code === 0 ? 'done' : 'failed';
      }
      emit(job, {
        type: 'done',
        status: job.status,
        exitCode: code,
        conversationId: job.conversationId,
        response: job.finalResult?.response || ''
      });
      if (onComplete) onComplete(job);
    });

    return job;
  }

  function getJob(jobId) {
    return jobs.get(jobId) || null;
  }

  function subscribe(jobId, listener) {
    const job = jobs.get(jobId);
    if (!job) return null;
    // 回放已有事件
    for (const evt of job.events) {
      listener(evt);
    }
    if (job.status === 'running') {
      job.listeners.add(listener);
    }
    return () => job.listeners.delete(listener);
  }

  function stopJob(jobId) {
    const job = jobs.get(jobId);
    if (!job || job.status !== 'running') return false;
    job.status = 'aborted';
    emit(job, { type: 'status', text: '用户已手动中止当前任务。' });
    killTree(job.proc?.pid);
    return true;
  }

  function stopAll() {
    for (const [id, job] of jobs.entries()) {
      if (job.status === 'running') {
        stopJob(id);
      }
    }
  }

  return {
    listModels,
    startJob,
    getJob,
    subscribe,
    stopJob,
    stopAll
  };
}
