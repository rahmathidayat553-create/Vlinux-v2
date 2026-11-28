import type { AppSettings, SaveData, TutorMessage } from '../engine/types';

export const SAVE_KEY = 'vlinux.v1';
const LEGACY_SAVE_KEY = 'sysadminquest.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  sound: true,
  teacherMode: false,
  tutorMode: 'belajar',
  theme: 'dark',
  fontSize: 14,
};

export function createDefaultSaveData(): SaveData {
  return {
    schema: 1,
    scores: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (parsed && parsed.schema === 1) {
        return {
          schema: 1,
          scores: parsed.scores ?? {},
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        };
      }
    }

    // Automatic migration from prototype SysAdmin Quest key if present
    const legacyRaw = localStorage.getItem(LEGACY_SAVE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as {
        scores?: Record<number, { best?: number; stars?: number }>;
        teacherMode?: boolean;
        sound?: boolean;
      };
      const migrated = createDefaultSaveData();
      if (legacy.scores) {
        for (const [k, v] of Object.entries(legacy.scores)) {
          const stars = Math.min(3, Math.max(0, Number(v?.stars ?? 0))) as 0 | 1 | 2 | 3;
          migrated.scores[Number(k)] = {
            best: Number(v?.best ?? 0),
            stars,
          };
        }
      }
      if (typeof legacy.teacherMode === 'boolean') migrated.settings.teacherMode = legacy.teacherMode;
      if (typeof legacy.sound === 'boolean') migrated.settings.sound = legacy.sound;
      saveProgressData(migrated);
      return migrated;
    }
  } catch {
    // Private browsing or blocked storage fallback
  }
  return createDefaultSaveData();
}

export function saveProgressData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function validateImportedSaveData(rawJson: string): SaveData | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || parsed.schema !== 1) return null;
    if (!parsed.scores || typeof parsed.scores !== 'object') return null;
    return {
      schema: 1,
      scores: parsed.scores,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return null;
  }
}

function chatStorageKey(levelId: number): string {
  return `vlinux.chat.level.${levelId}`;
}

export function loadLevelChat(levelId: number): TutorMessage[] {
  try {
    const raw = sessionStorage.getItem(chatStorageKey(levelId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLevelChat(levelId: number, messages: TutorMessage[]): void {
  try {
    sessionStorage.setItem(chatStorageKey(levelId), JSON.stringify(messages.slice(-30)));
  } catch {
    // Ignore
  }
}

export function clearLevelChat(levelId: number): void {
  try {
    sessionStorage.removeItem(chatStorageKey(levelId));
  } catch {
    // Ignore
  }
}
