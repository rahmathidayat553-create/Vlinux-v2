import { useEffect, useRef, useState } from 'react';
import { Save, X } from 'lucide-react';

interface NanoEditorModalProps {
  filePath: string | null;
  initialContent: string;
  onSave: (path: string, content: string) => void;
  onCancel: () => void;
}

export function NanoEditorModal({
  filePath,
  initialContent,
  onSave,
  onCancel,
}: NanoEditorModalProps) {
  const [content, setContent] = useState(initialContent);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setContent(initialContent);
  }, [initialContent, filePath]);

  useEffect(() => {
    if (filePath && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [filePath]);

  if (!filePath) return null;

  const lines = content.split('\n');

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSave(filePath, content);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = content.slice(0, start) + '  ' + content.slice(end);
      setContent(next);
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + 2;
          textareaRef.current.selectionEnd = start + 2;
        }
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nano-editor-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs sm:p-6"
    >
      <div className="w-full h-full sm:h-[82vh] sm:max-w-4xl flex flex-col sm:rounded-xl border border-slate-700 bg-[#0D1117] text-slate-100 shadow-2xl overflow-hidden">
        {/* Nano top bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-800 border-b border-slate-700 text-xs font-mono">
          <span className="text-slate-300">GNU nano 7.2</span>
          <span id="nano-editor-title" className="font-semibold text-white truncate max-w-[55%]">
            {filePath}
          </span>
          <span className="text-slate-400 tabular-nums">{lines.length} baris</span>
        </div>

        {/* Editor area with line numbers & comment indicator */}
        <div className="flex-1 flex overflow-hidden font-mono text-sm leading-6 relative">
          <div
            aria-hidden="true"
            className="select-none py-3 px-3 bg-[#090D13] border-r border-slate-800 text-right text-xs leading-6 text-slate-500 tabular-nums overflow-hidden shrink-0"
          >
            {lines.map((line, i) => {
              const isComment = line.trim().startsWith('#') || line.trim().startsWith('//');
              return (
                <div key={i} className={isComment ? 'text-amber-500/70' : 'text-slate-500'}>
                  {i + 1}
                </div>
              );
            })}
          </div>
          <textarea
            ref={textareaRef}
            aria-label={`Editor nano untuk ${filePath}`}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className="flex-1 w-full h-full p-3 bg-[#0D1117] text-slate-100 font-mono text-sm leading-6 resize-none focus:outline-none overflow-auto vlinux-scroll"
          />
        </div>

        {/* Nano bottom action bar */}
        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="hidden sm:flex items-center gap-4 text-xs font-mono text-slate-400">
            <span>Ctrl+S: Simpan</span>
            <span>Esc: Batal</span>
            <span>Tab: Indentasi</span>
            <span className="text-amber-400/90">Baris # / // = Komentar nonaktif</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Batal (Esc)</span>
            </button>
            <button
              type="button"
              onClick={() => onSave(filePath, content)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>Simpan (Ctrl+S)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
