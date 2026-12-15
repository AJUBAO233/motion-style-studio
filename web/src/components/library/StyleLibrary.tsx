import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Palette, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import type { StylePack } from '@shared/types';
import { api } from '@/api/client';
import { useWorkbench } from '@/store/useWorkbench';
import { sanitizeSvgClient } from '@/utils/svgSanitizer';
import { parseStyleImportJson, STYLE_IMPORT_PROMPT } from '@/utils/styleImportPrompt';
import { KitShelf } from './KitShelf';

export const StyleLibrary: React.FC = () => {
  const {
    styles,
    selectedLibraryStyleId,
    selectLibraryStyle,
    refreshStyles,
    activeProject,
    refreshActiveProject,
    setView,
    notify
  } = useWorkbench();

  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [importing, setImporting] = useState(false);
  const [copiedHex, setCopiedHex] = useState('');
  const detailScrollRef = React.useRef<HTMLDivElement | null>(null);

  const importPreview = useMemo(() => {
    if (!importJson.trim()) return null;
    try {
      const parsed = parseStyleImportJson(importJson);
      return {
        ok: true as const,
        name: parsed.style.name || '未命名风格',
        kitCount: parsed.kitAssets.length
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'JSON 解析失败'
      };
    }
  }, [importJson]);

  React.useEffect(() => {
    if (detailScrollRef.current) detailScrollRef.current.scrollTop = 0;
  }, [selectedLibraryStyleId]);

  const activeStyle: StylePack | undefined =
    styles.find((s) => s.id === selectedLibraryStyleId) || styles[0];

  const handleCopyHex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(''), 1200);
  };

  const handleApplyToProject = async () => {
    if (!activeProject || !activeStyle) return;
    try {
      await api.updateProject(activeProject.entry.id, {
        stylePackId: activeStyle.id,
        stylePackName: activeStyle.name
      });
      await refreshActiveProject();
      setView('studio');
      notify(`已将当前工程风格切换为「${activeStyle.name}」`, 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '应用失败', 'error');
    }
  };

  const handleCloneStyle = async () => {
    if (!activeStyle) return;
    const customName = window.prompt('请输入克隆后的新风格名称：', `${activeStyle.name} · 个人版`);
    if (!customName || !customName.trim()) return;
    try {
      const { style } = await api.saveCustomStyle({
        ...activeStyle,
        id: undefined,
        builtin: false,
        name: customName.trim()
      });
      await refreshStyles();
      await selectLibraryStyle(style.id);
      notify(`已另存为新风格「${style.name}」`, 'ok');
    } catch (e) {
      notify(e instanceof Error ? e.message : '克隆失败', 'error');
    }
  };

  const handleDeleteStyle = async () => {
    if (!activeStyle || activeStyle.builtin) return;
    if (!window.confirm(`确认删除自定义风格「${activeStyle.name}」？`)) return;
    try {
      await api.deleteCustomStyle(activeStyle.id);
      await refreshStyles();
      if (styles[0]) await selectLibraryStyle(styles[0].id);
      notify('已删除自定义风格', 'info');
    } catch (e) {
      notify(e instanceof Error ? e.message : '删除失败', 'error');
    }
  };

  const handleCopyImportPrompt = async () => {
    try {
      await navigator.clipboard.writeText(STYLE_IMPORT_PROMPT);
      setPromptCopied(true);
      notify('已复制风格生成提示词，请连同参考截图或网址发给 Agent', 'ok');
      setTimeout(() => setPromptCopied(false), 2200);
    } catch {
      setPromptExpanded(true);
      notify('剪贴板写入受限，已展开提示词全文，请手动全选复制', 'info');
    }
  };

  const handleImportJsonDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!/\.(json|txt)$/i.test(file.name)) {
      notify('请拖入 .json 或 .txt 文本文件', 'info');
      return;
    }
    setImportJson(await file.text());
  };

  const handleImportStyle = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    try {
      const { style: rawStyle, kitAssets } = parseStyleImportJson(importJson);
      const { style, addedKitCount } = await api.saveCustomStyle({ ...rawStyle, builtin: false }, kitAssets);
      await refreshStyles();
      await selectLibraryStyle(style.id);
      setImportJson('');
      setPromptExpanded(false);
      setImportOpen(false);
      notify(
        addedKitCount && addedKitCount > 0
          ? `已导入风格「${style.name}」及 ${addedKitCount} 件配套代码素材`
          : `已导入风格「${style.name}」`,
        'ok'
      );
    } catch (err) {
      notify(err instanceof Error ? `导入失败：${err.message}` : '导入失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  const builtins = styles.filter((s) => s.builtin);
  const customs = styles.filter((s) => !s.builtin);

  return (
    <div className="h-full flex gap-4 min-h-0">
      {/* Left Sidebar: Style Selector */}
      <aside className="w-64 shrink-0 studio-card p-3 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold">精选风格模板 ({builtins.length})</span>
          <button
            onClick={() => setImportOpen(true)}
            className="studio-btn studio-btn-ghost px-2 py-1 text-[11px]"
            title="粘贴 StylePack JSON 导入新风格"
          >
            <Plus className="w-3 h-3" />
            导入模板
          </button>
        </div>

        <div className="space-y-1.5">
          {builtins.map((s) => (
            <StyleNavButton
              key={s.id}
              style={s}
              active={activeStyle?.id === s.id}
              onClick={() => selectLibraryStyle(s.id)}
            />
          ))}
        </div>

        {customs.length > 0 && (
          <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              我的自定义风格 ({customs.length})
            </div>
            {customs.map((s) => (
              <StyleNavButton
                key={s.id}
                style={s}
                active={activeStyle?.id === s.id}
                onClick={() => selectLibraryStyle(s.id)}
              />
            ))}
          </div>
        )}
      </aside>

      {/* Right Workspace: Spec Card + Lightweight Samples + Kit Shelf */}
      {activeStyle && (
        <div ref={detailScrollRef} className="flex-1 min-w-0 overflow-y-auto space-y-4 pr-1">
          {/* Spec Header + Actions */}
          <section className="studio-card p-4 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-bold tracking-tight">{activeStyle.name}</h2>
                  <span
                    className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                    style={{
                      background: activeStyle.builtin ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                      color: activeStyle.builtin ? 'var(--accent)' : 'var(--text-muted)'
                    }}
                  >
                    {activeStyle.builtin ? '内置精选' : '个人自定义'}
                  </span>
                </div>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {activeStyle.tagline}
                </p>
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  {activeStyle.moodTags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10.5px] px-2 py-0.5 rounded border"
                      style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeProject && (
                  <button onClick={handleApplyToProject} className="studio-btn studio-btn-primary px-3 py-1.5">
                    应用到当前工程
                  </button>
                )}
                <button onClick={handleCloneStyle} className="studio-btn studio-btn-ghost px-3 py-1.5">
                  <Copy className="w-3.5 h-3.5" />
                  克隆另存
                </button>
                {!activeStyle.builtin && (
                  <button onClick={handleDeleteStyle} className="studio-btn studio-btn-danger px-2.5 py-1.5">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* 2 Lightweight Authentic Visual Samples + Spec Tokens */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
              {/* Mini Sample 1: Card + Highlight + Surface */}
              <div
                className="lg:col-span-5 rounded-lg p-4 border relative overflow-hidden flex flex-col justify-between min-h-[158px]"
                style={{
                  backgroundColor: activeStyle.colors.canvasBg,
                  backgroundImage:
                    activeStyle.surface.patternStyle === 'living-dots' ||
                    activeStyle.surface.patternStyle === 'swiss-dots' ||
                    activeStyle.surface.patternStyle === 'riso-dots'
                      ? `radial-gradient(${activeStyle.colors.ink}26 1.2px, transparent 1.2px)`
                      : undefined,
                  backgroundSize: '14px 14px',
                  borderColor: 'var(--border)'
                }}
              >
                <div
                  className="p-3"
                  style={{
                    background: activeStyle.colors.cardBg,
                    color: activeStyle.colors.cardText,
                    border: `${activeStyle.surface.strokeWidth}px solid ${activeStyle.colors.ink}`,
                    borderRadius: `${activeStyle.surface.radius}px`,
                    boxShadow:
                      activeStyle.surface.shadowStyle === 'hard'
                        ? `${Math.min(8, activeStyle.surface.shadowOffset)}px ${Math.min(8, activeStyle.surface.shadowOffset)}px 0 ${activeStyle.colors.shadowColor}`
                        : activeStyle.surface.shadowStyle === 'riso'
                          ? `5px 5px 0 ${activeStyle.colors.shadowColor}44`
                          : '0 6px 18px rgba(0,0,0,0.08)'
                  }}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span
                      className="text-[10px] font-bold tracking-wider uppercase px-1.5 py-0.5"
                      style={{
                        fontFamily: activeStyle.typography.mono,
                        background: activeStyle.colors.accentPrimary,
                        color: activeStyle.colors.accentText,
                        borderRadius: `${Math.min(4, activeStyle.surface.radius)}px`
                      }}
                    >
                      STYLE SPEC · SAMPLE
                    </span>
                    {activeStyle.svgSlots.badgeMarkSvg && (
                      <svg
                        viewBox="0 0 80 30"
                        className="h-5 w-auto"
                        style={{
                          background: activeStyle.id === 'preset-klein-os-128bpm' ? activeStyle.colors.accentPrimary : 'transparent',
                          padding: '2px 4px'
                        }}
                        dangerouslySetInnerHTML={{
                          __html: sanitizeSvgClient(
                            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 30">${activeStyle.svgSlots.badgeMarkSvg}</svg>`
                          ).replace(/^<svg[^>]*>|<\/svg>$/gi, '')
                        }}
                      />
                    )}
                  </div>
                  <div
                    className="text-sm font-black leading-snug"
                    style={{ fontFamily: activeStyle.typography.display }}
                  >
                    风格灵魂锁定，
                    <span style={{ background: activeStyle.colors.highlightBg, padding: '0 4px' }}>
                      构图玩法全放飞
                    </span>
                  </div>
                  <div className="text-[11px] mt-1.5" style={{ color: activeStyle.colors.cardMuted }}>
                    描边 {activeStyle.surface.strokeWidth}px · 圆角 {activeStyle.surface.radius}px · 阴影{' '}
                    {activeStyle.surface.shadowStyle}
                  </div>
                </div>

                {activeStyle.svgSlots.stampSvg && (
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-mono" style={{ color: activeStyle.colors.canvasMuted }}>
                      {activeStyle.motion.feelNote.slice(0, 26)}...
                    </span>
                    <svg
                      viewBox="0 0 120 48"
                      className="h-8 w-auto shrink-0"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeSvgClient(
                          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48">${activeStyle.svgSlots.stampSvg}</svg>`
                        ).replace(/^<svg[^>]*>|<\/svg>$/gi, '')
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Spec Deck: Swatches + DNA */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <Palette className="w-3.5 h-3.5" />
                    核心色板（点击复制色值）
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                    {(
                      [
                        ['画布底', activeStyle.colors.canvasBg],
                        ['卡片底', activeStyle.colors.cardBg],
                        ['主墨线', activeStyle.colors.ink],
                        ['主强调', activeStyle.colors.accentPrimary],
                        ['次强调', activeStyle.colors.accentSecondary],
                        ['阴影色', activeStyle.colors.shadowColor]
                      ] as [string, string][]
                    ).map(([label, hex]) => (
                      <button
                        key={label}
                        onClick={() => handleCopyHex(hex)}
                        className="p-1.5 rounded-md border text-left cursor-pointer hover:opacity-90 transition"
                        style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
                      >
                        <div
                          className="h-5 rounded-sm border mb-1"
                          style={{ background: hex, borderColor: 'var(--border-strong)' }}
                        />
                        <div className="text-[10px] font-semibold leading-tight">{label}</div>
                        <div className="text-[9.5px] font-mono flex items-center gap-0.5" style={{ color: 'var(--text-muted)' }}>
                          {copiedHex === hex ? <Check className="w-2.5 h-2.5 text-emerald-500" /> : null}
                          {hex}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className="p-2.5 rounded-lg border text-[11.5px] space-y-1"
                  style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
                >
                  <div>
                    <strong>动效手感：</strong>
                    <span style={{ color: 'var(--text-muted)' }}>{activeStyle.motion.feelNote}</span>
                  </div>
                  <div>
                    <strong>视觉红线：</strong>
                    <span style={{ color: 'var(--text-muted)' }}>{activeStyle.dna.avoid.join('；')}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Per-Style Code Asset Kit Shelf */}
          <KitShelf stylePack={activeStyle} />
        </div>
      )}

      {/* Import Custom Style Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="studio-card w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b flex items-center justify-between shrink-0" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-2 text-sm font-bold">
                <Upload className="w-4 h-4" />
                导入风格与配套模板 JSON
              </div>
              <button onClick={() => setImportOpen(false)} className="studio-btn studio-btn-ghost w-7 h-7">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleImportStyle} className="p-4 space-y-4 overflow-y-auto">
              {/* Step 1: Copyable Reference-to-Style Prompt */}
              <div
                className="rounded-lg border p-3 space-y-2.5"
                style={{ borderColor: 'var(--border)', background: 'var(--surface-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      第一步：复制提示词，连同参考截图或网址发给 Agent
                    </div>
                    <p className="text-[11px] mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      发给任意 AI（Antigravity / Claude / Gemini）并附上你喜欢的视觉参考图或网页链接，即可直接生成本工作台兼容的风格规范 + 配套初始代码素材 JSON。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyImportPrompt}
                    className="studio-btn studio-btn-primary px-3 py-1.5 shrink-0"
                  >
                    {promptCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {promptCopied ? '已复制提示词' : '复制提示词'}
                  </button>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setPromptExpanded((v) => !v)}
                    className="text-[11px] font-medium flex items-center gap-1 hover:underline cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {promptExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    {promptExpanded ? '收起提示词原文' : '查看 / 手动选择提示词原文'}
                  </button>
                  {promptExpanded && (
                    <textarea
                      readOnly
                      rows={8}
                      value={STYLE_IMPORT_PROMPT}
                      onFocus={(e) => e.currentTarget.select()}
                      className="studio-input w-full mt-2 p-2.5 text-[11px] font-mono leading-relaxed"
                    />
                  )}
                </div>
              </div>

              {/* Step 2: Paste Generated JSON */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold">第二步：粘贴 Agent 返回的 JSON（支持直接拖入 .json 文件）</label>
                  {importPreview && (
                    <span
                      className="text-[11px] font-medium"
                      style={{ color: importPreview.ok ? 'var(--ok)' : 'var(--danger)' }}
                    >
                      {importPreview.ok
                        ? `✓ 已识别「${importPreview.name}」${importPreview.kitCount > 0 ? ` + ${importPreview.kitCount} 件代码素材` : ''}`
                        : `✕ ${importPreview.error}`}
                    </span>
                  )}
                </div>
                <textarea
                  rows={10}
                  className="studio-input w-full p-2.5 text-xs font-mono"
                  placeholder='直接粘贴 Agent 输出的 JSON（即使带 ```json 围栏或前后说明文字也会自动识别）...'
                  value={importJson}
                  onChange={(e) => setImportJson(e.target.value)}
                  onDrop={handleImportJsonDrop}
                  onDragOver={(e) => e.preventDefault()}
                  autoFocus
                />
              </div>

              <div className="pt-2 border-t flex justify-end gap-2" style={{ borderColor: 'var(--border)' }}>
                <button type="button" onClick={() => setImportOpen(false)} className="studio-btn studio-btn-ghost px-3.5 py-1.5">
                  取消
                </button>
                <button
                  type="submit"
                  disabled={importing || !importPreview?.ok}
                  className="studio-btn studio-btn-primary px-4 py-1.5"
                >
                  {importing ? '导入中...' : '保存为个人风格'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const StyleNavButton: React.FC<{ style: StylePack; active: boolean; onClick: () => void }> = ({
  style,
  active,
  onClick
}) => (
  <button
    onClick={onClick}
    className="w-full text-left p-2.5 rounded-lg border transition cursor-pointer"
    style={{
      borderColor: active ? 'var(--accent)' : 'var(--border)',
      background: active ? 'var(--accent-soft)' : 'var(--surface)'
    }}
  >
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-bold truncate">{style.name}</span>
    </div>
    <div className="flex items-center gap-1 mt-1.5">
      {[style.colors.canvasBg, style.colors.cardBg, style.colors.accentPrimary, style.colors.accentSecondary].map(
        (c, i) => (
          <span
            key={i}
            className="w-3 h-3 rounded-full border"
            style={{ background: c, borderColor: 'var(--border-strong)' }}
          />
        )
      )}
    </div>
  </button>
);
