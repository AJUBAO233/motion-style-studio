import React, { useState } from 'react';
import { FolderSearch, X } from 'lucide-react';
import type { AspectRatio } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';

interface ProjectModalsProps {
  mode: 'new' | 'mount' | null;
  onClose: () => void;
}

export const ProjectModals: React.FC<ProjectModalsProps> = ({ mode, onClose }) => {
  const { styles, lastParentDir, setProjectsAndSelect, notify } = useWorkbench();

  const [name, setName] = useState('');
  const [parentDir, setParentDir] = useState(lastParentDir || '');
  const [mountDir, setMountDir] = useState('');
  const [stylePackId, setStylePackId] = useState(styles[2]?.id || styles[0]?.id || 'preset-klein-os-128bpm');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [busy, setBusy] = useState(false);

  React.useEffect(() => {
    if (mode === 'new') {
      setParentDir((prev) => prev || lastParentDir || '');
      if (styles.length > 0 && !styles.some((s) => s.id === stylePackId)) {
        setStylePackId(styles.find((s) => s.id === 'preset-klein-os-128bpm')?.id || styles[0].id);
      }
    }
  }, [mode, lastParentDir, styles, stylePackId]);

  if (!mode) return null;

  const handlePickFolder = async (target: 'parent' | 'mount') => {
    try {
      const res = await api.pickFolder(
        target === 'parent' ? parentDir || lastParentDir : mountDir || lastParentDir,
        target === 'parent' ? '选择新视频工程存放的父目录' : '选择要挂载的已有视频工程目录'
      );
      if (!res.cancelled && res.path) {
        if (target === 'parent') setParentDir(res.path);
        else setMountDir(res.path);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : '打开系统目录选择器失败', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'new') {
        if (!name.trim()) throw new Error('请输入本期视频名称');
        if (!parentDir.trim()) throw new Error('请先选择本机工程存放父目录');
        const res = await api.createProject({ name: name.trim(), parentDir: parentDir.trim(), stylePackId, aspectRatio });
        await setProjectsAndSelect(res.projects, res.detail);
        notify(`已创建工程「${res.detail.entry.name}」`, 'ok');
      } else {
        if (!mountDir.trim()) throw new Error('请选择或粘贴要挂载的本地目录');
        const res = await api.mountProject({ dirPath: mountDir.trim(), name: name.trim() || undefined, stylePackId, aspectRatio });
        await setProjectsAndSelect(res.projects, res.detail);
        notify(`已挂载工程「${res.detail.entry.name}」`, 'ok');
      }
      setName('');
      setMountDir('');
      onClose();
    } catch (err) {
      notify(err instanceof Error ? err.message : '操作失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="studio-card w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h3 className="text-sm font-bold">{mode === 'new' ? '新建视频工程' : '挂载已有本地目录'}</h3>
            <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {mode === 'new'
                ? '自选外部本机目录，自动初始化 assets / specs / out 目录'
                : '直读硬盘目录，不复制大文件，自动识别 A-roll / SRT / B-roll'}
            </p>
          </div>
          <button onClick={onClose} className="studio-btn studio-btn-ghost w-7 h-7">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          {mode === 'new' ? (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1">本期视频名称</label>
                <input
                  className="studio-input w-full px-3 py-2 text-xs"
                  placeholder="例如：EP15-用AI搭个人工作流"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">工程存放父目录（外部路径）</label>
                <div className="flex gap-2">
                  <input
                    className="studio-input flex-1 px-3 py-2 text-xs font-mono"
                    placeholder="点击右侧选择文件夹，例如 D:\Videos"
                    value={parentDir}
                    onChange={(e) => setParentDir(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => handlePickFolder('parent')}
                    className="studio-btn studio-btn-ghost px-3 py-1.5"
                  >
                    <FolderSearch className="w-3.5 h-3.5" />
                    选择…
                  </button>
                </div>
                {parentDir && name && (
                  <div className="text-[11px] font-mono mt-1 break-all" style={{ color: 'var(--text-muted)' }}>
                    完整路径：{parentDir.replace(/[\\/]$/, '')}\{name.trim()}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1">本机文件夹绝对路径</label>
                <div className="flex gap-2">
                  <input
                    className="studio-input flex-1 px-3 py-2 text-xs font-mono"
                    placeholder="例如 D:\Videos\EP12"
                    value={mountDir}
                    onChange={(e) => setMountDir(e.target.value)}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handlePickFolder('mount')}
                    className="studio-btn studio-btn-ghost px-3 py-1.5"
                  >
                    <FolderSearch className="w-3.5 h-3.5" />
                    浏览…
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">显示名称（可选，留空用文件夹名）</label>
                <input
                  className="studio-input w-full px-3 py-2 text-xs"
                  placeholder="可选自定义显示名"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">默认视觉风格</label>
              <select
                className="studio-input w-full px-2.5 py-2 text-xs"
                value={stylePackId}
                onChange={(e) => setStylePackId(e.target.value)}
              >
                {styles.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">目标画幅</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(['16:9', '9:16'] as AspectRatio[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => setAspectRatio(ar)}
                    className={`studio-btn py-2 ${aspectRatio === ar ? 'studio-btn-primary' : 'studio-btn-ghost'}`}
                  >
                    {ar === '16:9' ? '16:9 横屏' : '9:16 竖屏'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t" style={{ borderColor: 'var(--border)' }}>
            <button type="button" onClick={onClose} className="studio-btn studio-btn-ghost px-3.5 py-1.5">
              取消
            </button>
            <button type="submit" disabled={busy} className="studio-btn studio-btn-primary px-4 py-1.5">
              {busy ? '处理中...' : mode === 'new' ? '创建并进入' : '挂载并扫描'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
