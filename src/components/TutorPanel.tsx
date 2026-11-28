import { useEffect, useRef, useState } from 'react';
import { Bot, Send, ClipboardPaste, AlertCircle, WifiOff, Lightbulb, PanelRightClose } from 'lucide-react';
import type { TutorMessage, TutorMode } from '../engine/types';

interface TutorPanelProps {
  mode: TutorMode;
  messages: TutorMessage[];
  loading: boolean;
  errorStatus: string | null;
  onSendMessage: (text: string, explainOnly?: boolean) => void;
  onPasteCommand: (cmd: string) => void;
  onUseStaticHint: () => void;
  onClosePanel?: () => void;
}

const MODE_LABELS: Record<TutorMode, string> = {
  belajar: 'Mode Belajar (Jenjang 1–3)',
  latihan: 'Mode Latihan (Maks. Jenjang 2)',
  ujian: 'Mode Ujian (Hanya Penjelas Error)',
};

const QUICK_PROMPTS = [
  { label: 'Aku buntu', text: 'Aku buntu di langkah ini, harus mulai cek bagian mana?' },
  { label: 'Jelaskan error terakhir', text: 'Tolong jelaskan penyebab error terakhir di terminal saya baris per baris.', explainOnly: true },
  { label: 'Apa langkah berikutnya?', text: 'Berdasarkan kondisi server saya sekarang, apa langkah berikutnya?' },
  { label: 'Cek konfigurasi saya', text: 'Coba tinjau file konfigurasi yang baru saya edit, apakah ada yang kurang?' },
];

export function TutorPanel({
  mode,
  messages,
  loading,
  errorStatus,
  onSendMessage,
  onPasteCommand,
  onUseStaticHint,
  onClosePanel,
}: TutorPanelProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    onSendMessage(trimmed, mode === 'ujian');
  };

  return (
    <aside
      aria-label="Panel AI Tutor"
      className="flex flex-col h-full bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800 overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0">
            <Bot className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-display font-bold text-slate-900 dark:text-white truncate">
              Tutor AI · bisa keliru
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {MODE_LABELS[mode]}
            </div>
          </div>
        </div>

        {onClosePanel && (
          <button
            type="button"
            onClick={onClosePanel}
            aria-label="Tutup panel AI Tutor"
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <PanelRightClose className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Mode Ujian Banner */}
      {mode === 'ujian' && (
        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
          Mode Ujian aktif: Tutor tidak memberikan petunjuk langkah, hanya menjelaskan pesan error terminal.
        </div>
      )}

      {/* Offline Banner */}
      {isOffline && (
        <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/20 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Offline — AI Tutor butuh internet.</span>
          </span>
          <button type="button" onClick={onUseStaticHint} className="underline cursor-pointer">
            Pakai Petunjuk
          </button>
        </div>
      )}

      {/* Messages */}
      <div
        ref={scrollRef}
        aria-live="polite"
        className="flex-1 overflow-y-auto vlinux-scroll p-4 space-y-3"
      >
        {messages.length === 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-2">
            <p className="font-semibold text-slate-900 dark:text-white">
              Halo! Saya siap mendampingi praktik server Linux kamu.
            </p>
            <p>
              Saya akan membimbing dengan pertanyaan bertahap sesuai kondisi terminal kamu saat ini. Pilih tombol cepat di bawah atau ketik pertanyaanmu.
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-lg p-3 text-xs sm:text-sm space-y-2 ${
              msg.role === 'user'
                ? 'bg-sky-600/10 border border-sky-500/30 text-slate-900 dark:text-slate-100 ml-6'
                : 'bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 mr-4'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-semibold">
                {msg.role === 'user' ? 'Kamu' : '🤖 Tutor AI'}
              </span>
              {msg.role === 'model' && msg.level && (
                <span>
                  {msg.isFallback ? 'Petunjuk Statis' : `Jenjang ${msg.level}`}
                </span>
              )}
            </div>

            <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

            {msg.suggestedCommand && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <code className="block font-mono text-xs bg-slate-900 text-emerald-400 p-2 rounded border border-slate-700 break-all">
                  {msg.suggestedCommand}
                </code>
                <button
                  type="button"
                  onClick={() => onPasteCommand(msg.suggestedCommand!)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tempel ke terminal</span>
                </button>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1117] p-3 text-xs text-slate-500 dark:text-slate-400 mr-6">
            Tutor AI sedang menganalisis konfigurasi terminal...
          </div>
        )}

        {errorStatus && (
          <div
            role="status"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-300 space-y-2"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorStatus}</span>
            </div>
            <button
              type="button"
              onClick={onUseStaticHint}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tampilkan Petunjuk Statis</span>
            </button>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 shrink-0">
        {QUICK_PROMPTS.filter((qp) => (mode === 'ujian' ? qp.explainOnly : true)).map((qp) => (
          <button
            key={qp.label}
            type="button"
            disabled={loading}
            onClick={() => onSendMessage(qp.text, qp.explainOnly)}
            className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {qp.label}
          </button>
        ))}
      </div>

      {/* Chat Input */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading || mode === 'ujian'}
            placeholder={
              mode === 'ujian'
                ? 'Klik "Jelaskan error ini" pada terminal...'
                : 'Tanya AI Tutor tentang langkah atau error...'
            }
            aria-label="Pertanyaan untuk AI Tutor"
            className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-50 min-w-0"
          />
          <button
            type="submit"
            disabled={loading || mode === 'ujian' || !input.trim()}
            aria-label="Kirim pertanyaan ke AI Tutor"
            className="p-2 rounded-lg bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Konteks server simulasi dikirim ke Google Gemini secara stateless tanpa data pribadi.
        </p>
      </form>
    </aside>
  );
}
