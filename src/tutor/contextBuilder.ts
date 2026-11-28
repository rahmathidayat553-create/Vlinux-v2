import { SUPPORTED_COMMANDS } from '../engine/shell/commands';
import type { LevelDef, ServerState, TerminalEntry, TutorContextPayload } from '../engine/types';

function trimConfigLines(raw: string, maxChars = 1200): string {
  const active = raw
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      return t.length > 0 && !t.startsWith('#') && !t.startsWith('//');
    })
    .join('\n');
  const source = active || raw;
  return source.length > maxChars ? source.slice(0, maxChars) + '\n... (dipotong)' : source;
}

export function buildTutorContext(params: {
  level: LevelDef;
  state: ServerState;
  entries: TerminalEntry[];
  hintsUsed: number;
}): TutorContextPayload {
  const { level, state, entries, hintsUsed } = params;

  const objectives = level.objectives.map((obj, index) => ({
    index,
    text: obj.text,
    done: obj.check(state),
  }));

  const firstPending = objectives.findIndex((o) => !o.done);
  const currentObjectiveIndex = firstPending === -1 ? Math.max(0, objectives.length - 1) : firstPending;

  const recentCommands = entries.slice(-15).map((entry) => {
    const out = entry.segments.map((s) => s.text).join('\n');
    return {
      cmd: entry.command,
      output: out.length > 450 ? out.slice(0, 450) + ' ...' : out,
      isError: entry.isError,
    };
  });

  const relevantFiles: Record<string, string> = {};
  for (const filePath of level.tutorContext.files) {
    const content = state.files[filePath];
    if (content !== undefined) {
      relevantFiles[filePath] = trimConfigLines(content);
    }
  }

  const activeServices = Object.entries(state.services)
    .filter(([, svc]) => svc.active)
    .map(([name]) => name);

  return {
    levelName: level.name,
    levelStory: level.story,
    objectives,
    currentObjectiveIndex,
    recentCommands,
    lastError: state.lastError.slice(0, 500),
    lastStatusOutput: state.lastStatusOutput.slice(0, 600),
    relevantFiles,
    supportedCommands: SUPPORTED_COMMANDS,
    hintsUsed,
    concepts: level.tutorContext.concepts,
    serverSnapshot: {
      user: state.user,
      cwd: state.cwd,
      pkgs: Array.from(state.pkgs),
      activeServices,
      ufwEnabled: state.ufw.enabled,
      ufwAllow: Array.from(state.ufw.allow),
    },
  };
}
