import type { LevelDef, LevelScore, TopicKey, TutorMode } from './types';

export interface ScoreBreakdown {
  basePoints: number;
  hintPenalty: number;
  tutorPenalty: number;
  speedBonus: number;
  total: number;
  stars: 1 | 2 | 3;
}

export function calculateLevelScore(params: {
  objectiveCount: number;
  hintsUsed: number;
  tutorTier3Count: number;
  tutorSessions: number;
  tutorMode: TutorMode;
  elapsedSeconds: number;
}): ScoreBreakdown {
  const { objectiveCount, hintsUsed, tutorTier3Count, tutorSessions, tutorMode, elapsedSeconds } = params;
  const basePoints = objectiveCount * 100;
  const hintPenalty = hintsUsed * 25;

  let tutorPenalty = 0;
  if (tutorMode === 'belajar') {
    tutorPenalty = tutorTier3Count * 5;
  } else if (tutorMode === 'latihan') {
    tutorPenalty = Math.min(1, tutorSessions) * 10;
  }

  const minFloor = objectiveCount * 30;
  const afterPenalty = Math.max(minFloor, basePoints - hintPenalty - tutorPenalty);

  // Speed bonus max 100 for completing under 180s, tapering down to 0 at 600s
  const speedBonus = elapsedSeconds <= 180
    ? 100
    : elapsedSeconds >= 600
      ? 0
      : Math.round(((600 - elapsedSeconds) / 420) * 100);

  const total = afterPenalty + speedBonus;

  const totalAid = hintsUsed + tutorTier3Count + (tutorMode === 'latihan' ? tutorSessions : 0);
  const stars: 1 | 2 | 3 = totalAid === 0 ? 3 : totalAid <= 2 ? 2 : 1;

  return {
    basePoints,
    hintPenalty,
    tutorPenalty,
    speedBonus,
    total,
    stars,
  };
}

export function getTotalScore(scores: Record<number, LevelScore>): number {
  return Object.entries(scores).reduce((sum, [id, item]) => {
    if (Number(id) === 0) return sum;
    return sum + (item.best || 0);
  }, 0);
}

export function getCompletedCount(scores: Record<number, LevelScore>): number {
  return Object.entries(scores).filter(([id, item]) => Number(id) > 0 && item.stars > 0).length;
}

export interface RankInfo {
  title: string;
  nextThreshold: number | null;
}

export function getRankFromScore(totalScore: number): RankInfo {
  if (totalScore >= 3600) return { title: 'Linux Master', nextThreshold: null };
  if (totalScore >= 2600) return { title: 'Senior SysAdmin', nextThreshold: 3600 };
  if (totalScore >= 1600) return { title: 'Network Engineer', nextThreshold: 2600 };
  if (totalScore >= 800) return { title: 'Junior SysAdmin', nextThreshold: 1600 };
  return { title: 'Calon Teknisi', nextThreshold: 800 };
}

export interface ModuleProgressPoint {
  levelId: number;
  key: TopicKey;
  module: string;
  serviceLabel: string;
  score: number;
  maxScore: number;
  stars: 0 | 1 | 2 | 3;
  completed: boolean;
  progressPct: number;
}

const MODULE_SHORT_LABELS: Record<TopicKey, string> = {
  ssh: 'SSH',
  ftp: 'FTP',
  dhcp: 'DHCP',
  dns: 'DNS',
  mail: 'Mail',
  web: 'Web',
  db: 'MariaDB',
  sandbox: 'Sandbox',
};

export function buildModuleProgressData(
  levels: LevelDef[],
  scores: Record<number, LevelScore>,
): ModuleProgressPoint[] {
  return levels
    .filter((lvl) => lvl.id > 0)
    .map((lvl) => {
      const entry = scores[lvl.id];
      const score = entry?.best ?? 0;
      const stars = (entry?.stars ?? 0) as 0 | 1 | 2 | 3;
      const maxScore = lvl.objectives.length * 100 + 100;
      const completed = stars > 0;
      const progressPct = maxScore > 0 ? Math.min(100, Math.round((score / maxScore) * 100)) : 0;

      return {
        levelId: lvl.id,
        key: lvl.key,
        module: MODULE_SHORT_LABELS[lvl.key] ?? lvl.serviceLabel,
        serviceLabel: lvl.serviceLabel,
        score,
        maxScore,
        stars,
        completed,
        progressPct,
      };
    });
}
