import { useEffect, useRef, useState } from 'react';
import { HelpCircle, CornerDownLeft, Trash2 } from 'lucide-react';
import { completeTabInput, getPrompt } from '../engine/shell/commands';
import type { ServerState, TerminalEntry } from '../engine/types';

interface TerminalPanelProps {
  serverState: ServerState;
  entries: TerminalEntry[];
  fontSize: number;
  draftInput: string;
  onDraftChange: (val: string) => void;
  onExecute: (cmd: string) => void;
  onClear: () => void;
  onExplainError: (entry: TerminalEntry) => void;
  tutorAvailable: boolean;
}

const QUICK_CHIPS = [
  'sudo ',
  'apt install ',
  'nano ',
  'systemctl restart ',
  'systemctl status ',
  'cat ',
  'ls -la',
  'ufw status',
  'clear',
];

export function TerminalPanel({
  serverState,
  entries,
  fontSize,
  draftInput,
  onDraftChange,
  onExecute,
  onClear,
  onExplainError,
  tutorAvailable,
}: TerminalPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [histCursor, setHistCursor] = useState<number>(-1);
  const [tabSuggestions, setTabSuggestions] = useState<string[]>([]);

  const promptLabel = getPrompt(serverState);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = draftInput;
    setTabSuggestions([]);
    setHistCursor(-1);
    onDraftChange('');
    onExecute(cmd);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      onClear();
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      onDraftChange('');
      setTabSuggestions([]);
      setHistCursor(-1);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const { completed, suggestions } = completeTabInput(serverState, draftInput);
      onDraftChange(completed);
      setTabSuggestions(suggestions);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const hist = serverState.history;
      if (hist.length === 0) return;
      const nextIdx = histCursor === -1 ? hist.length - 1 : Math.max(0, histCursor - 1);
      setHistCursor(nextIdx);
      onDraftChange(hist[nextIdx]);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const hist = serverState.history;
      if (histCursor === -1) return;
      if (histCursor >= hist.length - 1) {
        setHistCursor(-1);
        onDraftChange('');
      } else {
        const nextIdx = histCursor + 1;
        setHistCursor(nextIdx);
        onDraftChange(hist[nextIdx]);
      }
    }
  };

  const appendChip = (chip: string) => {
    if (chip === 'clear') {
      onClear();
      return;
    }
    const next = draftInput ? `${draftInput}${draftInput.endsWith(' ') ? '' : ' '}${chip}` : chip;
    onDraftChange(next);
    inputRef.current?.focus();
  };

  const segmentClass = (kind: string) => {
    switch (kind) {
      case 'success':
        return 'text-emerald-400';
      case 'error':
        return 'text-rose-400';
      case 'warn':
        return 'text-amber-300';
      case 'muted':
        return 'text-slate-400';
      default:
        return 'text-slate-100';
    }
  };

  return (
    <section
      aria-label="Terminal Linux Simulasi"
      onClick={() => inputRef.current?.focus()}
      className="flex flex-col h-full bg-[#0A0E15] text-slate-100 overflow-hidden"
    >
      {/* Terminal title bar */}
      <div className="px-4 py-2.5 bg-[#0F1520] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
          <span className="font-semibold text-white">Terminal Vlinux</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="text-slate-400">
            {serverState.mode === 'sql' ? 'Sesi MariaDB SQL' : `User: ${serverState.user}`}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClear();
          }}
          aria-label="Bersihkan layar terminal"
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white px-2 py-1 rounded hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Bersihkan</span>
        </button>
      </div>

      {/* Scrollable Output */}
      <div
        ref={scrollRef}
        aria-live="polite"
        style={{ fontSize: `${fontSize}px` }}
        className="flex-1 overflow-y-auto vlinux-scroll p-4 font-mono leading-relaxed space-y-3"
      >
        {entries.map((entry) => (
          <div key={entry.id} className="space-y-1">
            {entry.command && (
              <div className="flex flex-wrap items-baseline gap-2 break-all">
                <span className="text-sky-400 font-semibold shrink-0">{entry.prompt}</span>
                <span className="text-white">{entry.command}</span>
              </div>
            )}

            {entry.segments.length > 0 && (
              <div className="space-y-0.5 pl-0">
                {entry.segments.map((seg, idx) => (
                  <pre
                    key={idx}
                    className={`whitespace-pre-wrap break-words font-mono ${segmentClass(seg.kind)}`}
                  >
                    {seg.text}
                  </pre>
                ))}
              </div>
            )}

            {entry.isError && tutorAvailable && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onExplainError(entry);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-medium rounded-md border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Jelaskan error ini</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Tab completion suggestions */}
      {tabSuggestions.length > 0 && (
        <div className="px-4 py-1.5 bg-slate-900 border-t border-slate-800 text-xs font-mono text-sky-300 flex flex-wrap gap-3">
          {tabSuggestions.slice(0, 12).map((s) => (
            <button
              key={s}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDraftChange(draftInput + s);
                setTabSuggestions([]);
                inputRef.current?.focus();
              }}
              className="hover:underline cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Quick Command Chips */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-3 py-2 bg-[#0E131D] border-t border-slate-800/80 flex items-center gap-1.5 overflow-x-auto vlinux-scroll shrink-0"
      >
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => appendChip(chip)}
            className="px-2.5 py-1 text-xs font-mono rounded-md bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {chip.trim()}
          </button>
        ))}
      </div>

      {/* Command Prompt Input */}
      <form
        onSubmit={handleSubmit}
        className="px-3 sm:px-4 py-2.5 sm:py-3 bg-[#0F1520] border-t border-slate-800 flex items-center gap-2 shrink-0"
      >
        <label
          htmlFor="vlinux-terminal-input"
          className="font-mono text-xs sm:text-sm text-sky-400 font-semibold shrink-0 max-w-[42%] truncate"
          title={promptLabel}
        >
          {promptLabel}
        </label>
        <input
          ref={inputRef}
          id="vlinux-terminal-input"
          type="text"
          value={draftInput}
          onChange={(e) => {
            onDraftChange(e.target.value);
            if (tabSuggestions.length > 0) setTabSuggestions([]);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Ketik perintah..."
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoFocus
          style={{ fontSize: `${fontSize}px` }}
          className="flex-1 bg-transparent font-mono text-white placeholder-slate-500 focus:outline-none min-w-0"
        />
        <button
          type="submit"
          aria-label="Jalankan perintah"
          className="p-2 rounded-lg bg-sky-600 text-white hover:bg-sky-500 transition-colors shrink-0 cursor-pointer"
        >
          <CornerDownLeft className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
