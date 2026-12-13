/**
 * server/services/remotionManager.mjs — 单引擎 Remotion Studio 热更新预览、MP4 渲染与标准脚手架初始化
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { ensureDir, readJsonSafe } from '../utils/fs.mjs';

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
      srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(port)));
    };
    tryPort(startPort);
  });
}

function copyDirRecursive(srcDir, destDir) {
  ensureDir(destDir);
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, ent.name);
    const dest = path.join(destDir, ent.name);
    if (ent.isDirectory()) {
      copyDirRecursive(src, dest);
    } else if (!fs.existsSync(dest)) {
      fs.copyFileSync(src, dest);
    }
  }
}

export function createRemotionManager(rootDir) {
  const starterDir = path.join(rootDir, 'server', 'templates', 'remotion-starter');
  const previews = new Map();
  const renders = new Map();

  function ensureScaffold(projectDir, { aspectRatio = '16:9', durationSec = 30 } = {}) {
    const targetDir = path.join(projectDir, 'remotion');
    if (fs.existsSync(path.join(targetDir, 'package.json'))) {
      return { created: false, relDir: 'remotion' };
    }
    if (!fs.existsSync(starterDir)) {
      return { created: false, relDir: '' };
    }
    copyDirRecursive(starterDir, targetDir);

    // 根据画幅与时长写入初始 Root.tsx 参数
    const rootTsx = path.join(targetDir, 'src', 'Root.tsx');
    if (fs.existsSync(rootTsx)) {
      const isVertical = aspectRatio === '9:16';
      const width = isVertical ? 1080 : 1920;
      const height = isVertical ? 1920 : 1080;
      const frames = Math.max(90, Math.ceil(Math.max(5, Number(durationSec || 30)) * 30));
      let code = fs.readFileSync(rootTsx, 'utf8');
      code = code
        .replace(/__WIDTH__/g, String(width))
        .replace(/__HEIGHT__/g, String(height))
        .replace(/__DURATION_FRAMES__/g, String(frames));
      fs.writeFileSync(rootTsx, code, 'utf8');
    }
    return { created: true, relDir: 'remotion' };
  }

  function getStatus(projectId) {
    const item = previews.get(projectId);
    if (!item) return { running: false };
    return {
      running: item.status === 'running' || item.status === 'starting',
      status: item.status,
      port: item.port,
      url: item.url,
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

  async function startPreview({ projectId, projectDir, remotionDir }) {
    const existing = previews.get(projectId);
    if (existing && (existing.status === 'running' || existing.status === 'starting')) {
      return getStatus(projectId);
    }
    if (existing) stopPreview(projectId);

    if (!remotionDir) {
      throw new Error('当前工程尚未生成 Remotion 目录，请先点击「一键开工包装」生成工程代码。');
    }

    const workDir = path.join(projectDir, remotionDir);
    const port = await findFreePort(4310);
    const isWin = process.platform === 'win32';
    const npxCmd = isWin ? 'npx.cmd' : 'npx';
    const args = ['remotion', 'studio', '--port', String(port)];

    const state = {
      proc: null,
      port,
      url: `http://localhost:${port}`,
      dir: remotionDir,
      status: 'starting',
      logs: [`[启动] 在 ${remotionDir}/ 执行: npx ${args.join(' ')}`],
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
      for (const rawLine of chunk.toString('utf8').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        state.logs.push(line);
        if (state.logs.length > 120) state.logs.shift();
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
      if (state.status !== 'stopped') state.status = 'exited';
    });

    const deadline = Date.now() + 10000;
    while (Date.now() < deadline && state.status === 'starting') {
      await new Promise((r) => setTimeout(r, 350));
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

  function startRender({ jobId, projectId, projectDir, remotionDir, onEvent, onDone }) {
    if (!remotionDir) {
      throw new Error('当前工程未找到 Remotion 目录，请先正式开工生成代码。');
    }

    const workDir = path.join(projectDir, remotionDir);
    const outDir = path.join(projectDir, 'out');
    ensureDir(outDir);
    const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
    const outFile = path.join(outDir, `成片_${stamp}.mp4`);

    const isWin = process.platform === 'win32';
    const pkg = readJsonSafe(path.join(workDir, 'package.json'), {});
    let cmd;
    let args;
    if (pkg.scripts && pkg.scripts.render) {
      cmd = isWin ? 'npm.cmd' : 'npm';
      args = ['run', 'render'];
    } else {
      cmd = isWin ? 'npx.cmd' : 'npx';
      args = ['remotion', 'render', outFile, '--codec=h264', '--crf=17'];
    }

    onEvent({ type: 'status', text: `开始渲染 MP4：在 ${remotionDir}/ 执行 ${cmd} ${args.join(' ')}` });

    const proc = spawn(cmd, args, {
      cwd: workDir,
      shell: isWin,
      windowsHide: true,
      env: { ...process.env }
    });
    renders.set(jobId, { proc, projectId, status: 'running' });

    const handleChunk = (chunk) => {
      for (const rawLine of chunk.toString('utf8').split(/\r?\n/)) {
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

  function stopAll() {
    for (const id of Array.from(previews.keys())) stopPreview(id);
    for (const [id, r] of renders.entries()) {
      killProcessTree(r.proc?.pid);
      renders.delete(id);
    }
  }

  return { ensureScaffold, getStatus, startPreview, stopPreview, startRender, stopRender, stopAll };
}
