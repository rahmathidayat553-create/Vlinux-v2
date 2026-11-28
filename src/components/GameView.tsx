import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, ClipboardList, Terminal as TerminalIcon } from 'lucide-react';
import { createInitialServerState, getPrompt } from '../engine/shell/commands';
import { executeCommand } from '../engine/shell/executor';
import { ensureParentDirs } from '../engine/fs';
import { calculateLevelScore, type ScoreBreakdown } from '../engine/scoring';
import type {
  AppSettings,
  EditorRequest,
  LevelDef,
  ServerState,
  TerminalEntry,
  TutorMessage,
} from '../engine/types';
import { LEVELS } from '../levels';
import { clearLevelChat, loadLevelChat, saveLevelChat } from '../store/persistence';
import { getStaticFallbackHint, requestTutorReply, TutorClientError } from '../tutor/client';
import { buildTutorContext } from '../tutor/contextBuilder';
import { playTone } from '../utils/sound';
import { LevelCompleteModal } from './LevelCompleteModal';
import { MissionPanel } from './MissionPanel';
import { NanoEditorModal } from './NanoEditorModal';
import { TerminalPanel } from './TerminalPanel';
import { TutorPanel } from './TutorPanel';

interface GameViewProps {
  level: LevelDef;
  settings: AppSettings;
  onBackHome: () => void;
  onSelectLevel: (levelId: number) => void;
  onRecordScore: (levelId: number, score: number, stars: 1 | 2 | 3) => void;
  onOpenCertificate: () => void;
}

function makeWelcomeEntry(level: LevelDef): TerminalEntry {
  return {
    id: `welcome-${level.id}-${Date.now()}`,
    prompt: '',
    command: '',
    isError: false,
    timestamp: Date.now(),
    segments: [
      {
        text: `Vlinux Server Lab — ${level.name} (${level.ip})\nKetik 'help' untuk daftar perintah, 'hint' untuk petunjuk, atau 'tanya <pesan>' untuk AI Tutor.`,
        kind: 'muted',
      },
    ],
  };
}

