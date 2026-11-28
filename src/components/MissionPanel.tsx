import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, Lightbulb, RotateCcw } from 'lucide-react';
import { SERVICE_MATERIALS } from '../content/materials';
import type { LevelDef, ServerState } from '../engine/types';

interface MissionPanelProps {
  level: LevelDef;
  serverState: ServerState;
  elapsedSeconds: number;
  revealedHints: Record<number, number>;
  onRevealHint: (objIndex: number) => void;
  onReplay: () => void;
  onBackHome: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MissionPanel({
  level,
  serverState,
  elapsedSeconds,
  revealedHints,
  onRevealHint,
  onReplay,
  onBackHome,
}: MissionPanelProps) {
  const [subTab, setSubTab] = useState<'tujuan' | 'materi'>('tujuan');

  const doneCount = level.objectives.filter((o) => o.check(serverState)).length;
  const firstPendingIdx = level.objectives.findIndex((o) => !o.check(serverState));
  const targetHintIdx = firstPendingIdx === -1 ? 0 : firstPendingIdx;
  const material = SERVICE_MATERIALS.find((m) => m.key === level.key);

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Beranda</span>
          </button>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            <span>{level.ip}</span>
            <span aria-hidden="true">·</span>
            <span aria-label="Waktu berjalan">{formatTimer(elapsedSeconds)}</span>
            <button
              type="button"
              onClick={onReplay}
              title="Ulangi level dari awal"
              aria-label="Ulangi level"
              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div>
          <div className="text-xs font-medium text-sky-600 dark:text-sky-400">
            {level.id === 0 ? 'Mode Bebas' : `Level ${level.id} · ${level.serviceLabel}`}
          </div>
          <h1 className="text-base font-display font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
            {level.name}
          </h1>
        </div>

        {level.id > 0 && (
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSubTab('tujuan')}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                subTab === 'tujuan'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Tujuan ({doneCount}/{level.objectives.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('materi')}
              className={`flex-1 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                subTab === 'materi'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Materi &amp; Cheat Sheet
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto vlinux-scroll p-4 space-y-5">
        {subTab === 'tujuan' ? (
          <>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {level.story}
            </p>

            {level.objectives.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Daftar Tujuan Misi
                  </h2>
                  <button
                    type="button"
                    onClick={() => onRevealHint(targetHintIdx)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border border-amber-500/40 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Petunjuk</span>
                  </button>
                </div>

                <ul className="space-y-2.5">
                  {level.objectives.map((obj, idx) => {
                    const done = obj.check(serverState);
                    const hintTier = revealedHints[idx] ?? 0;

                    return (
                      <li
                        key={obj.id}
                        className={`rounded-lg border p-3 transition-colors ${
                          done
                            ? 'border-emerald-500/40 bg-emerald-500/5'
                            : idx === targetHintIdx
                              ? 'border-sky-500/40 bg-sky-500/5'
                              : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {done ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="w-4 h-4 text-slate-400 dark:text-slate-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <div className="space-y-1 flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="text-slate-500 dark:text-slate-400">
                                Langkah {idx + 1}
                              </span>
                              <span
                                className={
                                  done
                                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                    : 'text-slate-500 dark:text-slate-400'
                                }
                              >
                                {done ? 'SELESAI' : 'BELUM'}
                              </span>
                            </div>
                            <p
                              className={`text-xs sm:text-sm leading-snug ${
                                done
                                  ? 'text-slate-500 dark:text-slate-400 line-through'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {obj.text}
                            </p>

                            {hintTier > 0 && (
                              <div className="pt-2 mt-2 border-t border-amber-500/20 space-y-1.5 text-xs text-amber-700 dark:text-amber-300">
                                <p>{obj.hints[0]}</p>
                                {hintTier >= 2 && (
                                  <p className="font-mono text-[11px] bg-amber-500/10 p-2 rounded-md">
                                    {obj.hints[1]}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Eksplorasi Bebas Aktif
                </p>
                <p>
                  Kamu bisa memasang paket apa saja (<code className="font-mono">openssh-server</code>,{' '}
                  <code className="font-mono">vsftpd</code>, <code className="font-mono">isc-dhcp-server</code>,{' '}
                  <code className="font-mono">bind9</code>, <code className="font-mono">postfix</code>,{' '}
                  <code className="font-mono">apache2</code>, <code className="font-mono">mariadb-server</code>) dan
                  mengujinya tanpa batasan misi.
                </p>
              </div>
            )}
          </>
        ) : (
          material && (
            <div className="space-y-4 text-xs sm:text-sm">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{material.summary}</p>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 dark:text-white">Alur Kerja</h3>
                <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300 text-xs">
                  {material.workflow.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ol>
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-slate-900 dark:text-white">Ringkasan Perintah</h3>
                <div className="space-y-2">
                  {material.cheatSheet.map((c) => (
                    <div
                      key={c.cmd}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1117]"
                    >
                      <code className="font-mono text-[11px] text-sky-600 dark:text-sky-400 block break-all">
                        {c.cmd}
                      </code>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )
        )}
      </div>
    </aside>
  );
}
