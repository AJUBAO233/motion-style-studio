import React, { useEffect, useMemo, useRef } from 'react';
import { ChevronDown, ChevronUp, Square, Terminal } from 'lucide-react';
import { useWorkbench } from '@/store/useWorkbench';

export const AgentConsole: React.FC = () => {
  const { consoleOpen, setConsoleOpen, jobRunning, activeJobKind, jobEvents, stopActiveJob } = useWorkbench();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // 将连续的 delta 拼接成可读段落，其余事件逐行展示
  const renderedLines = useMemo(() => {
    const out: { key: number; tone: 'muted' | 'step' | 'text' | 'error' | 'ok'; content: string }[] = [];
    for (let i = 0; i < jobEvents.length; i++) {
      const evt = jobEvents[i];
      if (evt.type === 'delta' && evt.text) {
        const last = out[out.length - 1];
        if (last && last.tone === 'text') {
          last.content += evt.text;
        } else {
          out.push({ key: i, tone: 'text', content: evt.text });
        }
      } else if (evt.type === 'step') {
        out.push({ key: i, tone: 'step', content: evt.text || `[步骤 #${evt.stepIndex}]` });
      } else if (evt.type === 'error' || evt.type === 'stderr') {
        out.push({ key: i, tone: 'error', content: evt.text || '执行出现错误' });
      } else if (evt.type === 'done') {
        out.push({
          key: i,
          tone: evt.status === 'done' ? 'ok' : 'error',
          content: evt.text || (evt.status === 'done' ? '✓ 任务执行完成' : `✕ 任务结束 (${evt.status})`)
        });
      } else if (evt.text) {
        out.push({ key: i, tone: 'muted', content: evt.text });
      }
    }
    return out;
  }, [jobEvents]);

  useEffect(() => {
    if (consoleOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [renderedLines, consoleOpen]);

  return (
    <div className="studio-card shrink-0 overflow-hidden">
      <div
        onClick={() => setConsoleOpen(!consoleOpen)}
        className="px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer select-none"
        style={{ background: 'var(--surface)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Terminal className="w-3.5 h-3.5" />
          <span>Agent 实时施工日志</span>
          <span
            className="text-[10.5px] px-1.5 py-0.5 rounded font-medium"
            style={{
              background: jobRunning ? 'var(--accent-soft)' : 'var(--surface-subtle)',
              color: jobRunning ? 'var(--accent)' : 'var(--text-muted)'
            }}
          >
            {jobRunning ? `运行中 · ${activeJobKind}` : renderedLines.length > 0 ? '已完成' : '空闲'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {jobRunning && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                stopActiveJob();
              }}
              className="studio-btn studio-btn-danger px-2 py-0.5 text-[11px]"
            >
              <Square className="w-2.5 h-2.5" />
              中止
            </button>
          )}
          {consoleOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </div>
      </div>

      {consoleOpen && (
        <div
          ref={scrollRef}
          className="h-44 overflow-y-auto px-3.5 py-2.5 border-t font-mono text-[11.5px] leading-relaxed space-y-1 bg-[#121317] text-zinc-200"
          style={{ borderColor: 'var(--border)' }}
        >
          {renderedLines.length === 0 ? (
            <div className="text-zinc-500">等待派发任务（支持出方案、正式开工、打点续聊改稿与 MP4 渲染）...</div>
          ) : (
            renderedLines.map((line) => (
              <div
                key={line.key}
                className={
                  line.tone === 'error'
                    ? 'text-red-400 whitespace-pre-wrap'
                    : line.tone === 'ok'
                      ? 'text-emerald-400 font-semibold'
                      : line.tone === 'step'
                        ? 'text-blue-300'
                        : line.tone === 'muted'
                          ? 'text-zinc-400'
                          : 'text-zinc-100 whitespace-pre-wrap'
                }
              >
                {line.content}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