export function GameView({
  level,
  settings,
  onBackHome,
  onSelectLevel,
  onRecordScore,
  onOpenCertificate,
}: GameViewProps) {
  const [serverState, setServerState] = useState<ServerState>(() =>
    createInitialServerState(level.ip),
  );
  const [entries, setEntries] = useState<TerminalEntry[]>(() => [makeWelcomeEntry(level)]);
  const [draftInput, setDraftInput] = useState('');
  const [editorReq, setEditorReq] = useState<EditorRequest | null>(null);
  const [revealedHints, setRevealedHints] = useState<Record<number, number>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [completionData, setCompletionData] = useState<ScoreBreakdown | null>(null);

  // Tutor state
  const [tutorOpen, setTutorOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true,
  );
  const [mobileTab, setMobileTab] = useState<'misi' | 'terminal' | 'tutor'>('terminal');
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>(() =>
    loadLevelChat(level.id),
  );
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorError, setTutorError] = useState<string | null>(null);
  const [tutorTier3Count, setTutorTier3Count] = useState(0);
  const [tutorSessions, setTutorSessions] = useState(0);

  const prevDoneCountRef = useRef(0);
  const completedRef = useRef(false);

  // Reset level state whenever level.id changes
  const resetLevel = useCallback(
    (clearChatStorage = true) => {
      const fresh = createInitialServerState(level.ip);
      setServerState(fresh);
      setEntries([makeWelcomeEntry(level)]);
      setDraftInput('');
      setEditorReq(null);
      setRevealedHints({});
      setElapsedSeconds(0);
      setCompletionData(null);
      setTutorError(null);
      setTutorTier3Count(0);
      setTutorSessions(0);
      prevDoneCountRef.current = 0;
      completedRef.current = false;
      if (clearChatStorage) {
        clearLevelChat(level.id);
        setTutorMessages([]);
      }
    },
    [level],
  );

  useEffect(() => {
    setServerState(createInitialServerState(level.ip));
    setEntries([makeWelcomeEntry(level)]);
    setDraftInput('');
    setEditorReq(null);
    setRevealedHints({});
    setElapsedSeconds(0);
    setCompletionData(null);
    setTutorError(null);
    setTutorTier3Count(0);
    setTutorSessions(0);
    setTutorMessages(loadLevelChat(level.id));
    prevDoneCountRef.current = 0;
    completedRef.current = false;
  }, [level]);

  // Timer tick while level active
  useEffect(() => {
    if (level.id === 0 || completionData) return;
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [level.id, completionData]);

  // Evaluate objectives after state updates
  const evaluateObjectives = useCallback(
    (nextState: ServerState, currentHints = revealedHints) => {
      if (level.id === 0 || level.objectives.length === 0) return;

      const doneCount = level.objectives.filter((o) => o.check(nextState)).length;
      if (doneCount > prevDoneCountRef.current && doneCount < level.objectives.length) {
        playTone('objective', settings.sound);
      }
      prevDoneCountRef.current = doneCount;

      if (doneCount === level.objectives.length && !completedRef.current) {
        completedRef.current = true;
        playTone('complete', settings.sound);
        const totalHints = Object.values(currentHints).reduce((a, b) => a + b, 0);
        const breakdown = calculateLevelScore({
          objectiveCount: level.objectives.length,
          hintsUsed: totalHints,
          tutorTier3Count,
          tutorSessions,
          tutorMode: settings.tutorMode,
          elapsedSeconds,
        });
        setCompletionData(breakdown);
        onRecordScore(level.id, breakdown.total, breakdown.stars);
      }
    },
    [
      level,
      revealedHints,
      settings.sound,
      settings.tutorMode,
      tutorTier3Count,
      tutorSessions,
      elapsedSeconds,
      onRecordScore,
    ],
  );

  const handleRevealHint = useCallback(
    (objIdx: number) => {
      setRevealedHints((prev) => {
        const cur = prev[objIdx] ?? 0;
        const nextTier = Math.min(2, cur + 1);
        return { ...prev, [objIdx]: nextTier };
      });
    },
    [],
  );

  const sendToTutor = useCallback(
    async (question: string, explainOnly = false, stateOverride?: ServerState, entriesOverride?: TerminalEntry[]) => {
      const activeState = stateOverride ?? serverState;
      const activeEntries = entriesOverride ?? entries;
      const totalHints = Object.values(revealedHints).reduce((a, b) => a + b, 0);

      const userMsg: TutorMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: question,
        timestamp: Date.now(),
      };
      const updatedMsgs = [...tutorMessages, userMsg];
      setTutorMessages(updatedMsgs);
      saveLevelChat(level.id, updatedMsgs);
      setTutorLoading(true);
      setTutorError(null);
      setTutorOpen(true);

      const context = buildTutorContext({
        level,
        state: activeState,
        entries: activeEntries,
        hintsUsed: totalHints,
      });

      try {
        const reply = await requestTutorReply({
          mode: settings.tutorMode,
          level: level.id,
          objectiveIndex: context.currentObjectiveIndex,
          explainOnly,
          context,
          messages: updatedMsgs.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        });

        const modelMsg: TutorMessage = {
          id: `m-${Date.now()}`,
          role: 'model',
          text: reply.reply,
          level: reply.level,
          suggestedCommand: reply.suggestedCommand,
          relatedObjective: reply.relatedObjective,
          timestamp: Date.now(),
        };

        const finalMsgs = [...updatedMsgs, modelMsg];
        setTutorMessages(finalMsgs);
        saveLevelChat(level.id, finalMsgs);
        setTutorSessions((c) => c + 1);
        if (reply.level === 3) {
          setTutorTier3Count((c) => c + 1);
        }
      } catch (err) {
        const msg =
          err instanceof TutorClientError
            ? err.message
            : 'Gagal terhubung ke AI Tutor. Gunakan Petunjuk statis sementara.';
        setTutorError(msg);
      } finally {
        setTutorLoading(false);
      }
    },
    [serverState, entries, revealedHints, tutorMessages, level, settings.tutorMode],
  );

  const handleUseStaticHintFallback = useCallback(() => {
    const firstPending = level.objectives.findIndex((o) => !o.check(serverState));
    const idx = firstPending === -1 ? 0 : firstPending;
    const fallback = getStaticFallbackHint(level, idx);
    const modelMsg: TutorMessage = {
      id: `fb-${Date.now()}`,
      role: 'model',
      text: fallback.reply,
      level: fallback.level,
      isFallback: true,
      timestamp: Date.now(),
    };
    const nextMsgs = [...tutorMessages, modelMsg];
    setTutorMessages(nextMsgs);
    saveLevelChat(level.id, nextMsgs);
    setTutorError(null);
    handleRevealHint(idx);
  }, [level, serverState, tutorMessages, handleRevealHint]);

  const handleExecuteCommand = useCallback(
    (rawCmd: string) => {
      const trimmed = rawCmd.trim();
      const prompt = getPrompt(serverState);

      if (!trimmed) {
        setEntries((prev) => [
          ...prev,
          { id: `empty-${Date.now()}`, prompt, command: '', segments: [], isError: false, timestamp: Date.now() },
        ]);
        return;
      }

      const res = executeCommand(serverState, trimmed);
      setServerState(res.state);

      if (res.clearScreen) {
        setEntries([]);
        return;
      }

      const isErr = res.exitCode !== 0 && res.output.some((o) => o.kind === 'error');
      if (isErr) {
        playTone('error', settings.sound);
      }

      const nextEntry: TerminalEntry = {
        id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        prompt,
        command: trimmed,
        segments: res.output,
        isError: isErr,
        timestamp: Date.now(),
      };
      const nextEntries = [...entries, nextEntry];
      setEntries(nextEntries);

      if (res.openEditor) {
        setEditorReq(res.openEditor);
      }

      if (res.requestHint) {
        const idx = level.objectives.findIndex((o) => !o.check(res.state));
        handleRevealHint(idx === -1 ? 0 : idx);
      }

      if (res.askTutor) {
        setMobileTab('tutor');
        sendToTutor(res.askTutor, settings.tutorMode === 'ujian', res.state, nextEntries);
      }

      evaluateObjectives(res.state);
    },
    [serverState, entries, settings.sound, settings.tutorMode, level.objectives, handleRevealHint, sendToTutor, evaluateObjectives],
  );

  const refocusTerminal = () => {
    requestAnimationFrame(() => {
      document.getElementById('vlinux-terminal-input')?.focus();
    });
  };

  const handleSaveEditor = (path: string, newContent: string) => {
    const nextState: ServerState = {
      ...serverState,
      dirs: ensureParentDirs(serverState.dirs, path),
      files: {
        ...serverState.files,
        [path]: newContent,
      },
    };
    setServerState(nextState);
    setEditorReq(null);
    setEntries((prev) => [
      ...prev,
      {
        id: `save-${Date.now()}`,
        prompt: '',
        command: '',
        isError: false,
        timestamp: Date.now(),
        segments: [{ text: `[OK] File ${path} disimpan.`, kind: 'success' }],
      },
    ]);
    evaluateObjectives(nextState);
    refocusTerminal();
  };

  const handleExplainErrorEntry = (entry: TerminalEntry) => {
    const errText = entry.segments.map((s) => s.text).join('\n');
    setMobileTab('tutor');
    sendToTutor(`Jelaskan pesan error dari perintah "${entry.command}":\n${errText}`, true);
  };

  const handlePasteSuggestedCommand = (cmd: string) => {
    setDraftInput(cmd);
    setMobileTab('terminal');
  };

  // Expose non-visual test hook matching PRD §8
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__VLINUX_TEST__ = {
      levelId: level.id,
      execute: handleExecuteCommand,
      getState: () => serverState,
    };
  }, [level.id, handleExecuteCommand, serverState]);

  const hasNextLevel = level.id > 0 && level.id < LEVELS.length;

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Mobile Tab Bar (< 1024px) */}
      <div className="lg:hidden flex items-center border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('misi')}
          className={`flex-1 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            mobileTab === 'misi'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 dark:text-slate-400'
          }`}
        >
          <ClipboardList className="w-4 h-4" aria-hidden="true" />
          <span>Misi</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('terminal')}
          className={`flex-1 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            mobileTab === 'terminal'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 dark:text-slate-400'
          }`}
        >
          <TerminalIcon className="w-4 h-4" aria-hidden="true" />
          <span>Terminal</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('tutor')}
          className={`flex-1 py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            mobileTab === 'tutor'
              ? 'border-sky-500 text-sky-600 dark:text-sky-400'
              : 'border-transparent text-slate-500 dark:text-slate-400'
          }`}
        >
          <Bot className="w-4 h-4" aria-hidden="true" />
          <span>Tutor AI</span>
        </button>
      </div>

      {/* Main 3-Zone Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left: Mission & Materials (360px on desktop) */}
        <div
          className={`w-full lg:w-[360px] lg:shrink-0 h-full ${
            mobileTab === 'misi' ? 'block' : 'hidden lg:block'
          }`}
        >
          <MissionPanel
            level={level}
            serverState={serverState}
            elapsedSeconds={elapsedSeconds}
            revealedHints={revealedHints}
            onRevealHint={handleRevealHint}
            onReplay={() => resetLevel(true)}
            onBackHome={onBackHome}
          />
        </div>

        {/* Center: Terminal */}
        <div
          className={`flex-1 min-w-0 h-full relative ${
            mobileTab === 'terminal' ? 'block' : 'hidden lg:block'
          }`}
        >
          <TerminalPanel
            serverState={serverState}
            entries={entries}
            fontSize={settings.fontSize}
            draftInput={draftInput}
            onDraftChange={setDraftInput}
            onExecute={handleExecuteCommand}
            onClear={() => setEntries([])}
            onExplainError={handleExplainErrorEntry}
            tutorAvailable={true}
          />

          {/* Floating toggle to reopen Tutor on desktop when collapsed */}
          {!tutorOpen && (
            <button
              type="button"
              onClick={() => setTutorOpen(true)}
              className="hidden lg:inline-flex items-center gap-2 fixed bottom-16 right-5 z-20 px-3.5 py-2 text-xs font-semibold rounded-lg bg-sky-600 text-white hover:bg-sky-500 shadow-lg cursor-pointer"
            >
              <Bot className="w-4 h-4" aria-hidden="true" />
              <span>Buka Tutor AI</span>
            </button>
          )}
        </div>

        {/* Right: AI Tutor (360px collapsible on desktop) */}
        <div
          className={`w-full lg:w-[360px] lg:shrink-0 h-full ${
            mobileTab === 'tutor' ? 'block' : 'hidden'
          } ${tutorOpen ? 'lg:block' : 'lg:hidden'}`}
        >
          <TutorPanel
            mode={settings.tutorMode}
            messages={tutorMessages}
            loading={tutorLoading}
            errorStatus={tutorError}
            onSendMessage={(txt, explainOnly) => sendToTutor(txt, explainOnly)}
            onPasteCommand={handlePasteSuggestedCommand}
            onUseStaticHint={handleUseStaticHintFallback}
            onClosePanel={() => setTutorOpen(false)}
          />
        </div>
      </div>

      {/* Nano Modal Editor */}
      <NanoEditorModal
        filePath={editorReq?.path ?? null}
        initialContent={editorReq?.content ?? ''}
        onSave={handleSaveEditor}
        onCancel={() => {
          setEditorReq(null);
          refocusTerminal();
        }}
      />

      {/* Level Complete Modal */}
      {completionData && (
        <LevelCompleteModal
          open={true}
          level={level}
          breakdown={completionData}
          recentCommands={serverState.history}
          hasNextLevel={hasNextLevel}
          onNextLevel={() => onSelectLevel(level.id + 1)}
          onReplay={() => resetLevel(true)}
          onBackHome={onBackHome}
          onOpenCertificate={onOpenCertificate}
        />
      )}
    </div>
  );
}
