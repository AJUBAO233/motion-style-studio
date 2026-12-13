/**
 * server/previewManager.mjs — Remotion Studio / HyperFrames 预览服务与最终 MP4 渲染子进程管理
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';

function killProcessTree(pid) {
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

function findFreePort(startPort = 4310) {
  return new Promise((resolve, reject) => {
    const tryPort = (port) => {
      if (port > startPort + 100) return reject(new Error('找不到可用预览端口'));
      const srv = net.createServer();
      srv.unref();
      srv.on('error', () => tryPort(port + 1));
      srv.listen(port, '127.0.0.1', () => {
        srv.close(() => resolve(port));
      });
    };
    tryPort(startPort);
  });
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export function createPreviewManager() {
  // projectId -> { proc, port, url, engine, dir, status, logs[], startedAt }
  const previews = new Map();
  // jobId -> { proc, projectId, engine, status }
  const renders = new Map();

  function getStatus(projectId) {
    const item = previews.get(projectId);
    if (!item) return { running: false };
    return {
      running: item.status === 'running' || item.status === 'starting',
      status: item.status,
      port: item.port,
      url: item.url,
      engine: item.engine,
      dir: item.dir,
      startedAt: item.startedAt,
      logs: item.logs.slice(-40)
    };
  }

  function stopPreview(projectId) {
    const item = previews.get(projectId);
    if (!item) return false;
    item.status = 'stopped';
    killProcessTree(item.proc?.pid);
    previews.delete(projectId);
    return true;
  }

  function stopAll() {
    for (const id of Array.from(previews.keys())) {
      stopPreview(id);
    }
    for (const [id, r] of renders.entries()) {
      killProcessTree(r.proc?.pid);
      renders.delete(id);
    }
  }

  async function startPreview({ projectId, projectDir, engine, remotionDir, hyperframesDir }) {
    // 若已有同引擎运行中的预览，直接返回
    const existing = previews.get(projectId);
    if (existing && (existing.status === 'running' || existing.status === 'starting') && existing.engine === engine) {
      return getStatus(projectId);
    }
    if (existing) {
      stopPreview(projectId);
    }

    const isHf = engine === 'hyperframes';
    const subDirName = isHf ? hyperframesDir : remotionDir;
    if (!subDirName) {
      throw new Error(
        isHf
          ? '当前工程尚未生成 HyperFrames 目录（含 hyperframes.json），请先点击「正式开工」生成工程代码。'
          : '当前工程尚未生成 Remotion 目录（含 package.json），请先点击「正式开工」生成工程代码。'
      );
    }

    const workDir = path.join(projectDir, subDirName);
    const port = await findFreePort(isHf ? 4360 : 4310);
    const isWin = process.platform === 'win32';
    const npxCmd = isWin ? 'npx.cmd' : 'npx';

    let args;
    if (isHf) {
      args = ['hyperframes', 'preview', '--port', String(port)];
    } else {
      args = ['remotion', 'studio', '--port', String(port)];
    }

    const state = {
      proc: null,
      port,
      url: `http://localhost:${port}`,
      engine,
      dir: subDirName,
      status: 'starting',
      logs: [`[启动] 在 ${subDirName}/ 执行: npx ${args.join(' ')}`],
      startedAt: new Date().toISOString()
    };

    const proc = spawn(npxCmd, args, {
      cwd: workDir,
      shell: isWin,
      windowsHide: true,
      env: { ...process.env, BROWSER: 'none', CI: 'false' }
    });
    state.proc = proc;
    previews.set(projectId, state);

    const pushLog = (chunk) => {
      const text = chunk.toString('utf8');
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        state.logs.push(line);
        if (state.logs.length > 120) state.logs.shift();
        // 检测就绪 URL
        const urlMatch = line.match(/https?:\/\/(?:localhost|127\.0\.0\.1):\d+/i);
        if (urlMatch) {
          state.url = urlMatch[0];
          state.status = 'running';
        } else if (/Server ready|Studio is running|listening on|Local:/i.test(line)) {
          state.status = 'running';
        }
      }
    };

    proc.stdout.on('data', pushLog);
    proc.stderr.on('data', pushLog);
    proc.on('exit', (code) => {
      state.logs.push(`[退出] 预览进程已退出 (code=${code})`);
      if (state.status !== 'stopped') {
        state.status = 'exited';
      }
    });

    // 最多等待 10 秒看是否监听成功
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline && state.status === 'starting') {
      await new Promise((r) => setTimeout(r, 350));
      // 探测端口是否已通
      const open = await new Promise((resolve) => {
        const sock = net.createConnection({ port, host: '127.0.0.1' }, () => {
          sock.destroy();
          resolve(true);
        });
        sock.on('error', () => resolve(false));
      });
      if (open) {
        state.status = 'running';
        break;
      }
    }

    return getStatus(projectId);
  }

  /**
   * 渲染最终 MP4（支持 SSE 进度回调）
   */
  function startRender({ jobId, projectId, projectDir, engine, remotionDir, hyperframesDir, onEvent, onDone }) {
    const isHf = engine === 'hyperframes';
    const subDirName = isHf ? hyperframesDir : remotionDir;
    if (!subDirName) {
      throw new Error(`当前工程未找到 ${isHf ? 'HyperFrames' : 'Remotion'} 目录，请先正式开工生成代码。`);
    }

    const workDir = path.join(projectDir, subDirName);
    const outDir = path.join(projectDir, 'out');
    fs.mkdirSync(outDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const outFile = path.join(outDir, `成片_${isHf ? 'HyperFrames' : 'Remotion'}_${stamp}.mp4`);

    const isWin = process.platform === 'win32';
    let cmd;
    let args;

    if (isHf) {
      cmd = isWin ? 'npx.cmd' : 'npx';
      args = ['hyperframes', 'render', '-o', outFile];
    } else {
      const pkg = readJsonSafe(path.join(workDir, 'package.json'), {});
      if (pkg.scripts && pkg.scripts.render) {
        cmd = isWin ? 'npm.cmd' : 'npm';
        args = ['run', 'render'];
      } else {
        cmd = isWin ? 'npx.cmd' : 'npx';
        args = ['remotion', 'render', outFile, '--codec=h264', '--crf=17'];
      }
    }

    onEvent({ type: 'status', text: `开始渲染：在 ${subDirName}/ 执行 ${cmd} ${args.join(' ')}` });

    const proc = spawn(cmd, args, {
      cwd: workDir,
      shell: isWin,
      windowsHide: true,
      env: { ...process.env }
    });

    renders.set(jobId, { proc, projectId, engine, status: 'running' });

    const handleChunk = (chunk) => {
      const text = chunk.toString('utf8');
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const pctMatch = line.match(/(\d{1,3})%/);
        onEvent({
          type: 'log',
          text: line,
          percent: pctMatch ? Math.min(100, Number(pctMatch[1])) : undefined
        });
      }
    };

    proc.stdout.on('data', handleChunk);
    proc.stderr.on('data', handleChunk);
    proc.on('close', (code) => {
      renders.delete(jobId);
      onDone({ ok: code === 0, exitCode: code, outDir });
    });
    proc.on('error', (err) => {
      renders.delete(jobId);
      onDone({ ok: false, error: err.message });
    });

    return jobId;
  }

  function stopRender(jobId) {
    const r = renders.get(jobId);
    if (!r) return false;
    killProcessTree(r.proc?.pid);
    renders.delete(jobId);
    return true;
  }

  return {
    getStatus,
    startPreview,
    stopPreview,
    startRender,
    stopRender,
    stopAll
  };
}
