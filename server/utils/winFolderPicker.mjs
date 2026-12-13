/**
 * server/utils/winFolderPicker.mjs — Windows 原生文件夹选择弹窗
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export function pickLocalFolderWindows({ initialPath, title } = {}) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      return reject(new Error('当前仅支持 Windows 原生文件夹选择弹窗，请直接粘贴路径'));
    }
    const psScript = [
      '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
      'Add-Type -AssemblyName System.Windows.Forms',
      '$owner = New-Object System.Windows.Forms.Form',
      '$owner.TopMost = $true',
      '$owner.WindowState = [System.Windows.Forms.FormWindowState]::Minimized',
      '$owner.ShowInTaskbar = $false',
      '$dlg = New-Object System.Windows.Forms.FolderBrowserDialog',
      '$dlg.ShowNewFolderButton = $true',
      'if ($env:MSS_PICK_TITLE) { $dlg.Description = $env:MSS_PICK_TITLE }',
      'if ($env:MSS_PICK_INIT -and (Test-Path -LiteralPath $env:MSS_PICK_INIT)) { $dlg.SelectedPath = $env:MSS_PICK_INIT }',
      '$result = $dlg.ShowDialog($owner)',
      '$owner.Dispose()',
      'if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dlg.SelectedPath }'
    ].join('; ');

    const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-Command', psScript], {
      windowsHide: true,
      env: {
        ...process.env,
        MSS_PICK_TITLE: String(title || '选择视频工程存放文件夹'),
        MSS_PICK_INIT: initialPath && fs.existsSync(initialPath) ? path.resolve(initialPath) : ''
      }
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code !== 0 && !stdout.trim()) {
        return reject(new Error(stderr.trim() || '无法打开系统文件夹选择器'));
      }
      const picked = stdout.trim();
      if (!picked) return resolve({ cancelled: true, path: '' });
      return resolve({ cancelled: false, path: picked });
    });
  });
}
