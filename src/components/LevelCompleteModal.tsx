import { useEffect, useRef, useState } from 'react';
import { Award, ArrowRight, RotateCcw, Star, Sparkles } from 'lucide-react';
import type { ScoreBreakdown } from '../engine/scoring';
import type { LevelDef, QuizQuestion } from '../engine/types';
import { requestReflectionQuiz } from '../tutor/client';
import { launchConfetti } from '../utils/confetti';

interface LevelCompleteModalProps {
  open: boolean;
  level: LevelDef;
  breakdown: ScoreBreakdown;
  recentCommands: string[];
  hasNextLevel: boolean;
  onNextLevel: () => void;
  onReplay: () => void;
  onBackHome: () => void;
  onOpenCertificate: () => void;
}

export function LevelCompleteModal({
  open,
  level,
  breakdown,
  recentCommands,
  hasNextLevel,
  onNextLevel,
  onReplay,
  onBackHome,
  onOpenCertificate,
}: LevelCompleteModalProps) {
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const [quizState, setQuizState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  useEffect(() => {
    if (!open) return;
    setQuizState('idle');
    setQuestions([]);
    setSelectedAnswers({});

    let stopConfetti: () => void = () => {};
    if (confettiRef.current) {
      stopConfetti = launchConfetti(confettiRef.current);
    }
    return () => stopConfetti();
  }, [open, level.id]);

  if (!open) return null;

  const loadQuiz = async () => {
    setQuizState('loading');
    try {
      const qs = await requestReflectionQuiz({
        levelName: level.name,
        concepts: level.tutorContext.concepts,
        recentCommands,
      });
      if (qs.length === 0) throw new Error('Empty quiz');
      setQuestions(qs);
      setQuizState('ready');
    } catch {
      setQuizState('error');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-complete-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
    >
      <canvas
        ref={confettiRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 w-full h-full"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 shadow-2xl max-h-[90vh] overflow-y-auto vlinux-scroll">
        <div className="p-6 sm:p-8 space-y-6">
          {/* Header & Stars */}
          <div className="text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Level {level.id} Tuntas · {level.serviceLabel}
            </p>
            <h2 id="level-complete-title" className="text-2xl font-display font-extrabold">
              {level.name}
            </h2>
            <div className="flex items-center justify-center gap-2 pt-2" aria-label={`Peringkat: ${breakdown.stars} dari 3 bintang`}>
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-8 h-8 ${
                    breakdown.stars >= n
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Score Breakdown */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1117] p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600 dark:text-slate-400">Poin Tujuan</span>
              <span className="font-mono tabular-nums font-semibold">+{breakdown.basePoints}</span>
            </div>
            {breakdown.hintPenalty > 0 && (
              <div className="flex justify-between text-amber-600 dark:text-amber-400">
                <span>Penalti Petunjuk Statis</span>
                <span className="font-mono tabular-nums">−{breakdown.hintPenalty}</span>
              </div>
            )}
            {breakdown.tutorPenalty > 0 && (
              <div className="flex justify-between text-amber-600 dark:text-amber-400">
                <span>Penalti Bantuan AI Tutor</span>
                <span className="font-mono tabular-nums">−{breakdown.tutorPenalty}</span>
              </div>
            )}
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>Bonus Kecepatan</span>
              <span className="font-mono tabular-nums">+{breakdown.speedBonus}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-base font-bold">
              <span>Total Skor Level</span>
              <span className="font-mono tabular-nums text-sky-600 dark:text-sky-400">
                {breakdown.total} poin
              </span>
            </div>
          </div>

          {/* Reflection AI Quiz (F12) */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold">
                  Kuis Refleksi AI (Opsional)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  3 soal singkat dari langkah yang baru kamu kerjakan. Tidak memengaruhi bintang.
                </p>
              </div>
              {quizState === 'idle' && (
                <button
                  type="button"
                  onClick={loadQuiz}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-500/40 text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buat Kuis</span>
                </button>
              )}
            </div>

            {quizState === 'loading' && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Menyiapkan 3 soal refleksi...</p>
            )}

            {quizState === 'error' && (
              <div className="flex items-center justify-between text-xs text-rose-600 dark:text-rose-400">
                <span>Kuis refleksi tidak tersedia saat ini (periksa koneksi atau API key server).</span>
                <button type="button" onClick={loadQuiz} className="underline cursor-pointer">
                  Coba Lagi
                </button>
              </div>
            )}

            {quizState === 'ready' && (
              <div className="space-y-4 pt-2">
                {questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const answered = chosen !== undefined;
                  return (
                    <div key={qIdx} className="space-y-2 text-sm">
                      <p className="font-medium">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="grid grid-cols-1 gap-1.5">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          const isSelected = chosen === optIdx;
                          let style = 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800';
                          if (answered) {
                            if (isCorrect) style = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                            else if (isSelected) style = 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={answered}
                              onClick={() => setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                              className={`text-left px-3 py-2 text-xs rounded-lg border transition-colors cursor-pointer ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Pembahasan: {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReplay}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ulangi</span>
              </button>
              <button
                type="button"
                onClick={onOpenCertificate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sertifikat</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onBackHome}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Beranda
              </button>
              {hasNextLevel && (
                <button
                  type="button"
                  onClick={onNextLevel}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
                >
                  <span>Level Berikutnya</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
